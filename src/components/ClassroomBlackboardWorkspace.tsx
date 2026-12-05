import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  Sparkles,
  XCircle,
} from "lucide-react";
import type {
  BlackboardLesson,
  BlackboardQuiz,
  LanguageCode,
} from "../types";

interface ClassroomBlackboardWorkspaceProps {
  language: LanguageCode;
  lesson: BlackboardLesson | null;
  quiz: BlackboardQuiz | null;
  onStartTopic: (topic: string) => void;
  onSendText: (text: string, displayInTranscript?: boolean) => void;
}

const STARTER_TOPICS = [
  "Newton's Laws of Physics",
  "Python Loops & Functions",
  "How to Write a Business Plan",
  "English Grammar & Tenses",
  "Compound Interest & Savings Math",
];

export function ClassroomBlackboardWorkspace({
  language,
  lesson,
  quiz,
  onStartTopic,
  onSendText,
}: ClassroomBlackboardWorkspaceProps) {
  const [topicInput, setTopicInput] = useState("");
  const [selectedOption, setSelectedOption] = useState<number | null>(null);

  useEffect(() => {
    setSelectedOption(null);
  }, [quiz?.questionId]);

  const handleSubmitTopic = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = topicInput.trim();
    if (!cleaned) return;
    onStartTopic(cleaned);
    setTopicInput("");
  };

  const handleSelectQuizOption = (idx: number) => {
    if (!quiz || selectedOption !== null) return;
    setSelectedOption(idx);
    const chosenLabel = quiz.options[idx] ?? `Option ${idx + 1}`;
    const isCorrect = idx === quiz.correctIndex;
    onSendText(
      isCorrect
        ? `I answered "${chosenLabel}" on the blackboard quiz, which is correct! Please celebrate briefly and continue or move to the next module.`
        : `I selected "${chosenLabel}" on the blackboard quiz. Please explain kindly why "${quiz.options[quiz.correctIndex]}" is the right answer and check if I understand.`,
      true
    );
  };

  const handleNextModule = () => {
    if (!lesson) return;
    onSendText(
      language === "rw"
        ? `Ndumvise neza igice cya ${lesson.moduleNumber}. Dukomeze ku gice gikurikira kandi wandike ku kibaho.`
        : language === "fr"
          ? `J'ai bien compris le module ${lesson.moduleNumber}. Passons au module suivant sur le tableau noir.`
          : `I understand Module ${lesson.moduleNumber}. Please move to Module ${Math.min(
              lesson.totalModules,
              lesson.moduleNumber + 1
            )} and update the Smart Blackboard.`,
      true
    );
  };

  const handleAskQuiz = () => {
    onSendText(
      language === "rw"
        ? "Mpa akabazo gato ko kwisuzuma ku kibaho (quiz) ku byo tumaze kwiga."
        : language === "fr"
          ? "Pose-moi une question rapide sur le tableau noir pour vérifier ma compréhension."
          : "Please give me a short multiple-choice check-in quiz question on the Smart Blackboard.",
      true
    );
  };

  return (
    <section
      aria-label="Classroom Lecture Mode and Smart Blackboard"
      className="flex flex-col gap-4 h-full"
    >
      {/* Topic Input Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900">
              Classroom Lecture Mode
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Enter any subject — FrontDesk teaches aloud while writing structured notes, diagrams, and quizzes on the Smart Blackboard.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmitTopic} className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="lecture-topic-input" className="sr-only">
            What do you want to learn today?
          </label>
          <input
            id="lecture-topic-input"
            type="text"
            value={topicInput}
            onChange={(e) => setTopicInput(e.target.value)}
            placeholder="What do you want to learn today? e.g., Physics, Python Coding, Business Plan, English Grammar"
            className="flex-1 min-h-[46px] px-4 py-2.5 text-sm sm:text-base bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-teal-700 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!topicInput.trim()}
            className="min-h-[46px] px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Start Lecture</span>
          </button>
        </form>

        {/* Quick Topic Starters */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1">
            Popular topics:
          </span>
          {STARTER_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => onStartTopic(topic)}
              className="px-3 py-1.5 rounded-md bg-slate-100 hover:bg-teal-50 hover:text-teal-900 border border-slate-200 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap"
            >
              {topic}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Smart Blackboard */}
      <div className="flex-1 bg-[#0D1F1C] border border-[#1E3A34] rounded-xl text-slate-100 flex flex-col overflow-hidden min-h-[420px]">
        {/* Blackboard Header */}
        <div className="px-5 py-3.5 border-b border-[#1E3A34] bg-[#081513] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-300">
              <span>Smart Blackboard</span>
              {lesson && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums text-amber-200">
                    Module {lesson.moduleNumber} of {lesson.totalModules}
                  </span>
                </>
              )}
            </div>
            <h2 className="font-display text-base sm:text-lg font-bold text-white truncate mt-0.5">
              {lesson ? `${lesson.topic}: ${lesson.moduleTitle}` : "Ready for Today's Lesson"}
            </h2>
          </div>

          {lesson && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleAskQuiz}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#132E29] hover:bg-[#193D36] border border-[#27524A] text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Check-In Quiz</span>
              </button>
              <button
                type="button"
                onClick={handleNextModule}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <span>Next Module</span>
                <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Blackboard Content Area */}
        <div className="flex-1 p-5 sm:p-6 overflow-y-auto space-y-6">
          {!lesson && !quiz ? (
            <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center max-w-lg mx-auto">
              <div className="w-12 h-12 rounded-xl bg-[#132E29] border border-[#27524A] flex items-center justify-center text-amber-200 mb-4">
                <Sparkles className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="font-display text-lg font-semibold text-white">
                Type a subject above or ask Keza aloud
              </h3>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                Your interactive blackboard dynamically organizes each lecture into structured modules, concept diagrams, formulas, and check-in questions while Keza explains everything in Kinyarwanda, English, or French.
              </p>
            </div>
          ) : (
            <>
              {lesson && (
                <div className="space-y-5">
                  {/* Module Summary */}
                  <p className="text-[15px] sm:text-base text-slate-100 leading-relaxed tracking-[0.01em]">
                    {lesson.summary}
                  </p>

                  {/* Key Points + Key Term Grid */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <div
                      className={
                        lesson.keyTerm ? "lg:col-span-7 space-y-2.5" : "lg:col-span-12 space-y-2.5"
                      }
                    >
                      <h3 className="font-display text-xs font-semibold tracking-wide text-emerald-300">
                        Key Lecture Notes
                      </h3>
                      <ul className="space-y-2.5">
                        {lesson.bulletPoints.map((point, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-2.5 text-sm sm:text-[15px] text-slate-100 leading-relaxed"
                          >
                            <span className="font-mono text-xs text-amber-300 mt-1 tabular-nums shrink-0">
                              0{i + 1}.
                            </span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {lesson.keyTerm && (
                      <div className="lg:col-span-5 bg-[#081513] border border-[#1E3A34] rounded-lg p-4 self-start">
                        <p className="text-xs font-semibold text-amber-300">
                          Key Vocabulary
                        </p>
                        <p className="font-display text-base font-bold text-white mt-1">
                          {lesson.keyTerm.term}
                        </p>
                        <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
                          {lesson.keyTerm.definition}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Equations / Code Snippets */}
                  {lesson.equations && lesson.equations.length > 0 && (
                    <div className="bg-[#081513] border border-[#1E3A34] rounded-lg p-4 space-y-2">
                      <h3 className="text-xs font-semibold text-sky-300">
                        Formulas &amp; Syntax
                      </h3>
                      <div className="space-y-2">
                        {lesson.equations.map((eq, i) => (
                          <pre
                            key={i}
                            className="font-mono text-sm sm:text-base text-amber-100 whitespace-pre-wrap break-words"
                          >
                            {eq}
                          </pre>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Interactive Concept Flow Diagram */}
                  {lesson.diagramNodes && lesson.diagramNodes.length > 0 && (
                    <div className="bg-[#081513] border border-[#1E3A34] rounded-lg p-4 space-y-3">
                      <h3 className="text-xs font-semibold text-emerald-300">
                        {lesson.diagramTitle || "Visual Concept Flow"}
                      </h3>
                      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
                        {lesson.diagramNodes.map((node, idx) => (
                          <div
                            key={node.id || idx}
                            className="flex-1 flex flex-col md:flex-row items-center gap-2.5"
                          >
                            <div className="w-full flex-1 p-3 rounded-lg bg-[#112A25] border border-[#265047]">
                              <p className="font-display text-xs sm:text-sm font-semibold text-white">
                                {node.label}
                              </p>
                              {node.sublabel && (
                                <p className="text-xs text-slate-300 mt-0.5">
                                  {node.sublabel}
                                </p>
                              )}
                            </div>
                            {idx < (lesson.diagramNodes?.length ?? 0) - 1 && (
                              <ArrowRight
                                className="w-4 h-4 text-amber-300 rotate-90 md:rotate-0 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Interactive Check-In Quiz */}
              {quiz && (
                <div className="bg-[#112A25] border border-amber-400/40 rounded-xl p-4 sm:p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-300">
                      Quick Understanding Check
                    </span>
                    {selectedOption !== null && (
                      <span className="text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5">
                        {selectedOption === quiz.correctIndex ? (
                          <>
                            <CheckCircle2
                              className="w-4 h-4 text-emerald-300"
                              aria-hidden="true"
                            />
                            <span>Correct Answer</span>
                          </>
                        ) : (
                          <>
                            <XCircle
                              className="w-4 h-4 text-rose-300"
                              aria-hidden="true"
                            />
                            <span>Review Explanation</span>
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  <p className="font-display text-base font-semibold text-white">
                    {quiz.question}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {quiz.options.map((option, idx) => {
                      const isPicked = selectedOption === idx;
                      const isCorrect = idx === quiz.correctIndex;
                      const showResult = selectedOption !== null;
                      const letter = String.fromCharCode(65 + idx);

                      let btnStyle =
                        "bg-[#081513] border-[#265047] hover:border-teal-400 text-slate-100";
                      if (showResult) {
                        if (isCorrect) {
                          btnStyle =
                            "bg-emerald-950/90 border-emerald-400 text-emerald-100";
                        } else if (isPicked) {
                          btnStyle =
                            "bg-rose-950/90 border-rose-400 text-rose-100";
                        } else {
                          btnStyle =
                            "bg-[#081513]/60 border-[#1E3A34] text-slate-400";
                        }
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={selectedOption !== null}
                          onClick={() => handleSelectQuizOption(idx)}
                          className={`min-h-[44px] px-3.5 py-2.5 rounded-lg border text-left text-sm font-medium flex items-center gap-2.5 transition-colors ${btnStyle}`}
                        >
                          <span className="font-mono text-xs font-semibold text-amber-300 shrink-0">
                            {letter}.
                          </span>
                          <span className="flex-1">{option}</span>
                        </button>
                      );
                    })}
                  </div>

                  {selectedOption !== null && (
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed pt-1">
                      <strong className="text-white">Explanation:</strong>{" "}
                      {quiz.explanation}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
