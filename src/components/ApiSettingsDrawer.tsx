import { useEffect, useState } from "react";
import { CheckCircle2, Eye, EyeOff, RefreshCw, X } from "lucide-react";
import type { ApiSettingsConfig, ServerConfigStatus } from "../types";

interface ApiSettingsDrawerProps {
  isOpen: boolean;
  configStatus: ServerConfigStatus | null;
  settings: ApiSettingsConfig;
  onClose: () => void;
  onSave: (next: ApiSettingsConfig, reconnectAvatar: boolean) => void;
}

const PRESET_SIMLI_FACES = [
  { name: "Anna (Default)", id: "14c60d62-6ebf-424d-b626-1f4f91c33b04" },
  { name: "Zahra", id: "a6d08e06-038a-4b32-84ae-b02e0f0f1140" },
  { name: "Elena", id: "80459b57-2d66-4ca7-8682-59e1c649bc53" },
  { name: "Claire", id: "5a83913c-411b-4afd-8432-b7d685e2aee6" },
  { name: "Lukas", id: "a36d66df-a23d-4569-996b-d0e990019857" },
  { name: "Mateo", id: "99767950-9d68-4783-a305-9118006d3363" },
];

export function ApiSettingsDrawer({
  isOpen,
  configStatus,
  settings,
  onClose,
  onSave,
}: ApiSettingsDrawerProps) {
  const [draft, setDraft] = useState<ApiSettingsConfig>(settings);
  const [showKeys, setShowKeys] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraft(settings);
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft, true);
    onClose();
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
                      setDraft((prev) => ({ ...prev, simliFaceId: preset.id }))
                    }
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                      draft.simliFaceId === preset.id
                        ? "bg-teal-700 border-teal-700 text-white"
                        : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {preset.name}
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
            onClick={() => {
              onSave(draft, true);
              onClose();
            }}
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
