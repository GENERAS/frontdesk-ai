import { useEffect, useRef, useState, type RefObject } from "react";
import {
  AlertCircle,
  Ear,
  Eye,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Video,
  Volume2,
  WifiOff,
} from "lucide-react";
import type {
  LanguageCode,
  PresenterStatus,
  TranscriptEntry,
  VoiceRouteMode,
} from "../types";
import type { SimliConnectionState } from "../hooks/useSimliPresenter";

const PRESENTER_PORTRAIT_URL =
  "/src/assets/images/frontdesk_presenter_portrait_1796430978055.jpg";

interface PresenterPanelProps {
  status: PresenterStatus;
  language: LanguageCode;
  dataSaver: boolean;
  isConnected: boolean;
  isMicActive: boolean;
  isScreenSharing: boolean;
  micAvailable: boolean;
  inputLevel: number;
  outputLevel: number;
  transcripts: TranscriptEntry[];
  errorMessage: string | null;
  simliVideoRef: RefObject<HTMLVideoElement | null>;
  simliAudioRef: RefObject<HTMLAudioElement | null>;
  simliState: SimliConnectionState;
  simliSpeaking: boolean;
  simliNote: string | null;
  voiceRouteMode: VoiceRouteMode;
  onStartSimli: () => Promise<boolean>;
  onToggleMic: () => void;
  onStartMic: () => Promise<boolean>;
  onStopMic: () => void;
  onEnsureSession: () => Promise<unknown>;
  onDisconnect: () => void;
  onSendText: (text: string) => void;
  onClearTranscripts: () => void;
  onDismissError: () => void;
}

export function PresenterPanel({
  status,
  language,
  dataSaver,
  isConnected,
  isMicActive,
  isScreenSharing,
  micAvailable,
  inputLevel,
  outputLevel,
  transcripts,
  errorMessage,
  simliVideoRef,
  simliAudioRef,
  simliState,
  simliSpeaking,
  simliNote,
  voiceRouteMode,
  onStartSimli,
  onToggleMic,
  onStartMic,
  onStopMic,
  onEnsureSession,
  onDisconnect,
  onSendText,
  onClearTranscripts,
  onDismissError,
}: PresenterPanelProps) {
  const [voiceInputMode, setVoiceInputMode] = useState<"continuous" | "ptt">("continuous");
  const [isHoldingPtt, setIsHoldingPtt] = useState(false);
  const [textInput, setTextInput] = useState("");
  const [imageError, setImageError] = useState(false);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcripts]);

  const effectiveSpeaking = simliSpeaking || status === "explaining";
  const effectiveStatus: PresenterStatus = effectiveSpeaking
    ? "explaining"
    : isScreenSharing && isConnected && status === "listening"
      ? "reading"
      : status;

  const statusLabel = (() => {
    if (effectiveStatus === "connecting") return "Connecting...";
    if (effectiveStatus === "explaining") {
      return language === "rw"
        ? "Speaking (IjwiLab + Lip-Sync)..."
        : "Speaking...";
    }
    if (effectiveStatus === "reading") return "Watching your screen...";
    if (effectiveStatus === "listening") return "Listening...";
    if (effectiveStatus === "error") return "Connection issue";
    return "Ready to help";
  })();

  const routeSummary = (() => {
    if (dataSaver) return "Data-Saver Audio · Avatar video paused";
    if (simliState === "connected") {
      return language === "rw"
        ? "Simli WebRTC · IjwiLab Kinyarwanda"
        : `Simli WebRTC · Gemini Live (${language === "fr" ? "French" : "English"})`;
    }
    if (simliState === "connecting") return "Connecting Simli video presenter...";
    return voiceRouteMode === "simli-ijwilab"
      ? "Studio Presenter · IjwiLab + Gemini"
      : "Studio Presenter · Gemini Live Voice";
  })();

  const activeLevel = effectiveSpeaking
    ? Math.max(outputLevel, simliSpeaking ? 0.65 : 0)
    : isMicActive
      ? inputLevel
      : 0;

  const handlePttStart = async () => {
    setIsHoldingPtt(true);
    await onEnsureSession();
    await onStartMic();
  };

  const handlePttEnd = () => {
    if (!isHoldingPtt) return;
    setIsHoldingPtt(false);
    onStopMic();
  };

  const handleSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    onSendText(textInput);
    setTextInput("");
  };

  const barHeights = [0.45, 0.72, 1.0, 0.8, 0.55, 0.9, 0.65, 0.85, 0.5, 0.75, 0.95, 0.6];
  const showSimliVideo = !dataSaver && simliState === "connected";

  return (
    <section
      aria-label="AI Human Presenter and Live Voice Controls"
      className="flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden h-full"
    >
      {/* Visual Presenter Viewport */}
      <div className="relative bg-slate-950 aspect-[4/3] w-full overflow-hidden shrink-0">
        {/* Simli WebRTC Video & Audio Elements (kept mounted for instant attach) */}
        <video
          ref={simliVideoRef}
          autoPlay
          playsInline
          className={`w-full h-full object-cover ${
            showSimliVideo ? "block" : "hidden"
          }`}
        />
        <audio ref={simliAudioRef} autoPlay className="hidden" />

        {/* Fallback Responsive Presenter View (or Data-Saver Audio Mode) */}
        {!showSimliVideo &&
          (!dataSaver && !imageError ? (
            <div className="relative w-full h-full">
              <img
                src={PRESENTER_PORTRAIT_URL}
                alt="Keza, FrontDesk Rwanda AI presenter in a sunlit Kigali studio"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                style={{
                  transform: effectiveSpeaking
                    ? `scale(${(1 + activeLevel * 0.03).toFixed(4)})`
                    : undefined,
                }}
                className={`w-full h-full object-cover object-top transition-transform duration-150 ${
                  isConnected && !effectiveSpeaking ? "presenter-breathe" : ""
                }`}
              />
            </div>
          ) : (
            <div className="w-full h-full bg-[#0D1F1C] flex flex-col items-center justify-center px-6 text-center">
              <div className="flex items-center gap-2 text-xs font-medium text-amber-200 mb-5">
                <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Data-Saver Mode · Audio + Screen Reading Active</span>
              </div>

              <div
                className="flex items-center justify-center gap-1.5 h-20 w-full max-w-[260px]"
                aria-hidden="true"
              >
                {barHeights.map((weight, idx) => {
                  const heightPct = isConnected
                    ? Math.max(14, Math.min(100, 16 + activeLevel * weight * 92))
                    : 14;
                  return (
                    <div
                      key={idx}
                      className={`w-2 rounded-sm transition-all duration-100 ${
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
                FrontDesk Voice Presenter
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Avatar video paused to save mobile data
              </p>
            </div>
          ))}

        {/* Measured contrast scrim */}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent pointer-events-none" />

        {/* Top-Right Quick Simli Video Connect Button when idle */}
        {!dataSaver && simliState === "idle" && (
          <button
            type="button"
            onClick={() => void onStartSimli()}
            className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-slate-950/80 hover:bg-slate-900 border border-white/20 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            <Video className="w-3.5 h-3.5 text-teal-300" aria-hidden="true" />
            <span>Start Simli Video</span>
          </button>
        )}

        {/* Presenter Identity & Live Status Overlay */}
        <div className="absolute inset-x-0 bottom-0 px-4 py-3 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold text-white truncate">
              FrontDesk Rwanda · {routeSummary}
            </p>
            <div className="flex items-center gap-2 mt-0.5 text-xs font-medium text-slate-100">
              {effectiveStatus === "connecting" ? (
                <Loader2 className="w-4 h-4 animate-spin text-amber-300" aria-hidden="true" />
              ) : effectiveStatus === "listening" ? (
                <Ear className="w-4 h-4 text-emerald-300" aria-hidden="true" />
              ) : effectiveStatus === "reading" ? (
                <Eye className="w-4 h-4 text-sky-300" aria-hidden="true" />
              ) : effectiveStatus === "explaining" ? (
                <Volume2 className="w-4 h-4 text-amber-300" aria-hidden="true" />
              ) : effectiveStatus === "error" ? (
                <AlertCircle className="w-4 h-4 text-rose-300" aria-hidden="true" />
              ) : (
                <Mic className="w-4 h-4 text-slate-300" aria-hidden="true" />
              )}
              <span className="truncate">{statusLabel}</span>
            </div>
          </div>

          <div className="flex items-end gap-1 h-5 shrink-0" aria-hidden="true">
            {[0.4, 0.85, 0.6, 1.0, 0.5].map((w, i) => {
              const h = isConnected ? Math.max(20, Math.min(100, 20 + activeLevel * w * 85)) : 20;
              return (
                <span
                  key={i}
                  className={`w-1 rounded-xs transition-all duration-75 ${
                    effectiveSpeaking
                      ? "bg-amber-300"
                      : isMicActive
                        ? "bg-emerald-400"
                        : "bg-slate-500"
                  }`}
                  style={{ height: `${h}%` }}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Simli Fallback Info Notice (non-blocking) */}
      {simliNote && !dataSaver && (
        <div className="mx-4 mt-3 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 flex items-center justify-between gap-2">
          <span className="truncate">{simliNote}</span>
          <button
            type="button"
            onClick={() => void onStartSimli()}
            className="text-teal-800 font-semibold hover:underline shrink-0"
          >
            Retry Simli
          </button>
        </div>
      )}

      {/* Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="mx-4 mt-3 px-3.5 py-2.5 bg-rose-50 border border-rose-200 rounded-lg flex items-start justify-between gap-2 text-xs text-rose-900"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            className="text-rose-700 font-semibold hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Voice Controls */}
      <div className="p-4 border-b border-slate-200 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600">
            Microphone Mode
          </span>
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setVoiceInputMode("continuous");
                if (isHoldingPtt) handlePttEnd();
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                voiceInputMode === "continuous"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Continuous
            </button>
            <button
              type="button"
              onClick={() => {
                setVoiceInputMode("ptt");
                if (isMicActive) onStopMic();
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                voiceInputMode === "ptt"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Push-to-Talk
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {voiceInputMode === "continuous" ? (
            <button
              type="button"
              onClick={onToggleMic}
              className={`flex-1 min-h-[52px] px-5 py-3 rounded-lg font-display text-sm sm:text-base font-semibold inline-flex items-center justify-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                isMicActive
                  ? "bg-rose-600 hover:bg-rose-700 text-white"
                  : "bg-teal-700 hover:bg-teal-800 text-white"
              }`}
            >
              {isMicActive ? (
                <>
                  <MicOff className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>Mic Live · Tap to Mute</span>
                </>
              ) : (
                <>
                  <Mic className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>{isConnected ? "Unmute Microphone" : "Start Live Call"}</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onPointerDown={() => void handlePttStart()}
              onPointerUp={handlePttEnd}
              onPointerLeave={handlePttEnd}
              onPointerCancel={handlePttEnd}
              onKeyDown={(e) => {
                if ((e.key === " " || e.key === "Enter") && !isHoldingPtt) {
                  e.preventDefault();
                  void handlePttStart();
                }
              }}
              onKeyUp={(e) => {
                if (e.key === " " || e.key === "Enter") {
                  e.preventDefault();
                  handlePttEnd();
                }
              }}
              className={`flex-1 min-h-[52px] px-5 py-3 rounded-lg font-display text-sm sm:text-base font-semibold inline-flex items-center justify-center gap-2.5 select-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                isHoldingPtt || isMicActive
                  ? "bg-emerald-700 text-white"
                  : "bg-teal-700 hover:bg-teal-800 text-white"
              }`}
            >
              <Mic className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>
                {isHoldingPtt ? "Speaking — Release When Done" : "Hold to Speak"}
              </span>
            </button>
          )}

          {isConnected && (
            <button
              type="button"
              onClick={onDisconnect}
              title="End live session"
              aria-label="End live session"
              className="min-h-[52px] px-3.5 py-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center justify-center transition-colors shrink-0"
            >
              <PhoneOff className="w-5 h-5 text-rose-600" aria-hidden="true" />
            </button>
          )}
        </div>

        {!micAvailable && (
          <p className="text-xs text-amber-800">
            Microphone not detected or blocked. You can type below and still hear FrontDesk aloud.
          </p>
        )}

        <form onSubmit={handleSubmitText} className="flex items-center gap-2">
          <label htmlFor="frontdesk-text-input" className="sr-only">
            Type a question or message for FrontDesk
          </label>
          <input
            id="frontdesk-text-input"
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={
              language === "rw"
                ? "Andika ikibazo hano (Kinyarwanda / English / French)..."
                : language === "fr"
                  ? "Écrivez votre question ici..."
                  : "Type a message or question..."
            }
            className="flex-1 min-h-[42px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-teal-700 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!textInput.trim()}
            aria-label="Send message"
            className="min-h-[42px] px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-medium inline-flex items-center gap-1.5 transition-colors shrink-0"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>Send</span>
          </button>
        </form>
      </div>

      {/* Real-Time Subtitles */}
      <div className="flex-1 flex flex-col min-h-[190px] max-h-[340px] lg:max-h-none bg-slate-50/70">
        <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between bg-white">
          <h2 className="font-display text-xs font-semibold tracking-wide text-slate-700">
            Real-Time Subtitles
          </h2>
          {transcripts.length > 0 && (
            <button
              type="button"
              onClick={onClearTranscripts}
              className="text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              Clear
            </button>
          )}
        </div>

        <div aria-live="polite" className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {transcripts.length === 0 ? (
            <p className="text-sm text-slate-500 leading-relaxed">
              Live subtitles appear here in Kinyarwanda, English, or French as you speak or share your screen.
            </p>
          ) : (
            transcripts.map((entry) => (
              <div
                key={entry.id}
                className="pb-2.5 border-b border-slate-200/70 last:border-b-0 last:pb-0"
              >
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
                  <span
                    className={
                      entry.speaker === "assistant"
                        ? "text-teal-800 font-semibold"
                        : "text-slate-800 font-semibold"
                    }
                  >
                    {entry.speaker === "assistant" ? "FrontDesk" : "You"}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {new Date(entry.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="text-[15px] leading-relaxed text-slate-900">
                  {entry.text}
                </p>
              </div>
            ))
          )}
          <div ref={transcriptEndRef} />
        </div>
      </div>
    </section>
  );
}
