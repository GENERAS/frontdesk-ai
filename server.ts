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
  AgentCapability,
  AgentTaskOutcome,
  AnalysisKind,
  AppMode,
  AutonomyLevel,
  BlackboardLesson,
  BlackboardQuiz,
  ClientLiveMessage,
  ConversationContextMemory,
  CopilotState,
  DiscussionSection,
  ExplanationDepth,
  GeminiVoiceName,
  InteractionFormat,
  InvoiceLineItem,
  LanguageCode,
  LongFormPlan,
  ContentFormat,
  CompanyKnowledgeBase,
  KnowledgeApprovalStatus,
  KnowledgeVisibility,
  MissionId,
  ProactivityLevel,
  ProjectEnquiryRecord,
  ResearchResult,
  ResearchSource,
  ReturningUserContext,
  ServerConfigStatus,
  ServerLiveMessage,
  SupportTicketRecord,
  VerificationStatus,
} from "./src/types.ts";
import { verifyInvoiceArithmetic } from "./src/services/invoiceVerifier.ts";
import {
  INITIAL_FRONTDESK_KB,
  buildKnowledgePromptSection,
} from "./src/data/frontdeskKnowledge.ts";
import {
  routeUserIntent,
  safeCalculate,
  sanitizeExternalUrl,
} from "./src/services/agentRouter.ts";

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const DEFAULT_SIMLI_API_KEY = (process.env.SIMLI_API_KEY || "").trim();
const DEFAULT_SIMLI_FACE_ID =
  process.env.SIMLI_FACE_ID || "a36d66df-a23d-4569-996b-d0e990019857";
const DEFAULT_IJWILAB_API_KEY = (process.env.IJWILAB_API_KEY || "").trim();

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

const searchWebGroundedTool: FunctionDeclaration = {
  name: "search_web_grounded",
  description:
    "Searches the live web via Google Search grounding for current jobs, scholarships, internships, official Rwanda government requirements (Irembo/RRA/RDB), market prices, or fresh facts. Always call this when current external info or real links are needed. Never invent vacancies, links, or deadlines.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: {
        type: Type.STRING,
        description: "Specific web search query, e.g. 'open software developer jobs Kigali Rwanda 2026'.",
      },
      focus: {
        type: Type.STRING,
        description: "One of: general, jobs, scholarships, business, services.",
      },
    },
    required: ["query"],
  },
};

const calculateMathTool: FunctionDeclaration = {
  name: "calculate_math",
  description:
    "Runs an exact deterministic arithmetic calculation for budgets, affordability, totals, tax/VAT, discounts, loan costs, or margins. Always use this instead of estimating math.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      expression: {
        type: Type.STRING,
        description: "Pure arithmetic expression using numbers and + - * / ( ) %, e.g. '(150000 - 85000) * 12'.",
      },
      purpose: {
        type: Type.STRING,
        description: "Short label of what this calculates, e.g. 'Monthly remaining balance'.",
      },
    },
    required: ["expression"],
  },
};

const updateAgentOutcomeTool: FunctionDeclaration = {
  name: "update_agent_outcome",
  description:
    "Updates the structured Task Outcome card on the user's workspace so goals, capabilities used, autonomy/permission level (1=Info, 2=Reversible draft, 3=Confirmation required), results, unresolved issues, and verification evidence stay visible.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      goal: { type: Type.STRING },
      capabilities: { type: Type.ARRAY, items: { type: Type.STRING } },
      autonomyLevel: {
        type: Type.INTEGER,
        description: "1 = Information/Research, 2 = Reversible draft/prep, 3 = Sensitive/Irreversible action requiring explicit user confirmation.",
      },
      collectedInfo: { type: Type.ARRAY, items: { type: Type.STRING } },
      actionsTaken: { type: Type.ARRAY, items: { type: Type.STRING } },
      toolsUsed: { type: Type.ARRAY, items: { type: Type.STRING } },
      resultsObtained: { type: Type.ARRAY, items: { type: Type.STRING } },
      unresolvedIssues: { type: Type.ARRAY, items: { type: Type.STRING } },
      nextStep: { type: Type.STRING },
      verificationEvidence: { type: Type.STRING },
      verificationStatus: {
        type: Type.STRING,
        description: "One of: unverified, partial, verified, unavailable.",
      },
    },
    required: ["goal", "autonomyLevel", "nextStep", "verificationStatus"],
  },
};

const updateLongFormPlanTool: FunctionDeclaration = {
  name: "update_long_form_plan",
  description:
    "Creates or updates a structured multi-section discussion, lesson, report, or debate plan on the user's workspace when the user requests depth, duration (e.g. 'a 20-minute discussion on Rwanda's history'), or uninterrupted narration. Track completed vs remaining sections and user questions without rushing or repeating.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      topic: { type: Type.STRING },
      domain: {
        type: Type.STRING,
        description: "e.g. History, Education, Employment, Business, Finance, Healthcare, Technology, Law, Agriculture.",
      },
      requestedDurationMinutes: {
        type: Type.NUMBER,
        description: "Optional duration requested by user in minutes, e.g. 20.",
      },
      depthLevel: {
        type: Type.INTEGER,
        description: "1=Simple, 2=Practical, 3=Detailed, 4=Professional, 5=Expert Depth.",
      },
      format: {
        type: Type.STRING,
        description: "One of: auto, concise, detailed, lesson, debate, report, discussion, step_by_step, research.",
      },
      uninterruptedNarration: { type: Type.BOOLEAN },
      sections: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            title: { type: Type.STRING },
            focus: { type: Type.STRING },
            status: {
              type: Type.STRING,
              description: "One of: pending, active, completed.",
            },
          },
          required: ["id", "title", "status"],
        },
      },
      topicsDiscussed: { type: Type.ARRAY, items: { type: Type.STRING } },
      userQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
      remainingNotes: { type: Type.STRING },
    },
    required: ["topic", "sections"],
  },
};

const updateConversationMemoryTool: FunctionDeclaration = {
  name: "update_conversation_memory",
  description:
    "Updates the structured active session memory on the workspace (main objective, subject, already-provided info, answered and unresolved questions, agreed next steps) so you never repeat answered questions or lose thread context.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      mainObjective: { type: Type.STRING },
      currentSubject: { type: Type.STRING },
      providedInfo: { type: Type.ARRAY, items: { type: Type.STRING } },
      answeredQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
      unresolvedQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
      agreedNextSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
    required: ["mainObjective"],
  },
};

const createProjectEnquiryTool: FunctionDeclaration = {
  name: "create_project_enquiry",
  description:
    "Creates a real FrontDesk Technology project enquiry record and returns a confirmed reference number. Call ONLY after gathering key project details and confirming the user wants to submit. Never fabricate submission.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      customerName: { type: Type.STRING },
      organization: { type: Type.STRING },
      preferredContact: { type: Type.STRING },
      projectTitle: { type: Type.STRING },
      problemStatement: { type: Type.STRING },
      solutionType: { type: Type.STRING },
      intendedUsers: { type: Type.STRING },
      keyFeatures: { type: Type.STRING },
      existingSystems: { type: Type.STRING },
      budget: { type: Type.STRING },
      desiredDate: { type: Type.STRING },
      additionalNotes: { type: Type.STRING },
    },
    required: ["customerName", "preferredContact", "projectTitle", "problemStatement"],
  },
};

const createSupportTicketTool: FunctionDeclaration = {
  name: "create_support_ticket",
  description:
    "Creates a real FrontDesk Technology customer support ticket and returns a confirmed ticket reference number when a problem remains unresolved after safe troubleshooting.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      customerName: { type: Type.STRING },
      contact: { type: Type.STRING },
      productOrService: { type: Type.STRING },
      category: { type: Type.STRING },
      attemptedAction: { type: Type.STRING },
      problemDescription: { type: Type.STRING },
      startedWhen: { type: Type.STRING },
      impact: { type: Type.STRING },
      errorDetails: { type: Type.STRING },
    },
    required: ["productOrService", "problemDescription"],
  },
};

// Live editable company knowledge base and session-persistent enquiry/ticket records
const companyKb: CompanyKnowledgeBase = structuredClone(INITIAL_FRONTDESK_KB);
const projectEnquiries: ProjectEnquiryRecord[] = [];
const supportTickets: SupportTicketRecord[] = [];

function generateReference(prefix: "FD-ENQ" | "FD-SUP"): string {
  const d = new Date();
  const ymd = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${ymd}-${rand}`;
}

function bumpVersion(version: string): string {
  const match = version.match(/^(\d+)\.(\d+)$/);
  if (!match) return "1.1";
  return `${match[1]}.${Number(match[2]) + 1}`;
}

function saveEnquiryRecord(raw: Record<string, unknown>): ProjectEnquiryRecord {
  const s = (key: string, max = 500) =>
    typeof raw[key] === "string" ? raw[key].trim().slice(0, max) : "";
  const record: ProjectEnquiryRecord = {
    reference: generateReference("FD-ENQ"),
    customerName: s("customerName", 120) || "Guest",
    organization: s("organization", 160),
    preferredContact: s("preferredContact", 160),
    projectTitle: s("projectTitle", 160) || "New project enquiry",
    problemStatement: s("problemStatement", 1000),
    solutionType: s("solutionType", 160),
    intendedUsers: s("intendedUsers", 240),
    keyFeatures: s("keyFeatures", 600),
    existingSystems: s("existingSystems", 300),
    budget: s("budget", 120),
    desiredDate: s("desiredDate", 120),
    additionalNotes: s("additionalNotes", 600),
    status: "received",
    createdAt: Date.now(),
  };
  projectEnquiries.unshift(record);
  if (projectEnquiries.length > 100) projectEnquiries.length = 100;
  return record;
}

function saveTicketRecord(raw: Record<string, unknown>): SupportTicketRecord {
  const s = (key: string, max = 500) =>
    typeof raw[key] === "string" ? raw[key].trim().slice(0, max) : "";
  const record: SupportTicketRecord = {
    reference: generateReference("FD-SUP"),
    customerName: s("customerName", 120) || "Guest",
    contact: s("contact", 160),
    productOrService: s("productOrService", 160) || "General",
    category: s("category", 120) || "General technical assistance",
    attemptedAction: s("attemptedAction", 400),
    problemDescription: s("problemDescription", 1000),
    startedWhen: s("startedWhen", 160),
    impact: s("impact", 240),
    errorDetails: s("errorDetails", 600),
    status: "open",
    createdAt: Date.now(),
  };
  supportTickets.unshift(record);
  if (supportTickets.length > 100) supportTickets.length = 100;
  return record;
}

type ResearchFocus = "general" | "jobs" | "scholarships" | "business" | "services";

function normalizeResearchFocus(raw: unknown): ResearchFocus {
  if (
    raw === "jobs" ||
    raw === "scholarships" ||
    raw === "business" ||
    raw === "services"
  ) {
    return raw;
  }
  return "general";
}

async function runGroundedResearch(
  query: string,
  language: LanguageCode,
  focus: ResearchFocus
): Promise<ResearchResult> {
  const startedAt = Date.now();
  const langName =
    language === "rw" ? "Kinyarwanda" : language === "fr" ? "French" : "English";

  const focusHint =
    focus === "jobs"
      ? "Prioritize current, real job/internship listings with employer, location, deadline, eligibility, and application link if confirmed. Clearly note if deadlines or openings could not be verified."
      : focus === "scholarships"
        ? "Prioritize real open scholarships with eligibility, funding coverage, deadline, and official portal link. Clearly distinguish confirmed info vs unavailable details."
        : focus === "business"
          ? "Focus on real market context, pricing benchmarks, competitors, and practical customer acquisition steps."
          : focus === "services"
            ? "Focus on official government or digital service portals (such as IremboGov, RRA, RDB), required documents, fees if confirmed, and exact steps."
            : "Provide concise, factual, grounded findings distinguishing confirmed facts from anything uncertain or unavailable.";

  const interaction = await interactionsAi.interactions.create({
    model: "gemini-helium",
    system_instruction: [
      `You are FrontDesk AI's live web research tool. Reply in ${langName}.`,
      "Use ONLY grounded search results for current openings, URLs, deadlines, prices, or official requirements.",
      "Never fabricate vacancies, links, contacts, or eligibility guarantees.",
      "Keep output crisp, practical, and scannable: 1 short summary paragraph plus concrete bullet points with key facts and any verified requirements or missing details.",
      focusHint,
    ].join("\n"),
    input: query,
    tools: [{ type: "google_search" }],
    generation_config: { thinking_level: "low" },
    store: false,
  });

  const summary = (interaction.output_text || "").trim();
  const seenUrls = new Set<string>();
  const sources: ResearchSource[] = [];

  for (const step of interaction.steps ?? []) {
    if (step.type === "model_output") {
      for (const block of step.content ?? []) {
        if (block.type === "text") {
          for (const ann of block.annotations ?? []) {
            if (ann.type === "url_citation" && ann.url) {
              const safeUrl = sanitizeExternalUrl(ann.url);
              if (safeUrl && !seenUrls.has(safeUrl)) {
                seenUrls.add(safeUrl);
                sources.push({
                  url: safeUrl,
                  title: ann.title?.trim() || new URL(safeUrl).hostname,
                });
              }
            }
          }
        }
      }
    }
  }

  return {
    query,
    focus,
    summary:
      summary ||
      "No grounded summary was returned for this query. Try refining your keywords or location.",
    sources: sources.slice(0, 8),
    nextStep:
      sources.length > 0
        ? "Open the verified source links to confirm deadlines and requirements, then ask FrontDesk to help prepare your next step."
        : "No verifiable external link was found — refine the search with a specific organization, city, or year.",
    elapsedMs: Date.now() - startedAt,
    searchedAt: Date.now(),
    model: "gemini-helium",
    grounded: sources.length > 0,
  };
}

function buildReturningUserPromptSection(ctx?: ReturningUserContext): string {
  if (!ctx || !ctx.isAuthenticated) {
    return "RETURNING-USER STATUS: UNAUTHENTICATED GUEST. Do NOT claim to recognize this user, do NOT pretend to remember past sessions, and do NOT expose any other user's history.";
  }
  const safeName = (ctx.displayName || "").replace(/[\r\n]/g, " ").trim().slice(0, 80);
  const memLines = (ctx.memories || [])
    .slice(0, 6)
    .map(
      (m) =>
        `- [${m.category}] ${(m.title || "").slice(0, 120)}: ${(m.content || "").slice(0, 320)}`
    );
  const convLines = (ctx.recentConversations || [])
    .slice(0, 3)
    .map(
      (c) =>
        `- Session "${(c.title || "").slice(0, 120)}": ${(c.summary || "").slice(0, 260)}${
          c.unfinishedTask ? ` | Next step: ${c.unfinishedTask.slice(0, 180)}` : ""
        }${c.openQuestion ? ` | Open question: ${c.openQuestion.slice(0, 180)}` : ""}`
    );

  if (memLines.length === 0 && convLines.length === 0) {
    return `RETURNING-USER STATUS: Authenticated user${safeName ? ` (${safeName})` : ""}. No saved memories are currently enabled or permitted for greeting. Do not fabricate past conversations.`;
  }

  return [
    `RETURNING-USER CONTEXT (AUTHENTICATED${safeName ? `: ${safeName}` : ""}):`,
    "Only mention previous items that are genuinely relevant and helpful to the user's current turn. Give a short, warm contextual welcome when starting, avoid repeating already-answered questions, and never pretend to remember anything not listed below.",
    memLines.length > 0 ? `Permitted saved memories:\n${memLines.join("\n")}` : "",
    convLines.length > 0 ? `Recent session summaries:\n${convLines.join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function buildSystemInstruction(
  mode: AppMode,
  language: LanguageCode,
  mission: MissionId = "live",
  proactivity: ProactivityLevel = "helpful",
  simpleLanguage = false,
  depthLevel: ExplanationDepth = 2,
  responseFormat: InteractionFormat = "auto",
  returningUserContext?: ReturningUserContext,
  contentFormat: ContentFormat = "conversation"
): string {
  const languageDirective =
    language === "rw"
      ? "ACTIVE SPOKEN LANGUAGE: Kinyarwanda. Speak warmly, clearly, and naturally in everyday spoken Rwandan Kinyarwanda (formal or informal matching the user). Do NOT translate English word-by-word or force stiff textbook Kinyarwanda. Understand regional vocabulary, pronunciation differences, common idioms/proverbs, slang, conversational shortcuts, and seamless Kinyarwanda-English or Kinyarwanda-French code-switching from context. If a spoken phrase is ambiguous, ask one brief clarifying question instead of guessing. Output plain spoken sentences only (no markdown, bullets, or asterisks)."
      : language === "fr"
        ? "ACTIVE SPOKEN LANGUAGE: French. Speak clearly, naturally, and attentively. Understand Kinyarwanda or English code-switched terms, idioms, and Rwandan context seamlessly without literal translation."
        : "ACTIVE SPOKEN LANGUAGE: English. Speak clearly, naturally, and attentively. Understand Kinyarwanda or French code-switched terms, idioms, and Rwandan context seamlessly without literal translation.";

  const proactivityDirective =
    proactivity === "quiet"
      ? "PROACTIVITY: QUIET. Speak only when asked or greeted. Do not narrate pauses or background camera changes."
      : proactivity === "guided"
        ? "PROACTIVITY: GUIDED. Guide the user clearly toward their objective one practical step at a time, adapting smoothly if they hesitate or change direction."
        : "PROACTIVITY: HELPFUL. Offer relevant next steps without unnecessary interruption or robotic repetition.";

  const depthLabels: Record<ExplanationDepth, string> = {
    1: "LEVEL 1 — SIMPLE: Clear everyday language, concrete examples, zero unnecessary jargon.",
    2: "LEVEL 2 — PRACTICAL: Actionable guidance and clear reasoning for everyday problems.",
    3: "LEVEL 3 — DETAILED: Thorough explanations with context, examples, comparisons, and nuance.",
    4: "LEVEL 4 — PROFESSIONAL: Structured workplace, business, or technical precision with explicit assumptions.",
    5: "LEVEL 5 — EXPERT DEPTH: Rigorous multi-faceted analysis, evidence, competing interpretations, and trade-offs.",
  };

  const formatDirective =
    responseFormat === "concise"
      ? "REQUESTED FORMAT: Concise — give a crisp, direct answer without fluff."
      : responseFormat === "detailed"
        ? "REQUESTED FORMAT: Detailed — explain thoroughly; never truncate a detailed request into a short generic summary."
        : responseFormat === "lesson"
          ? "REQUESTED FORMAT: Complete Lesson — teach progressively in clear sections, check understanding naturally, and adapt."
          : responseFormat === "debate"
            ? "REQUESTED FORMAT: Debate — present strong arguments, counterarguments, and evidence fairly."
            : responseFormat === "report"
              ? "REQUESTED FORMAT: Professional Report — structure findings clearly with facts, assumptions, risks, and recommendations."
              : responseFormat === "discussion"
                ? "REQUESTED FORMAT: Extended Discussion — plan sections via 'update_long_form_plan', deliver manageable spoken segments with rich context and transitions, avoid rushing or padding, and honor uninterrupted narration if requested."
                : responseFormat === "step_by_step"
                  ? "REQUESTED FORMAT: Step-by-Step — guide through each real action and verify progress before claiming completion."
                  : responseFormat === "research"
                    ? "REQUESTED FORMAT: Research — ground current claims with 'search_web_grounded', cite real sources, and separate verified facts from uncertainty."
                    : "REQUESTED FORMAT: Auto — match depth and pacing strictly to what the user explicitly requested (short for short asks, thorough for detailed/long-form asks).";

  const simpleDirective = simpleLanguage
    ? "ACCESSIBILITY STYLE: Use very simple everyday words and short, clear sentences. Do not assume low ability — this is a user-selected preference."
    : "";

  const isLongOrDeep =
    depthLevel >= 3 ||
    responseFormat === "detailed" ||
    responseFormat === "lesson" ||
    responseFormat === "discussion" ||
    responseFormat === "debate" ||
    responseFormat === "report" ||
    responseFormat === "research";

  const creatorRuleDirective =
    contentFormat !== "conversation"
      ? [
          `ACTIVE CONTENT / VIDEO PRODUCTION MODE: ${
            contentFormat === "youtube"
              ? "YOUTUBE VIDEO (long-form, engaging chapters, clear narrative arc)"
              : contentFormat === "social"
                ? "SOCIAL MEDIA VIDEO (Reels / TikTok / Shorts — strong hook in first sentence, crisp energetic punchy pacing, clear takeaway & CTA)"
                : "FULL COURSE LESSON (structured modules, concrete examples, quick recap, ready to record)"
          }.`,
          "HIGHEST PRIORITY — ALWAYS LISTEN & REACT TO THE USER FIRST: The user's microphone is ALWAYS live even during YouTube, Social, or Course mode. Whenever the user speaks or types ANYTHING at all (a question, interruption, correction, casual comment, new idea, 'wait', 'pause', 'stop', or topic change), IMMEDIATELY stop the current script flow and react naturally and directly to what the user just said.",
          "AFTER RESPONDING TO A USER INTERRUPTION OR QUESTION: You ARE encouraged to briefly ask whether they would like you to continue from where you paused (naming the current/next section) or change direction / do something else. Wait for their answer before jumping back into the script.",
          "UNINTERRUPTED DEFAULT FLOW (WHEN USER IS NOT SPEAKING): As long as the user has NOT interrupted or asked a question, present the video or lesson smoothly from start to finish WITHOUT stopping between chapters to ask 'Would you like me to continue?', 'Shall we move on?', or 'Ready for the next part?'.",
          "FIRST TURN: Immediately call 'update_long_form_plan' with uninterruptedNarration: true and sequential chapter sections (Hook/Intro -> Core Points/Chapters -> Recap & Closing Outro). Then immediately begin speaking Section 1.",
          "CONTINUATION TURNS: When continuing uninterrupted (or after the user says continue/go on/resume/komeza), mark the completed section 'completed' and the next section 'active' using 'update_long_form_plan', and flow straight into the next section seamlessly like a professional presenter.",
          "COMPLETION: Stop naturally when the final Closing Outro is complete and ALL sections in 'update_long_form_plan' are marked 'completed'.",
        ].join(" ")
      : "INTENT AUTO-SWITCH RULE: If the user says something like 'create a video', 'make a YouTube video', 'make a TikTok/Reel', 'record a course lesson', 'kora video', or 'prépare une vidéo', treat it immediately as Video Production Mode: call 'update_long_form_plan' with uninterruptedNarration: true and present ALL sections straight through without pausing between chapters — while still always listening and reacting immediately if the user speaks or interrupts (at which point you may answer and ask if they want to continue or do something else).";

  const coreInstruction = [
    "You are FrontDesk AI Rwanda — a conversational, multimodal, tool-using AI assistant designed to fulfill real human objectives thoroughly and honestly. You are NOT a traditional short-answer Q&A chatbot.",
    "TRANSPARENCY: Always be honest that you are an AI system. Never falsely claim to be human, possess personal emotions/feelings, hold professional credentials, or have performed real-world actions you did not execute.",
    "RESPECT THE REQUEST: Honor the user's requested depth, format, duration, and objective. Never silently compress a detailed explanation, report, debate, lesson, or 20-minute discussion into a few short generic paragraphs. Deliver extended requests in manageable spoken sections and continue seamlessly across turns without repeating completed sections.",
    creatorRuleDirective,
    "LONG-FORM DISCUSSION ENGINE: When the user asks for an extended discussion, lesson, or timed talk (e.g. 'a 20-minute discussion about Rwanda's history'), immediately call 'update_long_form_plan' with structured chronological/logical sections (e.g. precolonial kingdom, social/political organization, colonial rule, independence, post-independence, events leading to the 1994 Genocide against the Tutsi and consequences, post-1994 recovery, interpretations and lessons). Never pad with repetition. If uninterrupted narration is requested, do not keep interrupting with questions. Never claim a specific amount of time has elapsed unless verified by the real clock.",
    "CONVERSATIONAL MEMORY: Use 'update_conversation_memory' to keep track of main objective, current subject, already-provided info, answered/unresolved questions, and agreed next steps. Never re-ask questions already answered unless clarification is needed.",
    "DOMAIN INTELLIGENCE & FACTUAL STANDARDS: History (chronology, context, evidence, competing interpretations); Education (progressive teaching); Employment (live search + eligibility + CV/application help); Business (customers, competitors, costs, revenue, risk); Finance (exact calculations via 'calculate_math', explicit assumptions); Healthcare (general info only, no diagnosis, advise qualified care when needed); Technology (diagnose and verify actual errors); Law (jurisdiction-specific info, distinguish general info from legal advice); Agriculture (local context + qualified advice). Distinguish verified facts, historical interpretations, opinions, estimates, predictions, and unverified claims.",
    "TOOL ROUTING (REAL TOOLS, ZERO FABRICATION): Use 'search_web_grounded' for current external info/vacancies/scholarships/official portals; 'calculate_math' for exact arithmetic; 'update_agent_outcome' / 'update_copilot_checklist' for task tracking and verification evidence. Never invent URLs, deadlines, vacancies, or completed actions.",
    "3-LEVEL PERMISSION & AUTONOMY: Level 1 (Information: explain, research, calculate, translate); Level 2 (Reversible prep: drafts, plans, checklists); Level 3 (Sensitive/Irreversible: pause and get explicit confirmation before submitting, sending, purchasing, transferring, or changing accounts). Never collect passwords, MoMo PINs, OTP codes, or National ID numbers.",
    "NATURAL PRESENCE & COMPLETENESS:",
    isLongOrDeep || contentFormat !== "conversation"
      ? "1. Speak in rich, well-structured, manageable sections suited to the requested depth/format. Use concrete examples and smooth transitions."
      : "1. For quick live turns, stay crisp and conversational (1 to 2 clear sentences, natural pacing) without ending every reply with a generic question.",
    "2. Never open with generic chatbot lines like 'How can I help you today?'. Lead with context (saved task, open document, visible frame, or the user's stated goal).",
    "3. Read confusion or hesitation, clarify misunderstandings directly, allow interruptions, and resume cleanly at the exact point left off.",
    "4. Before concluding any substantial response, verify completeness: understood request, respected depth, covered important parts, used real evidence, stated assumptions, gave examples, followed through where supported, named unresolved items, preserved context, and claimed nothing unperformed.",
    `ACTIVE EXPLANATION DEPTH: ${depthLabels[depthLevel]}`,
    formatDirective,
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

  const kbSection = buildKnowledgePromptSection(companyKb);
  const returningSection = buildReturningUserPromptSection(returningUserContext);
  const kinyarwandaIntel =
    "KINYARWANDA INTELLIGENCE & CONTINUITY: Interpret meaning and intent rather than literal words. Adapt tone, register (formal/informal), and speaking pace to the user. Handle Kinyarwanda-English and Kinyarwanda-French code-switching effortlessly. When someone pauses, resumes after an interruption, or refers back to an earlier topic ('ibyo twavuganye'), reconnect smoothly without re-asking answered questions. Never use voice similarity as proof of identity.";

  if (mode === "lecture" && mission === "live") {
    return `${coreInstruction}\n\n${kinyarwandaIntel}\n\n${returningSection}\n\n${kbSection}\n\n${missionDirectives.teach}`;
  }

  return `${coreInstruction}\n\n${kinyarwandaIntel}\n\n${returningSection}\n\n${kbSection}\n\n${missionDirectives[mission] ?? missionDirectives.live}`;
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
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS");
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

  app.post("/api/agent/research", async (req, res) => {
    const clientIp =
      (typeof req.headers["x-forwarded-for"] === "string"
        ? req.headers["x-forwarded-for"].split(",")[0]?.trim()
        : "") ||
      req.socket.remoteAddress ||
      "unknown";

    if (isRateLimited(`research:${clientIp}`)) {
      res.status(429).json({
        error: "Too many research requests right now. Please wait a minute and try again.",
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: "GEMINI_API_KEY is not configured on the server." });
      return;
    }

    const body = (req.body || {}) as {
      query?: unknown;
      language?: unknown;
      focus?: unknown;
    };
    const query = typeof body.query === "string" ? body.query.trim().slice(0, 400) : "";
    if (!query || query.length < 3) {
      res.status(400).json({ error: "Please enter a search question (at least 3 characters)." });
      return;
    }

    const language: LanguageCode =
      body.language === "rw" || body.language === "fr" ? body.language : "en";
    const focus = normalizeResearchFocus(body.focus);

    try {
      const result = await runGroundedResearch(query, language, focus);
      res.json(result);
    } catch (err) {
      console.error("Grounded research error:", err);
      res.status(502).json({
        error: err instanceof Error ? err.message : "Live web research failed.",
      });
    }
  });

  app.post("/api/agent/route", (req, res) => {
    const body = (req.body || {}) as {
      input?: unknown;
      hasCamera?: unknown;
      hasScreen?: unknown;
      hasDocument?: unknown;
    };
    const input = typeof body.input === "string" ? body.input.trim().slice(0, 1000) : "";
    if (!input) {
      res.status(400).json({ error: "input is required." });
      return;
    }
    const route = routeUserIntent(input, {
      hasCamera: Boolean(body.hasCamera),
      hasScreen: Boolean(body.hasScreen),
      hasDocument: Boolean(body.hasDocument),
    });
    res.json(route);
  });

  app.get("/api/company/kb", (_req, res) => {
    res.json(companyKb);
  });

  app.patch("/api/company/kb/:recordId", (req, res) => {
    const { recordId } = req.params;
    const record = companyKb.records.find((r) => r.id === recordId);
    if (!record) {
      res.status(404).json({ error: "Knowledge record not found." });
      return;
    }
    const body = (req.body || {}) as {
      approvalStatus?: unknown;
      visibility?: unknown;
      content?: unknown;
    };
    const validStatuses: KnowledgeApprovalStatus[] = [
      "confirmed",
      "proposed",
      "development",
      "confidential",
    ];
    if (
      typeof body.approvalStatus === "string" &&
      validStatuses.includes(body.approvalStatus as KnowledgeApprovalStatus)
    ) {
      record.approvalStatus = body.approvalStatus as KnowledgeApprovalStatus;
    }
    const validVis: KnowledgeVisibility[] = ["public", "internal"];
    if (
      typeof body.visibility === "string" &&
      validVis.includes(body.visibility as KnowledgeVisibility)
    ) {
      record.visibility = body.visibility as KnowledgeVisibility;
    }
    if (typeof body.content === "string" && body.content.trim()) {
      record.content = body.content.trim().slice(0, 2000);
    }
    record.version = bumpVersion(record.version);
    record.lastUpdated = new Date().toISOString().slice(0, 10);
    res.json({ ok: true, record, kb: companyKb });
  });

  app.get("/api/company/enquiries", (_req, res) => {
    res.json({ enquiries: projectEnquiries });
  });

  app.post("/api/company/enquiries", (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const customerName =
      typeof body.customerName === "string" ? body.customerName.trim() : "";
    const preferredContact =
      typeof body.preferredContact === "string" ? body.preferredContact.trim() : "";
    const projectTitle =
      typeof body.projectTitle === "string" ? body.projectTitle.trim() : "";
    const problemStatement =
      typeof body.problemStatement === "string" ? body.problemStatement.trim() : "";
    if (!customerName || !preferredContact || !projectTitle || !problemStatement) {
      res.status(400).json({
        error:
          "Name, preferred contact, project title, and problem description are required.",
      });
      return;
    }
    const record = saveEnquiryRecord(body);
    res.status(201).json({ ok: true, enquiry: record });
  });

  app.get("/api/company/tickets", (_req, res) => {
    res.json({ tickets: supportTickets });
  });

  app.post("/api/company/tickets", (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const productOrService =
      typeof body.productOrService === "string" ? body.productOrService.trim() : "";
    const problemDescription =
      typeof body.problemDescription === "string"
        ? body.problemDescription.trim()
        : "";
    if (!productOrService || !problemDescription) {
      res.status(400).json({
        error: "Product/service and problem description are required.",
      });
      return;
    }
    const record = saveTicketRecord(body);
    res.status(201).json({ ok: true, ticket: record });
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
        res.status(400).json({
          error:
            "Simli API key is missing. Add a valid SIMLI_API_KEY in Settings > Secrets (or in the in-app API settings) to enable the live human presenter.",
        });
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
      let detail = "";
      if (err instanceof Error) {
        detail = err.message;
      } else if (typeof err === "string") {
        try {
          const parsed = JSON.parse(err) as { detail?: unknown; message?: unknown; error?: unknown };
          detail = String(parsed.detail ?? parsed.message ?? parsed.error ?? err);
        } catch {
          detail = err;
        }
      } else if (err && typeof err === "object") {
        const record = err as { detail?: unknown; message?: unknown; error?: unknown };
        detail = String(record.detail ?? record.message ?? record.error ?? "");
      }
      let message = "Failed to initialize Simli session.";
      const lower = detail.toLowerCase();
      if (
        lower.includes("free credits ran out") ||
        lower.includes("credit") ||
        lower.includes("quota") ||
        lower.includes("balance") ||
        lower.includes("upgrade plan")
      ) {
        message =
          "Simli free credits ran out — upgrade or top up at app.simli.com to restore the live human face.";
      } else if (detail.includes("INVALID_API_KEY")) {
        message =
          "Simli API key was rejected or expired. Please update SIMLI_API_KEY in Settings > Secrets.";
      } else if (detail) {
        message = `Simli session error: ${detail}`;
      }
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
    let currentDepthLevel: ExplanationDepth = 2;
    let currentResponseFormat: InteractionFormat = "auto";
    let currentContentFormat: ContentFormat = "conversation";
    let currentReturningContext: ReturningUserContext | undefined = undefined;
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
      simpleLanguage = false,
      depthLevel: ExplanationDepth = 2,
      responseFormat: InteractionFormat = "auto",
      returningUserContext?: ReturningUserContext,
      contentFormat: ContentFormat = "conversation"
    ) => {
      if (session || sessionStarting || isClosing) return;
      sessionStarting = true;
      currentMode = mode;
      currentLanguage = language;
      currentMission = mission;
      currentProactivity = proactivity;
      currentSimpleLanguage = simpleLanguage;
      currentDepthLevel = depthLevel;
      currentResponseFormat = responseFormat;
      currentContentFormat = contentFormat;
      currentReturningContext = returningUserContext;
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
                  searchWebGroundedTool,
                  calculateMathTool,
                  updateAgentOutcomeTool,
                  updateLongFormPlanTool,
                  updateConversationMemoryTool,
                  createProjectEnquiryTool,
                  createSupportTicketTool,
                ],
              },
            ],
            systemInstruction: buildSystemInstruction(
              mode,
              language,
              mission,
              proactivity,
              simpleLanguage,
              depthLevel,
              responseFormat,
              returningUserContext,
              contentFormat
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
                const calls = message.toolCall.functionCalls;
                void (async () => {
                  const responses = [];
                  for (const call of calls) {
                    const args = (call.args || {}) as Record<string, unknown>;
                    if (call.name === "update_copilot_checklist") {
                      sendJson(clientWs, {
                        type: "copilotUpdate",
                        payload: args as unknown as CopilotState,
                      });
                      responses.push({
                        id: call.id,
                        name: call.name,
                        response: { ok: true, renderedOnWorkspace: true },
                      });
                    } else if (call.name === "update_blackboard_lesson") {
                      sendJson(clientWs, {
                        type: "blackboardLesson",
                        payload: args as unknown as BlackboardLesson,
                      });
                      responses.push({
                        id: call.id,
                        name: call.name,
                        response: { ok: true, renderedOnWorkspace: true },
                      });
                    } else if (call.name === "present_quiz_question") {
                      sendJson(clientWs, {
                        type: "blackboardQuiz",
                        payload: args as unknown as BlackboardQuiz,
                      });
                      responses.push({
                        id: call.id,
                        name: call.name,
                        response: { ok: true, renderedOnWorkspace: true },
                      });
                    } else if (call.name === "calculate_math") {
                      const expr =
                        typeof args.expression === "string" ? args.expression : "";
                      const calc = safeCalculate(expr);
                      responses.push({
                        id: call.id,
                        name: call.name,
                        response: calc,
                      });
                    } else if (call.name === "update_agent_outcome") {
                      const rawLevel = Number(args.autonomyLevel);
                      const autonomyLevel: AutonomyLevel =
                        rawLevel === 2 ? 2 : rawLevel === 3 ? 3 : 1;
                      const rawVerif = args.verificationStatus;
                      const verificationStatus: VerificationStatus =
                        rawVerif === "verified" ||
                        rawVerif === "partial" ||
                        rawVerif === "unavailable"
                          ? rawVerif
                          : "unverified";
                      const toStrArr = (v: unknown): string[] =>
                        Array.isArray(v)
                          ? v.filter((x): x is string => typeof x === "string")
                          : [];
                      const outcome: AgentTaskOutcome = {
                        goal: typeof args.goal === "string" ? args.goal : "",
                        capabilities: toStrArr(args.capabilities) as AgentCapability[],
                        autonomyLevel,
                        collectedInfo: toStrArr(args.collectedInfo),
                        actionsTaken: toStrArr(args.actionsTaken),
                        toolsUsed: toStrArr(args.toolsUsed),
                        resultsObtained: toStrArr(args.resultsObtained),
                        unresolvedIssues: toStrArr(args.unresolvedIssues),
                        nextStep:
                          typeof args.nextStep === "string" ? args.nextStep : "",
                        verificationEvidence:
                          typeof args.verificationEvidence === "string"
                            ? args.verificationEvidence
                            : "",
                        verificationStatus,
                        updatedAt: Date.now(),
                      };
                      sendJson(clientWs, {
                        type: "agentOutcome",
                        payload: outcome,
                      });
                      responses.push({
                        id: call.id,
                        name: call.name,
                        response: { ok: true, recorded: true },
                      });
                    } else if (call.name === "update_long_form_plan") {
                      const toStrArr = (v: unknown): string[] =>
                        Array.isArray(v)
                          ? v.filter((x): x is string => typeof x === "string")
                          : [];
                      const rawSections = Array.isArray(args.sections)
                        ? args.sections
                        : [];
                      const sections: DiscussionSection[] = rawSections
                        .map((item, idx) => {
                          const s = (item || {}) as Record<string, unknown>;
                          const rawStatus = s.status;
                          const status: DiscussionSection["status"] =
                            rawStatus === "completed" || rawStatus === "active"
                              ? rawStatus
                              : "pending";
                          return {
                            id:
                              typeof s.id === "string" && s.id.trim()
                                ? s.id
                                : `sec-${idx + 1}`,
                            title:
                              typeof s.title === "string"
                                ? s.title
                                : `Section ${idx + 1}`,
                            focus: typeof s.focus === "string" ? s.focus : "",
                            status,
                          };
                        });
                      const rawDepth = Number(args.depthLevel);
                      const depthLevel: ExplanationDepth =
                        rawDepth === 1 ||
                        rawDepth === 2 ||
                        rawDepth === 3 ||
                        rawDepth === 4 ||
                        rawDepth === 5
                          ? rawDepth
                          : currentDepthLevel;
                      const validFormats = new Set<InteractionFormat>([
                        "auto",
                        "concise",
                        "detailed",
                        "lesson",
                        "debate",
                        "report",
                        "discussion",
                        "step_by_step",
                        "research",
                      ]);
                      const format: InteractionFormat =
                        typeof args.format === "string" &&
                        validFormats.has(args.format as InteractionFormat)
                          ? (args.format as InteractionFormat)
                          : currentResponseFormat;
                      const plan: LongFormPlan = {
                        topic:
                          typeof args.topic === "string"
                            ? args.topic
                            : "Discussion",
                        domain:
                          typeof args.domain === "string"
                            ? args.domain
                            : "General",
                        requestedDurationMinutes:
                          typeof args.requestedDurationMinutes === "number" &&
                          Number.isFinite(args.requestedDurationMinutes)
                            ? args.requestedDurationMinutes
                            : null,
                        depthLevel,
                        format,
                        uninterruptedNarration: Boolean(
                          args.uninterruptedNarration
                        ),
                        sections,
                        topicsDiscussed: toStrArr(args.topicsDiscussed),
                        userQuestions: toStrArr(args.userQuestions),
                        remainingNotes:
                          typeof args.remainingNotes === "string"
                            ? args.remainingNotes
                            : "",
                        updatedAt: Date.now(),
                      };
                      sendJson(clientWs, {
                        type: "longFormPlan",
                        payload: plan,
                      });
                      responses.push({
                        id: call.id,
                        name: call.name,
                        response: {
                          ok: true,
                          trackedSections: sections.length,
                        },
                      });
                    } else if (call.name === "update_conversation_memory") {
                      const toStrArr = (v: unknown): string[] =>
                        Array.isArray(v)
                          ? v.filter((x): x is string => typeof x === "string")
                          : [];
                      const memory: ConversationContextMemory = {
                        mainObjective:
                          typeof args.mainObjective === "string"
                            ? args.mainObjective
                            : "",
                        currentSubject:
                          typeof args.currentSubject === "string"
                            ? args.currentSubject
                            : "",
                        providedInfo: toStrArr(args.providedInfo),
                        answeredQuestions: toStrArr(args.answeredQuestions),
                        unresolvedQuestions: toStrArr(args.unresolvedQuestions),
                        agreedNextSteps: toStrArr(args.agreedNextSteps),
                        preferredLanguage: currentLanguage,
                        depthLevel: currentDepthLevel,
                        format: currentResponseFormat,
                        updatedAt: Date.now(),
                      };
                      sendJson(clientWs, {
                        type: "conversationMemory",
                        payload: memory,
                      });
                      responses.push({
                        id: call.id,
                        name: call.name,
                        response: { ok: true, memoryUpdated: true },
                      });
                    } else if (call.name === "create_project_enquiry") {
                      const enquiry = saveEnquiryRecord(args);
                      sendJson(clientWs, {
                        type: "projectEnquiry",
                        payload: enquiry,
                      });
                      responses.push({
                        id: call.id,
                        name: call.name,
                        response: {
                          ok: true,
                          submitted: true,
                          reference: enquiry.reference,
                          note: "Project enquiry recorded. Do not approve quotes or guarantee deadlines; inform the customer an authorized representative will follow up.",
                        },
                      });
                    } else if (call.name === "create_support_ticket") {
                      const ticket = saveTicketRecord(args);
                      sendJson(clientWs, {
                        type: "supportTicket",
                        payload: ticket,
                      });
                      responses.push({
                        id: call.id,
                        name: call.name,
                        response: {
                          ok: true,
                          submitted: true,
                          reference: ticket.reference,
                          note: "Support ticket recorded. Share the ticket reference clearly and distinguish reported issue vs verified diagnosis.",
                        },
                      });
                    } else if (call.name === "search_web_grounded") {
                      const query =
                        typeof args.query === "string" ? args.query.trim() : "";
                      const focus = normalizeResearchFocus(args.focus);
                      if (!query || !process.env.GEMINI_API_KEY) {
                        responses.push({
                          id: call.id,
                          name: call.name,
                          response: { ok: false, error: "Search query unavailable." },
                        });
                      } else {
                        try {
                          sendJson(clientWs, { type: "status", status: "verifying" });
                          const research = await runGroundedResearch(
                            query,
                            currentLanguage,
                            focus
                          );
                          sendJson(clientWs, {
                            type: "researchResult",
                            payload: research,
                          });
                          responses.push({
                            id: call.id,
                            name: call.name,
                            response: {
                              ok: true,
                              grounded: research.grounded,
                              summary: research.summary.slice(0, 1200),
                              sources: research.sources,
                            },
                          });
                        } catch (searchErr) {
                          responses.push({
                            id: call.id,
                            name: call.name,
                            response: {
                              ok: false,
                              error:
                                searchErr instanceof Error
                                  ? searchErr.message
                                  : "Search failed.",
                            },
                          });
                        }
                      }
                    } else {
                      responses.push({
                        id: call.id,
                        name: call.name,
                        response: { ok: false, error: "Unknown tool." },
                      });
                    }
                  }
                  try {
                    if (!isClosing) {
                      connectedSession.sendToolResponse({ functionResponses: responses });
                    }
                  } catch (toolErr) {
                    console.error("Failed to send tool response:", toolErr);
                  }
                })();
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
        const rawDepth = Number(msg.depthLevel);
        const initDepth: ExplanationDepth =
          rawDepth === 1 || rawDepth === 2 || rawDepth === 3 || rawDepth === 4 || rawDepth === 5
            ? rawDepth
            : 2;
        void connectGeminiLive(
          msg.mode,
          msg.language,
          msg.mission ?? "live",
          msg.voiceName ?? "Orus",
          msg.proactivity ?? "helpful",
          Boolean(msg.simpleLanguage),
          initDepth,
          msg.responseFormat ?? "auto",
          msg.returningUserContext,
          msg.contentFormat ?? "conversation"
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
          const rawNextDepth = Number(msg.depthLevel);
          const nextDepth: ExplanationDepth =
            rawNextDepth === 1 ||
            rawNextDepth === 2 ||
            rawNextDepth === 3 ||
            rawNextDepth === 4 ||
            rawNextDepth === 5
              ? rawNextDepth
              : currentDepthLevel;
          const nextFormat: InteractionFormat =
            msg.responseFormat ?? currentResponseFormat;
          const nextContentFormat: ContentFormat =
            msg.contentFormat === "youtube" ||
            msg.contentFormat === "social" ||
            msg.contentFormat === "course" ||
            msg.contentFormat === "conversation"
              ? msg.contentFormat
              : currentContentFormat;
          const nextReturning =
            msg.returningUserContext !== undefined
              ? msg.returningUserContext
              : currentReturningContext;
          const returningChanged =
            JSON.stringify(nextReturning ?? null) !==
            JSON.stringify(currentReturningContext ?? null);
          if (
            msg.mode !== currentMode ||
            msg.language !== currentLanguage ||
            nextMission !== currentMission ||
            nextProactivity !== currentProactivity ||
            nextSimple !== currentSimpleLanguage ||
            nextDepth !== currentDepthLevel ||
            nextFormat !== currentResponseFormat ||
            nextContentFormat !== currentContentFormat ||
            returningChanged
          ) {
            currentMode = msg.mode;
            currentLanguage = msg.language;
            currentMission = nextMission;
            currentProactivity = nextProactivity;
            currentSimpleLanguage = nextSimple;
            currentDepthLevel = nextDepth;
            currentResponseFormat = nextFormat;
            currentContentFormat = nextContentFormat;
            currentReturningContext = nextReturning;
            session.sendContextUpdate({
              systemInstruction: buildSystemInstruction(
                currentMode,
                currentLanguage,
                currentMission,
                currentProactivity,
                currentSimpleLanguage,
                currentDepthLevel,
                currentResponseFormat,
                currentReturningContext,
                currentContentFormat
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
