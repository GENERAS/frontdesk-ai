import { useEffect, useRef, useState, type RefObject } from "react";
import {
  Accessibility,
  AlertCircle,
  ArrowRight,
  BookmarkPlus,
  BookOpen,
  Brain,
  Briefcase,
  Building2,
  Camera,
  CheckCircle2,
  ChevronUp,
  Circle,
  Disc,
  Download,
  ExternalLink,
  EyeOff,
  FileText,
  Layers,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  MoreVertical,
  Pause,
  Phone,
  PhoneOff,
  Play,
  RefreshCw,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Video,
  VideoOff,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import type {
  AccessibilityPrefs,
  AgentTaskOutcome,
  AnalysisKind,
  BlackboardLesson,
  BlackboardQuiz,
  ContentFormat,
  ConversationContextMemory,
  CopilotState,
  DocumentAnalysisResult,
  GeminiVoiceName,
  LanguageCode,
  LongFormPlan,
  MissionId,
  PresenterStatus,
  ResearchResult,
  SavedTaskRecord,
  TranscriptEntry,
} from "../types";
import {
  PRESET_SIMLI_FACES,
  VOICE_PRESETS,
  type SimliConnectionState,
} from "../hooks/useSimliPresenter";
import { AgentResearchPanel } from "./AgentResearchPanel";
import { ClassroomBlackboardPanel } from "./ClassroomBlackboardPanel";
import { DocumentAnalysisPanel } from "./DocumentAnalysisPanel";
import { LongFormPlanPanel } from "./LongFormPlanPanel";
import { FreeLiveAvatar } from "./FreeLiveAvatar";
import { getPresenterFrames } from "../lib/presenterFrames";
import type { RecordedConversation } from "../hooks/useConversationRecorder";

function formatRecTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export type ActivePipFeed = "webcam" | "screen" | "screenshot" | "off";

type CompanionTab = "missions" | "find" | "doc" | "steps" | "board" | "notes";

interface VideoCallStageProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  mission: MissionId;
  onMissionChange: (mission: MissionId) => void;
  dataSaver: boolean;
  onToggleDataSaver: () => void;
  onOpenSettings?: () => void;
  onOpenAccessibility: () => void;
  onOpenCompanyHub?: () => void;
  accessibilityPrefs: AccessibilityPrefs;
  savedTasks: SavedTaskRecord[];
  onSaveCurrentTask: () => void;
  onResumeSavedTask: (task: SavedTaskRecord) => void;
  onDeleteSavedTask: (taskId: string) => void;
  isAnalyzingDocument: boolean;
  documentError: string | null;
  documentResult: DocumentAnalysisResult | null;
  onAnalyzeDocument: (file: File, taskHint: AnalysisKind, question: string) => void;
  onSaveDocumentTask: (result: DocumentAnalysisResult) => void;
  isResearching?: boolean;
  researchError?: string | null;
  researchResult?: ResearchResult | null;
  agentOutcome?: AgentTaskOutcome | null;
  onRunResearch?: (
    query: string,
    focus: "general" | "jobs" | "scholarships" | "business" | "services"
  ) => void;
  longFormPlan?: LongFormPlan | null;
  conversationMemory?: ConversationContextMemory | null;
  callStartedAt?: number | null;
  isCallActive: boolean;
  status: PresenterStatus;
  isMicActive: boolean;
  isCameraOn: boolean;
  cameraFacing: "user" | "environment";
  onFlipCamera: () => void;
  activeFeed: ActivePipFeed;
  privacyBlur: boolean;
  onTogglePrivacyBlur: () => void;
  screenBlockedBanner: boolean;
  onDismissScreenBanner: () => void;
  uploadedScreenshotUrl: string | null;
  errorMessage: string | null;
  onDismissError: () => void;
  simliVideoRef: RefObject<HTMLVideoElement | null>;
  simliAudioRef: RefObject<HTMLAudioElement | null>;
  pipVideoRef: RefObject<HTMLVideoElement | null>;
  simliState: SimliConnectionState;
  simliSpeaking: boolean;
  simliNote: string | null;
  simliFaceId: string;
  voiceName: GeminiVoiceName;
  enableSimliAvatar: boolean;
  onSelectPresenterFace: (faceId: string) => void;
  onSelectVoice: (voiceName: GeminiVoiceName) => void;
  onReconnectPresenter: () => void;
  voiceNotice?: string | null;
  inputLevel: number;
  outputLevel: number;
  isNodding: boolean;
  microAckText: string | null;
  transcripts: TranscriptEntry[];
  copilotState: CopilotState | null;
  isBlackboardOpen: boolean;
  onToggleBlackboard: () => void;
  lesson: BlackboardLesson | null;
  quiz: BlackboardQuiz | null;
  onPrewarmSession: () => void;
  onStartCall: () => void;
  onEndCall: () => void;
  onToggleMute: () => void;
  onToggleScreenShare: () => void;
  onToggleCamera: () => void;
  onUploadScreenshot: (file: File) => void;
  onSwitchBackToWebcam: () => void;
  onSendText: (text: string, displayInTranscript?: boolean) => void;
  onStartTopic: (topic: string) => void;
  onMarkStepDone: (stepId: string) => void;
  onPipVideoLoadedData: () => void;
  isRecording?: boolean;
  recordingSeconds?: number;
  recordingError?: string | null;
  lastRecording?: RecordedConversation | null;
  onToggleRecording?: () => void;
  onDismissLastRecording?: () => void;
  onDismissRecordingError?: () => void;
  isAudioSuspended?: boolean;
  onResumeAudio?: () => void;
  hasInteracted?: boolean;
  showDownloadOptions?: boolean;
  recordUserFace?: boolean;
  onToggleRecordUserFace?: () => void;
  onOpenShare?: () => void;
  onOpenMemory?: () => void;
  isSignedIn?: boolean;
  postCallActive?: boolean;
  onContinueConversation?: () => void;
  onClosePostCall?: () => void;
  contentFormat?: ContentFormat;
  onContentFormatChange?: (format: ContentFormat) => void;
  creatorAutoPaused?: boolean;
  onToggleCreatorPause?: () => void;
}

const LANGUAGES: { code: LanguageCode; short: string; label: string }[] = [
  { code: "rw", short: "RW", label: "Kinyarwanda" },
  { code: "en", short: "EN", label: "English" },
  { code: "fr", short: "FR", label: "French" },
];

interface MissionMeta {
  id: MissionId;
  title: string;
  subtitle: string;
  icon: typeof Sparkles;
  accent: string;
}

const MISSIONS: MissionMeta[] = [
  {
    id: "live",
    title: "Open Call",
    subtitle: "Natural face-to-face help with anything in front of you.",
    icon: Sparkles,
    accent: "bg-teal-50 text-teal-700",
  },
  {
    id: "guide",
    title: "Screen Guide",
    subtitle: "Step-by-step clicks for Irembo, RRA, banking, and apps.",
    icon: Monitor,
    accent: "bg-sky-50 text-sky-700",
  },
  {
    id: "scam",
    title: "Scam Check",
    subtitle: "Show an SMS, WhatsApp, or MoMo request before you pay.",
    icon: ShieldAlert,
    accent: "bg-rose-50 text-rose-700",
  },
  {
    id: "read",
    title: "Read Paper",
    subtitle: "Point camera at a letter, invoice, ikayi, or medicine box.",
    icon: FileText,
    accent: "bg-amber-50 text-amber-800",
  },
  {
    id: "interview",
    title: "Job Coach",
    subtitle: "Live oral interview practice with instant coaching.",
    icon: Briefcase,
    accent: "bg-indigo-50 text-indigo-700",
  },
  {
    id: "teach",
    title: "Blackboard",
    subtitle: "Interactive visual lesson with notes, diagrams, and quiz.",
    icon: BookOpen,
    accent: "bg-emerald-50 text-emerald-700",
  },
];

export function VideoCallStage({
  language,
  onLanguageChange,
  mission,
  onMissionChange,
  dataSaver,
  onToggleDataSaver,
  onOpenSettings,
  onOpenAccessibility,
  onOpenCompanyHub,
  accessibilityPrefs,
  savedTasks,
  onSaveCurrentTask,
  onResumeSavedTask,
  onDeleteSavedTask,
  isAnalyzingDocument,
  documentError,
  documentResult,
  onAnalyzeDocument,
  onSaveDocumentTask,
  isResearching = false,
  researchError = null,
  researchResult = null,
  agentOutcome = null,
  onRunResearch,
  longFormPlan = null,
  conversationMemory = null,
  callStartedAt = null,
  isCallActive,
  status,
  isMicActive,
  isCameraOn,
  cameraFacing,
  onFlipCamera,
  activeFeed,
  privacyBlur,
  onTogglePrivacyBlur,
  screenBlockedBanner,
  onDismissScreenBanner,
  uploadedScreenshotUrl,
  errorMessage,
  onDismissError,
  simliVideoRef,
  simliAudioRef,
  pipVideoRef,
  simliState,
  simliSpeaking,
  simliNote,
  simliFaceId,
  voiceName,
  enableSimliAvatar,
  onSelectPresenterFace,
  onSelectVoice,
  onReconnectPresenter,
  voiceNotice,
  inputLevel,
  outputLevel,
  isNodding,
  microAckText,
  transcripts,
  copilotState,
  isBlackboardOpen,
  onToggleBlackboard,
  lesson,
  quiz,
  onPrewarmSession,
  onStartCall,
  onEndCall,
  onToggleMute,
  onToggleScreenShare,
  onToggleCamera,
  onUploadScreenshot,
  onSwitchBackToWebcam,
  onSendText,
  onStartTopic,
  onMarkStepDone,
  onPipVideoLoadedData,
  isRecording = false,
  recordingSeconds = 0,
  recordingError = null,
  lastRecording = null,
  onToggleRecording,
  onDismissLastRecording,
  onDismissRecordingError,
  isAudioSuspended = false,
  onResumeAudio,
  hasInteracted = false,
  showDownloadOptions = false,
  recordUserFace = false,
  onToggleRecordUserFace,
  onOpenShare,
  onOpenMemory,
  isSignedIn = false,
  postCallActive = false,
  onContinueConversation,
  onClosePostCall,
  contentFormat = "conversation",
  onContentFormatChange,
  creatorAutoPaused = false,
  onToggleCreatorPause,
}: VideoCallStageProps) {
  const [textInput, setTextInput] = useState("");
  const [activeTab, setActiveTab] = useState<CompanionTab>("missions");
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const screenshotInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isBlackboardOpen) {
      setActiveTab("board");
    }
  }, [isBlackboardOpen]);

  useEffect(() => {
    if (copilotState && activeTab === "missions") {
      setActiveTab("steps");
    }
  }, [copilotState, activeTab]);

  const showSimliVideo =
    !dataSaver && enableSimliAvatar && simliState === "connected";
  const effectiveSpeaking =
    simliSpeaking || (!showSimliVideo && outputLevel >= 0.03) || (status === "explaining" && outputLevel > 0.01);
  const currentMission =
    MISSIONS.find((m) => m.id === mission) ?? MISSIONS[0];
  const activePresenter = PRESET_SIMLI_FACES.find((f) => f.id === simliFaceId);
  const activePresenterName = activePresenter?.name ?? "Custom Face";
  const activePresenterGender: "male" | "female" = activePresenter?.gender ?? "male";

  const activeLevel = effectiveSpeaking
    ? Math.max(outputLevel, simliSpeaking ? 0.65 : 0)
    : isMicActive
      ? inputLevel
      : 0;

  const latestAssistant = [...transcripts]
    .reverse()
    .find((t) => t.speaker === "assistant");
  const latestUser = [...transcripts]
    .reverse()
    .find((t) => t.speaker === "user");

  const statusHeadline = isAnalyzingDocument
    ? "Reading document"
    : !isCallActive
      ? "What do you need help with?"
      : status === "connecting"
        ? "Connecting..."
        : status === "verifying"
          ? "Verifying step"
          : effectiveSpeaking
            ? "Speaking"
            : activeFeed === "screen" || activeFeed === "screenshot"
              ? "Watching screen"
              : activeFeed === "webcam"
                ? "Watching & listening"
                : "Listening";

  const captionBody = isAnalyzingDocument
    ? "Extracting text and checking calculations securely..."
    : !isCallActive
      ? "Show something, share screen, talk, read a document, or type."
      : microAckText
        ? microAckText
        : latestAssistant?.text
          ? latestAssistant.text
          : status === "connecting"
            ? "Warming up your live video & voice line..."
            : "Looking at your feed and ready to speak...";

  const feedLabel =
    activeFeed === "screen"
      ? "Screen Share Active"
      : activeFeed === "screenshot"
        ? "Screenshot Active"
        : activeFeed === "webcam" && isCameraOn
          ? cameraFacing === "environment"
            ? "Rear Camera Active"
            : "Camera Active"
          : "Voice Call Only";

  const handleSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    onSendText(textInput, true);
    setTextInput("");
  };

  const handleSelectMission = (nextId: MissionId) => {
    onMissionChange(nextId);
    if (nextId === "teach") {
      setActiveTab("board");
    } else if (nextId === "guide" && copilotState) {
      setActiveTab("steps");
    }
    if (window.innerWidth < 1024) {
      setIsMobileSheetOpen(false);
    }
  };

  const barWeights = [0.42, 0.78, 1.0, 0.65, 0.88];

  const renderCompanionContent = () => (
    <div className="flex flex-col h-full min-h-0">
      {/* Segmented Workspace Tabs */}
      <div
        role="tablist"
        aria-label="Workspace panels"
        className="grid grid-cols-6 gap-1 p-1 rounded-2xl bg-slate-100 shrink-0"
      >
        {(
          [
            { id: "missions", label: "Modes" },
            { id: "find", label: "Find" },
            { id: "doc", label: "Doc" },
            { id: "steps", label: "Steps" },
            { id: "board", label: "Board" },
            { id: "notes", label: "Notes" },
          ] as { id: CompanionTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              if (tab.id === "board" && !isBlackboardOpen) {
                onToggleBlackboard();
              }
            }}
            className={`min-h-[44px] lg:min-h-[38px] px-1.5 py-1.5 rounded-xl text-xs lg:text-[11px] font-semibold transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto pt-4 min-h-0 space-y-3">
        {activeTab === "missions" && (
          <>
            {/* Live Avatar & Voice Selector (Auto-Matched, Freely Customizable) */}
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xs font-bold text-slate-900">
                    Avatar &amp; Voice
                  </h2>
                  <p className="text-[11px] text-slate-600">
                    {showSimliVideo
                      ? `Live · ${activePresenterName} · ${voiceName}`
                      : simliState === "connecting"
                        ? `Connecting ${activePresenterName}...`
                        : `${activePresenterName} · ${voiceName} voice`}
                  </p>
                </div>
                {enableSimliAvatar && !dataSaver && !showSimliVideo && isCallActive && onOpenSettings && (
                  <button
                    type="button"
                    onClick={onReconnectPresenter}
                    className="min-h-[32px] px-2.5 rounded-full bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-semibold whitespace-nowrap shrink-0"
                  >
                    Retry HD
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Presenter Avatar
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {PRESET_SIMLI_FACES.map((face) => {
                    const selected = simliFaceId === face.id;
                    const thumb = getPresenterFrames(face.name, face.gender);
                    return (
                      <button
                        key={face.id}
                        type="button"
                        onClick={() => onSelectPresenterFace(face.id)}
                        aria-pressed={selected}
                        className={`min-h-[68px] px-1.5 py-2 rounded-xl border text-center flex flex-col items-center gap-1 transition-colors ${
                          selected
                            ? "bg-teal-700 border-teal-700 text-white shadow-sm"
                            : "bg-white border-slate-200 text-slate-800 hover:border-teal-400"
                        }`}
                      >
                        <img
                          src={thumb.closed}
                          alt={face.name}
                          className={`w-9 h-9 rounded-full object-cover ${thumb.objectPosition} border ${
                            selected ? "border-white/70" : "border-slate-200"
                          }`}
                        />
                        <span className="block text-xs font-semibold leading-tight">
                          {face.name}
                        </span>
                        <span
                          className={`block text-[10px] leading-tight truncate ${
                            selected ? "text-teal-100" : "text-slate-500"
                          }`}
                        >
                          {face.gender === "male" ? "Male" : "Female"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-200">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Speaking Voice
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {VOICE_PRESETS.map((voice) => {
                    const selected = voiceName === voice.name;
                    return (
                      <button
                        key={voice.name}
                        type="button"
                        onClick={() => onSelectVoice(voice.name)}
                        aria-pressed={selected}
                        className={`min-h-[40px] px-2 py-1.5 rounded-xl border text-center transition-colors ${
                          selected
                            ? "bg-slate-900 border-slate-900 text-white"
                            : "bg-white border-slate-200 text-slate-800 hover:border-slate-400"
                        }`}
                      >
                        <span className="block text-xs font-semibold leading-tight">
                          {voice.label}
                        </span>
                        <span
                          className={`block text-[10px] leading-tight truncate ${
                            selected ? "text-slate-300" : "text-slate-500"
                          }`}
                        >
                          {voice.tone}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {!activePresenter && (
                <p className="text-[11px] text-teal-800 font-medium">
                  Using custom Face ID from API Settings.
                </p>
              )}

              {onContentFormatChange && (
                <div className="space-y-1.5 pt-2 border-t border-slate-200">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Delivery Mode
                    </p>
                    {contentFormat !== "conversation" && (
                      <span className="text-[10px] font-semibold text-teal-700">
                        Won&apos;t stop until done
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: "conversation", label: "Conversation", sub: "Normal chat" },
                        { id: "youtube", label: "YouTube Video", sub: "Chapters · nonstop" },
                        { id: "social", label: "Reels / TikTok", sub: "Hook · nonstop" },
                        { id: "course", label: "Course Lesson", sub: "Full module" },
                      ] as const
                    ).map((opt) => {
                      const active = contentFormat === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onContentFormatChange(opt.id)}
                          aria-pressed={active}
                          className={`min-h-[42px] px-2.5 py-1.5 rounded-xl border text-left transition-colors ${
                            active
                              ? "bg-teal-700 border-teal-700 text-white"
                              : "bg-white border-slate-200 text-slate-800 hover:border-teal-400"
                          }`}
                        >
                          <span className="block text-xs font-semibold leading-tight">
                            {opt.label}
                          </span>
                          <span
                            className={`block text-[10px] leading-tight truncate ${
                              active ? "text-teal-100" : "text-slate-500"
                            }`}
                          >
                            {opt.sub}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="px-1 pt-1">
              <h2 className="font-display text-base font-bold text-slate-900">
                Choose a live mission
              </h2>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                Switch anytime mid-call. FrontDesk adapts its vision, pace, and guidance instantly.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              {MISSIONS.map((item) => {
                const Icon = item.icon;
                const isSelected = mission === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectMission(item.id)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition-colors flex items-start gap-3 min-h-[64px] ${
                      isSelected
                        ? "bg-teal-50/70 border-teal-500 text-slate-900"
                        : "bg-white border-slate-200 hover:border-slate-300 text-slate-800"
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${item.accent}`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-sm font-semibold text-slate-900">
                        {item.title}
                      </span>
                      <span className="block text-xs text-slate-600 mt-0.5 leading-snug">
                        {item.subtitle}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => screenshotInputRef.current?.click()}
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Upload className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                <span>Upload Photo</span>
              </button>
              <button
                type="button"
                onClick={onToggleDataSaver}
                aria-pressed={dataSaver}
                className={`flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap ${
                  dataSaver
                    ? "bg-amber-50 border-amber-300 text-amber-900"
                    : "border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800"
                }`}
              >
                {dataSaver ? (
                  <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Wifi className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                )}
                <span>Data-Saver{dataSaver ? ": On" : ""}</span>
              </button>
            </div>
          </>
        )}

        {activeTab === "find" && (
          <AgentResearchPanel
            language={language}
            isResearching={isResearching}
            researchError={researchError}
            researchResult={researchResult}
            agentOutcome={agentOutcome}
            onRunResearch={(q, focus) => onRunResearch?.(q, focus)}
            onDiscussLive={(prompt) => {
              onSendText(prompt, true);
              setActiveTab("notes");
            }}
          />
        )}

        {activeTab === "doc" && (
          <DocumentAnalysisPanel
            language={language}
            slowSpeech={accessibilityPrefs.slowSpeech}
            isAnalyzing={isAnalyzingDocument}
            analysisError={documentError}
            result={documentResult}
            onAnalyzeFile={onAnalyzeDocument}
            onAskLive={(text) => {
              onSendText(text, true);
              setActiveTab("notes");
            }}
            onSaveTask={(res) => {
              onSaveDocumentTask(res);
              setActiveTab("steps");
            }}
          />
        )}

        {activeTab === "steps" && (
          <div className="space-y-4">
            <LongFormPlanPanel
              plan={longFormPlan}
              memory={conversationMemory}
              callStartedAt={callStartedAt}
              currentDepth={accessibilityPrefs.depthLevel}
              currentFormat={accessibilityPrefs.responseFormat}
              onResumeNextSection={(prompt) => {
                onSendText(prompt, true);
                setActiveTab("notes");
              }}
              onStartExampleDiscussion={(prompt) => {
                onSendText(prompt, true);
                setActiveTab("notes");
              }}
            />
            {!copilotState ? (
              <div className="p-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-center space-y-2.5">
                <Monitor className="w-6 h-6 text-teal-700 mx-auto" aria-hidden="true" />
                <p className="font-display text-sm font-semibold text-slate-900">
                  Live Step-by-Step Guide
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Share your screen, flip to rear camera, or upload a document. Every click or form step appears here automatically.
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onToggleScreenShare}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Share Screen</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("doc")}
                    className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Analyze Doc</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-sm font-bold text-slate-900">
                      {copilotState.taskTitle}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {copilotState.screenSummary}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-semibold text-teal-700 tabular-nums">
                      {copilotState.steps.filter((s) => s.status === "done").length}/
                      {copilotState.steps.length}
                    </span>
                    <button
                      type="button"
                      onClick={onSaveCurrentTask}
                      aria-label="Save task progress"
                      title="Save progress"
                      className="min-h-[32px] min-w-[32px] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700"
                    >
                      <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-teal-50 border border-teal-200">
                  <p className="text-[11px] font-semibold text-teal-800">
                    Do this now
                  </p>
                  <p className="font-display text-sm font-bold text-slate-900 mt-0.5 leading-snug">
                    {copilotState.currentInstruction}
                  </p>
                </div>

                <ol className="space-y-2">
                  {copilotState.steps.map((step, idx) => {
                    const isDone = step.status === "done";
                    const isActive = step.status === "active";
                    return (
                      <li key={step.id || idx}>
                        <button
                          type="button"
                          onClick={() => onMarkStepDone(step.id)}
                          className={`w-full text-left p-3 rounded-2xl border transition-colors flex items-start gap-2.5 min-h-[48px] ${
                            isActive
                              ? "bg-white border-teal-500 shadow-xs"
                              : isDone
                                ? "bg-slate-50 border-slate-200 text-slate-400"
                                : "bg-white border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <span className="mt-0.5 shrink-0">
                            {isDone ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                            ) : isActive ? (
                              <ArrowRight className="w-4 h-4 text-teal-700" aria-hidden="true" />
                            ) : (
                              <Circle className="w-4 h-4 text-slate-300" aria-hidden="true" />
                            )}
                          </span>
                          <span
                            className={`text-xs font-medium leading-snug ${
                              isDone ? "line-through text-slate-400" : "text-slate-800"
                            }`}
                          >
                            {idx + 1}. {step.label}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            {/* Layer 2 Memory: Explicitly Saved Unfinished Tasks */}
            {savedTasks.length > 0 && (
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Saved Tasks ({savedTasks.length})
                </h3>
                <div className="space-y-2">
                  {savedTasks.map((task) => {
                    const doneCount = task.steps.filter((s) => s.status === "done").length;
                    return (
                      <div
                        key={task.id}
                        className="p-3 rounded-xl border border-slate-200 bg-white flex items-start justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => onResumeSavedTask(task)}
                          className="text-left min-w-0 flex-1"
                        >
                          <span className="block text-xs font-bold text-slate-900 truncate">
                            {task.title}
                          </span>
                          <span className="block text-[11px] text-slate-500 mt-0.5">
                            {doneCount}/{task.steps.length} steps · Tap to resume
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSavedTask(task.id)}
                          aria-label={`Delete saved task ${task.title}`}
                          className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-700 flex items-center justify-center shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "board" && (
          <div className="h-full min-h-[380px]">
            <ClassroomBlackboardPanel
              language={language}
              lesson={lesson}
              quiz={quiz}
              onStartTopic={onStartTopic}
              onSendText={onSendText}
              onClose={() => {
                setActiveTab("missions");
                if (isBlackboardOpen) onToggleBlackboard();
              }}
            />
          </div>
        )}

        {activeTab === "notes" && (
          <div className="flex flex-col h-full gap-3">
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {transcripts.length === 0 ? (
                <div className="p-5 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-1.5">
                  <MessageSquare className="w-5 h-5 text-slate-400 mx-auto" aria-hidden="true" />
                  <p className="text-xs text-slate-600">
                    Spoken notes and captions appear here as you talk.
                  </p>
                </div>
              ) : (
                transcripts.map((entry) => (
                  <div
                    key={entry.id}
                    className={`p-3 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                      entry.speaker === "assistant"
                        ? "bg-teal-50/70 text-slate-900"
                        : "bg-slate-100 text-slate-800"
                    }`}
                  >
                    <span
                      className={`block text-[11px] font-semibold mb-0.5 ${
                        entry.speaker === "assistant"
                          ? "text-teal-800"
                          : "text-slate-600"
                      }`}
                    >
                      {entry.speaker === "assistant" ? "FrontDesk" : "You"}
                    </span>
                    <span>{entry.text}</span>
                  </div>
                ))
              )}
            </div>

            {/* Quick-response buttons for quiet environments or speech disabilities */}
            <div className="flex flex-wrap gap-1.5 shrink-0">
              {(language === "rw"
                ? [
                    "Subiramo buhoro",
                    "Mpa intambwe ikurikira",
                    "Ibi birasobanutse?",
                    "Reba niba ari ukuri",
                  ]
                : language === "fr"
                  ? [
                      "Répète lentement",
                      "Étape suivante",
                      "Explique simplement",
                      "Vérifie ceci",
                    ]
                  : [
                      "Repeat slowly",
                      "Next step",
                      "Explain simply",
                      "Check if safe",
                    ]
              ).map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => onSendText(phrase, true)}
                  className="min-h-[32px] px-2.5 rounded-full border border-slate-200 bg-slate-50 hover:bg-teal-50 hover:border-teal-300 text-[11px] font-medium text-slate-700 transition-colors"
                >
                  {phrase}
                </button>
              ))}
            </div>

            <form
              onSubmit={handleSubmitText}
              className="flex items-center gap-2 pt-2 border-t border-slate-200 shrink-0"
            >
              <label htmlFor="side-note-input" className="sr-only">
                Send a note or question
              </label>
              <input
                id="side-note-input"
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={
                  language === "rw"
                    ? "Andika ubutumwa hano..."
                    : language === "fr"
                      ? "Écrivez ici..."
                      : "Type a quick note..."
                }
                className="flex-1 min-h-[46px] sm:min-h-[44px] px-3.5 py-2 text-base sm:text-sm bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-500 focus:bg-white focus:border-teal-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!textInput.trim()}
                aria-label="Send note"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-400 text-white flex items-center justify-center shrink-0 transition-colors"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] w-full bg-[#ECEFF3] text-slate-900 flex flex-col lg:flex-row lg:p-4 lg:gap-4 overflow-x-hidden lg:overflow-hidden">
      {/* Hidden Screenshot / Document Upload Input */}
      <input
        ref={screenshotInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUploadScreenshot(file);
          e.target.value = "";
        }}
      />

      {/* Primary Full-Screen Live Human Call Stage */}
      <main className="relative flex-1 w-full h-[100dvh] lg:h-full bg-[#1C2126] lg:rounded-[32px] overflow-hidden shadow-xl flex flex-col">
        {/* $0-Cost Browser-Native Live Presenter Stage (automatic whenever Simli HD video isn't connected) */}
        {!showSimliVideo && !dataSaver ? (
          <FreeLiveAvatar
            presenterName={activePresenterName}
            gender={activePresenterGender}
            isSpeaking={effectiveSpeaking}
            isListening={isMicActive}
            isNodding={isNodding}
            outputLevel={outputLevel}
            inputLevel={inputLevel}
            simliConnecting={simliState === "connecting"}
            ownerNotice={onOpenSettings && simliState === "fallback" ? simliNote : null}
            onOpenSettings={onOpenSettings}
            onRetrySimli={enableSimliAvatar ? onReconnectPresenter : undefined}
          />
        ) : !showSimliVideo ? (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0D1A18] via-[#112422] to-[#0B141A] flex flex-col items-center justify-center px-6 pb-48 sm:pb-44 pt-16 text-center">
            <div className="flex items-center gap-2 text-xs font-medium text-amber-200 mb-5">
              <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Data-Saver Audio Mode</span>
            </div>
            <div className="flex items-center justify-center gap-2 h-16" aria-hidden="true">
              {barWeights.map((w, idx) => (
                <span
                  key={idx}
                  className={`w-2.5 h-14 rounded-full transition-colors ${
                    effectiveSpeaking
                      ? "bg-teal-300 voice-bar-animate"
                      : isMicActive
                        ? "bg-emerald-400 voice-bar-animate"
                        : "bg-slate-600"
                  }`}
                  style={{
                    animationDelay: `${idx * 95}ms`,
                    transform: !isCallActive ? `scaleY(${w * 0.4})` : undefined,
                  }}
                />
              ))}
            </div>
            <p className="mt-4 font-display text-base font-bold text-white/95">
              {activePresenterName}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-300">
              {effectiveSpeaking
                ? "Speaking live"
                : isMicActive
                  ? "Listening live"
                  : isRecording
                    ? "Saving audio & AI stage"
                    : "FrontDesk AI"}
            </p>
          </div>
        ) : null}

        {/* Simli Trinity-2 Live WebRTC Video & Audio (muted video guarantees autoplay; audio plays on simliAudioRef) */}
        <video
          ref={simliVideoRef}
          autoPlay
          playsInline
          muted
          className={`absolute inset-0 w-full h-full object-cover object-[50%_18%] transition-opacity duration-300 ${
            showSimliVideo ? "opacity-100" : "opacity-0 pointer-events-none"
          } ${isNodding ? "presenter-nod" : ""}`}
        />
        <audio ref={simliAudioRef} autoPlay playsInline className="hidden" />

        {/* Subtle Top & Bottom Contrast Scrims */}
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/45 via-black/15 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/55 via-black/20 to-transparent pointer-events-none" />

        {/* Minimal Floating Top Chrome (Responsive: zero overflow on 360px phones) */}
        <header className="relative z-30 safe-top px-3.5 sm:px-5 pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-white/95 p-0.5 shadow-xs flex items-center justify-center shrink-0">
              <img
                src="/assets/frontdesk-mark.png"
                alt="FrontDesk"
                className="w-full h-full object-contain"
              />
            </span>
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white drop-shadow-xs whitespace-nowrap shrink-0">
              FrontDesk
            </span>
            {isRecording ? (
              <span
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-0.5 rounded-full bg-black/45 backdrop-blur-md border border-white/20 text-white/95 text-[11px] font-medium tracking-wide whitespace-nowrap shrink-0 tabular-nums"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-teal-300" />
                <span className="hidden sm:inline">Saving locally · </span>
                <span>{formatRecTime(recordingSeconds)}</span>
              </span>
            ) : (
              <span className="hidden sm:inline text-xs font-medium text-white/85 whitespace-nowrap truncate">
                · {showSimliVideo ? `Live ${activePresenterName} · ${voiceName}` : simliState === "connecting" ? `Starting ${activePresenterName}...` : `${activePresenterName} · ${voiceName}`}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Compact Language Switcher */}
            <div
              role="group"
              aria-label="Language"
              className="flex items-center p-0.5 sm:p-1 rounded-full bg-black/35 backdrop-blur-md border border-white/20"
            >
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => onLanguageChange(lang.code)}
                  aria-pressed={language === lang.code}
                  aria-label={lang.label}
                  className={`min-h-[36px] sm:min-h-[34px] px-2.5 sm:px-3 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    language === lang.code
                      ? "bg-white text-slate-900"
                      : "text-white/85 hover:text-white"
                  }`}
                >
                  {lang.short}
                </button>
              ))}
            </div>

            {/* Desktop Inline Utility Buttons */}
            <div className="hidden md:flex items-center gap-2 shrink-0">
              {typeof window !== "undefined" && window.self !== window.top && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open in new tab for live screen sharing"
                  title="Open in new tab for live screen sharing"
                  className="min-h-[42px] min-w-[42px] rounded-full bg-black/35 backdrop-blur-md border border-white/20 text-white hover:bg-black/50 flex items-center justify-center transition-colors shrink-0"
                >
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </a>
              )}

              {onOpenShare && (
                <button
                  type="button"
                  onClick={onOpenShare}
                  aria-label="Share FrontDesk Rwanda"
                  title="Share FrontDesk Rwanda"
                  className="min-h-[42px] min-w-[42px] rounded-full bg-black/35 backdrop-blur-md border border-white/20 text-white hover:bg-black/50 flex items-center justify-center transition-colors shrink-0"
                >
                  <Share2 className="w-4 h-4" aria-hidden="true" />
                </button>
              )}

              {onOpenMemory && (
                <button
                  type="button"
                  onClick={onOpenMemory}
                  aria-label="Memory, privacy, and account"
                  title="Memory & Privacy"
                  className="relative min-h-[42px] min-w-[42px] rounded-full bg-black/35 backdrop-blur-md border border-white/20 text-white hover:bg-black/50 flex items-center justify-center transition-colors shrink-0"
                >
                  <Brain className="w-4 h-4" aria-hidden="true" />
                  {isSignedIn && (
                    <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-teal-300 ring-2 ring-slate-900" />
                  )}
                </button>
              )}

              {onOpenCompanyHub && (
                <button
                  type="button"
                  onClick={onOpenCompanyHub}
                  aria-label="FrontDesk Technology company info, project enquiry, and support"
                  title="Company Info, Enquiry & Support"
                  className="min-h-[42px] min-w-[42px] rounded-full bg-black/35 backdrop-blur-md border border-white/20 text-white hover:bg-black/50 flex items-center justify-center transition-colors shrink-0"
                >
                  <Building2 className="w-4 h-4" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={onOpenAccessibility}
                aria-label="Accessibility and privacy preferences"
                title="Accessibility & Privacy"
                className="min-h-[42px] min-w-[42px] rounded-full bg-black/35 backdrop-blur-md border border-white/20 text-white hover:bg-black/50 flex items-center justify-center transition-colors shrink-0"
              >
                <Accessibility className="w-4 h-4" aria-hidden="true" />
              </button>

              {onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  aria-label="API and presenter settings"
                  title="Owner Settings"
                  className="min-h-[42px] min-w-[42px] rounded-full bg-black/35 backdrop-blur-md border border-white/20 text-white hover:bg-black/50 flex items-center justify-center transition-colors shrink-0"
                >
                  <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Mobile Compact Quick Menu Button (prevents top bar overflow) */}
            <div className="relative md:hidden">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-expanded={mobileMenuOpen}
                aria-label="More options"
                className="min-h-[44px] min-w-[44px] rounded-full bg-black/35 backdrop-blur-md border border-white/20 text-white hover:bg-black/55 flex items-center justify-center transition-colors shrink-0"
              >
                {mobileMenuOpen ? (
                  <X className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <MoreVertical className="w-5 h-5" aria-hidden="true" />
                )}
              </button>

              {mobileMenuOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Close menu"
                    onClick={() => setMobileMenuOpen(false)}
                    className="fixed inset-0 z-30 cursor-default"
                  />
                  <div className="absolute right-0 top-[52px] z-40 w-56 rounded-2xl bg-white/95 backdrop-blur-xl border border-slate-200 shadow-2xl p-1.5 text-slate-900">
                    {onOpenShare && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onOpenShare();
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl hover:bg-slate-100 flex items-center gap-3 text-sm font-medium text-left"
                      >
                        <Share2 className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                        <span>Share FrontDesk</span>
                      </button>
                    )}
                    {onOpenMemory && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onOpenMemory();
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl hover:bg-slate-100 flex items-center justify-between gap-3 text-sm font-medium text-left"
                      >
                        <span className="flex items-center gap-3">
                          <Brain className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                          <span>Memory &amp; Account</span>
                        </span>
                        {isSignedIn && (
                          <span className="w-2 h-2 rounded-full bg-teal-600 shrink-0" />
                        )}
                      </button>
                    )}
                    {onOpenCompanyHub && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onOpenCompanyHub();
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl hover:bg-slate-100 flex items-center gap-3 text-sm font-medium text-left"
                      >
                        <Building2 className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                        <span>Company &amp; Support</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenAccessibility();
                      }}
                      className="w-full min-h-[44px] px-3 rounded-xl hover:bg-slate-100 flex items-center gap-3 text-sm font-medium text-left"
                    >
                      <Accessibility className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                      <span>Accessibility</span>
                    </button>
                    {typeof window !== "undefined" && window.self !== window.top && (
                      <a
                        href={window.location.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setMobileMenuOpen(false)}
                        className="w-full min-h-[44px] px-3 rounded-xl hover:bg-slate-100 flex items-center gap-3 text-sm font-medium text-left"
                      >
                        <ExternalLink className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                        <span>Open in New Tab</span>
                      </a>
                    )}
                    {onOpenSettings && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onOpenSettings();
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl hover:bg-slate-100 flex items-center gap-3 text-sm font-medium text-left border-t border-slate-100 mt-1 pt-1"
                      >
                        <SlidersHorizontal className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
                        <span>Owner Settings</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Compact Top Floating Alerts (Only When Triggered) */}
        <div className="relative z-20 px-3.5 sm:px-5 space-y-2 pointer-events-none">
          {screenBlockedBanner && (
            <div
              role="alert"
              className="pointer-events-auto max-w-xl mx-auto px-3.5 py-2.5 rounded-2xl bg-amber-50/95 backdrop-blur-md border border-amber-300 text-amber-950 flex flex-wrap items-center justify-between gap-2 shadow-lg text-xs"
            >
              <span className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                <span>Open in a new tab for live screen share, or upload a photo.</span>
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={typeof window !== "undefined" ? window.location.href : "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-full bg-teal-700 text-white font-semibold whitespace-nowrap"
                >
                  Open Tab
                </a>
                <button
                  type="button"
                  onClick={() => screenshotInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-full bg-amber-200 text-amber-950 font-semibold whitespace-nowrap"
                >
                  Upload
                </button>
                <button
                  type="button"
                  onClick={onDismissScreenBanner}
                  aria-label="Dismiss"
                  className="p-1 rounded-full hover:bg-amber-200/70"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="pointer-events-auto max-w-xl mx-auto px-3.5 py-2.5 rounded-2xl bg-rose-50/95 backdrop-blur-md border border-rose-300 text-rose-950 flex items-center justify-between gap-2 shadow-lg text-xs"
            >
              <span className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" aria-hidden="true" />
                <span className="leading-snug">{errorMessage}</span>
              </span>
              <button
                type="button"
                onClick={onDismissError}
                className="font-semibold text-rose-800 hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>

        {/* Floating PiP User Preview (Webcam Front/Rear, Screen Share, or Screenshot) */}
        <div
          className={`absolute right-3.5 sm:right-5 top-[72px] sm:top-[76px] z-20 w-[96px] sm:w-[136px] md:w-[152px] aspect-[3/4] sm:aspect-video rounded-2xl overflow-hidden border border-white/40 bg-black/50 backdrop-blur-md shadow-xl transition-opacity duration-200 ${
            activeFeed === "off" && !isCallActive ? "opacity-0 pointer-events-none" : "opacity-100"
          }`}
        >
          <video
            ref={pipVideoRef}
            autoPlay
            playsInline
            muted
            onLoadedData={onPipVideoLoadedData}
            className={`w-full h-full ${
              activeFeed === "webcam"
                ? `object-cover ${cameraFacing === "user" ? "-scale-x-100" : ""}`
                : "object-contain bg-black"
            } ${
              activeFeed === "webcam" || activeFeed === "screen"
                ? "block"
                : "hidden"
            } ${privacyBlur && (activeFeed === "screen" || activeFeed === "screenshot") ? "blur-lg opacity-40" : ""}`}
          />

          {activeFeed === "screenshot" && uploadedScreenshotUrl && (
            <img
              src={uploadedScreenshotUrl}
              alt="Uploaded photo preview"
              referrerPolicy="no-referrer"
              className={`w-full h-full object-contain bg-black ${
                privacyBlur ? "blur-lg opacity-40" : ""
              }`}
            />
          )}

          {(activeFeed === "off" ||
            (activeFeed === "webcam" && !isCameraOn)) && (
            <div className="w-full h-full flex flex-col items-center justify-center text-white/80 gap-1 p-2 text-center">
              <VideoOff className="w-4 h-4" aria-hidden="true" />
              <span className="text-[10px] font-medium">Camera off</span>
            </div>
          )}

          {/* Compact PiP Action Overlay */}
          <div className="absolute inset-x-1 bottom-1 flex items-center justify-between gap-1">
            {activeFeed === "webcam" && isCameraOn && (
              <button
                type="button"
                onClick={onFlipCamera}
                aria-label="Flip between front and rear camera"
                title="Flip camera"
                className="min-h-[28px] min-w-[28px] px-1.5 rounded-full bg-black/60 text-white text-[10px] font-medium flex items-center justify-center gap-1 hover:bg-black/80"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span className="hidden sm:inline">Flip</span>
              </button>
            )}

            {(activeFeed === "screen" || activeFeed === "screenshot") && (
              <button
                type="button"
                onClick={onTogglePrivacyBlur}
                title="Hide sensitive PINs or IDs from AI frames"
                className={`min-h-[28px] px-2 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 ${
                  privacyBlur
                    ? "bg-amber-400 text-slate-950"
                    : "bg-black/65 text-white hover:bg-black/85"
                }`}
              >
                {privacyBlur ? (
                  <EyeOff className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                )}
                <span>{privacyBlur ? "Blur on" : "Blur"}</span>
              </button>
            )}

            {activeFeed === "screenshot" && (
              <button
                type="button"
                onClick={onSwitchBackToWebcam}
                className="min-h-[28px] px-2 rounded-full bg-teal-600 text-white text-[10px] font-semibold"
              >
                Cam
              </button>
            )}
          </div>
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Signature Frosted Light Glass Bottom Dock (Matching Reference Mockup) */}
        <div className="relative z-20 safe-bottom px-3.5 sm:px-5 pt-2 flex flex-col items-center gap-2">
          {/* Active Creator / Video Nonstop Delivery Pill */}
          {isCallActive && contentFormat !== "conversation" && (
            <div className="max-w-full inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-3 py-1.5 rounded-2xl bg-teal-900/85 text-white text-[11px] font-semibold backdrop-blur-md border border-teal-400/30 shadow-md text-center">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  creatorAutoPaused ? "bg-amber-300" : "bg-emerald-300 animate-pulse"
                }`}
              />
              <span>
                {contentFormat === "youtube"
                  ? "YouTube"
                  : contentFormat === "social"
                    ? "Social"
                    : "Course"}
                {longFormPlan && longFormPlan.sections.length > 0
                  ? ` · ${longFormPlan.sections.filter((s) => s.status === "completed").length}/${longFormPlan.sections.length}`
                  : ""}
                <span className="hidden sm:inline">
                  {creatorAutoPaused ? " · Listening (paused)" : " · Nonstop · Always listening"}
                </span>
                <span className="sm:hidden">
                  {creatorAutoPaused ? " · Paused" : " · Listening"}
                </span>
              </span>
              {onToggleCreatorPause && (
                <button
                  type="button"
                  onClick={onToggleCreatorPause}
                  className="inline-flex items-center gap-1 min-h-[28px] px-2.5 py-0.5 rounded-full bg-white/20 hover:bg-white/30 text-[11px] font-bold transition-colors"
                >
                  {creatorAutoPaused ? (
                    <>
                      <Play className="w-2.5 h-2.5" aria-hidden="true" />
                      <span>Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-2.5 h-2.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  )}
                </button>
              )}
              {onContentFormatChange && (
                <button
                  type="button"
                  onClick={() => onContentFormatChange("conversation")}
                  aria-label="Exit nonstop video mode"
                  className="min-h-[28px] min-w-[28px] inline-flex items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/15"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* Transparent recording privacy control (shown whenever recording is active) */}
          {isRecording && onToggleRecordUserFace && (
            <button
              type="button"
              onClick={onToggleRecordUserFace}
              aria-pressed={recordUserFace}
              className="max-w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-black/65 hover:bg-black/80 text-white text-[11px] font-semibold backdrop-blur-sm transition-colors text-center"
            >
              {recordUserFace ? (
                <>
                  <span className="hidden sm:inline">Split-screen: AI + your face · Tap to hide face</span>
                  <span className="sm:hidden">AI + face · Tap to hide face</span>
                </>
              ) : (
                <>
                  <span className="hidden sm:inline">AI only · Tap to add face (split-screen video)</span>
                  <span className="sm:hidden">AI only · Tap to add face</span>
                </>
              )}
            </button>
          )}

          {/* Autoplay audio unlock pill (browsers sometimes mute initial auto-started audio until first tap) */}
          {isCallActive && isAudioSuspended && onResumeAudio && (
            <button
              type="button"
              onClick={onResumeAudio}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shadow-lg transition-colors"
            >
              <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tap to turn on live voice</span>
            </button>
          )}

          {/* Face-to-face Continue Conversation prompt shown after user ends a call */}
          {postCallActive && !isCallActive && (
            <div className="w-full max-w-md rounded-2xl bg-black/65 backdrop-blur-md border border-white/20 px-4 py-3 text-center text-white shadow-xl space-y-2.5">
              <p className="text-xs sm:text-sm font-medium leading-relaxed">
                {language === "rw"
                  ? "Ikiganiro kirahagaze. Urashaka ko dukomeza imbonankubone cyangwa urabanza gufata video no gusangiza abandi?"
                  : language === "fr"
                    ? "Conversation en pause. Souhaitez-vous continuer face à face, ou enregistrer et partager ce moment ?"
                    : "Conversation paused. Would you like to continue face-to-face, or save and share this clip?"}
              </p>
              <div className="flex items-center justify-center gap-2">
                {onContinueConversation && (
                  <button
                    type="button"
                    onClick={onContinueConversation}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shadow-sm transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {language === "rw"
                        ? "Komeza ikiganiro"
                        : language === "fr"
                          ? "Continuer"
                          : "Continue conversation"}
                    </span>
                  </button>
                )}
                {onClosePostCall && (
                  <button
                    type="button"
                    onClick={onClosePostCall}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors"
                  >
                    <span>
                      {language === "rw"
                        ? "Ndangije"
                        : language === "fr"
                          ? "Terminer"
                          : "Finish"}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Recorded conversation ready to download or share — shown ONLY after sound AND video are turned off */}
          {lastRecording && showDownloadOptions && !isRecording && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs font-medium text-slate-900 bg-white/95 backdrop-blur-md border border-slate-200 px-3.5 py-2 rounded-2xl shadow-lg max-w-xl">
              <span className="tabular-nums font-semibold mr-1">
                Saved ({formatRecTime(lastRecording.durationSec)})
              </span>
              <a
                href={lastRecording.url}
                download={lastRecording.filename}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-700 hover:bg-teal-800 text-white font-semibold whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Video</span>
              </a>
              {onOpenShare && (
                <button
                  type="button"
                  onClick={onOpenShare}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 font-semibold whitespace-nowrap"
                >
                  <Share2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Share</span>
                </button>
              )}
              {lastRecording.transcriptTxtUrl && lastRecording.transcriptTxtFilename && (
                <a
                  href={lastRecording.transcriptTxtUrl}
                  download={lastRecording.transcriptTxtFilename}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-semibold whitespace-nowrap"
                >
                  <FileText className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Transcript</span>
                </a>
              )}
              {lastRecording.transcriptSrtUrl && lastRecording.transcriptSrtFilename && (
                <a
                  href={lastRecording.transcriptSrtUrl}
                  download={lastRecording.transcriptSrtFilename}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-900 font-semibold whitespace-nowrap"
                >
                  <span>Captions (.srt)</span>
                </a>
              )}
              {lastRecording.chaptersTxtUrl && lastRecording.chaptersTxtFilename && (
                <a
                  href={lastRecording.chaptersTxtUrl}
                  download={lastRecording.chaptersTxtFilename}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 hover:bg-emerald-200 text-emerald-950 font-semibold whitespace-nowrap"
                >
                  <span>Chapters ({lastRecording.chaptersCount})</span>
                </a>
              )}
              <button
                type="button"
                onClick={onDismissLastRecording}
                aria-label="Dismiss saved recording"
                className="p-1 rounded-full text-slate-500 hover:text-slate-800 hover:bg-slate-100"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {recordingError && (
            <div className="flex items-center gap-2 text-[11px] font-medium text-rose-50 bg-rose-700/90 px-3 py-1.5 rounded-full max-w-md">
              <span className="truncate">{recordingError}</span>
              <button
                type="button"
                onClick={onDismissRecordingError}
                className="underline font-semibold shrink-0"
              >
                OK
              </button>
            </div>
          )}

          {/* Owner-only subtle voice fallback hint (regular users hear Gemini voice seamlessly without error clutter) */}
          {voiceNotice && language === "rw" && onOpenSettings ? (
            <div className="flex items-center gap-2 text-[11px] font-medium text-white/95 bg-black/55 backdrop-blur-sm px-3 py-1 rounded-full max-w-md">
              <span className="truncate">{voiceNotice}</span>
            </div>
          ) : null}

          <div className="w-full max-w-lg lg:max-w-xl bg-white/90 backdrop-blur-xl rounded-[28px] border border-white/75 shadow-2xl overflow-hidden text-slate-900">
            {/* 5 Primary Interaction Entry Options on Idle Stage ("What do you need help with?") */}
            {!isCallActive && (
              <div className="px-3.5 pt-3 pb-2.5 border-b border-slate-900/8 grid grid-cols-5 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onMissionChange("read");
                    onStartCall();
                  }}
                  className="min-h-[54px] px-1 py-1.5 rounded-2xl bg-slate-900/5 hover:bg-teal-50 text-slate-800 hover:text-teal-900 flex flex-col items-center justify-center gap-1 transition-colors"
                >
                  <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="text-[10px] font-semibold leading-none">Show</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleScreenShare}
                  className="min-h-[54px] px-1 py-1.5 rounded-2xl bg-slate-900/5 hover:bg-teal-50 text-slate-800 hover:text-teal-900 flex flex-col items-center justify-center gap-1 transition-colors"
                >
                  <Monitor className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="text-[10px] font-semibold leading-none">Screen</span>
                </button>
                <button
                  type="button"
                  onPointerEnter={onPrewarmSession}
                  onTouchStart={onPrewarmSession}
                  onFocus={onPrewarmSession}
                  onClick={onStartCall}
                  className="min-h-[54px] px-1 py-1.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white flex flex-col items-center justify-center gap-1 transition-colors"
                >
                  <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="text-[10px] font-semibold leading-none">Talk</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("doc");
                    if (window.innerWidth < 1024) setIsMobileSheetOpen(true);
                  }}
                  className="min-h-[54px] px-1 py-1.5 rounded-2xl bg-slate-900/5 hover:bg-teal-50 text-slate-800 hover:text-teal-900 flex flex-col items-center justify-center gap-1 transition-colors"
                >
                  <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="text-[10px] font-semibold leading-none">Doc</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("notes");
                    if (window.innerWidth < 1024) setIsMobileSheetOpen(true);
                  }}
                  className="min-h-[54px] px-1 py-1.5 rounded-2xl bg-slate-900/5 hover:bg-teal-50 text-slate-800 hover:text-teal-900 flex flex-col items-center justify-center gap-1 transition-colors"
                >
                  <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="text-[10px] font-semibold leading-none">Type</span>
                </button>
              </div>
            )}

            {/* Upper Row: Live Connection Status + Real-Time Caption + Waveform + Share */}
            <div className="px-4 sm:px-5 pt-3.5 pb-3 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1" aria-live="polite">
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-sm sm:text-base font-bold text-slate-900 leading-tight">
                    {statusHeadline}
                  </h1>
                  {isCallActive && (
                    <span className="text-[11px] text-slate-500 font-medium truncate">
                      · {currentMission.title}
                    </span>
                  )}
                </div>
                {accessibilityPrefs.liveCaptions && isCallActive && latestUser && (
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    You: {latestUser.text}
                  </p>
                )}
                <p className="text-xs sm:text-sm text-slate-700 leading-snug mt-0.5 line-clamp-2">
                  {captionBody}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                {/* Compact Reactive Audio Bars */}
                <div
                  className="flex items-center gap-[3px] h-7 px-1"
                  aria-hidden="true"
                >
                  {barWeights.map((weight, idx) => (
                    <span
                      key={idx}
                      className={`w-[3px] h-5 rounded-full transition-colors ${
                        effectiveSpeaking
                          ? "bg-teal-600 voice-bar-animate"
                          : isMicActive
                            ? "bg-emerald-600 voice-bar-animate"
                            : "bg-slate-400/70"
                      }`}
                      style={{
                        animationDelay: `${idx * 85}ms`,
                        transform: !isCallActive
                          ? `scaleY(${Math.max(0.28, weight * 0.55)})`
                          : activeLevel > 0.05
                            ? `scaleY(${Math.max(0.28, Math.min(1, 0.25 + activeLevel * weight * 0.9))})`
                            : `scaleY(${Math.max(0.25, weight * 0.4)})`,
                      }}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onToggleScreenShare}
                  aria-label={
                    activeFeed === "screen" ? "Stop screen share" : "Share screen or tab"
                  }
                  title={
                    activeFeed === "screen" ? "Stop screen share" : "Share screen or tab"
                  }
                  className={`min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center transition-colors ${
                    activeFeed === "screen"
                      ? "bg-teal-600 text-white"
                      : "bg-slate-900/5 hover:bg-slate-900/10 text-slate-800"
                  }`}
                >
                  {activeFeed === "screen" ? (
                    <MonitorOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Monitor className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {/* Lower Action Bar */}
            <div className="px-3 sm:px-4 py-2.5 bg-white/65 border-t border-slate-900/8 flex items-center justify-between gap-1.5 sm:gap-2">
              {/* Left: Status label (desktop) / compact sheet trigger (tablet/mobile) */}
              <button
                type="button"
                onClick={() => setIsMobileSheetOpen(true)}
                className="min-h-[44px] px-1.5 sm:px-2.5 py-1.5 rounded-2xl hover:bg-slate-900/5 transition-colors flex items-center gap-2 min-w-0 text-left lg:pointer-events-none"
              >
                <span className="w-9 h-9 rounded-xl bg-slate-900/6 flex items-center justify-center shrink-0 text-slate-800">
                  <Layers className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 hidden sm:block">
                  <span className="block text-xs font-bold text-slate-900 truncate">
                    {feedLabel}
                  </span>
                  <span className="flex items-center gap-0.5 text-[11px] text-slate-600 whitespace-nowrap lg:hidden">
                    <span>Modes &amp; board</span>
                    <ChevronUp className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </span>
                  <span className="hidden lg:block text-[11px] text-slate-600 whitespace-nowrap">
                    {dataSaver ? "Data-Saver on" : "Low-latency live"}
                  </span>
                </span>
              </button>

              {/* Right: Camera + Record + Mic + Call/Hangup */}
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onToggleCamera}
                  aria-label={isCameraOn ? "Turn off camera" : "Turn on camera"}
                  title={isCameraOn ? "Turn off camera" : "Turn on camera"}
                  className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center transition-colors ${
                    !isCameraOn
                      ? "bg-slate-900/10 text-slate-600"
                      : "bg-slate-900/6 hover:bg-slate-900/12 text-slate-900"
                  }`}
                >
                  {isCameraOn ? (
                    <Video className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <VideoOff className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>

                {onToggleRecording && (
                  <button
                    type="button"
                    onClick={onToggleRecording}
                    disabled={!isCallActive && !isRecording}
                    aria-pressed={isRecording}
                    aria-label={isRecording ? "Stop saving conversation locally" : "Save conversation clip locally"}
                    title={isRecording ? "Stop saving locally" : "Save conversation clip locally"}
                    className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center transition-colors disabled:opacity-40 ${
                      isRecording
                        ? "bg-teal-700 hover:bg-teal-800 text-white"
                        : "bg-slate-900/6 hover:bg-slate-900/12 text-slate-900"
                    }`}
                  >
                    {isRecording ? (
                      <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    ) : (
                      <Disc className="w-4 h-4 text-teal-700" aria-hidden="true" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={onToggleMute}
                  disabled={!isCallActive}
                  aria-label={isMicActive ? "Mute microphone" : "Unmute microphone"}
                  title={
                    !isCallActive
                      ? "Voice starts automatically when the call begins"
                      : isMicActive
                        ? "Voice is on · Tap to mute"
                        : "Microphone muted · Tap to unmute"
                  }
                  className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center transition-colors disabled:opacity-40 ${
                    isCallActive && !isMicActive
                      ? "bg-amber-200 text-amber-950"
                      : isCallActive && isMicActive
                        ? "bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100"
                        : "bg-slate-900/6 hover:bg-slate-900/12 text-slate-900"
                  }`}
                >
                  {isMicActive ? (
                    <Mic className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <MicOff className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>

                {!isCallActive ? (
                  <button
                    type="button"
                    onPointerEnter={onPrewarmSession}
                    onTouchStart={onPrewarmSession}
                    onFocus={onPrewarmSession}
                    onClick={onStartCall}
                    className="min-h-[44px] px-4 sm:px-5 rounded-full bg-teal-600 hover:bg-teal-700 active:scale-[0.98] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-sm transition-all whitespace-nowrap shrink-0"
                  >
                    <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Call</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onEndCall}
                    aria-label="End conversation"
                    className="min-h-[44px] min-w-[44px] rounded-full bg-rose-500 hover:bg-rose-600 active:scale-[0.98] text-white flex items-center justify-center shadow-sm transition-all shrink-0"
                  >
                    <PhoneOff className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
            {/* Mobile 1-Tap Thumb Bar — instant access to every FrontDesk tool */}
            <nav
              aria-label="Quick workspace tools"
              className="lg:hidden grid grid-cols-6 border-t border-slate-900/8 bg-white/80"
            >
              {(
                [
                  { id: "missions", label: "Modes" },
                  { id: "find", label: "Find" },
                  { id: "doc", label: "Doc" },
                  { id: "steps", label: "Steps" },
                  { id: "board", label: "Board" },
                  { id: "notes", label: "Notes" },
                ] as { id: CompanionTab; label: string }[]
              ).map((tab) => {
                const isSelected = isMobileSheetOpen && activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      if (tab.id === "board" && !isBlackboardOpen) {
                        onToggleBlackboard();
                      }
                      setIsMobileSheetOpen(true);
                    }}
                    className={`min-h-[44px] px-1 text-[11px] font-semibold transition-colors flex items-center justify-center whitespace-nowrap ${
                      isSelected
                        ? "text-teal-800 bg-teal-50/90"
                        : "text-slate-700 hover:bg-slate-900/5"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </main>

      {/* Desktop & Wide Tablet Side Companion Rail */}
      <aside
        aria-label="FrontDesk Companion Workspace"
        className="hidden lg:flex flex-col w-[368px] xl:w-[404px] h-full bg-white border border-slate-200/90 rounded-[32px] p-4 shadow-sm shrink-0 overflow-hidden"
      >
        {renderCompanionContent()}
      </aside>

      {/* Mobile & Tablet Slide-Up Bottom Sheet */}
      {isMobileSheetOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end bg-black/45 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Modes, Steps, Blackboard, and Notes"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsMobileSheetOpen(false);
          }}
        >
          <div className="bg-white rounded-t-[28px] max-h-[92dvh] h-[84dvh] flex flex-col shadow-2xl overflow-hidden safe-bottom">
            <div className="pt-2.5 flex justify-center shrink-0">
              <span className="w-10 h-1.5 rounded-full bg-slate-300" aria-hidden="true" />
            </div>
            <div className="px-4 pt-1 pb-2 flex items-center justify-between border-b border-slate-100 shrink-0">
              <span className="font-display text-base font-bold text-slate-900">
                FrontDesk Tools
              </span>
              <button
                type="button"
                onClick={() => setIsMobileSheetOpen(false)}
                aria-label="Close panel"
                className="min-h-[44px] min-w-[44px] rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 p-3.5 sm:p-4 min-h-0 overflow-hidden">
              {renderCompanionContent()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
