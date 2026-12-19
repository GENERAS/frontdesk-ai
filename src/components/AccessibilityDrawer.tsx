import { useEffect } from "react";
import { ShieldCheck, Trash2, Volume2, X } from "lucide-react";
import type {
  AccessibilityPrefs,
  ExplanationDepth,
  InteractionFormat,
  ProactivityLevel,
} from "../types";

interface AccessibilityDrawerProps {
  isOpen: boolean;
  prefs: AccessibilityPrefs;
  savedTasksCount: number;
  onClose: () => void;
  onChange: (next: AccessibilityPrefs) => void;
  onClearAllData: () => void;
}

const PROACTIVITY_OPTIONS: {
  id: ProactivityLevel;
  label: string;
  desc: string;
}[] = [
  { id: "quiet", label: "Quiet", desc: "Speak only when asked" },
  { id: "helpful", label: "Helpful", desc: "Brief practical tips" },
  { id: "guided", label: "Guided", desc: "Step-by-step coaching" },
];

const DEPTH_OPTIONS: {
  id: ExplanationDepth;
  label: string;
  desc: string;
}[] = [
  { id: 1, label: "L1 Simple", desc: "Everyday clarity" },
  { id: 2, label: "L2 Practical", desc: "Actionable steps" },
  { id: 3, label: "L3 Detailed", desc: "Thorough learning" },
  { id: 4, label: "L4 Pro", desc: "Work & business" },
  { id: 5, label: "L5 Expert", desc: "Deep analysis" },
];

const FORMAT_OPTIONS: { id: InteractionFormat; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "concise", label: "Short" },
  { id: "detailed", label: "Detailed" },
  { id: "lesson", label: "Lesson" },
  { id: "discussion", label: "Discussion" },
  { id: "debate", label: "Debate" },
  { id: "report", label: "Report" },
  { id: "step_by_step", label: "Step-by-step" },
  { id: "research", label: "Research" },
];

const TOGGLE_ITEMS: {
  key: Exclude<
    keyof AccessibilityPrefs,
    "proactivity" | "depthLevel" | "responseFormat"
  >;
  label: string;
  desc: string;
}[] = [
  {
    key: "liveCaptions",
    label: "Live captions",
    desc: "Show spoken words in real time on screen",
  },
  {
    key: "readAloud",
    label: "Read responses aloud",
    desc: "Speak document summaries and text replies aloud",
  },
  {
    key: "slowSpeech",
    label: "Slower speech",
    desc: "Use calmer 0.78x pace for spoken read-aloud",
  },
  {
    key: "simpleLanguage",
    label: "Simple explanations",
    desc: "Short sentences and one step at a time",
  },
  {
    key: "largeText",
    label: "Larger text",
    desc: "Increase text size throughout FrontDesk",
  },
  {
    key: "largeControls",
    label: "Larger buttons",
    desc: "Increase touch target height for easier tapping",
  },
  {
    key: "highContrast",
    label: "High contrast",
    desc: "Sharper contrast across panels and text",
  },
  {
    key: "reducedMotion",
    label: "Reduced motion",
    desc: "Pause animations and camera sway effects",
  },
  {
    key: "cameraDescriptions",
    label: "Spoken visual cues",
    desc: "Describe visible items clearly when camera is active",
  },
];

export function AccessibilityDrawer({
  isOpen,
  prefs,
  savedTasksCount,
  onClose,
  onChange,
  onClearAllData,
}: AccessibilityDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="accessibility-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col shadow-xl text-slate-900">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2
              id="accessibility-drawer-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              Accessibility &amp; Privacy
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Choose how FrontDesk speaks, displays text, and protects your data.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close accessibility and privacy settings"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Proactivity Control */}
          <section className="space-y-2.5">
            <h3 className="font-display text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-teal-700" aria-hidden="true" />
              <span>Assistant Proactivity</span>
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {PROACTIVITY_OPTIONS.map((opt) => {
                const selected = prefs.proactivity === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange({ ...prefs, proactivity: opt.id })}
                    className={`min-h-[56px] p-2 rounded-xl border text-center transition-colors ${
                      selected
                        ? "bg-teal-700 border-teal-700 text-white"
                        : "bg-white border-slate-200 text-slate-800 hover:border-teal-500"
                    }`}
                  >
                    <span className="block text-xs font-bold">{opt.label}</span>
                    <span
                      className={`block text-[10px] leading-tight mt-0.5 ${
                        selected ? "text-teal-100" : "text-slate-500"
                      }`}
                    >
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Explanation Depth (Levels 1-5) */}
          <section className="space-y-2.5">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Explanation Depth
              </h3>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Adjust detail anytime — FrontDesk never assumes your level.
              </p>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {DEPTH_OPTIONS.map((opt) => {
                const selected = prefs.depthLevel === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChange({ ...prefs, depthLevel: opt.id })}
                    className={`min-h-[52px] px-1 py-1.5 rounded-xl border text-center transition-colors ${
                      selected
                        ? "bg-teal-700 border-teal-700 text-white"
                        : "bg-white border-slate-200 text-slate-800 hover:border-teal-500"
                    }`}
                  >
                    <span className="block text-[10px] font-bold leading-tight">
                      {opt.label}
                    </span>
                    <span
                      className={`block text-[9px] leading-tight mt-0.5 ${
                        selected ? "text-teal-100" : "text-slate-500"
                      }`}
                    >
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Preferred Response Format */}
          <section className="space-y-2.5">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Preferred Format
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {FORMAT_OPTIONS.map((opt) => {
                const selected = prefs.responseFormat === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      onChange({ ...prefs, responseFormat: opt.id })
                    }
                    className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold transition-colors ${
                      selected
                        ? "bg-teal-700 border-teal-700 text-white"
                        : "bg-white border-slate-200 text-slate-700 hover:border-teal-500"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Toggle Preferences */}
          <section className="space-y-2">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Interaction Preferences
            </h3>
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-slate-50/40 overflow-hidden">
              {TOGGLE_ITEMS.map((item) => {
                const checked = prefs[item.key];
                return (
                  <label
                    key={item.key}
                    className="flex items-center justify-between gap-3 px-4 py-3 cursor-pointer hover:bg-slate-50 min-h-[56px]"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-slate-900">
                        {item.label}
                      </span>
                      <span className="block text-xs text-slate-600">
                        {item.desc}
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        onChange({ ...prefs, [item.key]: e.target.checked })
                      }
                      className="w-5 h-5 accent-teal-700 shrink-0"
                    />
                  </label>
                );
              })}
            </div>
          </section>

          {/* Privacy & Local Data Control */}
          <section className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                className="w-5 h-5 text-teal-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Privacy &amp; Saved Memory
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  FrontDesk works in guest mode with no sign-up required. Camera frames and uploaded documents are analyzed with <span className="font-semibold">store: false</span> and are never silently saved. Only items you explicitly save stay on this device ({savedTasksCount} saved task{savedTasksCount === 1 ? "" : "s"}).
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClearAllData}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-800 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Clear saved tasks &amp; reset preferences</span>
            </button>
          </section>
        </div>

        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
