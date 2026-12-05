import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import type {
  BlackboardLesson,
  BlackboardQuiz,
  LanguageCode,
} from "../types";

interface ClassroomBlackboardPanelProps {
  language: LanguageCode;
  lesson: BlackboardLesson | null;
  quiz: BlackboardQuiz | null;
  onStartTopic: (topic: string) => void;
  onSendText: (text: string, displayInTranscript?: boolean) => void;
  onClose: () => void;
}

const STARTER_TOPICS = [
  "Newton's Laws of Physics",
  "Python Loops & Functions",
  "Business Plan Basics",
  "English Grammar",
  "Compound Interest Math",
];

export function ClassroomBlackboardPanel({
  language,
  lesson,
  quiz,
  onStartTopic,
  onSendText,
  onClose,
}: ClassroomBlackboardPanelProps) {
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
    <aside
      aria-label="Classroom Smart Blackboard"
      className="flex flex-col bg-[#0D1A17] border border-emerald-900/60 rounded-3xl overflow-hidden text-slate-100 h-full min-h-[480px]"
    >
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-emerald-900/50 bg-[#081210] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-300">
            <span>Classroom Blackboard</span>
            {lesson && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums text-amber-200">
                  Module {lesson.moduleNumber} of {lesson.totalModules}
                </span>
              </>
            )}
          </div>
          <h2 className="font-display text-base font-bold text-white truncate mt-0.5">
            {lesson ? `${lesson.topic}: ${lesson.moduleTitle}` : "Interactive Smart Blackboard"}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {lesson && (
            <>
              <button
                type="button"
                onClick={handleAskQuiz}
                className="min-h-[36px] px-3 py-1.5 rounded-full bg-[#132E29] hover:bg-[#193D36] border border-emerald-800/70 text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Quiz</span>
              </button>
              <button
                type="button"
                onClick={handleNextModule}
                className="min-h-[36px] px-3 py-1.5 rounded-full bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Classroom Blackboard"
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-slate-300"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Topic Prompt Bar */}
      <div className="p-4 border-b border-emerald-900/40 bg-[#0A1613] space-y-2.5">
        <form onSubmit={handleSubmitTopic} className="flex gap-2">
          <label htmlFor="blackboard-topic-input" className="sr-only">
            Enter any topic to learn
          </label>
          <input
            id="blackboard-topic-input"
            type="text"
            value={topicInput}
            onChange={(e) => setTopicInput(e.target.value)}
            placeholder="Enter any topic to learn, e.g., Physics, Python, Business Plan, English..."
            className="flex-1 min-h-[42px] px-3.5 py-2 text-sm bg-[#112420] border border-emerald-800/60 rounded-full text-white placeholder:text-slate-400 focus:border-teal-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!topicInput.trim()}
            className="min-h-[42px] px-4 py-2 rounded-full bg-teal-600 hover:bg-teal-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Teach Me</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-1.5">
          {STARTER_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => onStartTopic(topic)}
              className="px-2.5 py-1 rounded-full bg-[#132924] hover:bg-[#193831] border border-emerald-800/50 text-[11px] font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              {topic}
            </button>
          ))}
        </div>
      </div>

      {/* Blackboard Canvas */}
      <div className="flex-1 p-5 overflow-y-auto space-y-5">
        {!lesson && !quiz ? (
          <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center max-w-md mx-auto">
            <div className="w-11 h-11 rounded-2xl bg-[#132E29] border border-emerald-800/60 flex items-center justify-center text-amber-200 mb-3">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </div>
            <h3 className="font-display text-base font-semibold text-white">
              Ask FrontDesk to teach any subject
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
              Type a topic above or ask aloud. FrontDesk writes structured slides, equations, diagrams, and quick quiz cards here while explaining on video.
            </p>
          </div>
        ) : (
          <>
            {lesson && (
              <div className="space-y-4">
                <p className="text-sm sm:text-[15px] text-slate-100 leading-relaxed">
                  {lesson.summary}
                </p>

                <div className="space-y-2">
                  <h3 className="font-display text-xs font-semibold tracking-wide text-emerald-300">
                    Lecture Notes
                  </h3>
                  <ul className="space-y-2">
                    {lesson.bulletPoints.map((point, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2.5 text-sm text-slate-100 leading-relaxed"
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
                  <div className="bg-[#081411] border border-emerald-900/60 rounded-2xl p-3.5">
                    <p className="text-xs font-semibold text-amber-300">
                      Key Vocabulary
                    </p>
                    <p className="font-display text-sm font-bold text-white mt-0.5">
                      {lesson.keyTerm.term}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                      {lesson.keyTerm.definition}
                    </p>
                  </div>
                )}

                {lesson.equations && lesson.equations.length > 0 && (
                  <div className="bg-[#081411] border border-emerald-900/60 rounded-2xl p-3.5 space-y-1.5">
                    <h3 className="text-xs font-semibold text-sky-300">
                      Formulas &amp; Code
                    </h3>
                    {lesson.equations.map((eq, i) => (
                      <pre
                        key={i}
                        className="font-mono text-xs sm:text-sm text-amber-100 whitespace-pre-wrap break-words"
                      >
                        {eq}
                      </pre>
                    ))}
                  </div>
                )}

                {lesson.diagramNodes && lesson.diagramNodes.length > 0 && (
                  <div className="bg-[#081411] border border-emerald-900/60 rounded-2xl p-3.5 space-y-2.5">
                    <h3 className="text-xs font-semibold text-emerald-300">
                      {lesson.diagramTitle || "Concept Flow"}
                    </h3>
                    <div className="flex flex-col gap-2">
                      {lesson.diagramNodes.map((node, idx) => (
                        <div key={node.id || idx} className="flex flex-col items-center gap-1.5">
                          <div className="w-full p-2.5 rounded-xl bg-[#112A25] border border-emerald-800/60">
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
                              className="w-4 h-4 text-amber-300 rotate-90 shrink-0"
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

            {quiz && (
              <div className="bg-[#112A25] border border-amber-400/40 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-amber-300">
                    Check-In Quiz
                  </span>
                  {selectedOption !== null && (
                    <span className="text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5">
                      {selectedOption === quiz.correctIndex ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-300" aria-hidden="true" />
                          <span>Correct</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4 text-rose-300" aria-hidden="true" />
                          <span>Review</span>
                        </>
                      )}
                    </span>
                  )}
                </div>

                <p className="font-display text-sm sm:text-base font-semibold text-white">
                  {quiz.question}
                </p>

                <div className="grid grid-cols-1 gap-2">
                  {quiz.options.map((option, idx) => {
                    const isPicked = selectedOption === idx;
                    const isCorrect = idx === quiz.correctIndex;
                    const showResult = selectedOption !== null;
                    const letter = String.fromCharCode(65 + idx);

                    let btnStyle =
                      "bg-[#081513] border-emerald-900/60 hover:border-teal-400 text-slate-100";
                    if (showResult) {
                      if (isCorrect) {
                        btnStyle = "bg-emerald-950/90 border-emerald-400 text-emerald-100";
                      } else if (isPicked) {
                        btnStyle = "bg-rose-950/90 border-rose-400 text-rose-100";
                      } else {
                        btnStyle = "bg-[#081513]/60 border-emerald-950 text-slate-400";
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={selectedOption !== null}
                        onClick={() => handleSelectQuizOption(idx)}
                        className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-left text-xs sm:text-sm font-medium flex items-center gap-2.5 transition-colors ${btnStyle}`}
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
                  <p className="text-xs text-slate-200 leading-relaxed">
                    <strong className="text-white">Explanation:</strong> {quiz.explanation}
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
