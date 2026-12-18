import { useRef, useState, type RefObject } from "react";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  ExternalLink,
  EyeOff,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  PhoneCall,
  PhoneOff,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  Video,
  VideoOff,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import type {
  BlackboardLesson,
  BlackboardQuiz,
  CopilotState,
  LanguageCode,
  PresenterStatus,
  TranscriptEntry,
} from "../types";
import type { SimliConnectionState } from "../hooks/useSimliPresenter";
import { ClassroomBlackboardPanel } from "./ClassroomBlackboardPanel";

const PRESENTER_PORTRAIT_URL =
  "/src/assets/images/frontdesk_presenter_portrait_1796430978055.jpg";

export type ActivePipFeed = "webcam" | "screen" | "screenshot" | "off";

interface VideoCallStageProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  dataSaver: boolean;
  onToggleDataSaver: () => void;
  onOpenSettings: () => void;
  isCallActive: boolean;
  status: PresenterStatus;
  isMicActive: boolean;
  isCameraOn: boolean;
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
}

const LANGUAGES: { code: LanguageCode; label: string }[] = [
  { code: "rw", label: "Kinyarwanda" },
  { code: "en", label: "English" },
  { code: "fr", label: "French" },
];

export function VideoCallStage({
  language,
  onLanguageChange,
  dataSaver,
  onToggleDataSaver,
  onOpenSettings,
  isCallActive,
  status,
  isMicActive,
  isCameraOn,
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
}: VideoCallStageProps) {
  const [textInput, setTextInput] = useState("");
  const [imageError, setImageError] = useState(false);
  const [showFullTranscript, setShowFullTranscript] = useState(false);
  const screenshotInputRef = useRef<HTMLInputElement | null>(null);

  const showSimliVideo = !dataSaver && simliState === "connected";
  const effectiveSpeaking = simliSpeaking || status === "explaining";

  const activeLevel = effectiveSpeaking
    ? Math.max(outputLevel, simliSpeaking ? 0.65 : 0)
    : isMicActive
      ? inputLevel
      : 0;

  // Latest captions for the bottom of the main video frame
  const latestAssistant = [...transcripts]
    .reverse()
    .find((t) => t.speaker === "assistant");
  const latestUser = [...transcripts]
    .reverse()
    .find((t) => t.speaker === "user");

  const statusLabel = !isCallActive
    ? "Ready to start video call"
    : status === "connecting"
      ? "Connecting video & voice..."
      : effectiveSpeaking
        ? language === "rw"
          ? "Speaking (Kinyarwanda)"
          : "Speaking"
        : activeFeed === "screen" || activeFeed === "screenshot"
          ? "Watching your screen"
          : activeFeed === "webcam"
            ? "Watching your camera & listening"
            : "Listening";

  const handleSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    onSendText(textInput, true);
    setTextInput("");
  };

  const barHeights = [0.45, 0.72, 1.0, 0.8, 0.55, 0.9, 0.65, 0.85, 0.5, 0.75, 0.95, 0.6];

  return (
    <div className="min-h-screen bg-[#111317] text-slate-100 flex flex-col">
      {/* Top Distraction-Free Call Header */}
      <header className="w-full px-4 sm:px-6 lg:px-8 py-3.5 border-b border-white/10">
        <div className="max-w-[1520px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Top Left: FrontDesk Rwanda Branding */}
          <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <svg
              width="30"
              height="30"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="28" height="28" rx="8" fill="#0F766E" />
              <path
                d="M7 18.5C9.2 15.2 12 13.5 14 13.5C16 13.5 18.8 15.2 21 18.5"
                stroke="#FDE68A"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx="14" cy="9.5" r="2.75" fill="#FFFFFF" />
            </svg>
            <div>
              <span className="font-display text-lg font-bold tracking-tight text-white">
                FrontDesk Rwanda
              </span>
              <span className="hidden sm:inline text-xs text-slate-400 ml-3">
                {statusLabel}
              </span>
            </div>
          </div>

          {/* Top Right: Language Pill Switcher + Utility Controls */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div
              role="group"
              aria-label="Language Switcher"
              className="flex items-center gap-1 p-1 bg-[#1B1E24] border border-white/10 rounded-full"
            >
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => onLanguageChange(lang.code)}
                  aria-pressed={language === lang.code}
                  className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-full transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                    language === lang.code
                      ? "bg-teal-600 text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleDataSaver}
              aria-pressed={dataSaver}
              title="Pause avatar video frames while keeping audio and screen-reading active"
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-full border transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                dataSaver
                  ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                  : "bg-[#1B1E24] border-white/10 text-slate-300 hover:text-white"
              }`}
            >
              {dataSaver ? (
                <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Wifi className="w-3.5 h-3.5 shrink-0 text-teal-400" aria-hidden="true" />
              )}
              <span>Data-Saver{dataSaver ? ": On" : ""}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-full bg-[#1B1E24] border border-white/10 text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>API Settings</span>
            </button>

            {typeof window !== "undefined" && window.self !== window.top && (
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                title="Open FrontDesk in a standalone tab for full live screen & tab sharing"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-full bg-teal-600/20 hover:bg-teal-600/35 border border-teal-500/40 text-teal-200 transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Open in New Tab</span>
              </a>
            )}
          </div>
        </div>
      </header>

      {/* Main Call Stage */}
      <main className="flex-1 w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col gap-3">
        {/* Iframe Screen-Sharing Restriction Banner */}
        {screenBlockedBanner && (
          <div
            role="alert"
            className="px-4 py-2.5 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-100 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-xs sm:text-sm">
              <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Live screen sharing is blocked inside embedded preview frames. Open FrontDesk in a new browser tab to share your screen/tab live, or upload/paste (<kbd className="px-1.5 py-0.5 bg-black/40 rounded text-[11px] font-mono">Ctrl+V</kbd>) a screenshot.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={typeof window !== "undefined" ? window.location.href : "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-1.5 rounded-full bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open in New Tab</span>
              </a>
              <button
                type="button"
                onClick={() => screenshotInputRef.current?.click()}
                className="px-3.5 py-1.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Upload Screenshot</span>
              </button>
              <button
                type="button"
                onClick={onDismissScreenBanner}
                aria-label="Dismiss screen share notice"
                className="p-1.5 rounded-full text-amber-200 hover:bg-white/10"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="px-4 py-2.5 rounded-2xl bg-rose-500/15 border border-rose-400/40 text-rose-100 flex items-center justify-between gap-3 text-xs sm:text-sm"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={onDismissError}
              className="text-xs font-semibold text-rose-200 hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Video Call Row: Center Video Frame + Right-Side Vertical Controls + Optional Blackboard */}
        <div className="flex-1 flex flex-col lg:flex-row items-stretch gap-4 min-h-[420px]">
          {/* Center Video Frame */}
          <div
            className={`relative flex-1 rounded-3xl bg-[#090B0E] border border-white/10 overflow-hidden shadow-2xl flex items-center justify-center min-h-[340px] sm:min-h-[420px] lg:h-[calc(100vh-185px)] lg:max-h-[650px] ${
              isBlackboardOpen ? "lg:flex-[1.35]" : "lg:flex-1"
            }`}
          >
            {/* Simli WebRTC Video & Audio */}
            <video
              ref={simliVideoRef}
              autoPlay
              playsInline
              className={`w-full h-full object-cover transition-transform duration-200 ${
                showSimliVideo ? "block" : "hidden"
              } ${isNodding ? "presenter-nod" : ""}`}
            />
            <audio ref={simliAudioRef} autoPlay className="hidden" />

            {/* Responsive Studio Presenter (or Data-Saver Waveform) */}
            {!showSimliVideo &&
              (!dataSaver && !imageError ? (
                <img
                  src={PRESENTER_PORTRAIT_URL}
                  alt="FrontDesk Rwanda live AI presenter"
                  referrerPolicy="no-referrer"
                  onError={() => setImageError(true)}
                  style={{
                    transform:
                      !isNodding && effectiveSpeaking
                        ? `scale(${(1 + activeLevel * 0.028).toFixed(4)})`
                        : undefined,
                  }}
                  className={`w-full h-full object-cover object-top transition-transform duration-150 ${
                    isNodding
                      ? "presenter-nod"
                      : isCallActive && !effectiveSpeaking
                        ? "presenter-breathe"
                        : ""
                  }`}
                />
              ) : (
                <div className="w-full h-full bg-[#0D1A17] flex flex-col items-center justify-center px-6 text-center">
                  <div className="flex items-center gap-2 text-xs font-medium text-amber-200 mb-5">
                    <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Data-Saver Mode · Audio + Live Screen Vision Active</span>
                  </div>
                  <div
                    className="flex items-center justify-center gap-2 h-24 w-full max-w-[300px]"
                    aria-hidden="true"
                  >
                    {barHeights.map((weight, idx) => {
                      const heightPct = isCallActive
                        ? Math.max(14, Math.min(100, 16 + activeLevel * weight * 92))
                        : 14;
                      return (
                        <div
                          key={idx}
                          className={`w-2.5 rounded-sm transition-all duration-100 ${
                            effectiveSpeaking
                              ? "bg-amber-300"
                              : isMicActive
                                ? "bg-emerald-400"
                                : "bg-slate-600"
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      );
                    })}
                  </div>
                  <p className="mt-4 text-sm font-medium text-slate-200">
                    FrontDesk Voice &amp; Vision Call
                  </p>
                </div>
              ))}

            {/* Measured contrast scrim at bottom */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent pointer-events-none" />

            {/* Top-left subtle Simli/route indicator inside frame */}
            <div className="absolute top-4 left-4 flex items-center gap-2 text-xs font-medium text-slate-200 bg-black/55 backdrop-blur-xs border border-white/10 px-3 py-1.5 rounded-full">
              <span>
                {showSimliVideo
                  ? "Simli Live Avatar"
                  : dataSaver
                    ? "Data-Saver Audio"
                    : "Studio Presenter"}
              </span>
              <span aria-hidden="true">·</span>
              <span>{statusLabel}</span>
            </div>

            {/* Pre-Call Start Call Overlay */}
            {!isCallActive && (
              <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center p-6 text-center z-10">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-white max-w-lg text-balance">
                  Speak and share your screen live with FrontDesk Rwanda
                </h1>
                <p className="text-sm sm:text-base text-slate-200 mt-2 max-w-md">
                  Your webcam and voice connect right away — FrontDesk sees you and greets you first.
                </p>
                <button
                  type="button"
                  onClick={onStartCall}
                  className="mt-6 min-h-[54px] px-8 py-3.5 rounded-full bg-teal-600 hover:bg-teal-500 text-white font-display text-base font-semibold inline-flex items-center gap-2.5 shadow-lg transition-colors"
                >
                  <PhoneCall className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>Start Call</span>
                </button>
              </div>
            )}

            {/* Live Closed Captions at Bottom of Video Frame */}
            {isCallActive && (
              <div
                aria-live="polite"
                className="absolute bottom-5 left-5 right-5 sm:right-64 md:right-72 flex flex-col items-start gap-1.5 pointer-events-none z-10"
              >
                {latestUser && (
                  <p className="text-xs sm:text-sm text-slate-300 bg-black/55 backdrop-blur-xs px-3 py-1 rounded-lg max-w-xl">
                    <span className="font-semibold text-teal-300 mr-1.5">You:</span>
                    {latestUser.text}
                  </p>
                )}
                {microAckText ? (
                  <p className="text-sm sm:text-base font-medium text-amber-100 bg-black/75 backdrop-blur-xs border border-amber-400/30 px-4 py-2 rounded-2xl">
                    {microAckText}
                  </p>
                ) : latestAssistant ? (
                  <p className="text-sm sm:text-base md:text-lg font-medium text-white bg-black/75 backdrop-blur-xs border border-white/10 px-4 py-2.5 rounded-2xl max-w-2xl leading-snug">
                    {latestAssistant.text}
                  </p>
                ) : (
                  <p className="text-sm text-slate-200 bg-black/60 backdrop-blur-xs px-3.5 py-2 rounded-xl">
                    {status === "connecting"
                      ? "Connecting to FrontDesk..."
                      : "FrontDesk is looking at your video feed and getting ready to speak..."}
                  </p>
                )}
              </div>
            )}

            {/* Bottom-Right Picture-in-Picture (PiP) Box: User Webcam OR Shared Screen/Tab */}
            <div className="absolute bottom-4 right-4 w-36 sm:w-52 md:w-60 aspect-video rounded-2xl overflow-hidden border border-white/25 bg-[#161920] shadow-2xl z-20 flex items-center justify-center">
              <video
                ref={pipVideoRef}
                autoPlay
                playsInline
                muted
                onLoadedData={onPipVideoLoadedData}
                className={`w-full h-full ${
                  activeFeed === "webcam"
                    ? "object-cover -scale-x-100"
                    : "object-contain bg-black"
                } ${
                  activeFeed === "webcam" || activeFeed === "screen"
                    ? "block"
                    : "hidden"
                } ${privacyBlur && activeFeed === "screen" ? "blur-lg opacity-40" : ""}`}
              />

              {activeFeed === "screenshot" && uploadedScreenshotUrl && (
                <img
                  src={uploadedScreenshotUrl}
                  alt="Uploaded screenshot in PiP preview"
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-contain bg-black ${
                    privacyBlur ? "blur-lg opacity-40" : ""
                  }`}
                />
              )}

              {(activeFeed === "off" ||
                (activeFeed === "webcam" && !isCameraOn)) && (
                <div className="flex flex-col items-center justify-center text-slate-400 text-xs gap-1.5 p-2 text-center">
                  <VideoOff className="w-5 h-5" aria-hidden="true" />
                  <span>{isCallActive ? "Camera Off" : "Your Preview"}</span>
                </div>
              )}

              {/* PiP Corner Label */}
              <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/70 text-[10px] font-medium text-slate-200">
                {activeFeed === "screen"
                  ? "Shared Screen"
                  : activeFeed === "screenshot"
                    ? "Screenshot"
                    : activeFeed === "webcam" && isCameraOn
                      ? "You · Webcam"
                      : "Standby"}
              </div>

              {/* Privacy Blur toggle when sharing screen or screenshot */}
              {(activeFeed === "screen" || activeFeed === "screenshot") && (
                <button
                  type="button"
                  onClick={onTogglePrivacyBlur}
                  title="Hide sensitive passwords or National ID from AI frames"
                  className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 ${
                    privacyBlur
                      ? "bg-amber-500 text-slate-950"
                      : "bg-black/70 text-slate-200 hover:bg-black"
                  }`}
                >
                  {privacyBlur ? (
                    <EyeOff className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>{privacyBlur ? "Blurred" : "Blur"}</span>
                </button>
              )}

              {activeFeed === "screenshot" && (
                <button
                  type="button"
                  onClick={onSwitchBackToWebcam}
                  className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-teal-600/90 hover:bg-teal-500 text-[10px] font-semibold text-white"
                >
                  Use Webcam
                </button>
              )}
            </div>
          </div>

          {/* Right-Side Vertical Control Buttons */}
          <nav
            aria-label="Call Controls"
            className="flex flex-row flex-wrap lg:flex-col justify-center lg:justify-start gap-2.5 lg:w-52 shrink-0"
          >
            <button
              type="button"
              onClick={onToggleMute}
              disabled={!isCallActive}
              className={`min-h-[48px] px-4 py-3 rounded-full border text-xs sm:text-sm font-medium inline-flex items-center justify-start gap-3 transition-colors whitespace-nowrap disabled:opacity-45 ${
                isCallActive && !isMicActive
                  ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                  : "bg-[#1B1E24] hover:bg-[#232730] border-white/10 text-slate-100"
              }`}
            >
              {isMicActive ? (
                <Mic className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <MicOff className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              )}
              <span>{isMicActive ? "Mute" : "Unmute"}</span>
            </button>

            <button
              type="button"
              onClick={onToggleScreenShare}
              className={`min-h-[48px] px-4 py-3 rounded-full border text-xs sm:text-sm font-medium inline-flex items-center justify-start gap-3 transition-colors whitespace-nowrap ${
                activeFeed === "screen"
                  ? "bg-teal-600 border-teal-500 text-white"
                  : "bg-[#1B1E24] hover:bg-[#232730] border-white/10 text-slate-100"
              }`}
            >
              {activeFeed === "screen" ? (
                <MonitorOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Monitor className="w-4 h-4 text-teal-400 shrink-0" aria-hidden="true" />
              )}
              <span>
                {activeFeed === "screen" ? "Stop Screen Share" : "Share Screen / Tab"}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleCamera}
              className={`min-h-[48px] px-4 py-3 rounded-full border text-xs sm:text-sm font-medium inline-flex items-center justify-start gap-3 transition-colors whitespace-nowrap ${
                !isCameraOn
                  ? "bg-slate-800 border-white/10 text-slate-300"
                  : "bg-[#1B1E24] hover:bg-[#232730] border-white/10 text-slate-100"
              }`}
            >
              {isCameraOn ? (
                <VideoOff className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
              ) : (
                <Video className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              )}
              <span>{isCameraOn ? "Turn off camera" : "Turn on camera"}</span>
            </button>

            <button
              type="button"
              onClick={onToggleBlackboard}
              aria-pressed={isBlackboardOpen}
              className={`min-h-[48px] px-4 py-3 rounded-full border text-xs sm:text-sm font-medium inline-flex items-center justify-start gap-3 transition-colors whitespace-nowrap ${
                isBlackboardOpen
                  ? "bg-emerald-700 border-emerald-500 text-white"
                  : "bg-[#1B1E24] hover:bg-[#232730] border-white/10 text-slate-100"
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
              <span>Classroom Blackboard</span>
            </button>

            <button
              type="button"
              onClick={onEndCall}
              disabled={!isCallActive}
              className="min-h-[48px] px-4 py-3 rounded-full border bg-rose-500/15 hover:bg-rose-600 border-rose-500/35 text-rose-200 hover:text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-start gap-3 transition-colors whitespace-nowrap disabled:opacity-40"
            >
              <PhoneOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>End conversation</span>
            </button>

            {/* Secondary quick actions tucked cleanly under controls */}
            <div className="hidden lg:flex flex-col gap-2 pt-3 mt-1 border-t border-white/10">
              <button
                type="button"
                onClick={() => screenshotInputRef.current?.click()}
                className="min-h-[40px] px-3.5 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-300 inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-teal-400 shrink-0" aria-hidden="true" />
                <span>Upload Screenshot</span>
              </button>

              <button
                type="button"
                onClick={() => setShowFullTranscript((p) => !p)}
                className="min-h-[40px] px-3.5 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-300 inline-flex items-center gap-2 whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <span>{showFullTranscript ? "Hide Transcript" : "Full Transcript"}</span>
              </button>
            </div>
          </nav>

          {/* Split-Screen Classroom Blackboard Panel (when teaching) */}
          {isBlackboardOpen && (
            <div className="lg:w-[430px] xl:w-[470px] shrink-0">
              <ClassroomBlackboardPanel
                language={language}
                lesson={lesson}
                quiz={quiz}
                onStartTopic={onStartTopic}
                onSendText={onSendText}
                onClose={onToggleBlackboard}
              />
            </div>
          )}
        </div>

        {/* Hidden Screenshot Upload Input */}
        <input
          ref={screenshotInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUploadScreenshot(file);
            e.target.value = "";
          }}
        />

        {/* Step-by-Step Action Tracker Card (when guiding through a screen/site) */}
        {copilotState && (
          <section
            aria-label="Step-by-Step Action Tracker"
            className="bg-[#181B21] border border-white/10 rounded-2xl p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-white">
                  Step-by-Step Action Tracker · {copilotState.taskTitle}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {copilotState.screenSummary}
                </p>
              </div>
              <span className="text-xs font-medium text-teal-300 tabular-nums">
                {copilotState.steps.filter((s) => s.status === "done").length} of{" "}
                {copilotState.steps.length} done
              </span>
            </div>

            <div className="px-3.5 py-2.5 rounded-xl bg-teal-950/60 border border-teal-500/30">
              <p className="text-[11px] font-semibold text-teal-300">
                Current Step
              </p>
              <p className="font-display text-sm sm:text-base font-semibold text-white mt-0.5">
                {copilotState.currentInstruction}
              </p>
            </div>

            <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {copilotState.steps.map((step, idx) => {
                const isDone = step.status === "done";
                const isActive = step.status === "active";
                return (
                  <li key={step.id || idx}>
                    <button
                      type="button"
                      onClick={() => onMarkStepDone(step.id)}
                      className={`w-full h-full text-left p-2.5 rounded-xl border transition-colors flex items-start gap-2.5 ${
                        isActive
                          ? "bg-[#1F242D] border-teal-500"
                          : isDone
                            ? "bg-[#13161B] border-white/5 text-slate-500"
                            : "bg-[#161920] border-white/10 hover:border-white/20"
                      }`}
                    >
                      <span className="mt-0.5 shrink-0">
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                        ) : isActive ? (
                          <ArrowRight className="w-4 h-4 text-teal-400" aria-hidden="true" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-600" aria-hidden="true" />
                        )}
                      </span>
                      <span className="text-xs font-medium leading-snug">
                        <span className={isDone ? "line-through text-slate-500" : "text-slate-100"}>
                          {idx + 1}. {step.label}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {/* Bottom Accessible Text Bar + Upload Screenshot + Optional Full Transcript */}
        <div className="flex flex-col gap-3">
          <form onSubmit={handleSubmitText} className="flex flex-wrap items-center gap-2.5">
            <label htmlFor="call-text-input" className="sr-only">
              Type a message to FrontDesk
            </label>
            <input
              id="call-text-input"
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={
                language === "rw"
                  ? "Andika ubutumwa hano cyangwa uvuge kuri mikoro..."
                  : language === "fr"
                    ? "Écrivez un message ici ou parlez dans votre microphone..."
                    : "Type a message here or speak naturally..."
              }
              className="flex-1 min-w-[220px] min-h-[44px] px-4 py-2 text-sm bg-[#1B1E24] border border-white/10 rounded-full text-white placeholder:text-slate-400 focus:border-teal-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!textInput.trim()}
              className="min-h-[44px] px-5 py-2 rounded-full bg-teal-600 hover:bg-teal-500 disabled:bg-[#1B1E24] disabled:text-slate-500 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>Send</span>
            </button>
            <button
              type="button"
              onClick={() => screenshotInputRef.current?.click()}
              className="lg:hidden min-h-[44px] px-4 py-2 rounded-full bg-[#1B1E24] border border-white/10 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
            >
              <Upload className="w-4 h-4 text-teal-400" aria-hidden="true" />
              <span>Upload Screenshot</span>
            </button>
          </form>

          {showFullTranscript && (
            <div className="bg-[#181B21] border border-white/10 rounded-2xl p-4 max-h-56 overflow-y-auto space-y-2.5">
              {transcripts.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No conversation history yet.
                </p>
              ) : (
                transcripts.map((entry) => (
                  <div key={entry.id} className="text-xs sm:text-sm leading-relaxed">
                    <span
                      className={`font-semibold mr-2 ${
                        entry.speaker === "assistant"
                          ? "text-teal-300"
                          : "text-amber-300"
                      }`}
                    >
                      {entry.speaker === "assistant" ? "FrontDesk:" : "You:"}
                    </span>
                    <span className="text-slate-200">{entry.text}</span>
                  </div>
                ))
              )}
            </div>
          )}

          {simliNote && !dataSaver && (
            <p className="text-xs text-slate-400 text-center">
              {simliNote}
            </p>
          )}
          {voiceNotice && language === "rw" && (
            <p className="text-xs text-amber-200/80 text-center">
              {voiceNotice}
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
