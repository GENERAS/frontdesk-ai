export type AppMode = "copilot" | "lecture";

export type MissionId =
  | "live"
  | "guide"
  | "scam"
  | "read"
  | "interview"
  | "teach";

export type LanguageCode = "rw" | "en" | "fr";

export type PresenterStatus =
  | "ready"
  | "connecting"
  | "listening"
  | "reading"
  | "explaining"
  | "error";

export type VoiceRouteMode = "simli-gemini" | "simli-ijwilab" | "gemini-fallback";

export type GeminiVoiceName =
  | "Orus"
  | "Charon"
  | "Puck"
  | "Kore"
  | "Aoede"
  | "Zephyr";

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
    }
  | { type: "audio"; data: string }
  | { type: "video"; data: string }
  | { type: "text"; text: string }
  | { type: "context"; mode: AppMode; language: LanguageCode; mission?: MissionId };
