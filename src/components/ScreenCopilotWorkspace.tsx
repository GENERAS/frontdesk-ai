import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  EyeOff,
  Monitor,
  MonitorOff,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import type { CopilotState, LanguageCode } from "../types";
import {
  captureVideoFrameAsJpeg,
  compressImageFileToJpeg,
} from "../utils/screenCapture";

interface ScreenCopilotWorkspaceProps {
  language: LanguageCode;
  dataSaver: boolean;
  copilotState: CopilotState | null;
  onEnsureSession: () => Promise<unknown>;
  onSendVideoFrame: (base64Jpeg: string) => void;
  onSendText: (text: string, displayInTranscript?: boolean) => void;
  onMarkStepDone: (stepId: string) => void;
  onScreenShareChange: (sharing: boolean) => void;
}

const RWANDA_SERVICE_STARTERS = [
  {
    id: "irembo",
    title: "IremboGov Services",
    subtitle: "Birth certificate, passport, or driving test registration",
    prompt:
      "I want help using IremboGov (irembo.gov.rw) to apply for a government service. Please guide me one step at a time and update the Step-by-Step Action Tracker.",
  },
  {
    id: "rra",
    title: "RRA Tax Portal",
    subtitle: "TIN lookup, declarations, or EBM invoice steps",
    prompt:
      "I need step-by-step guidance on the Rwanda Revenue Authority (RRA) online portal. Please start the Action Tracker and tell me the first step.",
  },
  {
    id: "email",
    title: "Gmail / ChatGPT Sign-Up",
    subtitle: "Create an email or AI account safely for work or study",
    prompt:
      "Please guide me step by step to create a new Gmail or ChatGPT account safely. Give me one simple instruction at a time.",
  },
  {
    id: "banking",
    title: "Online Banking & Forms",
    subtitle: "Navigating bank portals or scholarship forms safely",
    prompt:
      "I need help filling out an online banking or scholarship application form safely without exposing my PIN or ID. Guide me one step at a time.",
  },
];

export function ScreenCopilotWorkspace({
  language,
  dataSaver,
  copilotState,
  onEnsureSession,
  onSendVideoFrame,
  onSendText,
  onMarkStepDone,
  onScreenShareChange,
}: ScreenCopilotWorkspaceProps) {
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [uploadedBase64, setUploadedBase64] = useState<string | null>(null);
  const [privacyBlur, setPrivacyBlur] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [screenError, setScreenError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastSignatureRef = useRef<string>("");

  const privacyBlurRef = useRef(privacyBlur);
  const dataSaverRef = useRef(dataSaver);
  useEffect(() => {
    privacyBlurRef.current = privacyBlur;
  }, [privacyBlur]);
  useEffect(() => {
    dataSaverRef.current = dataSaver;
  }, [dataSaver]);

  useEffect(() => {
    onScreenShareChange(isSharingScreen || Boolean(uploadedPreviewUrl));
  }, [isSharingScreen, uploadedPreviewUrl, onScreenShareChange]);

  const stopScreenShare = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    lastSignatureRef.current = "";
    setIsSharingScreen(false);
  }, []);

  const startScreenShare = async () => {
    setScreenError(null);
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setScreenError(
        "Screen sharing is not supported in this browser. Please upload a screenshot instead."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });

      setUploadedPreviewUrl(null);
      setUploadedBase64(null);
      streamRef.current = stream;
      setIsSharingScreen(true);

      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack) {
        videoTrack.onended = () => {
          stopScreenShare();
        };
      }

      await onEnsureSession();

      requestAnimationFrame(() => {
        if (videoRef.current && streamRef.current) {
          videoRef.current.srcObject = streamRef.current;
          void videoRef.current.play();
        }
      });

      setTimeout(() => {
        if (videoRef.current && !privacyBlurRef.current) {
          const captured = captureVideoFrameAsJpeg(
            videoRef.current,
            dataSaverRef.current
          );
          if (captured?.base64) {
            lastSignatureRef.current = captured.signature;
            onSendVideoFrame(captured.base64);
            onSendText(
              language === "rw"
                ? "Ndatangiye gusangiza ecran yanjye. Mbwira ibyo ubona kuri iyi paji hanyuma umpe intambwe imwe gusa yoroshye yo gutangiriraho."
                : language === "fr"
                  ? "Je viens de partager mon écran. Décris ce que tu vois sur cette page et donne-moi une seule instruction simple pour commencer."
                  : "I just shared my screen. Please describe what you see on the page, identify where I might start, and give me ONE clear step at a time.",
              false
            );
          }
        }
      }, 650);
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Screen sharing was cancelled. You can share anytime or upload a screenshot."
          : "Could not start screen sharing. Try uploading a screenshot instead.";
      setScreenError(msg);
      stopScreenShare();
    }
  };

  // Stream compressed JPEG frames at 1 FPS while screen sharing is active
  useEffect(() => {
    if (!isSharingScreen) return;
    const timer = window.setInterval(() => {
      if (privacyBlurRef.current || !videoRef.current) return;
      const captured = captureVideoFrameAsJpeg(
        videoRef.current,
        dataSaverRef.current
      );
      if (!captured?.base64) return;
      if (dataSaverRef.current && captured.signature === lastSignatureRef.current) {
        return;
      }
      lastSignatureRef.current = captured.signature;
      onSendVideoFrame(captured.base64);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isSharingScreen, onSendVideoFrame]);

  useEffect(() => {
    return () => stopScreenShare();
  }, [stopScreenShare]);

  const handleScreenshotFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setScreenError("Please upload an image file (PNG, JPG, or WebP).");
      return;
    }
    setScreenError(null);
    stopScreenShare();

    try {
      const { base64, previewUrl } = await compressImageFileToJpeg(file, dataSaver);
      setUploadedPreviewUrl(previewUrl);
      setUploadedBase64(base64);

      await onEnsureSession();
      if (!privacyBlurRef.current) {
        onSendVideoFrame(base64);
        onSendText(
          language === "rw"
            ? "Nohereje ifoto ya ecran (screenshot). Sobanura ibigaragaraho kandi umpe intambwe imwe gusa ikurikira."
            : language === "fr"
              ? "J'ai envoyé une capture d'écran. Décris ce que tu vois et donne-moi une seule étape claire."
              : "I uploaded a screenshot of my screen. Please describe what you see on the page, identify where I am, and give me ONE clear step at a time.",
          false
        );
      }
    } catch (err) {
      setScreenError(
        err instanceof Error ? err.message : "Failed to process screenshot."
      );
    }
  };

  const handleReanalyzeScreenshot = async () => {
    if (!uploadedBase64 || privacyBlur) return;
    await onEnsureSession();
    onSendVideoFrame(uploadedBase64);
    onSendText(
      "Please look at my uploaded screenshot again and tell me the next single step.",
      false
    );
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleScreenshotFile(file);
  };

  return (
    <section
      aria-label="Live Screen Navigator Workspace"
      className="flex flex-col gap-4 h-full"
    >
      {/* Top Action & Privacy Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900">
              Live Screen Navigator
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Share your screen or browser tab — FrontDesk sees every click and guides you one step at a time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isSharingScreen ? (
              <button
                type="button"
                onClick={stopScreenShare}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <MonitorOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Stop Screen Share</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startScreenShare()}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Monitor className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Share Screen / Browser Tab</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4 shrink-0 text-teal-700" aria-hidden="true" />
              <span>Upload Screenshot</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleScreenshotFile(file);
                e.target.value = "";
              }}
            />

            <button
              type="button"
              onClick={() => setPrivacyBlur((prev) => !prev)}
              aria-pressed={privacyBlur}
              className={`min-h-[44px] px-3.5 py-2 rounded-lg border text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                privacyBlur
                  ? "bg-amber-600 border-amber-700 text-white"
                  : "bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100"
              }`}
            >
              {privacyBlur ? (
                <EyeOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>Privacy Blur: {privacyBlur ? "Active" : "Off"}</span>
            </button>
          </div>
        </div>

        <div
          role="note"
          className="px-3.5 py-2 bg-amber-50/90 border border-amber-200 rounded-lg flex items-start gap-2.5 text-xs text-amber-950"
        >
          <ShieldAlert
            className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            <strong className="font-semibold">Privacy Reminder:</strong> Toggle <strong>Privacy Blur</strong> whenever typing passwords, Mobile Money PINs, or National ID (<em>Indangamuntu</em>) numbers so sensitive fields are hidden from AI frames.
          </p>
        </div>

        {screenError && (
          <p role="alert" className="text-xs sm:text-sm text-rose-700 font-medium">
            {screenError}
          </p>
        )}
      </div>

      {/* Live Shared Screen / Tab Preview */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingOver(true);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={handleDrop}
        className={`bg-white border rounded-xl overflow-hidden flex flex-col ${
          isDraggingOver
            ? "border-teal-600 bg-teal-50/40"
            : "border-slate-200"
        }`}
      >
        <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
          <span className="text-xs font-medium text-slate-600">
            {isSharingScreen
              ? `Live Shared Screen · Streaming 1 FPS JPEG${dataSaver ? " (Data-Saver Compressed)" : ""}`
              : uploadedPreviewUrl
                ? "Uploaded Screenshot"
                : "Screen & Browser Tab Stream"}
          </span>
          {uploadedPreviewUrl && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void handleReanalyzeScreenshot()}
                disabled={privacyBlur}
                className="text-xs font-medium text-teal-800 hover:underline inline-flex items-center gap-1 disabled:opacity-40"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Re-read Screenshot</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUploadedPreviewUrl(null);
                  setUploadedBase64(null);
                }}
                aria-label="Clear uploaded screenshot"
                className="text-xs font-medium text-slate-500 hover:text-slate-900 inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
          )}
        </div>

        <div className="relative min-h-[300px] max-h-[440px] bg-slate-900 flex items-center justify-center overflow-hidden">
          {isSharingScreen ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full max-h-[440px] object-contain transition-[filter] duration-150 ${
                privacyBlur ? "blur-xl opacity-40" : ""
              }`}
            />
          ) : uploadedPreviewUrl ? (
            <img
              src={uploadedPreviewUrl}
              alt="Uploaded user screen for FrontDesk guidance"
              referrerPolicy="no-referrer"
              className={`w-full h-full max-h-[440px] object-contain transition-[filter] duration-150 ${
                privacyBlur ? "blur-xl opacity-40" : ""
              }`}
            />
          ) : (
            <div className="w-full h-full bg-[#F8FAF9] p-6 flex flex-col items-center justify-center text-center">
              <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 mb-3">
                <Monitor className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="font-display text-base font-semibold text-slate-900">
                Share a browser tab, window, or drop a screenshot here
              </p>
              <p className="text-sm text-slate-600 mt-1 max-w-lg">
                FrontDesk watches your live screen at 1 frame per second and talks you through websites like Irembo, RRA, Gmail, or banking portals one click at a time.
              </p>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-2xl text-left">
                {RWANDA_SERVICE_STARTERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSendText(item.prompt)}
                    className="p-3 rounded-lg bg-white border border-slate-200 hover:border-teal-600 hover:bg-teal-50/30 transition-colors text-left"
                  >
                    <p className="font-display text-sm font-semibold text-slate-900">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                      {item.subtitle}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {privacyBlur && (isSharingScreen || uploadedPreviewUrl) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-950/60">
              <EyeOff className="w-10 h-10 text-amber-300 mb-2" aria-hidden="true" />
              <p className="font-display text-base font-semibold text-white">
                Privacy Blur Active
              </p>
              <p className="text-sm text-slate-200 mt-1 max-w-sm">
                Screen frames are paused and hidden from AI while you type passwords or National ID numbers.
              </p>
              <button
                type="button"
                onClick={() => setPrivacyBlur(false)}
                className="mt-4 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-semibold"
              >
                Resume Screen Reading
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Step-by-Step Action Tracker Card Below Screen Stream */}
      <aside
        aria-label="Step-by-Step Action Tracker"
        className="flex-1 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">
              {copilotState
                ? `Step-by-Step Action Tracker · ${copilotState.taskTitle}`
                : "Step-by-Step Action Tracker"}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {copilotState
                ? copilotState.screenSummary
                : "Shows the exact current step in real time as FrontDesk watches your screen."}
            </p>
          </div>
          {copilotState && (
            <span className="text-xs font-medium text-slate-600 tabular-nums">
              {copilotState.steps.filter((s) => s.status === "done").length} of{" "}
              {copilotState.steps.length} completed
            </span>
          )}
        </div>

        <div className="p-4 space-y-4">
          {copilotState ? (
            <>
              <div className="p-3.5 rounded-lg bg-teal-50 border border-teal-200">
                <p className="text-xs font-semibold text-teal-800">
                  Exact Current Instruction
                </p>
                <p className="font-display text-base font-semibold text-slate-900 mt-1 leading-snug">
                  {copilotState.currentInstruction}
                </p>
              </div>

              <ol className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {copilotState.steps.map((step, index) => {
                  const isDone = step.status === "done";
                  const isActive = step.status === "active";
                  return (
                    <li key={step.id || index}>
                      <button
                        type="button"
                        onClick={() => onMarkStepDone(step.id)}
                        className={`w-full h-full text-left p-3 rounded-lg border transition-colors flex items-start gap-3 ${
                          isActive
                            ? "bg-white border-teal-600"
                            : isDone
                              ? "bg-slate-50 border-slate-200 text-slate-500"
                              : "bg-white border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <span className="mt-0.5 shrink-0">
                          {isDone ? (
                            <CheckCircle2
                              className="w-5 h-5 text-emerald-700"
                              aria-hidden="true"
                            />
                          ) : isActive ? (
                            <ArrowRight
                              className="w-5 h-5 text-teal-700"
                              aria-hidden="true"
                            />
                          ) : (
                            <Circle
                              className="w-5 h-5 text-slate-300"
                              aria-hidden="true"
                            />
                          )}
                        </span>
                        <span className="flex-1 min-w-0">
                          <span
                            className={`block text-sm font-medium ${
                              isDone
                                ? "line-through text-slate-500"
                                : "text-slate-900"
                            }`}
                          >
                            <span className="tabular-nums mr-1.5 text-slate-500">
                              Step {index + 1}:
                            </span>
                            {step.label}
                          </span>
                          {step.detail && (
                            <span className="block text-xs text-slate-600 mt-0.5">
                              {step.detail}
                            </span>
                          )}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500 shrink-0">
                          {isDone ? "Done" : isActive ? "Current" : "Next"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </>
          ) : (
            <p className="text-sm text-slate-600 py-2">
              Share your browser tab or click a service starter above to see live step-by-step instructions appear here.
            </p>
          )}
        </div>
      </aside>
    </section>
  );
}
