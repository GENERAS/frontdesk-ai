import { useEffect, useState } from "react";
import {
  Brain,
  CheckCircle2,
  Circle,
  Clock,
  Play,
  Sparkles,
} from "lucide-react";
import type {
  ConversationContextMemory,
  ExplanationDepth,
  InteractionFormat,
  LongFormPlan,
} from "../types";

interface LongFormPlanPanelProps {
  plan: LongFormPlan | null;
  memory: ConversationContextMemory | null;
  callStartedAt: number | null;
  currentDepth: ExplanationDepth;
  currentFormat: InteractionFormat;
  onResumeNextSection: (prompt: string) => void;
  onStartExampleDiscussion: (prompt: string) => void;
}

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, "0")}`;
}

export function LongFormPlanPanel({
  plan,
  memory,
  callStartedAt,
  currentDepth,
  currentFormat,
  onResumeNextSection,
  onStartExampleDiscussion,
}: LongFormPlanPanelProps) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!callStartedAt) {
      setElapsedMs(0);
      return;
    }
    const tick = () => setElapsedMs(Date.now() - callStartedAt);
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [callStartedAt]);

  const completedCount = plan
    ? plan.sections.filter((s) => s.status === "completed").length
    : 0;
  const totalSections = plan ? plan.sections.length : 0;
  const nextSection = plan
    ? plan.sections.find((s) => s.status === "active") ??
      plan.sections.find((s) => s.status === "pending")
    : null;

  return (
    <div className="space-y-3">
      {/* Long-Form Discussion Engine Card */}
      {plan ? (
        <section className="p-3.5 rounded-2xl border border-teal-200 bg-teal-50/40 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                {plan.topic}
              </h3>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {plan.domain} · Level {plan.depthLevel} ·{" "}
                {plan.format.replace(/_/g, " ")}
                {plan.uninterruptedNarration ? " · Uninterrupted" : ""}
              </p>
            </div>
            <div className="text-right shrink-0 text-[11px] text-slate-700">
              <div className="inline-flex items-center gap-1 font-semibold">
                <Clock className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                <span>
                  {callStartedAt ? formatElapsed(elapsedMs) : "0:00"}
                </span>
              </div>
              {plan.requestedDurationMinutes ? (
                <div className="text-[10px] text-slate-500">
                  Target: {plan.requestedDurationMinutes}m
                </div>
              ) : null}
            </div>
          </div>

          <div className="text-[11px] text-slate-700">
            Progress:{" "}
            <span className="font-semibold">
              {completedCount}/{totalSections}
            </span>{" "}
            sections completed
          </div>

          <ul className="space-y-1.5">
            {plan.sections.map((section) => (
              <li
                key={section.id}
                className={`p-2 rounded-xl border text-xs flex items-start gap-2 ${
                  section.status === "completed"
                    ? "bg-white/70 border-teal-200 text-slate-500"
                    : section.status === "active"
                      ? "bg-white border-teal-600 text-slate-900 shadow-xs"
                      : "bg-white/60 border-slate-200 text-slate-700"
                }`}
              >
                {section.status === "completed" ? (
                  <CheckCircle2
                    className="w-4 h-4 text-teal-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      section.status === "active"
                        ? "text-teal-700"
                        : "text-slate-300"
                    }`}
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0">
                  <div className="font-semibold">{section.title}</div>
                  {section.focus ? (
                    <div className="text-[11px] text-slate-500 leading-snug">
                      {section.focus}
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>

          {plan.userQuestions.length > 0 && (
            <div className="text-[11px] text-slate-700 pt-1">
              <span className="font-semibold text-slate-900">
                Questions raised:
              </span>{" "}
              {plan.userQuestions.join(" · ")}
            </div>
          )}

          {plan.remainingNotes && (
            <p className="text-[11px] text-slate-600">
              <span className="font-semibold text-slate-800">Remaining:</span>{" "}
              {plan.remainingNotes}
            </p>
          )}

          {nextSection && (
            <button
              type="button"
              onClick={() =>
                onResumeNextSection(
                  `Please continue our discussion of "${plan.topic}" from section "${nextSection.title}". Keep depth at Level ${plan.depthLevel} and format "${plan.format}", and do not repeat sections already completed.`
                )
              }
              className="w-full min-h-[40px] px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Resume: {nextSection.title}</span>
            </button>
          )}
        </section>
      ) : (
        <section className="p-3 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900">
              Long-form Mode · L{currentDepth} ·{" "}
              {currentFormat.replace(/_/g, " ")}
            </p>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Ask for a lesson, report, debate, or 20-min discussion — sections track here live.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onStartExampleDiscussion(
                "Let's have a structured 20-minute discussion on Rwanda's history, covering precolonial organization, colonial rule, independence, the 1994 Genocide against the Tutsi, and post-1994 recovery. Create the full discussion plan using update_long_form_plan first, then deliver section 1 thoroughly."
              )
            }
            className="min-h-[36px] px-3 rounded-lg bg-white border border-slate-300 hover:border-teal-600 text-[11px] font-semibold text-slate-800 inline-flex items-center gap-1 shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
            <span>Try 20m</span>
          </button>
        </section>
      )}

      {/* Active Conversational Memory Card */}
      {memory && (
        <section className="p-3.5 rounded-2xl border border-slate-200 bg-white space-y-2">
          <div className="flex items-center gap-1.5">
            <Brain className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
            <h3 className="font-display text-xs font-bold text-slate-900">
              Active Conversation Memory
            </h3>
          </div>
          <p className="text-xs text-slate-800">
            <span className="font-semibold">Objective:</span>{" "}
            {memory.mainObjective}
          </p>
          {memory.currentSubject && (
            <p className="text-[11px] text-slate-700">
              <span className="font-semibold">Current topic:</span>{" "}
              {memory.currentSubject}
            </p>
          )}
          {memory.providedInfo.length > 0 && (
            <p className="text-[11px] text-slate-600">
              <span className="font-semibold text-slate-800">Known facts:</span>{" "}
              {memory.providedInfo.join(" · ")}
            </p>
          )}
          {memory.unresolvedQuestions.length > 0 && (
            <p className="text-[11px] text-amber-800">
              <span className="font-semibold">Open questions:</span>{" "}
              {memory.unresolvedQuestions.join(" · ")}
            </p>
          )}
          {memory.agreedNextSteps.length > 0 && (
            <p className="text-[11px] text-teal-800">
              <span className="font-semibold">Agreed next steps:</span>{" "}
              {memory.agreedNextSteps.join(" · ")}
            </p>
          )}
          <p className="text-[10px] text-slate-500 pt-1 border-t border-slate-100">
            Session-only context. Nothing is saved long-term unless you explicitly save it.
          </p>
        </section>
      )}
    </div>
  );
}
