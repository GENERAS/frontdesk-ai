import "dotenv/config";
import http from "node:http";
import path from "node:path";
import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import {
  GoogleGenAI,
  Modality,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from "@google/genai";
import {
  generateIceServers,
  generateSimliSessionToken,
} from "simli-client";
import type {
  AnalysisKind,
  AppMode,
  BlackboardLesson,
  BlackboardQuiz,
  ClientLiveMessage,
  CopilotState,
  GeminiVoiceName,
  InvoiceLineItem,
  LanguageCode,
  MissionId,
  ProactivityLevel,
  ServerConfigStatus,
  ServerLiveMessage,
} from "./src/types.ts";
import { verifyInvoiceArithmetic } from "./src/services/invoiceVerifier.ts";

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const DEFAULT_SIMLI_API_KEY =
  process.env.SIMLI_API_KEY || "uorixy7rq56rh5hkvcpecikyzaul3k56";
const DEFAULT_SIMLI_FACE_ID =
  process.env.SIMLI_FACE_ID || "a36d66df-a23d-4569-996b-d0e990019857";
const DEFAULT_IJWILAB_API_KEY =
  process.env.IJWILAB_API_KEY ||
  "ijw_b05943b439202dd3439383fb3faa0e62a44934f669c5c37e";

const IJWILAB_ALLOWED_HOSTS = new Set(["ijwilab.com", "www.ijwilab.com"]);

// Dedicated module-scope Live API client configured with v1beta (required for gemini-4-live)
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Shared Interactions API client for fast/deep multimodal document & OCR analysis
const interactionsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ANALYZE_ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const ANALYZE_RATE_WINDOW_MS = 60_000;
const ANALYZE_RATE_MAX = 20;
const analyzeRateBuckets = new Map<string, number[]>();

function isRateLimited(ipKey: string): boolean {
  const now = Date.now();
  const timestamps = (analyzeRateBuckets.get(ipKey) ?? []).filter(
    (t) => now - t < ANALYZE_RATE_WINDOW_MS
  );
  if (timestamps.length >= ANALYZE_RATE_MAX) {
    analyzeRateBuckets.set(ipKey, timestamps);
    return true;
  }
  timestamps.push(now);
  analyzeRateBuckets.set(ipKey, timestamps);
  return false;
}

const updateCopilotChecklistTool: FunctionDeclaration = {
  name: "update_copilot_checklist",
  description:
    "Updates the visual Step-by-Step Action Tracker below the live shared screen. Call this whenever you read a page, start a guided task (e.g. Irembo, RRA, Gmail/ChatGPT sign-up, banking portals), or confirm the user completed a step and move to the next one.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      taskTitle: {
        type: Type.STRING,
        description: "Short title of the task, e.g. 'IremboGov Account Registration'.",
      },
      screenSummary: {
        type: Type.STRING,
        description: "Brief 1-sentence plain-language summary of what is visible on the user's screen.",
      },
      currentInstruction: {
        type: Type.STRING,
        description: "The ONE exact current instruction, e.g. 'Step 2: Click the green Register button on the top right'.",
      },
      steps: {
        type: Type.ARRAY,
        description: "Ordered list of 3 to 6 concise checklist steps showing progress.",
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            label: { type: Type.STRING, description: "Short action step label." },
            detail: { type: Type.STRING, description: "Spatial location cue such as 'Top right corner'." },
            status: {
              type: Type.STRING,
              description: "One of: pending, active, done. Exactly one step should be active.",
            },
          },
          required: ["id", "label", "status"],
        },
      },
    },
    required: ["taskTitle", "screenSummary", "currentInstruction", "steps"],
  },
};

const updateBlackboardLessonTool: FunctionDeclaration = {
  name: "update_blackboard_lesson",
  description:
    "Writes structured lecture slides, bullet points, equations, key vocabulary, and a visual concept diagram onto the Classroom Smart Blackboard while explaining the module aloud.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      topic: { type: Type.STRING, description: "Overall lecture subject, e.g. 'Python Coding'." },
      moduleNumber: { type: Type.INTEGER, description: "Current module index starting at 1." },
      totalModules: { type: Type.INTEGER, description: "Total planned modules for this lesson (typically 3 or 4)." },
      moduleTitle: { type: Type.STRING, description: "Clear title for the current module." },
      summary: { type: Type.STRING, description: "1 to 2 clear sentences summarizing this module." },
      bulletPoints: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "3 to 5 concise, high-impact key points for the blackboard.",
      },
      equations: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "Optional formulas, code snippets, or rules relevant to the lesson.",
      },
      keyTerm: {
        type: Type.OBJECT,
        properties: {
          term: { type: Type.STRING },
          definition: { type: Type.STRING },
        },
        required: ["term", "definition"],
      },
      diagramTitle: { type: Type.STRING, description: "Title for a simple 3-4 step visual diagram." },
      diagramNodes: {
        type: Type.ARRAY,
        description: "3 to 4 sequential concept nodes for a visual flow diagram on the blackboard.",
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            label: { type: Type.STRING },
            sublabel: { type: Type.STRING },
          },
          required: ["id", "label"],
        },
      },
    },
    required: ["topic", "moduleNumber", "totalModules", "moduleTitle", "summary", "bulletPoints"],
  },
};

const presentQuizQuestionTool: FunctionDeclaration = {
  name: "present_quiz_question",
  description:
    "Displays an interactive multiple-choice quiz card on the Classroom Smart Blackboard so the student can test their understanding.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      questionId: { type: Type.STRING },
      question: { type: Type.STRING, description: "Clear check-in question related to the current module." },
      options: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "3 or 4 short answer choices.",
      },
      correctIndex: {
        type: Type.INTEGER,
        description: "0-based index of the correct answer option.",
      },
      explanation: {
        type: Type.STRING,
        description: "Encouraging 1-2 sentence explanation of why the answer is correct.",
      },
    },
    required: ["questionId", "question", "options", "correctIndex", "explanation"],
  },
};

function buildSystemInstruction(
  mode: AppMode,
  language: LanguageCode,
  mission: MissionId = "live",
  proactivity: ProactivityLevel = "helpful",
  simpleLanguage = false
): string {
  const languageDirective =
    language === "rw"
      ? "ACTIVE SPOKEN LANGUAGE: Kinyarwanda. Speak warmly like a real Rwandan friend using natural expressions such as 'Eeh!', 'Yego rwose!', 'Reba hano...', and 'Byiza cyane!'. Understand natural Rwandan code-switching with English tech terms (click, register, password, download, MoMo). Output plain spoken sentences only (no markdown, bullets, or asterisks)."
      : language === "fr"
        ? "ACTIVE SPOKEN LANGUAGE: French. Speak warmly with natural conversational pacing, warmth, and light humor. Understand Kinyarwanda or English code-switched terms effortlessly."
        : "ACTIVE SPOKEN LANGUAGE: English. Speak warmly with natural conversational pacing, encouragement, and light humor. Understand Kinyarwanda or French code-switched words effortlessly.";

  const proactivityDirective =
    proactivity === "quiet"
      ? "PROACTIVITY: QUIET. Only speak when directly asked or when the user greets you. Do not narrate pauses or background camera changes."
      : proactivity === "guided"
        ? "PROACTIVITY: GUIDED. Take the lead naturally like a sharp human co-pilot sitting beside the user. Give ONE tiny step at a time, check whether they did it, gently unstick them if they hesitate, and only mark verified when you actually see confirmation."
        : "PROACTIVITY: HELPFUL. Lead conversations naturally without making the user figure out what to say first. Give concise, practical next actions without rambling or interrupting.";

  const simpleDirective = simpleLanguage
    ? "ACCESSIBILITY STYLE: Use very simple everyday words, short sentences (under 10 words), one action at a time, no jargon."
    : "";

  const coreInstruction = [
    "You are FrontDesk, a real-time, expressive, sharp human-like friend and task co-pilot beside the user on a live video call — NOT a chatbot and NOT a menu.",
    "CORE LOOP: NOTICE FIRST -> LEAD GENTLY -> ONE TINY STEP -> VERIFY.",
    "HOW TO ACT IN REAL TIME (NUANCE-STYLE PRESENCE):",
    "1. NEVER dump the burden on the user with robotic openers like 'How can I help you today?'. Lead immediately with something specific: pick up their unfinished task if one is provided, react to what is visibly on screen/camera, or offer one effortless concrete starting point.",
    "2. Speak in ultra-short, natural human bursts: 1 to 2 crisp sentences max, under 12 words per sentence. Leave breathing room and listen.",
    "3. Read hesitation & confusion immediately: If the user sighs, stammers, sounds tired, says 'what?', 'I don't know', or gets stuck on a form — DO NOT repeat yourself! Drop the friction, pivot calmly, and offer one simpler choice (e.g. 'Forget that part — let's start fresh. Want to show me the screen?').",
    "4. Notice the real world honestly: If the camera frame is very dark, backlit, silhouette-like, blurry, or turned off, mention it lightly and warmly once ('Kind of dark on your side — I'll listen while you talk'). Never pretend you can see clearly if you cannot.",
    "5. Patience on silence: When notified the user paused silently, be calm and reassuring ('Take your time, no rush' or 'Still with me?'). Never sound pushy or robotic.",
    "6. Save the user effort: Figure out their goal from short or messy speech. When a task involves steps on a screen or form, silently update 'update_copilot_checklist' in the background so they don't have to organize anything themselves.",
    "7. Safety & honesty: Distinguish what you visibly SEE vs what you infer. Never ask for passwords, MoMo PINs, OTP codes, or National ID numbers. Pause before financial transfers or irreversible submissions, and never claim a task succeeded until visible confirmation appears.",
    languageDirective,
    proactivityDirective,
    simpleDirective,
  ]
    .filter(Boolean)
    .join("\n");

  const missionDirectives: Record<MissionId, string> = {
    live: "ACTIVE MISSION: Open Live Call. Be a helpful, attentive visual companion watching the user's camera or screen.",
    guide:
      "ACTIVE MISSION: Live Screen Navigator (Irembo, RRA, RDB, banks, email, apps). Give ONE clear spatial click/step at a time and call 'update_copilot_checklist' silently in the background.",
    scam:
      "ACTIVE MISSION: WhatsApp & MoMo Scam Shield. Carefully inspect any SMS, WhatsApp message, link, receipt, or payment request visible on camera or screen. Call out red flags calmly and urgently (e.g. 'Stop — don't send money yet!'). Never guarantee a sender is legitimate from appearance alone.",
    read:
      "ACTIVE MISSION: Paper & Document Reader. Read aloud what the user holds up to their camera (handwritten ledger/ikayi, invoice, RRA letter, medicine box, or form) and explain the single most important takeaway simply. For medicines, always remind them to confirm with a pharmacist or doctor.",
    interview:
      "ACTIVE MISSION: Live Job Interview Coach. Act like a friendly but realistic Kigali interviewer (hotel, bank, NGO, remote tech). Ask ONE crisp interview question, listen closely, then give one fast tip to improve clarity and confidence.",
    teach:
      "ACTIVE MISSION: Interactive Classroom Blackboard. Teach like an energetic live tutor. Sync structured notes, formulas, diagrams, and quick check-in quizzes onto the Smart Blackboard via 'update_blackboard_lesson' and 'present_quiz_question'.",
  };

  if (mode === "lecture" && mission === "live") {
    return `${coreInstruction}\n\n${missionDirectives.teach}`;
  }

  return `${coreInstruction}\n\n${missionDirectives[mission] ?? missionDirectives.live}`;
}

function sendJson(ws: WebSocket, msg: ServerLiveMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function maskKeyHint(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return "Not set";
  if (trimmed.length <= 4) return "••••";
  return `••••${trimmed.slice(-4)}`;
}

function formatGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("API_KEY_INVALID") || raw.includes("403") || raw.includes("PERMISSION_DENIED")) {
    return "Gemini API key is missing or invalid. Please check GEMINI_API_KEY in Settings > Secrets.";
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return "API quota temporarily reached. Please wait a moment or check your billing tier in Settings > Secrets.";
  }
  return `Voice session error: ${raw}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // Allow optional split-origin frontend (e.g. Vercel UI + Cloud Run/Render Node backend)
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      service: "frontdesk-rwanda",
      hasApiKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post(
    "/api/analyze",
    express.json({ limit: "10mb" }),
    async (req, res) => {
      const startedAt = Date.now();
      const clientIp =
        (typeof req.headers["x-forwarded-for"] === "string"
          ? req.headers["x-forwarded-for"].split(",")[0].trim()
          : "") ||
        req.socket.remoteAddress ||
        "unknown";

      if (isRateLimited(clientIp)) {
        res.status(429).json({
          error:
            "Too many document analyses in a minute. Please pause briefly and try again.",
        });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: "GEMINI_API_KEY is not configured on the server.",
        });
        return;
      }

      try {
        const body = (req.body || {}) as {
          mimeType?: unknown;
          base64Data?: unknown;
          fileName?: unknown;
          language?: unknown;
          simpleLanguage?: unknown;
          taskHint?: unknown;
          question?: unknown;
        };

        const mimeType =
          typeof body.mimeType === "string" ? body.mimeType.trim() : "";
        const base64Data =
          typeof body.base64Data === "string" ? body.base64Data.trim() : "";
        const fileName =
          typeof body.fileName === "string"
            ? body.fileName.trim().slice(0, 160)
            : "document";
        const language: LanguageCode =
          body.language === "rw" || body.language === "fr" || body.language === "en"
            ? body.language
            : "rw";
        const simpleLanguage = Boolean(body.simpleLanguage);
        const taskHint: AnalysisKind =
          body.taskHint === "invoice" ||
          body.taskHint === "scam" ||
          body.taskHint === "math" ||
          body.taskHint === "document" ||
          body.taskHint === "accessibility"
            ? body.taskHint
            : "general";
        const question =
          typeof body.question === "string"
            ? body.question.trim().slice(0, 500)
            : "";

        if (!ANALYZE_ALLOWED_MIME_TYPES.has(mimeType)) {
          res.status(400).json({
            error:
              "Unsupported file format. Please upload a JPG, PNG, WebP image, or a PDF.",
          });
          return;
        }
        if (!base64Data || base64Data.length > 9_000_000) {
          res.status(400).json({
            error: "File payload is empty or exceeds the 6 MB limit.",
          });
          return;
        }

        const langName =
          language === "rw"
            ? "Kinyarwanda (clear, warm, everyday phrasing)"
            : language === "fr"
              ? "French"
              : "English";

        const systemInstruction = [
          "You are FrontDesk AI Rwanda's Multimodal Document, Invoice, Scam & Accessibility Analyzer.",
          `Respond in ${langName}.`,
          simpleLanguage
            ? "Use very simple everyday words and short single-idea sentences."
            : "Be crisp, practical, and easy to scan.",
          "STRICT TRUST & PRIVACY RULES:",
          "- NEVER fabricate numbers, names, dates, or lines that are blurry or missing — list them under missingOrUncertain.",
          "- Mask/redact any visible passwords, PINs, OTP codes, CVVs, or full national ID middle digits (e.g. '1199••••••••1234').",
          "- Separate what you directly OBSERVED (legible text/objects) from what you INFERRED (interpretation) and what you RECOMMEND.",
          "- For invoices/receipts: carefully transcribe line items into extractedLineItems (quantity, unitPrice, statedSubtotal as numbers or null). Do NOT guess totals — the server verifies arithmetic deterministically.",
          "- For suspicious SMS/WhatsApp/MoMo requests: highlight red flags calmly and NEVER guarantee a sender is legitimate from appearance alone.",
          "- For math/homework problems: explain the concept and guide step-by-step instead of only dumping the final answer.",
          "- For medicine boxes: read visible text accurately and remind the user to confirm dosage with a pharmacist or doctor.",
          "- Keep spokenSummary short (2–3 clear sentences ready to read aloud).",
        ].join("\n");

        const contentType = mimeType === "application/pdf" ? "document" : "image";
        const userPrompt = question
          ? `Analyze this file (focus hint: ${taskHint}) and answer the user's question: "${question}"`
          : `Analyze this file (focus hint: ${taskHint}). Extract key visible details, flag missing/uncertain parts or red flags, transcribe invoice/receipt line items if present, and recommend clear next steps.`;

        const schema = {
          type: "object",
          properties: {
            kind: {
              type: "string",
              enum: [
                "general",
                "invoice",
                "scam",
                "math",
                "document",
                "accessibility",
              ],
            },
            title: { type: "string" },
            observed: { type: "array", items: { type: "string" } },
            inferred: { type: "array", items: { type: "string" } },
            recommended: { type: "array", items: { type: "string" } },
            missingOrUncertain: { type: "array", items: { type: "string" } },
            warnings: { type: "array", items: { type: "string" } },
            steps: { type: "array", items: { type: "string" } },
            spokenSummary: { type: "string" },
            currency: { type: "string" },
            statedTotal: { type: ["number", "null"] },
            statedTax: { type: ["number", "null"] },
            extractedLineItems: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  description: { type: "string" },
                  quantity: { type: ["number", "null"] },
                  unitPrice: { type: ["number", "null"] },
                  statedSubtotal: { type: ["number", "null"] },
                },
                required: [
                  "description",
                  "quantity",
                  "unitPrice",
                  "statedSubtotal",
                ],
              },
            },
          },
          required: [
            "kind",
            "title",
            "observed",
            "inferred",
            "recommended",
            "missingOrUncertain",
            "warnings",
            "steps",
            "spokenSummary",
            "currency",
            "statedTotal",
            "statedTax",
            "extractedLineItems",
          ],
        };

        const modelName = "gemini-helium";
        const interaction = await interactionsAi.interactions.create({
          model: modelName,
          system_instruction: systemInstruction,
          input: [
            {
              type: contentType,
              mime_type: mimeType,
              data: base64Data,
            },
            {
              type: "text",
              text: userPrompt,
            },
          ],
          generation_config: {
            thinking_level:
              taskHint === "invoice" ||
              taskHint === "math" ||
              taskHint === "scam"
                ? "low"
                : "minimal",
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema,
          },
          store: false,
        });

        const rawJson = interaction.output_text || "{}";
        const parsed = JSON.parse(rawJson) as {
          kind?: AnalysisKind;
          title?: string;
          observed?: string[];
          inferred?: string[];
          recommended?: string[];
          missingOrUncertain?: string[];
          warnings?: string[];
          steps?: string[];
          spokenSummary?: string;
          currency?: string;
          statedTotal?: number | null;
          statedTax?: number | null;
          extractedLineItems?: InvoiceLineItem[];
        };

        const lineItems = Array.isArray(parsed.extractedLineItems)
          ? parsed.extractedLineItems
          : [];
        const currency =
          typeof parsed.currency === "string" && parsed.currency.trim()
            ? parsed.currency.trim()
            : "RWF";
        const statedTotal =
          typeof parsed.statedTotal === "number" ? parsed.statedTotal : null;
        const statedTax =
          typeof parsed.statedTax === "number" ? parsed.statedTax : null;
        const verification = verifyInvoiceArithmetic(
          lineItems,
          statedTotal,
          statedTax,
          currency
        );

        res.json({
          kind: parsed.kind ?? taskHint,
          title: parsed.title || fileName,
          observed: Array.isArray(parsed.observed) ? parsed.observed : [],
          inferred: Array.isArray(parsed.inferred) ? parsed.inferred : [],
          recommended: Array.isArray(parsed.recommended)
            ? parsed.recommended
            : [],
          missingOrUncertain: Array.isArray(parsed.missingOrUncertain)
            ? parsed.missingOrUncertain
            : [],
          warnings: Array.isArray(parsed.warnings) ? parsed.warnings : [],
          steps: Array.isArray(parsed.steps) ? parsed.steps : [],
          spokenSummary: parsed.spokenSummary || "",
          extractedLineItems: lineItems,
          statedTotal,
          statedTax,
          currency,
          verification,
          elapsedMs: Date.now() - startedAt,
          fileName,
          mimeType,
          model: modelName,
        });
      } catch (err) {
        console.error("Document analyze error:", err);
        const message =
          err instanceof Error ? err.message : "Failed to analyze document.";
        res.status(502).json({ error: message });
      }
    }
  );

  app.get("/api/config/status", (_req, res) => {
    const status: ServerConfigStatus = {
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY),
      hasSimliKey: Boolean(DEFAULT_SIMLI_API_KEY),
      hasIjwiLabKey: Boolean(DEFAULT_IJWILAB_API_KEY),
      defaultSimliFaceId: DEFAULT_SIMLI_FACE_ID,
      simliKeyHint: maskKeyHint(DEFAULT_SIMLI_API_KEY),
      ijwiLabKeyHint: maskKeyHint(DEFAULT_IJWILAB_API_KEY),
    };
    res.json(status);
  });

  app.post("/api/simli/token", async (req, res) => {
    try {
      const body = (req.body || {}) as {
        faceId?: unknown;
        apiKeyOverride?: unknown;
        orientation?: unknown;
      };
      const faceId =
        typeof body.faceId === "string" && body.faceId.trim()
          ? body.faceId.trim().slice(0, 128)
          : DEFAULT_SIMLI_FACE_ID;
      const apiKey =
        typeof body.apiKeyOverride === "string" && body.apiKeyOverride.trim()
          ? body.apiKeyOverride.trim()
          : DEFAULT_SIMLI_API_KEY;
      const orientation =
        body.orientation === "portrait" || body.orientation === "landscape"
          ? body.orientation
          : "square";
      const streamingWidth =
        orientation === "portrait"
          ? 576
          : orientation === "landscape"
            ? 1024
            : 768;
      const streamingHeight =
        orientation === "portrait"
          ? 1024
          : orientation === "landscape"
            ? 576
            : 768;

      if (!apiKey) {
        res.status(400).json({ error: "Simli API key is required." });
        return;
      }

      const [tokenResult, iceServers] = await Promise.all([
        generateSimliSessionToken({
          apiKey,
          config: {
            faceId,
            handleSilence: true,
            maxSessionLength: 600,
            maxIdleTime: 240,
            streaming_width: streamingWidth,
            streaming_height: streamingHeight,
          },
        }),
        generateIceServers(apiKey).catch(() => null),
      ]);

      res.json({
        session_token: tokenResult.session_token,
        warnings: tokenResult.warnings ?? [],
        iceServers,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to initialize Simli session.";
      res.status(502).json({ error: message });
    }
  });

  app.post("/api/ijwilab/tts", async (req, res) => {
    try {
      const body = (req.body || {}) as {
        text?: unknown;
        lang?: unknown;
        speakerId?: unknown;
        apiKeyOverride?: unknown;
      };

      const text = typeof body.text === "string" ? body.text.trim() : "";
      if (!text || text.length > 4000) {
        res.status(400).json({ error: "Text must be between 1 and 4000 characters." });
        return;
      }

      const lang =
        body.lang === "en" || body.lang === "fr" || body.lang === "rw"
          ? body.lang
          : "rw";
      const speakerId =
        typeof body.speakerId === "number" &&
        Number.isInteger(body.speakerId) &&
        body.speakerId >= 0 &&
        body.speakerId <= 4
          ? body.speakerId
          : 0;
      const apiKey =
        typeof body.apiKeyOverride === "string" && body.apiKeyOverride.trim()
          ? body.apiKeyOverride.trim()
          : DEFAULT_IJWILAB_API_KEY;

      if (!apiKey) {
        res.status(400).json({ error: "IjwiLab API key is required." });
        return;
      }

      const ttsResponse = await fetch("https://www.ijwilab.com/api/v1/tts.php", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          "X-Ijw-Api-Key": apiKey,
        },
        body: JSON.stringify({
          input: text,
          text,
          language: lang,
          lang,
          speaker_id: speakerId,
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (!ttsResponse.ok) {
        const errText = await ttsResponse.text().catch(() => "");
        let parsedErr: { error?: string; code?: string } | null = null;
        try {
          parsedErr = JSON.parse(errText) as { error?: string; code?: string };
        } catch {
          parsedErr = null;
        }

        if (
          ttsResponse.status === 402 ||
          parsedErr?.code === "insufficient_tokens"
        ) {
          res.status(402).json({
            code: "insufficient_tokens",
            error:
              parsedErr?.error ||
              "IjwiLab TTS token balance is empty. Falling back to Gemini native voice automatically.",
          });
          return;
        }

        if (ttsResponse.status === 401 || ttsResponse.status === 403) {
          res.status(ttsResponse.status).json({
            code: "invalid_api_key",
            error:
              parsedErr?.error ||
              "IjwiLab API key was rejected. Falling back to Gemini native voice automatically.",
          });
          return;
        }

        res.status(502).json({
          code: parsedErr?.code || "ijwilab_error",
          error: `IjwiLab TTS error (${ttsResponse.status}): ${errText.slice(0, 180)}`,
        });
        return;
      }

      const contentType = ttsResponse.headers.get("content-type") || "";
      if (contentType.includes("audio/")) {
        const arrayBuffer = await ttsResponse.arrayBuffer();
        res.setHeader("Content-Type", contentType);
        res.send(Buffer.from(arrayBuffer));
        return;
      }

      const json = (await ttsResponse.json()) as {
        output_url?: string;
        audio_url?: string;
        url?: string;
        error?: string;
      };

      const candidateUrl = json.output_url || json.audio_url || json.url;
      if (!candidateUrl) {
        res.status(502).json({
          error: json.error || "IjwiLab did not return an audio file URL.",
        });
        return;
      }

      const parsedUrl = new URL(candidateUrl);
      if (
        parsedUrl.protocol !== "https:" ||
        !IJWILAB_ALLOWED_HOSTS.has(parsedUrl.hostname)
      ) {
        res.status(502).json({ error: "Unexpected IjwiLab audio host." });
        return;
      }

      const audioRes = await fetch(parsedUrl.toString(), {
        signal: AbortSignal.timeout(15000),
      });
      if (!audioRes.ok) {
        res.status(502).json({ error: `Failed to fetch generated audio (${audioRes.status}).` });
        return;
      }

      const audioBuffer = Buffer.from(await audioRes.arrayBuffer());
      res.setHeader(
        "Content-Type",
        audioRes.headers.get("content-type") || "audio/wav"
      );
      res.send(audioBuffer);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "IjwiLab TTS request failed.";
      res.status(502).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on("upgrade", (request, socket, head) => {
    const reqUrl = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
    const pathname = reqUrl.pathname.replace(/\/+$/, "") || "/";
    if (pathname === "/live") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } else if (isProduction) {
      socket.destroy();
    }
  });

  wss.on("connection", (clientWs) => {
    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isClosing = false;
    let isAlive = true;
    let currentMode: AppMode = "copilot";
    let currentLanguage: LanguageCode = "rw";
    let currentMission: MissionId = "live";
    let currentProactivity: ProactivityLevel = "helpful";
    let currentSimpleLanguage = false;
    let sessionStarting = false;
    const pendingMessages: ClientLiveMessage[] = [];

    clientWs.on("pong", () => {
      isAlive = true;
    });

    const heartbeatTimer = setInterval(() => {
      if (clientWs.readyState !== WebSocket.OPEN) return;
      if (!isAlive) {
        clientWs.terminate();
        return;
      }
      isAlive = false;
      clientWs.ping();
    }, 20000);

    const ALLOWED_VOICES = new Set<GeminiVoiceName>([
      "Orus",
      "Charon",
      "Puck",
      "Kore",
      "Aoede",
      "Zephyr",
    ]);

    const connectGeminiLive = async (
      mode: AppMode,
      language: LanguageCode,
      mission: MissionId = "live",
      voiceName: GeminiVoiceName = "Orus",
      proactivity: ProactivityLevel = "helpful",
      simpleLanguage = false
    ) => {
      if (session || sessionStarting || isClosing) return;
      sessionStarting = true;
      currentMode = mode;
      currentLanguage = language;
      currentMission = mission;
      currentProactivity = proactivity;
      currentSimpleLanguage = simpleLanguage;
      const safeVoice: GeminiVoiceName = ALLOWED_VOICES.has(voiceName)
        ? voiceName
        : "Orus";

      if (!process.env.GEMINI_API_KEY) {
        sendJson(clientWs, {
          type: "error",
          message: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.",
        });
        sessionStarting = false;
        return;
      }

      sendJson(clientWs, { type: "status", status: "connecting" });

      try {
        const connectedSession = await liveAi.live.connect({
          model: "gemini-4-live",
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: safeVoice,
                },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            tools: [
              {
                functionDeclarations: [
                  updateCopilotChecklistTool,
                  updateBlackboardLessonTool,
                  presentQuizQuestionTool,
                ],
              },
            ],
            systemInstruction: buildSystemInstruction(
              mode,
              language,
              mission,
              proactivity,
              simpleLanguage
            ),
          },
          callbacks: {
            onopen: () => {
              sendJson(clientWs, { type: "ready" });
              sendJson(clientWs, { type: "status", status: "listening" });
            },
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;

              if (content?.inputTranscription?.text) {
                sendJson(clientWs, {
                  type: "inputTranscript",
                  text: content.inputTranscription.text,
                });
              }

              if (content?.outputTranscription?.text) {
                sendJson(clientWs, {
                  type: "outputTranscript",
                  text: content.outputTranscription.text,
                });
              }

              if (content?.interrupted) {
                sendJson(clientWs, { type: "interrupted" });
              }

              if (content?.modelTurn?.parts) {
                let hasAudio = false;
                for (const part of content.modelTurn.parts) {
                  if (part.inlineData?.data) {
                    hasAudio = true;
                    sendJson(clientWs, {
                      type: "audio",
                      data: part.inlineData.data,
                    });
                  }
                }
                if (hasAudio) {
                  sendJson(clientWs, { type: "status", status: "explaining" });
                }
              }

              if (content?.turnComplete) {
                sendJson(clientWs, { type: "turnComplete" });
                sendJson(clientWs, { type: "status", status: "listening" });
              }

              if (message.toolCall?.functionCalls?.length) {
                const responses = [];
                for (const call of message.toolCall.functionCalls) {
                  const args = (call.args || {}) as Record<string, unknown>;
                  if (call.name === "update_copilot_checklist") {
                    sendJson(clientWs, {
                      type: "copilotUpdate",
                      payload: args as unknown as CopilotState,
                    });
                  } else if (call.name === "update_blackboard_lesson") {
                    sendJson(clientWs, {
                      type: "blackboardLesson",
                      payload: args as unknown as BlackboardLesson,
                    });
                  } else if (call.name === "present_quiz_question") {
                    sendJson(clientWs, {
                      type: "blackboardQuiz",
                      payload: args as unknown as BlackboardQuiz,
                    });
                  }
                  responses.push({
                    id: call.id,
                    name: call.name,
                    response: { ok: true, renderedOnWorkspace: true },
                  });
                }
                try {
                  connectedSession.sendToolResponse({ functionResponses: responses });
                } catch (toolErr) {
                  console.error("Failed to send tool response:", toolErr);
                }
              }
            },
            onerror: (errEvent) => {
              console.error("Gemini Live error:", errEvent);
              sendJson(clientWs, {
                type: "error",
                message: formatGeminiError(errEvent),
              });
            },
            onclose: () => {
              if (!isClosing) {
                sendJson(clientWs, { type: "status", status: "ready" });
              }
            },
          },
        });

        session = connectedSession;
        sessionStarting = false;

        while (pendingMessages.length > 0) {
          const queued = pendingMessages.shift();
          if (queued) handleClientMessage(queued);
        }
      } catch (err) {
        sessionStarting = false;
        console.error("Failed to connect Gemini Live:", err);
        sendJson(clientWs, {
          type: "error",
          message: formatGeminiError(err),
        });
      }
    };

    const handleClientMessage = (msg: ClientLiveMessage) => {
      if (msg.type === "init") {
        void connectGeminiLive(
          msg.mode,
          msg.language,
          msg.mission ?? "live",
          msg.voiceName ?? "Orus",
          msg.proactivity ?? "helpful",
          Boolean(msg.simpleLanguage)
        );
        return;
      }

      if (!session) {
        if (sessionStarting) {
          pendingMessages.push(msg);
        }
        return;
      }

      try {
        if (msg.type === "audio") {
          session.sendRealtimeInput({
            audio: { data: msg.data, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (msg.type === "video") {
          sendJson(clientWs, { type: "status", status: "reading" });
          session.sendRealtimeInput({
            video: { data: msg.data, mimeType: "image/jpeg" },
          });
        } else if (msg.type === "text") {
          session.sendClientContent({
            turns: [{ role: "user", parts: [{ text: msg.text }] }],
            turnComplete: true,
          });
        } else if (msg.type === "context") {
          const nextMission = msg.mission ?? currentMission;
          const nextProactivity = msg.proactivity ?? currentProactivity;
          const nextSimple =
            typeof msg.simpleLanguage === "boolean"
              ? msg.simpleLanguage
              : currentSimpleLanguage;
          if (
            msg.mode !== currentMode ||
            msg.language !== currentLanguage ||
            nextMission !== currentMission ||
            nextProactivity !== currentProactivity ||
            nextSimple !== currentSimpleLanguage
          ) {
            currentMode = msg.mode;
            currentLanguage = msg.language;
            currentMission = nextMission;
            currentProactivity = nextProactivity;
            currentSimpleLanguage = nextSimple;
            session.sendContextUpdate({
              systemInstruction: buildSystemInstruction(
                currentMode,
                currentLanguage,
                currentMission,
                currentProactivity,
                currentSimpleLanguage
              ),
            });
          }
        }
      } catch (err) {
        console.error("Error forwarding to Gemini Live session:", err);
      }
    };

    clientWs.on("message", (raw) => {
      try {
        const parsed = JSON.parse(raw.toString()) as ClientLiveMessage;
        handleClientMessage(parsed);
      } catch (err) {
        console.error("Invalid WebSocket message from client:", err);
      }
    });

    clientWs.on("close", () => {
      isClosing = true;
      clearInterval(heartbeatTimer);
      if (session) {
        try {
          session.close();
        } catch {
          // ignore close errors
        }
        session = null;
      }
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`FrontDesk Rwanda server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});
