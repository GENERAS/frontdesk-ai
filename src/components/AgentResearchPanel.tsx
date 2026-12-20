import { useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  Search,
  ShieldAlert,
  Sparkles,
  Wrench,
} from "lucide-react";
import type {
  AgentTaskOutcome,
  LanguageCode,
  ResearchResult,
} from "../types";
import { sanitizeExternalUrl } from "../services/agentRouter";

type ResearchFocus = "general" | "jobs" | "scholarships" | "business" | "services";

interface AgentResearchPanelProps {
  language: LanguageCode;
  isResearching: boolean;
  researchError: string | null;
  researchResult: ResearchResult | null;
  agentOutcome: AgentTaskOutcome | null;
  onRunResearch: (query: string, focus: ResearchFocus) => void;
  onDiscussLive: (prompt: string) => void;
}

const FOCUS_OPTIONS: { id: ResearchFocus; label: string }[] = [
  { id: "general", label: "Auto" },
  { id: "jobs", label: "Jobs" },
  { id: "scholarships", label: "Scholarships" },
  { id: "business", label: "Business" },
  { id: "services", label: "Services" },
];

const AUTONOMY_LABELS: Record<1 | 2 | 3, { title: string; style: string }> = {
  1: {
    title: "Level 1 · Information & Research",
    style: "bg-teal-50 border-teal-200 text-teal-900",
  },
  2: {
    title: "Level 2 · Reversible Preparation",
    style: "bg-amber-50 border-amber-200 text-amber-900",
  },
  3: {
    title: "Level 3 · Confirmation Required",
    style: "bg-rose-50 border-rose-200 text-rose-900",
  },
};

export function AgentResearchPanel({
  language,
  isResearching,
  researchError,
  researchResult,
  agentOutcome,
  onRunResearch,
  onDiscussLive,
}: AgentResearchPanelProps) {
  const [query, setQuery] = useState("");
  const [focus, setFocus] = useState<ResearchFocus>("jobs");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed || isResearching) return;
    onRunResearch(trimmed, focus);
  };

  return (
    <div className="space-y-4 text-slate-900">
      {/* AI Transparency Notice */}
      <div className="px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 flex items-start gap-2">
        <Info className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-[11px] text-slate-700 leading-relaxed">
          FrontDesk is an AI assistant using live Google Search grounding for current jobs, scholarships, and official services. Always confirm deadlines and details on the official source page before submitting.
        </p>
      </div>

      {/* Live Research Form */}
      <form onSubmit={handleSubmit} className="space-y-2.5">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Research focus">
          {FOCUS_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFocus(opt.id)}
              aria-pressed={focus === opt.id}
              className={`min-h-[34px] px-3 rounded-lg text-[11px] font-semibold border transition-colors ${
                focus === opt.id
                  ? "bg-teal-700 border-teal-700 text-white"
                  : "bg-white border-slate-200 text-slate-700 hover:border-teal-400"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              language === "rw"
                ? "Urugero: akazi ka IT i Kigali 2026..."
                : language === "fr"
                  ? "Ex : offres d'emploi informatique Kigali 2026..."
                  : "e.g. Open IT jobs or scholarships in Rwanda 2026..."
            }
            aria-label="Search current opportunities or official info"
            className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-base sm:text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isResearching || query.trim().length < 3}
            className="min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
          >
            {isResearching ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Search className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{isResearching ? "Checking" : "Search"}</span>
          </button>
        </div>
      </form>

      {researchError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2"
        >
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{researchError}</span>
        </div>
      )}

      {/* Grounded Research Result */}
      {researchResult && (
        <section className="p-3.5 rounded-2xl border border-slate-200 bg-white space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                {researchResult.grounded
                  ? "Verified Web Results"
                  : "Unverified / Limited Results"}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {researchResult.model} · {(researchResult.elapsedMs / 1000).toFixed(1)}s ·{" "}
                {researchResult.sources.length} source
                {researchResult.sources.length === 1 ? "" : "s"}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onDiscussLive(
                  `Let's review my search for "${researchResult.query}". Summarize the single best next step and ask me one focused question.`
                )
              }
              className="min-h-[36px] px-3 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-900 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Discuss live</span>
            </button>
          </div>

          <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
            {researchResult.summary}
          </p>

          {researchResult.sources.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <p className="text-[11px] font-semibold text-slate-700">
                Verified Sources
              </p>
              <ul className="space-y-1">
                {researchResult.sources.map((src) => {
                  const safeHref = sanitizeExternalUrl(src.url);
                  if (!safeHref) return null;
                  return (
                    <li key={safeHref}>
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-teal-800 hover:underline inline-flex items-center gap-1.5 break-all"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{src.title}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <p className="text-[11px] text-slate-600 bg-slate-50 rounded-lg px-2.5 py-2 border border-slate-100">
            <span className="font-semibold text-slate-800">Next step:</span>{" "}
            {researchResult.nextStep}
          </p>
        </section>
      )}

      {/* Structured Task Outcome Tracker */}
      {agentOutcome && (
        <section className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Wrench className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Active Goal Outcome
              </h3>
            </div>
            <span
              className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${AUTONOMY_LABELS[agentOutcome.autonomyLevel].style}`}
            >
              {AUTONOMY_LABELS[agentOutcome.autonomyLevel].title}
            </span>
          </div>

          <p className="text-xs font-semibold text-slate-900">
            {agentOutcome.goal}
          </p>

          {agentOutcome.toolsUsed.length > 0 && (
            <p className="text-[11px] text-slate-600">
              <span className="font-semibold text-slate-800">Tools used:</span>{" "}
              {agentOutcome.toolsUsed.join(", ")}
            </p>
          )}

          {agentOutcome.resultsObtained.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-slate-800">Results</p>
              <ul className="space-y-1">
                {agentOutcome.resultsObtained.map((item, idx) => (
                  <li key={idx} className="text-[11px] text-slate-700 flex gap-1.5">
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {agentOutcome.unresolvedIssues.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-amber-900">
                Unresolved / Needs confirmation
              </p>
              <ul className="list-disc list-inside text-[11px] text-amber-800 space-y-0.5">
                {agentOutcome.unresolvedIssues.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-2 border-t border-slate-200 text-[11px] space-y-1">
            <p className="text-slate-700">
              <span className="font-semibold text-slate-900">Next step:</span>{" "}
              {agentOutcome.nextStep}
            </p>
            <p className="text-slate-600">
              <span className="font-semibold text-slate-800">Verification:</span>{" "}
              {agentOutcome.verificationStatus}
              {agentOutcome.verificationEvidence
                ? ` — ${agentOutcome.verificationEvidence}`
                : ""}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
