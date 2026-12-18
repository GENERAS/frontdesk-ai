export type AppMode = "copilot" | "lecture";

export type InteractionMode = "show" | "screen" | "talk" | "document" | "text";

export type MissionId =
  | "live"
  | "guide"
  | "scam"
  | "read"
  | "interview"
  | "teach";

export type LanguageCode = "rw" | "en" | "fr";

export type ProactivityLevel = "quiet" | "helpful" | "guided";

export type PresenterStatus =
  | "ready"
  | "connecting"
  | "listening"
  | "reading"
  | "explaining"
  | "processing_document"
  | "verifying"
  | "error";

export type VoiceRouteMode = "simli-gemini" | "simli-ijwilab" | "gemini-fallback";

export type GeminiVoiceName =
  | "Orus"
  | "Charon"
  | "Puck"
  | "Kore"
  | "Aoede"
  | "Zephyr";

export type AnalysisKind =
  | "general"
  | "invoice"
  | "scam"
  | "math"
  | "document"
  | "accessibility";

export interface AccessibilityPrefs {
  readAloud: boolean;
  liveCaptions: boolean;
  largeText: boolean;
  largeControls: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  simpleLanguage: boolean;
  slowSpeech: boolean;
  cameraDescriptions: boolean;
  proactivity: ProactivityLevel;
}

export interface ApiSettingsConfig {
  simliFaceId: string;
  voiceName: GeminiVoiceName;
  simliApiKeyOverride: string;
  ijwiLabApiKeyOverride: string;
  enableSimliAvatar: boolean;
}

export interface ServerConfigStatus {
  hasGeminiKey: boolean;
  hasSimliKey: boolean;
  hasIjwiLabKey: boolean;
  defaultSimliFaceId: string;
  simliKeyHint: string;
  ijwiLabKeyHint: string;
}

export interface TranscriptEntry {
  id: string;
  speaker: "user" | "assistant" | "system";
  text: string;
  timestamp: number;
  isFinal?: boolean;
}

export interface ChecklistStep {
  id: string;
  label: string;
  detail?: string;
  status: "pending" | "active" | "done";
}

export interface CopilotState {
  taskTitle: string;
  screenSummary: string;
  currentInstruction: string;
  steps: ChecklistStep[];
}

export interface InvoiceLineItem {
  description: string;
  quantity: number | null;
  unitPrice: number | null;
  statedSubtotal: number | null;
}

export interface VerifiedLineItem extends InvoiceLineItem {
  computedSubtotal: number | null;
  matchesStated: boolean | null;
  difference: number | null;
}

export interface InvoiceVerificationResult {
  hasLineItems: boolean;
  currency: string;
  lineItems: VerifiedLineItem[];
  computedItemsSum: number | null;
  statedTax: number | null;
  computedTotal: number | null;
  statedTotal: number | null;
  totalMatches: boolean | null;
  totalDifference: number | null;
  discrepancyNotes: string[];
}

export interface DocumentAnalysisResult {
  kind: AnalysisKind;
  title: string;
  observed: string[];
  inferred: string[];
  recommended: string[];
  missingOrUncertain: string[];
  warnings: string[];
  steps: string[];
  spokenSummary: string;
  extractedLineItems: InvoiceLineItem[];
  statedTotal: number | null;
  statedTax: number | null;
  currency: string;
  verification: InvoiceVerificationResult;
  elapsedMs: number;
  analyzedAt: number;
  fileName: string;
  mimeType: string;
  model: string;
}

export interface SavedTaskRecord {
  id: string;
  title: string;
  mission: MissionId;
  summary: string;
  steps: ChecklistStep[];
  savedAt: number;
  updatedAt: number;
  status: "in_progress" | "completed";
}

export interface DiagramNode {
  id: string;
  label: string;
  sublabel?: string;
}

export interface BlackboardLesson {
  topic: string;
  moduleNumber: number;
  totalModules: number;
  moduleTitle: string;
  summary: string;
  bulletPoints: string[];
  equations?: string[];
  keyTerm?: {
    term: string;
    definition: string;
  };
  diagramTitle?: string;
  diagramNodes?: DiagramNode[];
}

export interface BlackboardQuiz {
  questionId: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export type ServerLiveMessage =
  | { type: "ready" }
  | { type: "status"; status: PresenterStatus }
  | { type: "audio"; data: string }
  | { type: "interrupted" }
  | { type: "turnComplete" }
  | { type: "inputTranscript"; text: string }
  | { type: "outputTranscript"; text: string }
  | { type: "copilotUpdate"; payload: CopilotState }
  | { type: "blackboardLesson"; payload: BlackboardLesson }
  | { type: "blackboardQuiz"; payload: BlackboardQuiz }
  | { type: "error"; message: string };

export type ClientLiveMessage =
  | {
      type: "init";
      mode: AppMode;
      language: LanguageCode;
      mission?: MissionId;
      voiceName?: GeminiVoiceName;
      proactivity?: ProactivityLevel;
      simpleLanguage?: boolean;
    }
  | { type: "audio"; data: string }
  | { type: "video"; data: string }
  | { type: "text"; text: string }
  | {
      type: "context";
      mode: AppMode;
      language: LanguageCode;
      mission?: MissionId;
      proactivity?: ProactivityLevel;
      simpleLanguage?: boolean;
    };
