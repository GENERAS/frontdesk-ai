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

export type ExplanationDepth = 1 | 2 | 3 | 4 | 5;

export type InteractionFormat =
  | "auto"
  | "concise"
  | "detailed"
  | "lesson"
  | "debate"
  | "report"
  | "discussion"
  | "step_by_step"
  | "research";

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

export type ContentFormat = "conversation" | "youtube" | "social" | "course";

export interface RecordedChapter {
  title: string;
  offsetMs: number;
}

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
  depthLevel: ExplanationDepth;
  responseFormat: InteractionFormat;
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

export type AgentCapability =
  | "conversation"
  | "web_research"
  | "website_inspection"
  | "image_understanding"
  | "live_camera"
  | "screen_analysis"
  | "document_extraction"
  | "math_calculation"
  | "writing_draft"
  | "translation"
  | "scheduling"
  | "external_integration"
  | "browser_action"
  | "human_professional";

export type AutonomyLevel = 1 | 2 | 3;

export type VerificationStatus =
  | "unverified"
  | "partial"
  | "verified"
  | "unavailable";

export interface ResearchSource {
  url: string;
  title: string;
}

export interface ResearchResult {
  query: string;
  focus: "general" | "jobs" | "scholarships" | "business" | "services";
  summary: string;
  sources: ResearchSource[];
  nextStep: string;
  elapsedMs: number;
  searchedAt: number;
  model: string;
  grounded: boolean;
}

export interface AgentTaskOutcome {
  goal: string;
  capabilities: AgentCapability[];
  autonomyLevel: AutonomyLevel;
  collectedInfo: string[];
  actionsTaken: string[];
  toolsUsed: string[];
  resultsObtained: string[];
  unresolvedIssues: string[];
  nextStep: string;
  verificationEvidence: string;
  verificationStatus: VerificationStatus;
  updatedAt: number;
}

export interface DiscussionSection {
  id: string;
  title: string;
  focus: string;
  status: "pending" | "active" | "completed";
}

export interface LongFormPlan {
  topic: string;
  domain: string;
  requestedDurationMinutes: number | null;
  depthLevel: ExplanationDepth;
  format: InteractionFormat;
  uninterruptedNarration: boolean;
  sections: DiscussionSection[];
  topicsDiscussed: string[];
  userQuestions: string[];
  remainingNotes: string;
  updatedAt: number;
}

export interface ConversationContextMemory {
  mainObjective: string;
  currentSubject: string;
  providedInfo: string[];
  answeredQuestions: string[];
  unresolvedQuestions: string[];
  agreedNextSteps: string[];
  preferredLanguage: LanguageCode;
  depthLevel: ExplanationDepth;
  format: InteractionFormat;
  updatedAt: number;
}

export type KnowledgeApprovalStatus =
  | "confirmed"
  | "proposed"
  | "development"
  | "confidential";

export type KnowledgeVisibility = "public" | "internal";

export interface KnowledgeRecord {
  id: string;
  category:
    | "identity"
    | "founder"
    | "mission"
    | "service"
    | "product"
    | "audience"
    | "contact"
    | "commercial"
    | "policy"
    | "intro";
  title: string;
  content: string;
  owner: string;
  approvalStatus: KnowledgeApprovalStatus;
  dateCreated: string;
  lastUpdated: string;
  visibility: KnowledgeVisibility;
  version: string;
}

export interface CompanyKnowledgeBase {
  version: string;
  status: string;
  primaryMarket: string;
  longTermMarket: string;
  tagline: string;
  officialIntro: string;
  records: KnowledgeRecord[];
}

export interface ProjectEnquiryRecord {
  reference: string;
  customerName: string;
  organization: string;
  preferredContact: string;
  projectTitle: string;
  problemStatement: string;
  solutionType: string;
  intendedUsers: string;
  keyFeatures: string;
  existingSystems: string;
  budget: string;
  desiredDate: string;
  additionalNotes: string;
  status: "received" | "under_review" | "quoted";
  createdAt: number;
}

export interface SupportTicketRecord {
  reference: string;
  customerName: string;
  contact: string;
  productOrService: string;
  category: string;
  attemptedAction: string;
  problemDescription: string;
  startedWhen: string;
  impact: string;
  errorDetails: string;
  status: "open" | "investigating" | "resolved";
  createdAt: number;
}

export type MemoryCategory =
  | "summary"
  | "preference"
  | "project"
  | "decision"
  | "open_question"
  | "task"
  | "support"
  | "history";

export type RetentionDays = 0 | 30 | 90 | 365;

export interface UserPrivacyProfile {
  uid: string;
  displayName: string;
  memoryEnabled: boolean;
  allowDatasetContribution: boolean;
  retentionDays: RetentionDays;
  preferredLanguage: LanguageCode;
  preferredRegion: string;
  createdAt?: number;
  updatedAt?: number;
}

export interface PersistentMemoryItem {
  id: string;
  ownerId: string;
  category: MemoryCategory;
  title: string;
  content: string;
  source: string;
  language: LanguageCode;
  permittedForGreeting: boolean;
  sensitive: boolean;
  retentionDays: RetentionDays;
  createdAt: number;
  updatedAt: number;
}

export interface ConversationSummaryItem {
  id: string;
  ownerId: string;
  title: string;
  summary: string;
  language: LanguageCode;
  topics: string[];
  unfinishedTask: string;
  openQuestion: string;
  messageCount: number;
  createdAt: number;
  updatedAt: number;
}

export type DatasetLanguageId = "rw" | "rw-en" | "rw-fr" | "en" | "fr";
export type DatasetNoiseClass =
  | "clean"
  | "indoor"
  | "street"
  | "wind"
  | "crosstalk";
export type DatasetSplit = "train" | "val" | "test";

export interface KinyarwandaLanguageSample {
  id: string;
  contributorUid: string;
  speakerSampleId: string;
  datasetSplit: DatasetSplit;
  transcript: string;
  languageId: DatasetLanguageId;
  regionNote: string;
  noiseClass: DatasetNoiseClass;
  conversationContext: string;
  intendedMeaning: string;
  hasAudioConsent: boolean;
  consentConfirmed: boolean;
  humanEvalScore: number;
  humanEvalNote: string;
  createdAt: number;
}

export interface ReturningUserContext {
  isAuthenticated: boolean;
  displayName?: string;
  memories: Array<{
    category: MemoryCategory;
    title: string;
    content: string;
  }>;
  recentConversations: Array<{
    title: string;
    summary: string;
    unfinishedTask: string;
    openQuestion: string;
  }>;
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
  | { type: "researchResult"; payload: ResearchResult }
  | { type: "agentOutcome"; payload: AgentTaskOutcome }
  | { type: "longFormPlan"; payload: LongFormPlan }
  | { type: "conversationMemory"; payload: ConversationContextMemory }
  | { type: "projectEnquiry"; payload: ProjectEnquiryRecord }
  | { type: "supportTicket"; payload: SupportTicketRecord }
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
      depthLevel?: ExplanationDepth;
      responseFormat?: InteractionFormat;
      contentFormat?: ContentFormat;
      returningUserContext?: ReturningUserContext;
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
      depthLevel?: ExplanationDepth;
      responseFormat?: InteractionFormat;
      contentFormat?: ContentFormat;
      returningUserContext?: ReturningUserContext;
    };
