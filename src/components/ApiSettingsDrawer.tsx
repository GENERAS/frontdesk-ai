import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, RefreshCw, Server, X } from "lucide-react";
import type { ApiSettingsConfig, ServerConfigStatus } from "../types";
import { PRESET_SIMLI_FACES, VOICE_PRESETS } from "../hooks/useSimliPresenter";
import {
  getBackendUrlOverride,
  getBackendUrlSource,
  getEffectiveBackendOrigin,
  getEnvBackendUrl,
  normalizeBackendUrl,
  setBackendUrlOverride,
} from "../utils/backendUrl";

interface ApiSettingsDrawerProps {
  isOpen: boolean;
  configStatus: ServerConfigStatus | null;
  settings: ApiSettingsConfig;
  onClose: () => void;
  onSave: (next: ApiSettingsConfig, reconnectAvatar: boolean) => void;
  onBackendUrlChange?: () => void;
}

export function ApiSettingsDrawer({
  isOpen,
  configStatus,
  settings,
  onClose,
  onSave,
  onBackendUrlChange,
}: ApiSettingsDrawerProps) {
  const [draft, setDraft] = useState<ApiSettingsConfig>(settings);
  const [backendUrlDraft, setBackendUrlDraft] = useState("");
  const [backendTestState, setBackendTestState] = useState<{
    status: "idle" | "testing" | "ok" | "error";
    message: string;
  }>({ status: "idle", message: "" });
  const [showKeys, setShowKeys] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraft(settings);
      setBackendUrlDraft(getBackendUrlOverride());
      setBackendTestState({ status: "idle", message: "" });
    }
  }, [isOpen, settings]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const envBackendUrl = getEnvBackendUrl();
  const activeSource = getBackendUrlSource();
  const activeOrigin = getEffectiveBackendOrigin();

  const handleTestBackend = async () => {
    const rawCandidate = backendUrlDraft.trim() || envBackendUrl;
    const targetOrigin = rawCandidate
      ? normalizeBackendUrl(rawCandidate)
      : window.location.origin;

    if (!targetOrigin) {
      setBackendTestState({
        status: "error",
        message: "Please enter a valid URL such as https://your-app.onrender.com",
      });
      return;
    }

    setBackendTestState({
      status: "testing",
      message: `Testing ${targetOrigin}/api/health...`,
    });

    try {
      const res = await fetch(`${targetOrigin}/api/health`, {
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      });
      const text = await res.text();
      let parsed: { ok?: boolean; hasApiKey?: boolean } | null = null;
      try {
        parsed = JSON.parse(text) as { ok?: boolean; hasApiKey?: boolean };
      } catch {
        parsed = null;
      }

      if (res.status === 502 || res.status === 503 || res.status === 504) {
        setBackendTestState({
          status: "error",
          message: `HTTP ${res.status} — Render may be waking up or failing to boot. Wait ~30s and test again.`,
        });
        return;
      }

      if (!res.ok || !parsed?.ok) {
        setBackendTestState({
          status: "error",
          message: `HTTP ${res.status} (not a live Node backend JSON response). Confirm Render is a Web Service running npm start.`,
        });
        return;
      }

      if (parsed.hasApiKey === false) {
        setBackendTestState({
          status: "error",
          message: "Backend reachable, but GEMINI_API_KEY is missing in its environment variables.",
        });
        return;
      }

      setBackendTestState({
        status: "ok",
        message: `Connected to ${targetOrigin} · Gemini key active`,
      });
    } catch {
      setBackendTestState({
        status: "error",
        message: `Could not reach ${targetOrigin}/api/health (network, timeout, or CORS error).`,
      });
    }
  };

  const applySave = () => {
    const prevOverride = getBackendUrlOverride();
    const nextOverride = setBackendUrlOverride(backendUrlDraft);
    if (prevOverride !== nextOverride) {
      onBackendUrlChange?.();
    }
    onSave(draft, true);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    applySave();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2
              id="api-settings-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              API &amp; Presenter Settings
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Customize your Simli presenter Face ID and speech routing keys.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-10 h-10 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Backend Server Connection */}
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-semibold text-slate-900 inline-flex items-center gap-1.5">
                <Server className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                <span>Live Voice Backend URL</span>
              </span>
              <span className="text-[11px] font-medium text-slate-600">
                {activeSource === "override"
                  ? "Custom override"
                  : activeSource === "env"
                    ? "VITE_BACKEND_URL"
                    : "Same origin"}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Active endpoint: <span className="font-mono text-slate-800">{activeOrigin}</span>
            </p>
            <div className="flex gap-2">
              <input
                id="backend-url-override"
                type="text"
                value={backendUrlDraft}
                onChange={(e) => {
                  setBackendUrlDraft(e.target.value);
                  if (backendTestState.status !== "idle") {
                    setBackendTestState({ status: "idle", message: "" });
                  }
                }}
                placeholder={envBackendUrl || "https://your-service.onrender.com"}
                className="flex-1 min-h-[38px] px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:border-teal-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleTestBackend()}
                disabled={backendTestState.status === "testing"}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
              >
                {backendTestState.status === "testing" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : null}
                <span>Test</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              For split Vercel + Render hosting, paste your Render Web Service URL here (or set{" "}
              <span className="font-mono">VITE_BACKEND_URL</span> in Vercel and redeploy).
            </p>
            {backendTestState.status !== "idle" && (
              <div
                className={`text-xs flex items-start gap-1.5 rounded-md p-2 ${
                  backendTestState.status === "ok"
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : backendTestState.status === "error"
                      ? "bg-rose-50 text-rose-800 border border-rose-200"
                      : "bg-slate-100 text-slate-700"
                }`}
              >
                {backendTestState.status === "ok" ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                ) : backendTestState.status === "error" ? (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                ) : null}
                <span>{backendTestState.message}</span>
              </div>
            )}
          </div>

          {/* Gemini Live API Status */}
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-sm font-semibold text-slate-900">
                Gemini Live API
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {configStatus?.hasGeminiKey
                    ? "Active on server"
                    : "Configured via server"}
                </span>
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Real-time voice and live screen vision run securely through the built-in server environment.
            </p>
          </div>

          {/* Simli WebRTC Presenter Settings */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Simli Talking Video Presenter
                </h3>
                <p className="text-xs text-slate-600">
                  Real-time WebRTC lip-synced face video
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.enableSimliAvatar}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      enableSimliAvatar: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-teal-700"
                />
                <span>Enabled</span>
              </label>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="simli-face-id"
                className="block text-xs font-semibold text-slate-800"
              >
                SIMLI_FACE_ID (Paste your Rwandan / Presenter Face ID)
              </label>
              <input
                id="simli-face-id"
                type="text"
                value={draft.simliFaceId}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, simliFaceId: e.target.value }))
                }
                placeholder="e.g. 14c60d62-6ebf-424d-b626-1f4f91c33b04"
                className="w-full min-h-[42px] px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:border-teal-700 focus:outline-none"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {PRESET_SIMLI_FACES.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        simliFaceId: preset.id,
                        voiceName: preset.defaultVoice,
                      }))
                    }
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                      draft.simliFaceId === preset.id
                        ? "bg-teal-700 border-teal-700 text-white"
                        : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {preset.name} ({preset.gender === "male" ? "M" : "F"})
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-800">
                Speaking Voice
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {VOICE_PRESETS.map((voice) => (
                  <button
                    key={voice.name}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, voiceName: voice.name }))
                    }
                    className={`px-2 py-1.5 rounded-lg border text-center transition-colors ${
                      draft.voiceName === voice.name
                        ? "bg-slate-900 border-slate-900 text-white"
                        : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span className="block text-xs font-semibold leading-tight">
                      {voice.label}
                    </span>
                    <span
                      className={`block text-[10px] leading-tight truncate ${
                        draft.voiceName === voice.name
                          ? "text-slate-300"
                          : "text-slate-500"
                      }`}
                    >
                      {voice.tone}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="simli-api-key"
                  className="block text-xs font-semibold text-slate-800"
                >
                  SIMLI_API_KEY Override
                </label>
                <span className="text-[11px] text-slate-500">
                  Pre-configured: {configStatus?.simliKeyHint || "Active"}
                </span>
              </div>
              <input
                id="simli-api-key"
                type={showKeys ? "text" : "password"}
                value={draft.simliApiKeyOverride}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    simliApiKeyOverride: e.target.value,
                  }))
                }
                placeholder="Leave blank to use pre-configured Simli key"
                className="w-full min-h-[42px] px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:border-teal-700 focus:outline-none"
              />
            </div>
          </div>

          {/* IjwiLab Kinyarwanda TTS */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                IjwiLab Kinyarwanda TTS
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Synthesizes fluent Kinyarwanda speech piped into Simli lip-sync when Kinyarwanda is selected.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="ijwilab-api-key"
                  className="block text-xs font-semibold text-slate-800"
                >
                  IJWILAB_API_KEY Override
                </label>
                <span className="text-[11px] text-slate-500">
                  Pre-configured: {configStatus?.ijwiLabKeyHint || "Active"}
                </span>
              </div>
              <input
                id="ijwilab-api-key"
                type={showKeys ? "text" : "password"}
                value={draft.ijwiLabApiKeyOverride}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    ijwiLabApiKeyOverride: e.target.value,
                  }))
                }
                placeholder="Leave blank to use pre-configured IjwiLab key"
                className="w-full min-h-[42px] px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:border-teal-700 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowKeys((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              {showKeys ? (
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{showKeys ? "Hide override keys" : "Show override keys"}</span>
            </button>
          </div>
        </form>

        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={applySave}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Save &amp; Apply</span>
          </button>
        </div>
      </div>
    </div>
  );
}
