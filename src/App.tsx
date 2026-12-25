import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityDrawer } from "./components/AccessibilityDrawer";
import { ApiSettingsDrawer } from "./components/ApiSettingsDrawer";
import { CompanyHubDrawer } from "./components/CompanyHubDrawer";
import { FrontDeskLanding } from "./components/FrontDeskLanding";
import { MemoryPrivacyDrawer } from "./components/MemoryPrivacyDrawer";
import { ShareDialog } from "./components/ShareDialog";
import { VideoCallStage, type ActivePipFeed } from "./components/VideoCallStage";
import { useLiveSession } from "./hooks/useLiveSession";
import { useConversationRecorder } from "./hooks/useConversationRecorder";
import { useUserMemory } from "./hooks/useUserMemory";
import {
  DEFAULT_MALE_FACE_ID,
  DEFAULT_VOICE_NAME,
  PRESET_SIMLI_FACES,
  useSimliPresenter,
} from "./hooks/useSimliPresenter";
import {
  analyzeUploadedDocument,
  speakTextAloud,
  stopSpeakingAloud,
} from "./services/documentService";
import {
  DEFAULT_ACCESSIBILITY_PREFS,
  clearAllLocalMemory,
  deleteSavedTask,
  loadAccessibilityPrefs,
  loadLanguagePref,
  loadPresenterPrefs,
  loadSavedTasks,
  saveAccessibilityPrefs,
  saveLanguagePref,
  savePresenterPrefs,
  saveTaskFromCopilot,
  saveTaskFromDocument,
} from "./services/memoryService";
import type {
  AccessibilityPrefs,
  AgentTaskOutcome,
  AnalysisKind,
  ApiSettingsConfig,
  AppMode,
  BlackboardLesson,
  BlackboardQuiz,
  CompanyKnowledgeBase,
  ContentFormat,
  ConversationContextMemory,
  CopilotState,
  DocumentAnalysisResult,
  GeminiVoiceName,
  KnowledgeApprovalStatus,
  LanguageCode,
  LongFormPlan,
  MissionId,
  ProjectEnquiryRecord,
  RecordedChapter,
  ResearchResult,
  SavedTaskRecord,
  ServerConfigStatus,
  SupportTicketRecord,
} from "./types";
import {
  captureVideoFrameAsJpeg,
  compressImageFileToJpeg,
} from "./utils/screenCapture";
import { getApiUrl } from "./utils/backendUrl";

function buildSmartOpeningCue(options: {
  sourceKind: "webcam" | "screen" | "audio";
  isLowLight: boolean;
  latestSavedTask: SavedTaskRecord | null;
  latestDocument: DocumentAnalysisResult | null;
  mission: MissionId;
}): string {
  const { sourceKind, isLowLight, latestSavedTask, latestDocument, mission } =
    options;

  const unfinishedTask =
    latestSavedTask && latestSavedTask.status === "in_progress"
      ? latestSavedTask
      : null;
  const nextTaskStep = unfinishedTask
    ? unfinishedTask.steps.find((s) => s.status === "active") ??
      unfinishedTask.steps.find((s) => s.status === "pending")
    : null;

  const baseRules =
    "You just started a live call as the user opened the app. Speak immediately in a warm, natural, observant conversational tone — never say a robotic 'How can I help you today?'. Keep it transparent that you are FrontDesk AI (never falsely claim to be a human). Keep your opening to 2 crisp spoken sentences in the user's selected language: notice what you see right now, then offer a concrete easy starting question.";

  if (unfinishedTask && nextTaskStep) {
    const lightNote =
      sourceKind === "webcam" && isLowLight
        ? " Also casually note their room looks a bit dark."
        : "";
    return `${baseRules} Pick up right where they left off: warmly ask if their saved task "${unfinishedTask.title}" (next step: "${nextTaskStep.label}") worked out or if they want to jump back in right now.${lightNote}`;
  }

  if (latestDocument && sourceKind !== "screen") {
    const firstNote =
      latestDocument.warnings[0] ||
      latestDocument.recommended[0] ||
      latestDocument.spokenSummary;
    return `${baseRules} Reference the document they just analyzed ("${latestDocument.title}") and lead with the single most important takeaway (${firstNote.slice(0, 120)}). Ask if they want to go step by step.`;
  }

  if (sourceKind === "screen") {
    return `${baseRules} Look at the shared screen right now, name what is open in a few words, and give ONE clear first action or click immediately.`;
  }

  if (sourceKind === "audio") {
    return `${baseRules} Greet them warmly as FrontDesk AI right away — their camera is off or not shared yet, which is totally fine — and immediately invite them in with one quick question asking what they want to tackle (like checking a document, a suspicious message, a screen task, finding jobs, translating, or learning).`;
  }

  if (isLowLight) {
    return `${baseRules} The camera frame is very dark/silhouette-like. Acknowledge that warmly and lightly once ('Pretty dark on your side — totally fine, I'm listening'), then ask what they're working on so you can jump in right away.`;
  }

  const missionHook =
    mission === "scam"
      ? "Ask them to hold up the suspicious message or payment request so you can check it right now."
      : mission === "read"
        ? "Tell them to hold the paper, receipt, or form steady so you can read the key takeaway right away."
        : mission === "interview"
          ? "Jump right into interview mode warmly with one quick opener question."
          : mission === "teach"
            ? "Ask what one topic they want to knock out together on the board."
            : "React naturally to what you visibly see on camera (setting, lighting, document, phone, or person), then jump right in with one friendly question asking what they want to work on together (a form, message, document, job search, translation, or lesson).";

  return `${baseRules} ${missionHook}`;
}

export default function App() {
  const [mode, setMode] = useState<AppMode>("copilot");
  const [mission, setMission] = useState<MissionId>("live");
  const [language, setLanguage] = useState<LanguageCode>(() => {
    try {
      const param = new URLSearchParams(window.location.search).get("lang");
      if (param === "rw" || param === "en" || param === "fr") return param;
    } catch {
      // ignore
    }
    return loadLanguagePref();
  });
  const [sharedTopic] = useState<string>(() => {
    try {
      return (new URLSearchParams(window.location.search).get("topic") || "")
        .trim()
        .slice(0, 80);
    } catch {
      return "";
    }
  });
  const [dataSaver, setDataSaver] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAccessibilityOpen, setIsAccessibilityOpen] = useState(false);
  const [isCompanyHubOpen, setIsCompanyHubOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isMemoryOpen, setIsMemoryOpen] = useState(false);
  const [showLanding, setShowLanding] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("view") === "app" || Boolean(params.get("topic")?.trim())) {
        return false;
      }
    } catch {
      // ignore
    }
    return true;
  });
  const [postCallActive, setPostCallActive] = useState(false);
  const userMemory = useUserMemory(language);
  const OWNER_ADMIN_EMAIL = "generaskagiraneza@gmail.com";
  const isOwnerAdmin = Boolean(
    userMemory.user?.emailVerified &&
      userMemory.user.email?.toLowerCase() === OWNER_ADMIN_EMAIL
  );
  useEffect(() => {
    if (!isOwnerAdmin && isSettingsOpen) {
      setIsSettingsOpen(false);
    }
  }, [isOwnerAdmin, isSettingsOpen]);
  const [companyKb, setCompanyKb] = useState<CompanyKnowledgeBase | null>(null);
  const [projectEnquiries, setProjectEnquiries] = useState<
    ProjectEnquiryRecord[]
  >([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicketRecord[]>(
    []
  );
  const [accessibilityPrefs, setAccessibilityPrefs] =
    useState<AccessibilityPrefs>(() => loadAccessibilityPrefs());
  const [savedTasks, setSavedTasks] = useState<SavedTaskRecord[]>(() =>
    loadSavedTasks()
  );
  const [isAnalyzingDocument, setIsAnalyzingDocument] = useState(false);
  const [documentError, setDocumentError] = useState<string | null>(null);
  const [documentResult, setDocumentResult] =
    useState<DocumentAnalysisResult | null>(null);
  const [isResearching, setIsResearching] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);
  const [researchResult, setResearchResult] = useState<ResearchResult | null>(
    null
  );
  const [agentOutcome, setAgentOutcome] = useState<AgentTaskOutcome | null>(
    null
  );
  const [longFormPlan, setLongFormPlan] = useState<LongFormPlan | null>(null);
  const [contentFormat, setContentFormat] =
    useState<ContentFormat>("conversation");
  const [creatorAutoPaused, setCreatorAutoPaused] = useState(false);
  const [recordedChapters, setRecordedChapters] = useState<RecordedChapter[]>([]);
  const [conversationMemory, setConversationMemory] =
    useState<ConversationContextMemory | null>(null);
  const [callStartedAt, setCallStartedAt] = useState<number | null>(null);
  const autoContinueCountRef = useRef(0);
  const autoContinueTimerRef = useRef<number | null>(null);
  const modeActivatedAtRef = useRef<number>(0);
  const lastHandledUserInputAtRef = useRef<number>(0);
  const recordingStartedAtRef = useRef<number>(0);
  const lastHandledTurnFinishRef = useRef(0);
  const lastDetectedUserEntryIdRef = useRef<string | null>(null);
  const longFormPlanRef = useRef<LongFormPlan | null>(null);

  const [isCallActive, setIsCallActive] = useState(false);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<"user" | "environment">(
    "user"
  );
  const [activeFeed, setActiveFeed] = useState<ActivePipFeed>("off");
  const [privacyBlur, setPrivacyBlur] = useState(false);
  const [screenBlockedBanner, setScreenBlockedBanner] = useState(false);
  const [uploadedScreenshotUrl, setUploadedScreenshotUrl] = useState<
    string | null
  >(null);
  const [isBlackboardOpen, setIsBlackboardOpen] = useState(false);

  const [configStatus, setConfigStatus] = useState<ServerConfigStatus | null>(
    null
  );
  const [apiSettings, setApiSettings] = useState<ApiSettingsConfig>(() => {
    const saved = loadPresenterPrefs(DEFAULT_MALE_FACE_ID, DEFAULT_VOICE_NAME);
    return {
      simliFaceId: saved.simliFaceId,
      voiceName: saved.voiceName,
      simliApiKeyOverride: "",
      ijwiLabApiKeyOverride: "",
      enableSimliAvatar: true,
    };
  });

  const [copilotState, setCopilotState] = useState<CopilotState | null>(null);
  const [blackboardLesson, setBlackboardLesson] =
    useState<BlackboardLesson | null>(null);
  const [blackboardQuiz, setBlackboardQuiz] =
    useState<BlackboardQuiz | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [recordUserFace, setRecordUserFace] = useState(false);

  const pipVideoRef = useRef<HTMLVideoElement | null>(null);
  const webcamStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const hasGreetedThisCallRef = useRef(false);
  const didAutoStartRef = useRef(false);
  const autoRecordedThisCallRef = useRef(false);
  const lastFrameSigRef = useRef<string>("");
  const lastFrameSentAtRef = useRef<number>(0);

  const isCallActiveRef = useRef(isCallActive);
  const activeFeedRef = useRef(activeFeed);
  const isCameraOnRef = useRef(isCameraOn);
  const cameraFacingRef = useRef(cameraFacing);
  const privacyBlurRef = useRef(privacyBlur);
  const dataSaverRef = useRef(dataSaver);
  const savedTasksRef = useRef(savedTasks);
  const documentResultRef = useRef(documentResult);
  const missionRef = useRef(mission);
  const proactivityRef = useRef(accessibilityPrefs.proactivity);
  const lowLightNoticedRef = useRef(false);

  useEffect(() => {
    isCallActiveRef.current = isCallActive;
  }, [isCallActive]);
  useEffect(() => {
    activeFeedRef.current = activeFeed;
  }, [activeFeed]);
  useEffect(() => {
    isCameraOnRef.current = isCameraOn;
  }, [isCameraOn]);
  useEffect(() => {
    cameraFacingRef.current = cameraFacing;
  }, [cameraFacing]);
  useEffect(() => {
    privacyBlurRef.current = privacyBlur;
  }, [privacyBlur]);
  useEffect(() => {
    dataSaverRef.current = dataSaver;
  }, [dataSaver]);
  useEffect(() => {
    savedTasksRef.current = savedTasks;
  }, [savedTasks]);
  useEffect(() => {
    documentResultRef.current = documentResult;
  }, [documentResult]);
  useEffect(() => {
    missionRef.current = mission;
  }, [mission]);
  useEffect(() => {
    proactivityRef.current = accessibilityPrefs.proactivity;
  }, [accessibilityPrefs.proactivity]);

  const loadConfigStatus = useCallback(() => {
    fetch(getApiUrl("/api/config/status"), { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((status: ServerConfigStatus) => {
        setConfigStatus(status);
      })
      .catch(() => setConfigStatus(null));
  }, []);

  useEffect(() => {
    loadConfigStatus();
  }, [loadConfigStatus]);

  const loadCompanyHubData = useCallback(() => {
    void fetch(getApiUrl("/api/company/kb"), { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((kb: CompanyKnowledgeBase | null) => {
        if (kb) setCompanyKb(kb);
      })
      .catch(() => undefined);
    void fetch(getApiUrl("/api/company/enquiries"), { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { enquiries?: ProjectEnquiryRecord[] } | null) => {
        if (data?.enquiries) setProjectEnquiries(data.enquiries);
      })
      .catch(() => undefined);
    void fetch(getApiUrl("/api/company/tickets"), { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { tickets?: SupportTicketRecord[] } | null) => {
        if (data?.tickets) setSupportTickets(data.tickets);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    loadCompanyHubData();
  }, [loadCompanyHubData]);

  const simli = useSimliPresenter({
    apiSettings,
    dataSaver,
  });

  const handleCopilotUpdate = useCallback((update: CopilotState) => {
    setCopilotState(update);
  }, []);

  const handleBlackboardLesson = useCallback((lesson: BlackboardLesson) => {
    setBlackboardLesson(lesson);
  }, []);

  const handleBlackboardQuiz = useCallback((quiz: BlackboardQuiz) => {
    setBlackboardQuiz(quiz);
  }, []);

  const handleResearchResult = useCallback((result: ResearchResult) => {
    setResearchResult(result);
    setResearchError(null);
  }, []);

  const handleAgentOutcome = useCallback((outcome: AgentTaskOutcome) => {
    setAgentOutcome(outcome);
  }, []);

  const handleLongFormPlan = useCallback((plan: LongFormPlan) => {
    setLongFormPlan(plan);
    longFormPlanRef.current = plan;
    // Automatically log YouTube chapter timestamp whenever a new section goes active
    const active = plan.sections.find((s) => s.status === "active");
    if (active && recordingStartedAtRef.current > 0) {
      const offsetMs = Math.max(0, Date.now() - recordingStartedAtRef.current);
      setRecordedChapters((prev) =>
        prev.some((c) => c.title.toLowerCase() === active.title.trim().toLowerCase())
          ? prev
          : [...prev, { title: active.title.trim(), offsetMs }]
      );
    }
  }, []);

  const handleConversationMemory = useCallback(
    (memory: ConversationContextMemory) => {
      setConversationMemory(memory);
    },
    []
  );

  const handleProjectEnquiry = useCallback((enquiry: ProjectEnquiryRecord) => {
    setProjectEnquiries((prev) =>
      prev.some((p) => p.reference === enquiry.reference) ? prev : [enquiry, ...prev]
    );
  }, []);

  const handleSupportTicket = useCallback((ticket: SupportTicketRecord) => {
    setSupportTickets((prev) =>
      prev.some((t) => t.reference === ticket.reference) ? prev : [ticket, ...prev]
    );
  }, []);

  const live = useLiveSession({
    mode,
    mission,
    language,
    proactivity: accessibilityPrefs.proactivity,
    simpleLanguage: accessibilityPrefs.simpleLanguage,
    depthLevel: accessibilityPrefs.depthLevel,
    responseFormat: accessibilityPrefs.responseFormat,
    contentFormat,
    returningUserContext: userMemory.returningUserContext,
    dataSaver,
    apiSettings,
    hasIjwiLabServerKey: Boolean(configStatus?.hasIjwiLabKey),
    isSimliActive: simli.isSimliActive,
    onStartSimli: simli.startSimli,
    onSendSimliPcm16: simli.sendPcm16Audio,
    onClearSimliBuffer: simli.clearAudioBuffer,
    onCopilotUpdate: handleCopilotUpdate,
    onBlackboardLesson: handleBlackboardLesson,
    onBlackboardQuiz: handleBlackboardQuiz,
    onResearchResult: handleResearchResult,
    onAgentOutcome: handleAgentOutcome,
    onLongFormPlan: handleLongFormPlan,
    onConversationMemory: handleConversationMemory,
    onProjectEnquiry: handleProjectEnquiry,
    onSupportTicket: handleSupportTicket,
  });

  const activePresenterObj = PRESET_SIMLI_FACES.find(
    (f) => f.id === apiSettings.simliFaceId
  );
  const activePresenterName = activePresenterObj?.name ?? "FrontDesk";
  const activePresenterGender: "male" | "female" =
    activePresenterObj?.gender ?? "male";

  const recorder = useConversationRecorder({
    simliVideoRef: simli.videoRef,
    simliAudioRef: simli.audioRef,
    pipVideoRef,
    showSimliVideo:
      !dataSaver && apiSettings.enableSimliAvatar && simli.simliState === "connected",
    activeFeed,
    cameraFacing,
    privacyBlur,
    includeUserVideo: recordUserFace,
    isSpeaking: simli.simliSpeaking || live.outputLevel >= 0.03,
    isMicActive: live.isMicActive,
    outputLevel: live.outputLevel,
    inputLevel: live.inputLevel,
    presenterGender: activePresenterGender,
    language,
    chapters: recordedChapters,
    getMicStream: live.getMicMediaStream,
    getAiOutputStream: live.getOutputMediaStream,
    latestTranscripts: live.transcripts,
    presenterName: activePresenterName,
  });

  // Track exact recording start clock so chapter timestamps stay accurate
  useEffect(() => {
    if (recorder.isRecording && recordingStartedAtRef.current === 0) {
      recordingStartedAtRef.current = Date.now();
    } else if (!recorder.isRecording) {
      recordingStartedAtRef.current = 0;
    }
  }, [recorder.isRecording]);

  // Helper to detect explicit video/social/course creation requests in EN, RW, or FR
  const detectContentFormatFromText = useCallback((raw: string): ContentFormat | null => {
    const t = raw.toLowerCase();
    if (/\b(youtube|yt video|full video|long video|video ya youtube)\b/.test(t)) {
      return "youtube";
    }
    if (/\b(tiktok|reels?|shorts?|instagram|social media|video y[' ]?imbuga)\b/.test(t)) {
      return "social";
    }
    if (/\b(course video|full course|lesson video|create a course|isomo rya video|tegur[ae] isomo)\b/.test(t)) {
      return "course";
    }
    if (
      /\b(create|make|prepare|record|produce|generate)\s+(a\s+|me\s+a\s+)?video\b/.test(t) ||
      /\b(kora|fata|tegur[ae])\s+video\b/.test(t) ||
      /\b(prépare|crée|fais)\s+une\s+vidéo\b/.test(t)
    ) {
      return "youtube";
    }
    return null;
  }, []);

  // Helpers for voice/text pause & resume commands in EN, RW, and FR
  const detectCreatorPauseIntent = useCallback((raw: string): boolean => {
    const t = raw.toLowerCase();
    return /\b(wait|hold on|hang on|pause|stop|one second|one moment|buretse|hagarara|rindira|attends?|arr[êe]te[rz]?|stoppe[rz]?)\b/.test(
      t
    );
  }, []);

  const detectCreatorResumeIntent = useCallback((raw: string): boolean => {
    const t = raw.toLowerCase();
    return (
      /\b(continue|keep going|go on|resume|carry on|proceed|next section|next chapter|komeza|twikomereze|continue[rz]?|reprends?|reprenez)\b/.test(
        t
      ) && !/\b(don'?t|do not|wait|stop|pause|buretse|hagarara|arr[êe]te)\b/.test(t)
    );
  }, []);

  const clearPendingAutoContinue = useCallback(() => {
    if (autoContinueTimerRef.current !== null) {
      window.clearTimeout(autoContinueTimerRef.current);
      autoContinueTimerRef.current = null;
    }
  }, []);

  // Immediately cancel any pending auto-continue cue the instant the user speaks or interrupts
  useEffect(() => {
    if (live.lastUserInputAt === 0) return;
    if (live.lastUserInputAt === lastHandledUserInputAtRef.current) return;
    lastHandledUserInputAtRef.current = live.lastUserInputAt;
    clearPendingAutoContinue();
  }, [clearPendingAutoContinue, live.lastUserInputAt]);

  // Listen to every spoken/transcribed user utterance in real time:
  // - Auto-switch into Creator Mode when asked to create a video
  // - Pause auto-continue on explicit pause words OR substantive interruptions/questions during Video/Social/Course mode
  //   (so the AI can react freely and ask if the user wants to continue or change anything!)
  // - Resume auto-continue immediately on continue/komeza/resume commands
  useEffect(() => {
    const lastUser = [...live.transcripts]
      .reverse()
      .find((entry) => entry.speaker === "user" && entry.text.trim().length > 1);
    if (!lastUser) return;

    const text = lastUser.text.trim();
    const detected = detectContentFormatFromText(text);

    if (detected && contentFormat === "conversation") {
      if (lastUser.isFinal) {
        lastDetectedUserEntryIdRef.current = lastUser.id;
      }
      setContentFormat(detected);
      setCreatorAutoPaused(false);
      modeActivatedAtRef.current = Date.now();
      autoContinueCountRef.current = 0;
      return;
    }

    if (contentFormat === "conversation") {
      if (lastUser.isFinal) {
        lastDetectedUserEntryIdRef.current = lastUser.id;
      }
      return;
    }

    // Already inside YouTube / Social / Course mode: ALWAYS listen & react immediately
    if (detectCreatorPauseIntent(text)) {
      clearPendingAutoContinue();
      setCreatorAutoPaused(true);
      if (lastUser.isFinal) {
        lastDetectedUserEntryIdRef.current = lastUser.id;
      }
      return;
    }

    if (detectCreatorResumeIntent(text)) {
      setCreatorAutoPaused(false);
      lastHandledTurnFinishRef.current = live.turnFinishedCount;
      if (lastUser.isFinal) {
        lastDetectedUserEntryIdRef.current = lastUser.id;
      }
      return;
    }

    // Only treat non-pause/non-resume speech as a mid-video interruption once the video has started
    // (so speaking your very first topic after picking YouTube/Social/Course mode never self-pauses)
    const videoAlreadyStarted =
      Boolean(longFormPlanRef.current) ||
      autoContinueCountRef.current > 0 ||
      live.turnFinishedCount > 0;
    const isFreshModePrompt =
      Date.now() - modeActivatedAtRef.current < 3500 &&
      (Boolean(detected) || !longFormPlanRef.current);

    if (
      videoAlreadyStarted &&
      !isFreshModePrompt &&
      !detected &&
      lastUser.id !== lastDetectedUserEntryIdRef.current &&
      text.length > 2
    ) {
      // User spoke/asked something mid-video: cancel auto-continue timer and yield so AI reacts & can ask to continue
      clearPendingAutoContinue();
      setCreatorAutoPaused(true);
      if (lastUser.isFinal) {
        lastDetectedUserEntryIdRef.current = lastUser.id;
      }
    } else if (lastUser.isFinal) {
      lastDetectedUserEntryIdRef.current = lastUser.id;
    }
  }, [
    clearPendingAutoContinue,
    contentFormat,
    detectContentFormatFromText,
    detectCreatorPauseIntent,
    detectCreatorResumeIntent,
    live.transcripts,
    live.turnFinishedCount,
  ]);

  // Nonstop auto-continue engine for YouTube / Social / Course modes:
  // Defaults to delivering every chapter straight through when uninterrupted,
  // but immediately cancels and pauses whenever the user speaks, interrupts, or types.
  useEffect(() => {
    if (!isCallActive || contentFormat === "conversation" || creatorAutoPaused) {
      clearPendingAutoContinue();
      return;
    }
    if (live.turnFinishedCount === 0) return;
    if (live.turnFinishedCount === lastHandledTurnFinishRef.current) return;
    lastHandledTurnFinishRef.current = live.turnFinishedCount;

    const plan = longFormPlanRef.current;
    const hasUserTopic = live.transcripts.some(
      (entry) => entry.speaker === "user" && entry.text.trim().length > 2
    );
    if (!plan && !hasUserTopic) {
      return;
    }
    if (plan && plan.sections.length > 0) {
      const remaining = plan.sections.filter((s) => s.status !== "completed");
      if (remaining.length === 0) {
        // Every chapter and outro finished cleanly!
        return;
      }
    }

    if (autoContinueCountRef.current >= 14) {
      // Safety cap against infinite loops if model omits marking the final section completed
      setCreatorAutoPaused(true);
      return;
    }

    const scheduledForUserInputAt = live.lastUserInputAt;
    clearPendingAutoContinue();
    autoContinueTimerRef.current = window.setTimeout(() => {
      autoContinueTimerRef.current = null;
      if (!isCallActiveRef.current) return;
      // Double-check user didn't speak or interrupt while the timer was counting down
      if (lastHandledUserInputAtRef.current !== scheduledForUserInputAt) return;
      const latestPlan = longFormPlanRef.current;
      const remainingSections = latestPlan
        ? latestPlan.sections.filter((s) => s.status !== "completed")
        : [];
      if (latestPlan && latestPlan.sections.length > 0 && remainingSections.length === 0) {
        return;
      }

      autoContinueCountRef.current += 1;
      const nextSec = remainingSections[0];
      const cue = nextSec
        ? `[CREATOR AUTO-CONTINUE — DO NOT ASK TO CONTINUE]: You just finished the previous segment with no interruption from the user. Mark the previous section 'completed' and "${nextSec.title}" 'active' via update_long_form_plan, then immediately deliver "${nextSec.title}" naturally and thoroughly for our ${contentFormat} video without asking the user if they want to continue. (If the user speaks at any moment, stop immediately and respond to them.) If this is the final closing outro, mark ALL sections 'completed' when finished.`
        : `[CREATOR AUTO-CONTINUE — DO NOT ASK TO CONTINUE]: Continue seamlessly with the next section of the ${contentFormat} video right away without asking permission or repeating yourself. Call update_long_form_plan to track sections, and mark ALL sections 'completed' once the final outro is finished. (If the user speaks at any moment, stop immediately and respond to them.)`;

      live.sendSilentCue(cue);
    }, 1200);

    return () => {
      clearPendingAutoContinue();
    };
  }, [
    clearPendingAutoContinue,
    contentFormat,
    creatorAutoPaused,
    isCallActive,
    live,
    live.lastUserInputAt,
    live.turnFinishedCount,
  ]);

  const [hadActiveMediaThisCall, setHadActiveMediaThisCall] = useState(false);
  const hasAnyMediaActive =
    live.isMicActive || isCameraOn || activeFeed === "screen";

  useEffect(() => {
    if (!isCallActive) {
      setHadActiveMediaThisCall(false);
      return;
    }
    if (hasAnyMediaActive) {
      setHadActiveMediaThisCall(true);
    }
  }, [hasAnyMediaActive, isCallActive]);

  const isSoundAndVideoOff =
    !isCallActive || (hadActiveMediaThisCall && !hasAnyMediaActive);

  // Automatically hide the opening portrait image once interaction or recording begins
  useEffect(() => {
    if (
      isCallActive ||
      recorder.isRecording ||
      live.transcripts.length > 0 ||
      Boolean(documentResult) ||
      Boolean(researchResult)
    ) {
      setHasInteracted(true);
    }
  }, [
    documentResult,
    isCallActive,
    live.transcripts.length,
    recorder.isRecording,
    researchResult,
  ]);

  // Automatically start local clip saving once per active call (AI + voice by default, user's face hidden)
  useEffect(() => {
    if (!isCallActive) {
      autoRecordedThisCallRef.current = false;
      return;
    }
    if (
      !autoRecordedThisCallRef.current &&
      !recorder.isRecording &&
      (live.isConnected || hasAnyMediaActive)
    ) {
      autoRecordedThisCallRef.current = true;
      recorder.startRecording();
    }
  }, [hasAnyMediaActive, isCallActive, live.isConnected, recorder]);

  // Automatically stop & finalize local recording when user ends call or turns off active sound AND video
  useEffect(() => {
    if (isSoundAndVideoOff && recorder.isRecording) {
      recorder.stopRecording();
    }
  }, [isSoundAndVideoOff, recorder]);

  // Keep PiP <video> srcObject synchronized with active feed
  const attachPipStream = useCallback(() => {
    const videoEl = pipVideoRef.current;
    if (!videoEl) return;
    const stream =
      activeFeed === "screen"
        ? screenStreamRef.current
        : activeFeed === "webcam" && isCameraOn
          ? webcamStreamRef.current
          : null;
    if (videoEl.srcObject !== stream) {
      videoEl.srcObject = stream;
      if (stream) {
        void videoEl.play().catch(() => undefined);
      }
    }
  }, [activeFeed, isCameraOn]);

  useEffect(() => {
    attachPipStream();
  }, [attachPipStream]);

  const sendProactiveGreetingWithFrame = useCallback(async () => {
    if (!isCallActiveRef.current || hasGreetedThisCallRef.current) return;
    const videoEl = pipVideoRef.current;
    if (!videoEl || videoEl.videoWidth === 0) return;

    hasGreetedThisCallRef.current = true;
    try {
      const hasSimliCredentials = Boolean(
        configStatus?.hasSimliKey || apiSettings.simliApiKeyOverride.trim()
      );
      await Promise.all([
        live.ensureSession(),
        !dataSaverRef.current && apiSettings.enableSimliAvatar && hasSimliCredentials
          ? simli.waitUntilReady(1800)
          : Promise.resolve(false),
      ]);
      const sourceKind =
        activeFeedRef.current === "webcam" ? "webcam" : "screen";
      const captured = captureVideoFrameAsJpeg(
        videoEl,
        dataSaverRef.current,
        sourceKind
      );
      if (captured?.base64) {
        live.sendVideoFrame(captured.base64);
        lastFrameSigRef.current = captured.signature;
        lastFrameSentAtRef.current = Date.now();
        if (captured.isLowLight) {
          lowLightNoticedRef.current = true;
        }
      }
      const openingCue = buildSmartOpeningCue({
        sourceKind,
        isLowLight: Boolean(captured?.isLowLight),
        latestSavedTask: savedTasksRef.current[0] ?? null,
        latestDocument: documentResultRef.current,
        mission: missionRef.current,
      });
      await live.sendTextPrompt(openingCue, false);
    } catch {
      // Connection error already surfaced via live.errorMessage
    }
  }, [apiSettings.enableSimliAvatar, apiSettings.simliApiKeyOverride, configStatus?.hasSimliKey, live, simli]);

  // Continuous 1 FPS smart JPEG streaming with signature diffing & 4s heartbeat
  useEffect(() => {
    const shouldStreamVideo =
      isCallActive &&
      ((activeFeed === "webcam" && isCameraOn) || activeFeed === "screen");
    if (!shouldStreamVideo) return;

    lastFrameSigRef.current = "";
    lastFrameSentAtRef.current = 0;

    const timer = window.setInterval(() => {
      if (privacyBlurRef.current && activeFeedRef.current === "screen") return;
      const videoEl = pipVideoRef.current;
      if (!videoEl || videoEl.videoWidth === 0) return;
      const sourceKind =
        activeFeedRef.current === "webcam" ? "webcam" : "screen";
      const captured = captureVideoFrameAsJpeg(
        videoEl,
        dataSaverRef.current,
        sourceKind
      );
      if (!captured?.base64) return;
      const now = Date.now();
      const unchanged =
        captured.signature &&
        captured.signature === lastFrameSigRef.current &&
        now - lastFrameSentAtRef.current < 4000;
      if (unchanged) return;
      lastFrameSigRef.current = captured.signature;
      lastFrameSentAtRef.current = now;
      live.sendVideoFrame(captured.base64);
      if (
        sourceKind === "webcam" &&
        captured.isLowLight &&
        !lowLightNoticedRef.current &&
        hasGreetedThisCallRef.current &&
        proactivityRef.current !== "quiet"
      ) {
        lowLightNoticedRef.current = true;
        live.sendSilentCue(
          "[LIVE PRESENCE CUE]: The user's webcam just went very dark or backlit. Mention it warmly once in under 9 words (e.g. 'Pretty dark on your side — I am still listening')."
        );
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isCallActive, activeFeed, isCameraOn, live]);

  const stopWebcamTracks = useCallback(() => {
    if (webcamStreamRef.current) {
      for (const track of webcamStreamRef.current.getVideoTracks()) {
        track.stop();
      }
      webcamStreamRef.current = null;
    }
    setIsCameraOn(false);
  }, []);

  const stopScreenTracks = useCallback(() => {
    if (screenStreamRef.current) {
      for (const track of screenStreamRef.current.getTracks()) {
        track.stop();
      }
      screenStreamRef.current = null;
    }
  }, []);

  const handleStartCall = useCallback(async () => {
    setPostCallActive(false);
    setRecordedChapters([]);
    autoContinueCountRef.current = 0;
    lastHandledTurnFinishRef.current = live.turnFinishedCount;
    setIsCallActive(true);
    setCallStartedAt(Date.now());
    isCallActiveRef.current = true;
    hasGreetedThisCallRef.current = false;
    lowLightNoticedRef.current = false;
    setScreenBlockedBanner(false);

    const hasSimliCredentials = Boolean(
      configStatus?.hasSimliKey || apiSettings.simliApiKeyOverride.trim()
    );
    if (!dataSaverRef.current && apiSettings.enableSimliAvatar && hasSimliCredentials) {
      void simli.startSimli();
    }

    const sessionPromise = live.ensureSession().then(
      () => true,
      () => false
    );

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: cameraFacingRef.current,
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      webcamStreamRef.current = mediaStream;
      setIsCameraOn(true);
      setActiveFeed("webcam");
      isCameraOnRef.current = true;
      activeFeedRef.current = "webcam";
      lastFrameSigRef.current = "";
      lastFrameSentAtRef.current = 0;

      if (pipVideoRef.current) {
        pipVideoRef.current.srcObject = mediaStream;
        void pipVideoRef.current.play().catch(() => undefined);
      }

      const sessionReady = await sessionPromise;
      if (!sessionReady) return;

      await live.startMicrophone(mediaStream);

      // Fast 180ms fallback in case onLoadedData fired before session resolved
      setTimeout(() => {
        if (isCallActiveRef.current && !hasGreetedThisCallRef.current) {
          if (pipVideoRef.current && pipVideoRef.current.videoWidth > 0) {
            void sendProactiveGreetingWithFrame();
          } else {
            hasGreetedThisCallRef.current = true;
            void live.sendTextPrompt(
              buildSmartOpeningCue({
                sourceKind: "audio",
                isLowLight: false,
                latestSavedTask: savedTasksRef.current[0] ?? null,
                latestDocument: documentResultRef.current,
                mission: missionRef.current,
              }),
              false
            );
          }
        }
      }, 180);
    } catch {
      // Webcam blocked or unavailable: still try audio-only mic + smart task-led opener
      setIsCameraOn(false);
      setActiveFeed("off");
      const sessionReady = await sessionPromise;
      if (!sessionReady) return;

      await live.startMicrophone();
      if (!hasGreetedThisCallRef.current) {
        hasGreetedThisCallRef.current = true;
        const hasSimliCredentials = Boolean(
          configStatus?.hasSimliKey || apiSettings.simliApiKeyOverride.trim()
        );
        if (!dataSaverRef.current && apiSettings.enableSimliAvatar && hasSimliCredentials) {
          await simli.waitUntilReady(1800);
        }
        await live.sendTextPrompt(
          buildSmartOpeningCue({
            sourceKind: "audio",
            isLowLight: false,
            latestSavedTask: savedTasksRef.current[0] ?? null,
            latestDocument: documentResultRef.current,
            mission: missionRef.current,
          }),
          false
        );
      }
    }
  }, [apiSettings.enableSimliAvatar, apiSettings.simliApiKeyOverride, configStatus?.hasSimliKey, live, sendProactiveGreetingWithFrame, simli]);

  const handleEndCall = useCallback(() => {
    if (recorder.isRecording) {
      recorder.stopRecording();
    }
    // Save private session summary for authenticated users who enabled persistent memory
    if (
      userMemory.user &&
      userMemory.profile?.memoryEnabled &&
      live.transcripts.length >= 2
    ) {
      const lastUserMsg = [...live.transcripts]
        .reverse()
        .find((t) => t.speaker === "user");
      const lastAssistantMsg = [...live.transcripts]
        .reverse()
        .find((t) => t.speaker === "assistant");
      const title =
        conversationMemory?.currentSubject ||
        conversationMemory?.mainObjective ||
        sharedTopic ||
        (lastUserMsg?.text || "FrontDesk Conversation").slice(0, 80);
      const summary =
        conversationMemory?.currentSubject
          ? `Discussed ${conversationMemory.currentSubject}.${
              lastAssistantMsg ? ` Last note: ${lastAssistantMsg.text.slice(0, 200)}` : ""
            }`
          : (lastAssistantMsg?.text || lastUserMsg?.text || "Conversation summary").slice(0, 360);
      void userMemory.saveSession({
        title,
        summary,
        topics: [conversationMemory?.currentSubject || sharedTopic || mission].filter(Boolean),
        unfinishedTask: conversationMemory?.agreedNextSteps?.[0] || "",
        openQuestion: conversationMemory?.unresolvedQuestions?.[0] || "",
        messageCount: live.transcripts.length,
      });
    }
    setIsCallActive(false);
    setCallStartedAt(null);
    isCallActiveRef.current = false;
    hasGreetedThisCallRef.current = false;
    setActiveFeed("off");
    setUploadedScreenshotUrl(null);
    setPrivacyBlur(false);
    stopScreenTracks();
    if (webcamStreamRef.current) {
      for (const track of webcamStreamRef.current.getTracks()) {
        track.stop();
      }
      webcamStreamRef.current = null;
    }
    setIsCameraOn(false);
    if (pipVideoRef.current) {
      pipVideoRef.current.srcObject = null;
    }
    live.disconnectSession();
    // Keep the live human presenter visible face-to-face asking if the user wants to continue
    setPostCallActive(true);
  }, [
    conversationMemory,
    live,
    mission,
    recorder,
    sharedTopic,
    stopScreenTracks,
    userMemory,
  ]);

  const handleClosePostCall = useCallback(() => {
    setPostCallActive(false);
    void simli.stopSimli();
  }, [simli]);

  const handleToggleCamera = useCallback(async () => {
    if (isCameraOn) {
      stopWebcamTracks();
      if (activeFeed === "webcam") {
        setActiveFeed("off");
      }
      if (isCallActiveRef.current && proactivityRef.current !== "quiet") {
        live.sendSilentCue(
          "[LIVE PRESENCE CUE]: The user just turned their camera off mid-call. Acknowledge warmly in under 8 words that it's totally fine and you are still listening."
        );
      }
      return;
    }

    try {
      const videoStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: cameraFacingRef.current,
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      webcamStreamRef.current = videoStream;
      setIsCameraOn(true);
      lastFrameSigRef.current = "";
      lastFrameSentAtRef.current = 0;
      if (activeFeed !== "screen") {
        setActiveFeed("webcam");
      }
    } catch {
      setIsCameraOn(false);
    }
  }, [activeFeed, isCameraOn, stopWebcamTracks]);

  const handleFlipCamera = useCallback(async () => {
    const nextFacing: "user" | "environment" =
      cameraFacingRef.current === "user" ? "environment" : "user";
    setCameraFacing(nextFacing);
    cameraFacingRef.current = nextFacing;
    lastFrameSigRef.current = "";
    lastFrameSentAtRef.current = 0;

    if (!isCameraOnRef.current) return;

    const existingAudioTracks = webcamStreamRef.current
      ? webcamStreamRef.current.getAudioTracks()
      : [];

    if (webcamStreamRef.current) {
      for (const track of webcamStreamRef.current.getVideoTracks()) {
        track.stop();
      }
    }

    try {
      const nextVideoStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: nextFacing,
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      const combined = new MediaStream([
        ...existingAudioTracks,
        ...nextVideoStream.getVideoTracks(),
      ]);
      webcamStreamRef.current = combined;
      setIsCameraOn(true);
      if (activeFeedRef.current !== "screen") {
        setActiveFeed("webcam");
        if (pipVideoRef.current) {
          pipVideoRef.current.srcObject = combined;
          void pipVideoRef.current.play().catch(() => undefined);
        }
      }
    } catch {
      // Fallback: restore previous facing lens if rear camera is unavailable
      const fallbackFacing: "user" | "environment" =
        nextFacing === "environment" ? "user" : "environment";
      setCameraFacing(fallbackFacing);
      cameraFacingRef.current = fallbackFacing;
      try {
        const restoredStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: fallbackFacing,
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });
        const combined = new MediaStream([
          ...existingAudioTracks,
          ...restoredStream.getVideoTracks(),
        ]);
        webcamStreamRef.current = combined;
        setIsCameraOn(true);
        if (activeFeedRef.current !== "screen" && pipVideoRef.current) {
          pipVideoRef.current.srcObject = combined;
          void pipVideoRef.current.play().catch(() => undefined);
        }
      } catch {
        setIsCameraOn(false);
        if (activeFeedRef.current === "webcam") {
          setActiveFeed("off");
        }
      }
    }
  }, []);

  const handleToggleScreenShare = useCallback(async () => {
    if (activeFeed === "screen") {
      stopScreenTracks();
      setPrivacyBlur(false);
      setActiveFeed(isCameraOn && webcamStreamRef.current ? "webcam" : "off");
      if (isCallActiveRef.current && proactivityRef.current !== "quiet") {
        live.sendSilentCue(
          "[LIVE PRESENCE CUE]: The user just stopped sharing their screen. React in under 9 words and ask if that step worked or what's next."
        );
      }
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setScreenBlockedBanner(true);
      return;
    }

    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
      });

      screenStreamRef.current = screenStream;
      setScreenBlockedBanner(false);
      setUploadedScreenshotUrl(null);
      setActiveFeed("screen");
      activeFeedRef.current = "screen";

      if (!isCallActiveRef.current) {
        setIsCallActive(true);
        setCallStartedAt(Date.now());
        isCallActiveRef.current = true;
      }

      const [track] = screenStream.getVideoTracks();
      if (track) {
        track.onended = () => {
          stopScreenTracks();
          setPrivacyBlur(false);
          setActiveFeed(
            isCameraOnRef.current && webcamStreamRef.current ? "webcam" : "off"
          );
          if (isCallActiveRef.current && proactivityRef.current !== "quiet") {
            live.sendSilentCue(
              "[LIVE PRESENCE CUE]: The user's screen share just ended. React briefly in under 9 words and ask if they finished or want another step."
            );
          }
        };
      }

      await live.ensureSession();

      requestAnimationFrame(() => {
        if (pipVideoRef.current) {
          pipVideoRef.current.srcObject = screenStream;
          void pipVideoRef.current.play().catch(() => undefined);
        }
      });

      setTimeout(() => {
        const videoEl = pipVideoRef.current;
        if (videoEl && videoEl.videoWidth > 0 && !privacyBlurRef.current) {
          const captured = captureVideoFrameAsJpeg(
            videoEl,
            dataSaverRef.current,
            "screen"
          );
          if (captured?.base64) {
            live.sendVideoFrame(captured.base64);
            lastFrameSigRef.current = captured.signature;
            lastFrameSentAtRef.current = Date.now();
            if (!hasGreetedThisCallRef.current) {
              hasGreetedThisCallRef.current = true;
              void live.sendTextPrompt(
                buildSmartOpeningCue({
                  sourceKind: "screen",
                  isLowLight: false,
                  latestSavedTask: savedTasksRef.current[0] ?? null,
                  latestDocument: documentResultRef.current,
                  mission: missionRef.current,
                }),
                false
              );
            } else {
              void live.sendTextPrompt(
                "I just started sharing my screen. Look at what is open on my screen, name it briefly, and give me ONE clear first action or click immediately.",
                false
              );
            }
          }
        }
      }, 240);
    } catch (err) {
      console.warn("getDisplayMedia failed or blocked in iframe:", err);
      // Keep webcam active in PiP and display clear iframe instruction banner
      setScreenBlockedBanner(true);
    }
  }, [activeFeed, isCameraOn, live, stopScreenTracks]);

  const handleUploadScreenshot = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) return;
      try {
        stopScreenTracks();
        const { base64, previewUrl } = await compressImageFileToJpeg(
          file,
          dataSaverRef.current
        );
        setUploadedScreenshotUrl(previewUrl);
        setScreenBlockedBanner(false);
        setActiveFeed("screenshot");
        if (!isCallActiveRef.current) {
          setIsCallActive(true);
          setCallStartedAt(Date.now());
          isCallActiveRef.current = true;
        }
        await live.ensureSession();
        live.sendVideoFrame(base64);
        hasGreetedThisCallRef.current = true;
        await live.sendTextPrompt(
          language === "rw"
            ? "Nohereje ifoto ya ecran (screenshot). Mbwira ibigaragaraho kandi umpe intambwe imwe gusa yoroshye yo gukurikiza."
            : language === "fr"
              ? "J'ai envoyé une capture d'écran. Décris ce que tu vois et donne-moi une seule étape claire."
              : "I uploaded a screenshot of my screen. Please describe what you see on the page and give me ONE clear step at a time.",
          false
        );
      } catch (err) {
        console.error("Screenshot upload failed:", err);
      }
    },
    [language, live, stopScreenTracks]
  );

  const handleSwitchBackToWebcam = useCallback(() => {
    setUploadedScreenshotUrl(null);
    setPrivacyBlur(false);
    setActiveFeed(isCameraOn && webcamStreamRef.current ? "webcam" : "off");
  }, [isCameraOn]);

  const handleMissionChange = useCallback(
    (nextMission: MissionId) => {
      setMission(nextMission);
      const isTeach = nextMission === "teach";
      setMode(isTeach ? "lecture" : "copilot");
      setIsBlackboardOpen(isTeach);
      if (
        isCallActiveRef.current &&
        (nextMission === "scam" ||
          nextMission === "read" ||
          nextMission === "guide")
      ) {
        const videoEl = pipVideoRef.current;
        if (videoEl && videoEl.videoWidth > 0 && !privacyBlurRef.current) {
          const sourceKind =
            activeFeedRef.current === "webcam" ? "webcam" : "screen";
          const captured = captureVideoFrameAsJpeg(
            videoEl,
            dataSaverRef.current,
            sourceKind
          );
          if (captured?.base64) {
            live.sendVideoFrame(captured.base64);
            lastFrameSigRef.current = captured.signature;
            lastFrameSentAtRef.current = Date.now();
          }
        }
      }
    },
    [live]
  );

  const handleToggleBlackboard = useCallback(() => {
    setIsBlackboardOpen((prev) => {
      const next = !prev;
      setMode(next ? "lecture" : "copilot");
      setMission(next ? "teach" : "live");
      return next;
    });
  }, []);

  const handleToggleDataSaver = useCallback(() => {
    const hasSimliCredentials = Boolean(
      configStatus?.hasSimliKey || apiSettings.simliApiKeyOverride.trim()
    );
    setDataSaver((prev) => {
      const next = !prev;
      if (!next && live.isConnected && apiSettings.enableSimliAvatar && hasSimliCredentials) {
        setTimeout(() => {
          void simli.startSimli();
        }, 100);
      }
      return next;
    });
  }, [apiSettings.enableSimliAvatar, apiSettings.simliApiKeyOverride, configStatus?.hasSimliKey, live.isConnected, simli]);

  const handleSelectPresenterFace = useCallback(
    (faceId: string) => {
      const matchedPreset = PRESET_SIMLI_FACES.find((f) => f.id === faceId);
      const nextVoice = matchedPreset?.defaultVoice ?? apiSettings.voiceName;
      const voiceChanged = nextVoice !== apiSettings.voiceName;
      savePresenterPrefs(faceId, nextVoice);
      setApiSettings((prev) => ({
        ...prev,
        simliFaceId: faceId,
        voiceName: nextVoice,
        enableSimliAvatar: true,
      }));
      if (voiceChanged) {
        live.reconnectVoice(nextVoice, isCallActiveRef.current);
      } else if (isCallActiveRef.current && !live.isMicActive) {
        void live.startMicrophone();
      }
      const hasSimliCredentials = Boolean(
        configStatus?.hasSimliKey || apiSettings.simliApiKeyOverride.trim()
      );
      if (!dataSaverRef.current && isCallActiveRef.current && hasSimliCredentials) {
        void simli.startSimli(faceId, true);
      }
    },
    [apiSettings.simliApiKeyOverride, apiSettings.voiceName, configStatus?.hasSimliKey, live, simli]
  );

  const handleSelectVoice = useCallback(
    (nextVoice: GeminiVoiceName) => {
      savePresenterPrefs(apiSettings.simliFaceId, nextVoice);
      setApiSettings((prev) => ({
        ...prev,
        voiceName: nextVoice,
      }));
      if (nextVoice !== apiSettings.voiceName) {
        live.reconnectVoice(nextVoice, isCallActiveRef.current);
      } else if (isCallActiveRef.current && !live.isMicActive) {
        void live.startMicrophone();
      }
    },
    [apiSettings.simliFaceId, apiSettings.voiceName, live]
  );

  const handleReconnectPresenter = useCallback(() => {
    if (!dataSaverRef.current && apiSettings.enableSimliAvatar) {
      void simli.startSimli(apiSettings.simliFaceId, true);
    }
  }, [apiSettings.enableSimliAvatar, apiSettings.simliFaceId, simli]);

  // Drive Simli Trinity-2 live camera framing (lean-in when listening, relaxed when speaking)
  useEffect(() => {
    if (!simli.isSimliActive) return;
    if (simli.simliSpeaking || live.status === "explaining") {
      simli.setPresenterMotion("speaking");
    } else if (isCallActive && live.isMicActive) {
      simli.setPresenterMotion("listening");
    } else {
      simli.setPresenterMotion("idle");
    }
  }, [
    isCallActive,
    live.isMicActive,
    live.status,
    simli.isSimliActive,
    simli.simliSpeaking,
    simli.setPresenterMotion,
  ]);

  // Drive real 3D Trinity-2 head nod on VAD micro-acknowledgment
  useEffect(() => {
    if (live.isNodding && simli.isSimliActive) {
      simli.triggerNod();
    }
  }, [live.isNodding, simli.isSimliActive, simli.triggerNod]);

  const handleSaveSettings = useCallback(
    (next: ApiSettingsConfig, reconnectAvatar: boolean) => {
      const voiceChanged = next.voiceName !== apiSettings.voiceName;
      savePresenterPrefs(next.simliFaceId, next.voiceName);
      setApiSettings(next);
      if (voiceChanged) {
        live.reconnectVoice(next.voiceName);
      }
      if (reconnectAvatar) {
        if (next.enableSimliAvatar && !dataSaver) {
          void simli.startSimli(next.simliFaceId, true);
        } else {
          void simli.stopSimli();
        }
      }
    },
    [apiSettings.voiceName, dataSaver, live, simli]
  );

  const handleMarkStepDone = useCallback(
    (stepId: string) => {
      let clickedLabel = "";
      setCopilotState((prev) => {
        if (!prev) return prev;
        let nextActiveSet = false;
        const nextSteps = prev.steps.map((step) => {
          if (step.id === stepId) {
            clickedLabel = step.label;
            return { ...step, status: "done" as const };
          }
          if (!nextActiveSet && step.status !== "done") {
            nextActiveSet = true;
            return { ...step, status: "active" as const };
          }
          return step;
        });
        const nextActive = nextSteps.find((s) => s.status === "active");
        return {
          ...prev,
          currentInstruction: nextActive
            ? nextActive.label
            : "All listed steps completed! Share your next screen or ask FrontDesk what to do next.",
          steps: nextSteps,
        };
      });

      if (clickedLabel) {
        void live.sendTextPrompt(
          `I completed the step: "${clickedLabel}". Please check my screen and guide me on the next single step.`,
          true
        );
      }
    },
    [live]
  );

  const handleStartTopic = useCallback(
    (topic: string) => {
      setMission("teach");
      setMode("lecture");
      setIsBlackboardOpen(true);
      setBlackboardQuiz(null);
      if (!isCallActiveRef.current) {
        setIsCallActive(true);
        setCallStartedAt(Date.now());
        isCallActiveRef.current = true;
      }
      hasGreetedThisCallRef.current = true;
      const prompt =
        language === "rw"
          ? `Ndashaka kwiga kuri: "${topic}". Banza utegure ibice by'isomo (modules), ukoreshe update_blackboard_lesson wandike ku kibaho igice cya 1, maze usobanure mu ijwi rituje kandi ubaze niba numva.`
          : language === "fr"
            ? `Je souhaite suivre un cours interactif sur : "${topic}". Divise le sujet en modules clairs, utilise update_blackboard_lesson pour afficher le module 1 sur le tableau noir et explique-le à voix haute.`
            : `Please teach me an interactive classroom lecture on: "${topic}". Break it into clear modules, call update_blackboard_lesson to display Module 1 with notes and a concept diagram on the Smart Blackboard, explain it aloud, and check if I understand.`;
      void live.sendTextPrompt(prompt, true);
    },
    [language, live]
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            void handleUploadScreenshot(file);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleUploadScreenshot]);

  useEffect(() => {
    return () => {
      stopScreenTracks();
      if (webcamStreamRef.current) {
        for (const track of webcamStreamRef.current.getTracks()) {
          track.stop();
        }
      }
    };
  }, [stopScreenTracks]);

  const handleEnterConversation = useCallback(
    (options?: {
      mission?: MissionId;
      language?: LanguageCode;
      faceId?: string;
    }) => {
      let nextVoice: GeminiVoiceName | undefined;
      if (options?.language) {
        setLanguage(options.language);
        saveLanguagePref(options.language);
      }
      if (options?.mission) {
        setMission(options.mission);
        const isTeach = options.mission === "teach";
        setMode(isTeach ? "lecture" : "copilot");
        setIsBlackboardOpen(isTeach);
      }
      if (options?.faceId) {
        const matched = PRESET_SIMLI_FACES.find((f) => f.id === options.faceId);
        nextVoice = matched?.defaultVoice ?? apiSettings.voiceName;
        savePresenterPrefs(options.faceId, nextVoice);
        setApiSettings((prev) => ({
          ...prev,
          simliFaceId: options.faceId as string,
          voiceName: nextVoice as GeminiVoiceName,
          enableSimliAvatar: true,
        }));
      }
      live.primeSessionOptions({
        voiceName: nextVoice,
        language: options?.language,
        mission: options?.mission,
      });
      void live.resumeAudio();
      setShowLanding(false);
      // Launch voice/mic right inside the click gesture so browsers keep audio unlocked with no extra tap
      if (!didAutoStartRef.current && !isCallActiveRef.current) {
        didAutoStartRef.current = true;
        void handleStartCall();
      }
    },
    [apiSettings.voiceName, handleStartCall, live]
  );

  // Auto-start live presence shortly after entering the conversation workspace (never while viewing the public landing page)
  useEffect(() => {
    if (showLanding || didAutoStartRef.current) return;
    const timer = window.setTimeout(() => {
      if (didAutoStartRef.current || isCallActiveRef.current) return;
      didAutoStartRef.current = true;
      void handleStartCall();
    }, 500);
    return () => window.clearTimeout(timer);
  }, [handleStartCall, showLanding]);

  // Unlock suspended WebAudio on the very first user gesture anywhere in the app
  useEffect(() => {
    if (!live.isAudioSuspended) return;
    const unlock = () => {
      void live.resumeAudio();
      if (simli.videoRef.current) {
        void simli.videoRef.current.play().catch(() => undefined);
      }
      if (simli.audioRef.current) {
        void simli.audioRef.current.play().catch(() => undefined);
      }
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [live.isAudioSuspended, live.resumeAudio, simli.audioRef, simli.videoRef]);

  const handleLanguageChange = useCallback((nextLang: LanguageCode) => {
    setLanguage(nextLang);
    saveLanguagePref(nextLang);
  }, []);

  const handleAccessibilityChange = useCallback((next: AccessibilityPrefs) => {
    setAccessibilityPrefs(next);
    saveAccessibilityPrefs(next);
  }, []);

  const handleAnalyzeDocument = useCallback(
    async (file: File, taskHint: AnalysisKind, question: string) => {
      setIsAnalyzingDocument(true);
      setDocumentError(null);
      try {
        const { result, previewUrl } = await analyzeUploadedDocument({
          file,
          language,
          dataSaver: dataSaverRef.current,
          simpleLanguage: accessibilityPrefs.simpleLanguage,
          taskHint,
          question,
        });
        setDocumentResult(result);
        if (previewUrl) {
          setUploadedScreenshotUrl(previewUrl);
          setActiveFeed("screenshot");
        }
        if (
          accessibilityPrefs.readAloud &&
          !isCallActiveRef.current &&
          result.spokenSummary
        ) {
          speakTextAloud(
            result.spokenSummary,
            language,
            accessibilityPrefs.slowSpeech
          );
        }
      } catch (err) {
        setDocumentError(
          err instanceof Error ? err.message : "Could not analyze document."
        );
      } finally {
        setIsAnalyzingDocument(false);
      }
    },
    [
      accessibilityPrefs.readAloud,
      accessibilityPrefs.simpleLanguage,
      accessibilityPrefs.slowSpeech,
      language,
    ]
  );

  const handleSaveCurrentTask = useCallback(() => {
    if (!copilotState) return;
    setSavedTasks(saveTaskFromCopilot(copilotState, mission));
  }, [copilotState, mission]);

  const handleSaveDocumentTask = useCallback(
    (result: DocumentAnalysisResult) => {
      const steps = result.steps.length ? result.steps : result.recommended;
      setSavedTasks(
        saveTaskFromDocument(result.title, result.spokenSummary, steps, mission)
      );
    },
    [mission]
  );

  const handleResumeSavedTask = useCallback((task: SavedTaskRecord) => {
    setMission(task.mission);
    const isTeach = task.mission === "teach";
    setMode(isTeach ? "lecture" : "copilot");
    setIsBlackboardOpen(isTeach);
    const activeStep =
      task.steps.find((s) => s.status === "active") ??
      task.steps.find((s) => s.status === "pending") ??
      task.steps[0];
    setCopilotState({
      taskTitle: task.title,
      screenSummary: task.summary,
      currentInstruction: activeStep
        ? activeStep.label
        : "Resume your saved task and share your screen when ready.",
      steps: task.steps,
    });
  }, []);

  const handleDeleteSavedTask = useCallback((taskId: string) => {
    setSavedTasks(deleteSavedTask(taskId));
  }, []);

  const handleClearAllData = useCallback(() => {
    stopSpeakingAloud();
    clearAllLocalMemory();
    setSavedTasks([]);
    setAccessibilityPrefs(DEFAULT_ACCESSIBILITY_PREFS);
    setLanguage("rw");
    setDocumentResult(null);
    setDocumentError(null);
    setLongFormPlan(null);
    setConversationMemory(null);
    setApiSettings((prev) => ({
      ...prev,
      simliFaceId: DEFAULT_MALE_FACE_ID,
      voiceName: DEFAULT_VOICE_NAME,
    }));
  }, []);

  const handleRunResearch = useCallback(
    async (
      query: string,
      focus: "general" | "jobs" | "scholarships" | "business" | "services"
    ) => {
      setIsResearching(true);
      setResearchError(null);
      try {
        const res = await fetch(getApiUrl("/api/agent/research"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query, language, focus }),
        });
        const data = (await res.json()) as Partial<ResearchResult> & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || `Research failed (HTTP ${res.status}).`);
        }
        const result = data as ResearchResult;
        setResearchResult(result);
        setAgentOutcome({
          goal: query,
          capabilities: ["web_research", "website_inspection"],
          autonomyLevel: 1,
          collectedInfo: [`Focus: ${focus}`],
          actionsTaken: ["Executed Google Search grounded lookup"],
          toolsUsed: ["search_web_grounded"],
          resultsObtained: [
            `Returned ${result.sources.length} source${result.sources.length === 1 ? "" : "s"} in ${(result.elapsedMs / 1000).toFixed(1)}s`,
          ],
          unresolvedIssues: result.grounded
            ? ["Confirm exact deadlines and eligibility on the official source pages"]
            : ["No verifiable external link was returned — refine search query"],
          nextStep: result.nextStep,
          verificationEvidence: result.grounded
            ? `Grounded URL citations returned (${result.sources.length})`
            : "No external URL citations returned",
          verificationStatus: result.grounded ? "partial" : "unavailable",
          updatedAt: Date.now(),
        });
      } catch (err) {
        setResearchError(
          err instanceof Error ? err.message : "Live web research failed."
        );
      } finally {
        setIsResearching(false);
      }
    },
    [language]
  );

  const a11yClasses = [
    accessibilityPrefs.largeText ? "a11y-large-text" : "",
    accessibilityPrefs.largeControls ? "a11y-large-controls" : "",
    accessibilityPrefs.highContrast ? "a11y-high-contrast" : "",
    accessibilityPrefs.reducedMotion ? "a11y-reduced-motion" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={a11yClasses || undefined}>
      {showLanding ? (
        <FrontDeskLanding
          user={userMemory.user}
          authReady={userMemory.authReady}
          isOwnerAdmin={isOwnerAdmin}
          onStartConversation={handleEnterConversation}
          onSignIn={userMemory.signIn}
          onSignOut={userMemory.signOutUser}
          onOpenSettings={isOwnerAdmin ? () => setIsSettingsOpen(true) : undefined}
          onOpenContactHub={() => {
            setIsCompanyHubOpen(true);
            loadCompanyHubData();
          }}
          signInError={userMemory.error}
          onClearSignInError={userMemory.clearError}
        />
      ) : (
        <>
      <VideoCallStage
        language={language}
        onLanguageChange={handleLanguageChange}
        mission={mission}
        onMissionChange={handleMissionChange}
        dataSaver={dataSaver}
        onToggleDataSaver={handleToggleDataSaver}
        onOpenSettings={isOwnerAdmin ? () => setIsSettingsOpen(true) : undefined}
        onOpenAccessibility={() => setIsAccessibilityOpen(true)}
        onOpenCompanyHub={() => {
          setIsCompanyHubOpen(true);
          loadCompanyHubData();
        }}
        accessibilityPrefs={accessibilityPrefs}
        savedTasks={savedTasks}
        onSaveCurrentTask={handleSaveCurrentTask}
        onResumeSavedTask={handleResumeSavedTask}
        onDeleteSavedTask={handleDeleteSavedTask}
        isAnalyzingDocument={isAnalyzingDocument}
        documentError={documentError}
        documentResult={documentResult}
        onAnalyzeDocument={(file, taskHint, question) =>
          void handleAnalyzeDocument(file, taskHint, question)
        }
        onSaveDocumentTask={handleSaveDocumentTask}
        isResearching={isResearching}
        researchError={researchError}
        researchResult={researchResult}
        agentOutcome={agentOutcome}
        longFormPlan={longFormPlan}
        conversationMemory={conversationMemory}
        callStartedAt={callStartedAt}
        onRunResearch={(q, focus) => void handleRunResearch(q, focus)}
        isCallActive={isCallActive}
        status={live.status}
        isMicActive={live.isMicActive}
        isCameraOn={isCameraOn}
        cameraFacing={cameraFacing}
        onFlipCamera={() => void handleFlipCamera()}
        activeFeed={activeFeed}
        privacyBlur={privacyBlur}
        onTogglePrivacyBlur={() => setPrivacyBlur((prev) => !prev)}
        screenBlockedBanner={screenBlockedBanner}
        onDismissScreenBanner={() => setScreenBlockedBanner(false)}
        uploadedScreenshotUrl={uploadedScreenshotUrl}
        errorMessage={live.errorMessage}
        onDismissError={live.clearError}
        simliVideoRef={simli.videoRef}
        simliAudioRef={simli.audioRef}
        pipVideoRef={pipVideoRef}
        simliState={simli.simliState}
        simliSpeaking={simli.simliSpeaking}
        simliNote={simli.simliNote}
        simliFaceId={apiSettings.simliFaceId}
        voiceName={apiSettings.voiceName}
        enableSimliAvatar={apiSettings.enableSimliAvatar}
        onSelectPresenterFace={handleSelectPresenterFace}
        onSelectVoice={handleSelectVoice}
        onReconnectPresenter={handleReconnectPresenter}
        voiceNotice={live.voiceNotice}
        inputLevel={live.inputLevel}
        outputLevel={live.outputLevel}
        isNodding={live.isNodding}
        microAckText={live.microAckText}
        transcripts={live.transcripts}
        copilotState={copilotState}
        isBlackboardOpen={isBlackboardOpen}
        onToggleBlackboard={handleToggleBlackboard}
        lesson={blackboardLesson}
        quiz={blackboardQuiz}
        onPrewarmSession={live.prewarmSession}
        onStartCall={() => void handleStartCall()}
        onEndCall={handleEndCall}
        onToggleMute={() => void live.toggleMicrophone()}
        onToggleScreenShare={() => void handleToggleScreenShare()}
        onToggleCamera={() => void handleToggleCamera()}
        onUploadScreenshot={(file) => void handleUploadScreenshot(file)}
        onSwitchBackToWebcam={handleSwitchBackToWebcam}
        onSendText={(text, show) => {
          clearPendingAutoContinue();
          const detected = detectContentFormatFromText(text);
          if (detected) {
            setContentFormat(detected);
            setCreatorAutoPaused(false);
            modeActivatedAtRef.current = Date.now();
            autoContinueCountRef.current = 0;
          } else if (contentFormat !== "conversation") {
            if (detectCreatorPauseIntent(text)) {
              setCreatorAutoPaused(true);
            } else if (detectCreatorResumeIntent(text)) {
              setCreatorAutoPaused(false);
              lastHandledTurnFinishRef.current = live.turnFinishedCount;
            } else if (
              longFormPlanRef.current ||
              autoContinueCountRef.current > 0 ||
              live.turnFinishedCount > 0
            ) {
              // User typed a question/instruction mid-video: pause auto-continue so AI responds & can ask to continue
              setCreatorAutoPaused(true);
            }
          }
          void live.sendTextPrompt(text, show);
        }}
        onStartTopic={handleStartTopic}
        onMarkStepDone={handleMarkStepDone}
        onPipVideoLoadedData={() => void sendProactiveGreetingWithFrame()}
        isRecording={recorder.isRecording}
        recordingSeconds={recorder.elapsedSeconds}
        recordingError={recorder.recordingError}
        lastRecording={recorder.lastRecording}
        onToggleRecording={() => {
          if (recorder.isRecording) {
            recorder.stopRecording();
          } else {
            recorder.startRecording();
          }
        }}
        onDismissLastRecording={recorder.dismissLastRecording}
        onDismissRecordingError={recorder.clearRecordingError}
        isAudioSuspended={live.isAudioSuspended}
        onResumeAudio={() => {
          void live.resumeAudio();
          if (simli.videoRef.current) {
            void simli.videoRef.current.play().catch(() => undefined);
          }
          if (simli.audioRef.current) {
            void simli.audioRef.current.play().catch(() => undefined);
          }
        }}
        hasInteracted={hasInteracted}
        showDownloadOptions={isSoundAndVideoOff}
        recordUserFace={recordUserFace}
        onToggleRecordUserFace={() => setRecordUserFace((prev) => !prev)}
        onOpenShare={() => setIsShareOpen(true)}
        onOpenMemory={() => setIsMemoryOpen(true)}
        isSignedIn={Boolean(userMemory.user)}
        postCallActive={postCallActive}
        onContinueConversation={() => void handleStartCall()}
        onClosePostCall={handleClosePostCall}
        contentFormat={contentFormat}
        onContentFormatChange={(next) => {
          clearPendingAutoContinue();
          setContentFormat(next);
          setCreatorAutoPaused(false);
          modeActivatedAtRef.current = Date.now();
          autoContinueCountRef.current = 0;
        }}
        creatorAutoPaused={creatorAutoPaused}
        onToggleCreatorPause={() => {
          clearPendingAutoContinue();
          setCreatorAutoPaused((p) => {
            if (p) {
              lastHandledTurnFinishRef.current = live.turnFinishedCount;
            }
            return !p;
          });
        }}
      />

      <ShareDialog
        open={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        language={language}
        activeTopic={
          conversationMemory?.currentSubject ||
          sharedTopic ||
          undefined
        }
        lastRecording={isSoundAndVideoOff ? recorder.lastRecording : null}
      />

      <MemoryPrivacyDrawer
        open={isMemoryOpen}
        onClose={() => setIsMemoryOpen(false)}
        user={userMemory.user}
        profile={userMemory.profile}
        memories={userMemory.memories}
        conversations={userMemory.conversations}
        samples={userMemory.samples}
        loading={userMemory.loading}
        error={userMemory.error}
        onClearError={userMemory.clearError}
        onSignIn={userMemory.signIn}
        onSignOut={userMemory.signOutUser}
        onUpdateProfile={userMemory.updateProfile}
        onCreateMemory={userMemory.createMemory}
        onEditMemory={userMemory.editMemory}
        onDeleteMemory={userMemory.removeMemory}
        onDeleteConversation={userMemory.removeConversation}
        onClearAllHistory={userMemory.clearAllHistory}
        onAddSample={userMemory.addLanguageSample}
        onDeleteSample={userMemory.removeLanguageSample}
      />
        </>
      )}

      <CompanyHubDrawer
        isOpen={isCompanyHubOpen}
        kb={companyKb}
        enquiries={projectEnquiries}
        tickets={supportTickets}
        onClose={() => setIsCompanyHubOpen(false)}
        onUpdateRecordStatus={async (
          recordId: string,
          approvalStatus: KnowledgeApprovalStatus
        ) => {
          const res = await fetch(
            getApiUrl(`/api/company/kb/${encodeURIComponent(recordId)}`),
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ approvalStatus }),
            }
          );
          const data = (await res.json()) as {
            kb?: CompanyKnowledgeBase;
            error?: string;
          };
          if (!res.ok || !data.kb) {
            throw new Error(data.error || "Could not update record.");
          }
          setCompanyKb(data.kb);
        }}
        onSubmitEnquiry={async (payload) => {
          const res = await fetch(getApiUrl("/api/company/enquiries"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          const data = (await res.json()) as {
            enquiry?: ProjectEnquiryRecord;
            error?: string;
          };
          if (!res.ok || !data.enquiry) {
            throw new Error(data.error || "Could not submit enquiry.");
          }
          handleProjectEnquiry(data.enquiry);
          return data.enquiry;
        }}
        onSubmitTicket={async (payload) => {
          const res = await fetch(getApiUrl("/api/company/tickets"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          const data = (await res.json()) as {
            ticket?: SupportTicketRecord;
            error?: string;
          };
          if (!res.ok || !data.ticket) {
            throw new Error(data.error || "Could not submit ticket.");
          }
          handleSupportTicket(data.ticket);
          return data.ticket;
        }}
      />

      <AccessibilityDrawer
        isOpen={isAccessibilityOpen}
        prefs={accessibilityPrefs}
        savedTasksCount={savedTasks.length}
        onClose={() => setIsAccessibilityOpen(false)}
        onChange={handleAccessibilityChange}
        onClearAllData={handleClearAllData}
      />

      {isOwnerAdmin && (
        <ApiSettingsDrawer
          isOpen={isSettingsOpen}
          configStatus={configStatus}
          settings={apiSettings}
          onClose={() => setIsSettingsOpen(false)}
          onSave={handleSaveSettings}
          onBackendUrlChange={() => {
            live.clearError();
            loadConfigStatus();
            loadCompanyHubData();
          }}
        />
      )}
    </div>
  );
}
