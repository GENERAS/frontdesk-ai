import { BookOpen, Monitor, SlidersHorizontal, Wifi, WifiOff } from "lucide-react";
import type { AppMode, LanguageCode } from "../types";

interface TopNavProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  language: LanguageCode;
  onLanguageChange: (language: LanguageCode) => void;
  dataSaver: boolean;
  onToggleDataSaver: () => void;
  onOpenSettings: () => void;
}

const LANGUAGES: { code: LanguageCode; label: string }[] = [
  { code: "rw", label: "Kinyarwanda" },
  { code: "en", label: "English" },
  { code: "fr", label: "French" },
];

export function TopNav({
  mode,
  onModeChange,
  language,
  onLanguageChange,
  dataSaver,
  onToggleDataSaver,
  onOpenSettings,
}: TopNavProps) {
  return (
    <header className="w-full bg-white border-b border-slate-200 px-4 lg:px-6 py-3">
      <div className="max-w-[1480px] mx-auto flex flex-wrap items-center justify-between gap-3">
        {/* Brand Logo */}
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="28" height="28" rx="7" fill="#0F766E" />
            <path
              d="M7 18.5C9.2 15.2 12 13.5 14 13.5C16 13.5 18.8 15.2 21 18.5"
              stroke="#FDE68A"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="14" cy="9.5" r="2.75" fill="#FFFFFF" />
          </svg>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            FrontDesk Rwanda
          </span>
        </div>

        {/* Mode Toggle */}
        <nav
          aria-label="Workspace Mode"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/80"
        >
          <button
            type="button"
            onClick={() => onModeChange("copilot")}
            aria-pressed={mode === "copilot"}
            className={`inline-flex items-center gap-2 px-3 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
              mode === "copilot"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Monitor className="w-4 h-4 shrink-0 text-teal-700" aria-hidden="true" />
            <span>Live Screen Navigator</span>
          </button>

          <button
            type="button"
            onClick={() => onModeChange("lecture")}
            aria-pressed={mode === "lecture"}
            className={`inline-flex items-center gap-2 px-3 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
              mode === "lecture"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0 text-teal-700" aria-hidden="true" />
            <span>Classroom Lecture Mode</span>
          </button>
        </nav>

        {/* Language Selector, Data-Saver Mode & API Settings */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            role="group"
            aria-label="Language Selector"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/80"
          >
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => onLanguageChange(lang.code)}
                aria-pressed={language === lang.code}
                className={`px-2.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[38px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                  language === lang.code
                    ? "bg-teal-700 text-white"
                    : "text-slate-700 hover:text-slate-900"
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
            className={`inline-flex items-center gap-2 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 min-h-[42px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
              dataSaver
                ? "bg-amber-50 border-amber-300 text-amber-900"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            {dataSaver ? (
              <WifiOff className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
            ) : (
              <Wifi className="w-4 h-4 shrink-0 text-teal-700" aria-hidden="true" />
            )}
            <span>Data-Saver Mode{dataSaver ? ": On" : ""}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-2 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[42px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0 text-slate-600" aria-hidden="true" />
            <span>API Settings</span>
          </button>
        </div>
      </div>
    </header>
  );
}
