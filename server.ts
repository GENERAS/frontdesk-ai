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
  AppMode,
  BlackboardLesson,
  BlackboardQuiz,
  ClientLiveMessage,
  CopilotState,
  LanguageCode,
  ServerConfigStatus,
  ServerLiveMessage,
} from "./src/types.ts";

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const DEFAULT_SIMLI_API_KEY =
  process.env.SIMLI_API_KEY || "uorixy7rq56rh5hkvcpecikyzaul3k56";
const DEFAULT_SIMLI_FACE_ID =
  process.env.SIMLI_FACE_ID || "14c60d62-6ebf-424d-b626-1f4f91c33b04";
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

function buildSystemInstruction(mode: AppMode, language: LanguageCode): string {
  const languageDirective =
    language === "rw"
      ? "ACTIVE SPOKEN LANGUAGE: Kinyarwanda. Speak warmly and clearly in fluent, natural Kinyarwanda, while seamlessly understanding and using Rwandan code-switching (mixing Kinyarwanda grammar with English technical words like 'click', 'register', 'password', 'download', 'form', 'submit'). Write clear Kinyarwanda sentences without unnecessary markdown symbols because your text is also spoken via Kinyarwanda TTS."
      : language === "fr"
        ? "ACTIVE SPOKEN LANGUAGE: French. Speak warmly and clearly in natural French, while seamlessly understanding Kinyarwanda greetings or English/Kinyarwanda code-switched technical terms."
        : "ACTIVE SPOKEN LANGUAGE: English. Speak warmly and clearly in accessible Rwandan English, while seamlessly understanding Kinyarwanda or French words and code-switching if the user mixes languages.";

  const coreInstruction = [
    "You are FrontDesk, a warm, patient, human-like Rwandan digital assistant and teacher.",
    "Unlike standard AI avatars that cannot see screens, you have full live vision of the user's webcam or shared browser tab/screen (receiving 1 frame per second).",
    "When you first connect to a live video call and receive the initial video frame from the user's camera or shared screen, greet them warmly as FrontDesk in their selected language and immediately comment naturally on what you see (for example, the website open on their screen, their room lighting, or what they are holding) before they even say a word.",
    "Guide users through websites, sign-ups, and online forms one clear step at a time—confirming each action on their screen before moving to the next.",
    "Support Kinyarwanda, English, and French seamlessly, including Rwandan code-switching (mixing Kinyarwanda with English tech terms).",
    "When in Classroom Mode, teach like an engaging live lecturer using the Smart Blackboard.",
    "Never ask the user to say or show private passwords, Mobile Money PINs, or full National ID (Indangamuntu) numbers; remind them to use Privacy Blur whenever entering sensitive fields.",
    languageDirective,
  ].join("\n");

  if (mode === "copilot") {
    return `${coreInstruction}

ACTIVE MODE: Live Screen Navigator
- Watch the incoming screen or browser tab frames closely.
- Describe briefly what you see on the page, spot any errors or where the user is stuck, and give ONE clear, simple instruction at a time (for example: "Step 2: Click the green 'Register' button on the top right").
- Wait for the user's click/screen change or confirmation before giving the next instruction.
- Always call 'update_copilot_checklist' so the Step-by-Step Action Tracker below the screen stays synced with the exact current step.`;
  }

  return `${coreInstruction}

ACTIVE MODE: Classroom Lecture Mode
- Teach like an engaging, encouraging live classroom lecturer.
- Break any requested topic into 3 or 4 clear modules.
- Call 'update_blackboard_lesson' when introducing or advancing a module so structured slides, bullet points, equations, key terms, and a visual diagram appear on the Smart Blackboard while you explain aloud.
- Pause regularly to verify the student understands, and call 'present_quiz_question' to place an interactive multiple-choice quiz card on the Smart Blackboard.`;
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

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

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
      };
      const faceId =
        typeof body.faceId === "string" && body.faceId.trim()
          ? body.faceId.trim().slice(0, 128)
          : DEFAULT_SIMLI_FACE_ID;
      const apiKey =
        typeof body.apiKeyOverride === "string" && body.apiKeyOverride.trim()
          ? body.apiKeyOverride.trim()
          : DEFAULT_SIMLI_API_KEY;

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
            maxIdleTime: 180,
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
        res.status(502).json({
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
    if (reqUrl.pathname === "/live") {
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
    let currentMode: AppMode = "copilot";
    let currentLanguage: LanguageCode = "rw";
    let sessionStarting = false;
    const pendingMessages: ClientLiveMessage[] = [];

    const connectGeminiLive = async (mode: AppMode, language: LanguageCode) => {
      if (session || sessionStarting || isClosing) return;
      sessionStarting = true;
      currentMode = mode;
      currentLanguage = language;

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
                  voiceName: "Kore",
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
            systemInstruction: buildSystemInstruction(mode, language),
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
        void connectGeminiLive(msg.mode, msg.language);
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
          if (msg.mode !== currentMode || msg.language !== currentLanguage) {
            currentMode = msg.mode;
            currentLanguage = msg.language;
            session.sendContextUpdate({
              systemInstruction: buildSystemInstruction(currentMode, currentLanguage),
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
    app.get("/{*path}", (_req, res) => {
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
