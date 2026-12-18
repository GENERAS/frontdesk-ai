import { useRef, useState } from "react";
import {
  AlertTriangle,
  BookmarkPlus,
  Calculator,
  CheckCircle2,
  Eye,
  FileText,
  HelpCircle,
  Loader2,
  Send,
  Volume2,
  VolumeX,
} from "lucide-react";
import type {
  AnalysisKind,
  DocumentAnalysisResult,
  LanguageCode,
} from "../types";
import {
  speakTextAloud,
  stopSpeakingAloud,
} from "../services/documentService";

interface DocumentAnalysisPanelProps {
  language: LanguageCode;
  slowSpeech: boolean;
  isAnalyzing: boolean;
  analysisError: string | null;
  result: DocumentAnalysisResult | null;
  onAnalyzeFile: (file: File, taskHint: AnalysisKind, question: string) => void;
  onAskLive: (text: string) => void;
  onSaveTask: (result: DocumentAnalysisResult) => void;
}

const FOCUS_OPTIONS: { id: AnalysisKind; label: string }[] = [
  { id: "general", label: "Auto" },
  { id: "invoice", label: "Invoice" },
  { id: "scam", label: "Scam Check" },
  { id: "math", label: "Math Help" },
  { id: "document", label: "Read Doc" },
];

export function DocumentAnalysisPanel({
  language,
  slowSpeech,
  isAnalyzing,
  analysisError,
  result,
  onAnalyzeFile,
  onAskLive,
  onSaveTask,
}: DocumentAnalysisPanelProps) {
  const [taskHint, setTaskHint] = useState<AnalysisKind>("general");
  const [question, setQuestion] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [savedConfirmed, setSavedConfirmed] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSavedConfirmed(false);
    onAnalyzeFile(file, taskHint, question);
    e.target.value = "";
  };

  const handleReadAloud = () => {
    if (!result) return;
    if (isSpeaking) {
      stopSpeakingAloud();
      setIsSpeaking(false);
      return;
    }
    const text =
      result.spokenSummary ||
      [result.title, ...result.observed, ...result.recommended].join(". ");
    speakTextAloud(text, language, slowSpeech);
    setIsSpeaking(true);
    window.setTimeout(() => setIsSpeaking(false), 18000);
  };

  const handleSave = () => {
    if (!result) return;
    onSaveTask(result);
    setSavedConfirmed(true);
    window.setTimeout(() => setSavedConfirmed(false), 2500);
  };

  return (
    <div className="space-y-3 pb-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={handleFileSelected}
      />

      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
        <div>
          <h2 className="font-display text-sm font-bold text-slate-900">
            Document &amp; Invoice Reader
          </h2>
          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
            Upload a PDF, receipt, invoice, letter, SMS screenshot, or homework photo. Math totals are verified deterministically.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Document focus">
          {FOCUS_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={taskHint === opt.id}
              onClick={() => setTaskHint(opt.id)}
              className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                taskHint === opt.id
                  ? "bg-teal-700 border-teal-700 text-white"
                  : "bg-white border-slate-200 text-slate-700 hover:border-teal-400"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <label htmlFor="doc-question-input" className="sr-only">
          Optional question about this document
        </label>
        <input
          id="doc-question-input"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Optional question (e.g. Check totals or explain deadline)"
          className="w-full min-h-[40px] px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-500 focus:border-teal-600 focus:outline-none"
        />

        <button
          type="button"
          disabled={isAnalyzing}
          onClick={() => fileInputRef.current?.click()}
          className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Reading document securely...</span>
            </>
          ) : (
            <>
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Upload PDF or Photo</span>
            </>
          )}
        </button>

        <p className="text-[10px] text-slate-500">
          Analyzed privately without saving files on the server. Sensitive IDs and PINs are masked.
        </p>
      </div>

      {analysisError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{analysisError}</span>
        </div>
      )}

      {result && (
        <article className="space-y-3" aria-live="polite">
          <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display text-sm font-bold text-slate-900 leading-snug">
                  {result.title}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {result.kind} · {result.elapsedMs > 0 ? `${(result.elapsedMs / 1000).toFixed(1)}s` : "done"}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleReadAloud}
                  aria-label={isSpeaking ? "Stop reading aloud" : "Read summary aloud"}
                  className="min-h-[36px] min-w-[36px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center"
                >
                  {isSpeaking ? (
                    <VolumeX className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  aria-label="Save as unfinished task"
                  title="Save task"
                  className="min-h-[36px] min-w-[36px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center"
                >
                  {savedConfirmed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {result.spokenSummary && (
              <p className="text-xs text-slate-800 leading-relaxed bg-teal-50/70 rounded-xl p-2.5 border border-teal-100">
                {result.spokenSummary}
              </p>
            )}

            <button
              type="button"
              onClick={() =>
                onAskLive(
                  `Let's discuss this document titled "${result.title}". Summary: ${result.spokenSummary || result.observed.slice(0, 2).join(" ")}. Guide me on the next step.`
                )
              }
              className="w-full min-h-[38px] px-3 rounded-xl border border-teal-300 bg-white hover:bg-teal-50 text-teal-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Discuss live with FrontDesk</span>
            </button>
          </div>

          {/* Warnings */}
          {result.warnings.length > 0 && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 space-y-1.5">
              <p className="text-[11px] font-bold text-rose-900 inline-flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Warnings &amp; Red Flags</span>
              </p>
              <ul className="space-y-1 text-xs text-rose-900 list-disc pl-4">
                {result.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Deterministic Invoice Arithmetic Verification */}
          {result.verification.hasLineItems && (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold text-slate-900 inline-flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                  <span>Calculated Math Check</span>
                </p>
                {result.verification.totalMatches === true ? (
                  <span className="text-[11px] font-semibold text-emerald-700">
                    Totals match
                  </span>
                ) : result.verification.totalMatches === false ? (
                  <span className="text-[11px] font-semibold text-rose-700">
                    Mismatch found
                  </span>
                ) : (
                  <span className="text-[11px] font-medium text-slate-500">
                    Partial check
                  </span>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-[11px] text-left">
                  <thead className="text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-1 pr-2 font-semibold">Item</th>
                      <th className="py-1 px-1 text-right font-semibold">Calc</th>
                      <th className="py-1 pl-1 text-right font-semibold">Doc</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.verification.lineItems.map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 pr-2 text-slate-800">
                          {item.description}
                        </td>
                        <td className="py-1.5 px-1 text-right tabular-nums text-slate-700">
                          {item.computedSubtotal ?? "—"}
                        </td>
                        <td
                          className={`py-1.5 pl-1 text-right tabular-nums font-medium ${
                            item.matchesStated === false
                              ? "text-rose-700 font-bold"
                              : "text-slate-700"
                          }`}
                        >
                          {item.statedSubtotal ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {result.verification.computedTotal !== null && (
                <div className="pt-1.5 border-t border-slate-200 flex items-center justify-between text-xs font-bold text-slate-900">
                  <span>Calculated Total</span>
                  <span className="tabular-nums">
                    {result.verification.computedTotal} {result.verification.currency}
                  </span>
                </div>
              )}

              {result.verification.discrepancyNotes.map((note, idx) => (
                <p key={idx} className="text-[11px] text-rose-800 font-medium">
                  {note}
                </p>
              ))}
            </div>
          )}

          {/* Observed */}
          {result.observed.length > 0 && (
            <div className="p-3 rounded-2xl bg-white border border-slate-200 space-y-1.5">
              <p className="text-[11px] font-bold text-slate-900 inline-flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                <span>Observed on document</span>
              </p>
              <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                {result.observed.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Inferred & Recommended */}
          {result.inferred.length > 0 && (
            <div className="p-3 rounded-2xl bg-white border border-slate-200 space-y-1.5">
              <p className="text-[11px] font-bold text-slate-800">
                Inferred interpretation
              </p>
              <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                {result.inferred.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {result.recommended.length > 0 && (
            <div className="p-3 rounded-2xl bg-teal-50/50 border border-teal-200 space-y-1.5">
              <p className="text-[11px] font-bold text-teal-900">
                Recommended next steps
              </p>
              <ul className="space-y-1 text-xs text-slate-800 list-disc pl-4">
                {result.recommended.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Missing or Uncertain */}
          {result.missingOrUncertain.length > 0 && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5">
              <p className="text-[11px] font-bold text-amber-900 inline-flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Unclear or missing details</span>
              </p>
              <ul className="space-y-1 text-xs text-amber-900 list-disc pl-4">
                {result.missingOrUncertain.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </article>
      )}
    </div>
  );
}
