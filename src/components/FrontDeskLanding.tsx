import React, { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Camera,
  Check,
  Code2,
  Compass,
  FileText,
  Globe,
  Layers,
  ListChecks,
  LogIn,
  Menu,
  MessageSquare,
  Mic,
  Search,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  X,
} from "lucide-react";
import type { User } from "firebase/auth";
import type { LanguageCode, MissionId } from "../types";

interface FrontDeskLandingProps {
  user: User | null;
  authReady: boolean;
  onStartConversation: (options?: {
    mission?: MissionId;
    language?: LanguageCode;
  }) => void;
  onSignIn: () => Promise<void>;
  onOpenContactHub: () => void;
  signInError?: string | null;
}

type PreviewTab = "conversation" | "course" | "document";

const PREVIEW_TABS: Array<{ id: PreviewTab; label: string }> = [
  { id: "conversation", label: "Live guidance" },
  { id: "course", label: "Course plan" },
  { id: "document", label: "Document check" },
];

const COURSE_STAGES: Array<{
  step: string;
  title: string;
  summary: string;
  sampleTitle: string;
  sampleBody: string;
}> = [
  {
    step: "01",
    title: "Course idea",
    summary: "Clarify audience, prior level, goals, and realistic duration.",
    sampleTitle: "Small Business Digital Literacy",
    sampleBody:
      "A 4-week beginner course for local shop owners who want to track sales, avoid payment scams, and reach customers online.",
  },
  {
    step: "02",
    title: "Curriculum",
    summary: "Organize outcomes into a logical learning progression.",
    sampleTitle: "Target outcomes",
    sampleBody:
      "Learners complete the course able to record daily expenses, verify digital payment receipts, and write clear product descriptions.",
  },
  {
    step: "03",
    title: "Modules",
    summary: "Break the curriculum into focused, teachable units.",
    sampleTitle: "Four structured modules",
    sampleBody:
      "Module 1: Phone & Email Basics · Module 2: Digital Safety · Module 3: Daily Bookkeeping · Module 4: Customer Messaging.",
  },
  {
    step: "04",
    title: "Lessons",
    summary: "Draft objectives, key concepts, examples, and pacing per lesson.",
    sampleTitle: "Lesson 2.1: Checking Payment Alerts",
    sampleBody:
      "Compare official confirmation messages against common impersonation patterns using realistic scenarios before releasing goods.",
  },
  {
    step: "05",
    title: "Teaching scripts",
    summary: "Prepare spoken scripts for classrooms or YouTube lessons.",
    sampleTitle: "YouTube & classroom narration",
    sampleBody:
      "Conversational opening hook, step-by-step walkthrough cues, pause points for learner questions, and a concise closing recap.",
  },
  {
    step: "06",
    title: "Presentations",
    summary: "Structure slide-by-slide outlines, visual prompts, and takeaways.",
    sampleTitle: "Slide deck outline (10 slides)",
    sampleBody:
      "Clean slide titles, one core message per frame, discussion prompts, and clear summary checkpoints ready to paste into slides.",
  },
  {
    step: "07",
    title: "Exercises",
    summary: "Add quizzes, practical assignments, and reflection questions.",
    sampleTitle: "Hands-on practice",
    sampleBody:
      "3 scenario-based check-in questions plus one practical worksheet learners complete using their own sample numbers.",
  },
  {
    step: "08",
    title: "Downloadable materials",
    summary: "Review lesson notes, transcripts, and structured text exports.",
    sampleTitle: "Take-home bundle",
    sampleBody:
      "Organized notes and conversation transcripts you can copy or save locally as reference handouts (no automatic video rendering).",
  },
];

const CAPABILITIES: Array<{
  num: string;
  title: string;
  description: string;
  items: string[];
  icon: typeof BookOpen;
  mission: MissionId;
  actionLabel: string;
  wide?: boolean;
}> = [
  {
    num: "01",
    title: "Learn & Teach",
    description:
      "Turn difficult concepts into clear lessons, study guides, and structured teaching materials.",
    items: [
      "Understand difficult subjects progressively",
      "Prepare complete courses and module plans",
      "Create lesson plans, exercises, and assessments",
      "Draft YouTube teaching scripts and classroom outlines",
    ],
    icon: BookOpen,
    mission: "teach",
    actionLabel: "Open classroom mode",
    wide: true,
  },
  {
    num: "02",
    title: "Business & Entrepreneurship",
    description:
      "Think through ideas, customers, operations, and practical trade-offs before investing time.",
    items: [
      "Develop and test business ideas",
      "Structure market research questions",
      "Draft clear business and action plans",
      "Analyze operations and opportunities",
    ],
    icon: Briefcase,
    mission: "live",
    actionLabel: "Discuss a business idea",
  },
  {
    num: "03",
    title: "Build & Code",
    description:
      "Reason through software concepts, debug real errors, and structure technical projects carefully.",
    items: [
      "Understand programming step by step",
      "Inspect and debug code issues",
      "Plan software architecture clearly",
      "Solve practical technical problems",
    ],
    icon: Code2,
    mission: "live",
    actionLabel: "Work on a technical problem",
  },
  {
    num: "04",
    title: "Research & Discover",
    description:
      "Investigate topics carefully, analyze uploaded documents, and distinguish verified facts from uncertainty.",
    items: [
      "Investigate unfamiliar topics in depth",
      "Compare options and viewpoints fairly",
      "Read and inspect uploaded documents",
      "Separate cited sources from open questions",
    ],
    icon: Search,
    mission: "read",
    actionLabel: "Start research or reading",
    wide: true,
  },
  {
    num: "05",
    title: "Plan & Get Things Done",
    description:
      "Break complex objectives into concrete checklists and stay organized across turns.",
    items: [
      "Organize projects and milestones",
      "Prepare structured professional drafts",
      "Track active steps and next actions",
      "Work through guided online workflows",
    ],
    icon: ListChecks,
    mission: "guide",
    actionLabel: "Plan a workflow",
  },
  {
    num: "06",
    title: "Everyday Assistance",
    description:
      "Practical help with messages, translations, everyday questions, and step-by-step clarity.",
    items: [
      "Clear answers without unnecessary filler",
      "Translate and explain meaning in context",
      "Review suspicious SMS or payment alerts",
      "Work through everyday decisions calmly",
    ],
    icon: Compass,
    mission: "scam",
    actionLabel: "Try everyday help",
  },
];

const INTERACTION_MODES: Array<{
  title: string;
  description: string;
  status: "Available now" | "Planned";
  icon: typeof MessageSquare;
}> = [
  {
    title: "Natural text conversations",
    description:
      "Write short questions or extended requests and adjust explanation depth from concise to detailed.",
    status: "Available now",
    icon: MessageSquare,
  },
  {
    title: "Voice conversations",
    description:
      "Talk live using your microphone with spoken replies, captions, and permission-based live presenter view.",
    status: "Available now",
    icon: Mic,
  },
  {
    title: "Image & screen understanding",
    description:
      "Share a camera feed, screen, or uploaded screenshot so FrontDesk can guide you step by step.",
    status: "Available now",
    icon: Camera,
  },
  {
    title: "Document analysis",
    description:
      "Upload invoices, forms, or letters to summarize key takeaways and verify arithmetic checks.",
    status: "Available now",
    icon: FileText,
  },
  {
    title: "Permission-based memory",
    description:
      "Sign in with Google to save, review, edit, or delete project context across sessions. Off for guests.",
    status: "Available now",
    icon: Layers,
  },
  {
    title: "Automated browser actions & video rendering",
    description:
      "Direct hands-off website submission and automatic edited course-video production are not yet enabled.",
    status: "Planned",
    icon: Sparkles,
  },
];

type LegalModalType = "privacy" | "terms" | null;

export const FrontDeskLanding: React.FC<FrontDeskLandingProps> = ({
  user,
  authReady,
  onStartConversation,
  onSignIn,
  onOpenContactHub,
  signInError,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [previewTab, setPreviewTab] = useState<PreviewTab>("conversation");
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [portraitError, setPortraitError] = useState(false);
  const [legalModal, setLegalModal] = useState<LegalModalType>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const activeStage = COURSE_STAGES[activeStageIdx];

  const handleSignInClick = async () => {
    setIsSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setIsSigningIn(false);
    }
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 selection:bg-teal-100 selection:text-teal-950">
      {/* Navigation — Clean 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0"
          >
            FrontDesk AI
          </a>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => scrollToSection("features")}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("capabilities")}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("how-it-works")}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              How it works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("about")}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              About
            </button>
          </nav>

          {/* Zone 3: Sign in + Primary CTA */}
          <div className="hidden sm:flex items-center gap-4 shrink-0">
            {user ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 whitespace-nowrap shrink-0 max-w-[140px] truncate">
                <UserIcon className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {user.displayName?.split(" ")[0] || "Signed in"}
                </span>
              </span>
            ) : (
              <button
                type="button"
                disabled={!authReady || isSigningIn}
                onClick={() => void handleSignInClick()}
                className="text-sm font-medium text-slate-700 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {isSigningIn ? "Signing in…" : "Sign in"}
              </button>
            )}
            <button
              type="button"
              onClick={() => onStartConversation()}
              className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Start a conversation
            </button>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            className="sm:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="sm:hidden border-t border-slate-200 bg-white px-5 py-4 space-y-3">
            <div className="flex flex-col space-y-1 text-sm font-medium text-slate-700">
              <button
                type="button"
                onClick={() => scrollToSection("features")}
                className="py-2 text-left hover:text-slate-950"
              >
                Features
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("capabilities")}
                className="py-2 text-left hover:text-slate-950"
              >
                Capabilities
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("how-it-works")}
                className="py-2 text-left hover:text-slate-950"
              >
                How it works
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("about")}
                className="py-2 text-left hover:text-slate-950"
              >
                About
              </button>
            </div>
            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
              {!user && (
                <button
                  type="button"
                  disabled={!authReady || isSigningIn}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void handleSignInClick();
                  }}
                  className="w-full py-2.5 px-4 rounded-lg border border-slate-300 text-sm font-semibold text-slate-900 hover:bg-slate-50 inline-flex items-center justify-center gap-2"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{isSigningIn ? "Signing in…" : "Sign in"}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onStartConversation();
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold"
              >
                Start a conversation
              </button>
            </div>
          </div>
        )}
      </header>

      <main id="top">
        {signInError && (
          <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-4">
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-900"
            >
              {signInError}
            </div>
          </div>
        )}

        {/* Hero Section */}
        <section className="relative overflow-hidden bg-gradient-to-b from-slate-50/70 via-white to-white border-b border-slate-200/70">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-22 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-teal-800 tracking-wide mb-4">
                AI assistance platform · Kigali, Rwanda
              </p>
              <h1 className="font-display font-bold tracking-tight text-slate-950 leading-[1.08] text-balance text-[clamp(2.25rem,4.1vw,3.5rem)]">
                One assistant. More ways to think, create and get things done.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                Meet FrontDesk AI — your intelligent assistant for learning,
                research, business, technology, creativity and everyday
                problem-solving.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onStartConversation()}
                  className="px-6 py-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <span>Start a conversation</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("capabilities")}
                  className="px-5 py-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  Explore capabilities
                </button>
              </div>

              <p className="mt-7 text-xs text-slate-500">
                English · Kinyarwanda · French · Transparent AI assistant · No hidden recording
              </p>
            </div>

            {/* Realistic Product Interface Preview */}
            <div className="lg:col-span-6 flex flex-col">
              <div className="flex-1 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden flex flex-col">
                {/* Preview chrome bar */}
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    FrontDesk Workspace Preview
                  </span>
                  <div
                    role="tablist"
                    aria-label="Workspace preview views"
                    className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70"
                  >
                    {PREVIEW_TABS.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={previewTab === tab.id}
                        onClick={() => setPreviewTab(tab.id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                          previewTab === tab.id
                            ? "bg-white text-slate-950 shadow-xs"
                            : "text-slate-600 hover:text-slate-950"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Preview Body */}
                {previewTab === "conversation" && (
                  <div className="flex-1 flex flex-col">
                    <div className="relative h-64 sm:h-72 bg-slate-900 overflow-hidden">
                      {!portraitError ? (
                        <img
                          src="/assets/aistudio/image_7ea7fa5a.png"
                          alt="FrontDesk AI live conversation presenter preview"
                          referrerPolicy="no-referrer"
                          onError={() => setPortraitError(true)}
                          className="w-full h-full object-cover object-[50%_20%]"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950 flex flex-col items-center justify-center text-slate-200 p-6">
                          <MessageSquare className="w-8 h-8 text-teal-400 mb-2" />
                          <span className="text-sm font-medium">
                            FrontDesk AI Live Conversation
                          </span>
                        </div>
                      )}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent p-4">
                        <p className="text-xs text-teal-200 font-medium mb-1">
                          FrontDesk AI
                        </p>
                        <p className="text-sm text-white leading-snug">
                          “Let’s break your online shop launch into clear steps:
                          first your product list, then checkout options, then a
                          simple customer message plan.”
                        </p>
                      </div>
                    </div>
                    <div className="p-4 bg-white space-y-2.5 flex-1 flex flex-col justify-between">
                      <div className="flex items-start gap-2.5">
                        <span className="text-xs font-semibold text-slate-500 pt-0.5 shrink-0">
                          You
                        </span>
                        <p className="text-sm text-slate-800">
                          “Ndashaka gutangira online shop muri Kigali — mpera he?”
                        </p>
                      </div>
                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                        <span>Voice &amp; text · Optional camera &amp; screen share</span>
                        <button
                          type="button"
                          onClick={() => onStartConversation()}
                          className="text-teal-700 hover:text-teal-900 font-semibold whitespace-nowrap"
                        >
                          Try live →
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {previewTab === "course" && (
                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between bg-white">
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs text-slate-500">
                          Sample Course Outline · 4 Modules
                        </p>
                        <h3 className="font-display text-lg font-semibold text-slate-950 mt-1">
                          Practical Python &amp; Web Basics
                        </h3>
                      </div>
                      <div className="divide-y divide-slate-100 border-t border-b border-slate-100">
                        {[
                          ["Module 01", "Variables, Logic & Clear Problem Solving", "3 lessons"],
                          ["Module 02", "Functions, Lists & Real Data Examples", "4 lessons"],
                          ["Module 03", "Building a Simple Web Interface", "3 lessons"],
                          ["Module 04", "Final Project, Exercises & Review Quiz", "2 lessons"],
                        ].map(([mod, title, meta]) => (
                          <div
                            key={mod}
                            className="py-2.5 flex items-center justify-between gap-3 text-sm"
                          >
                            <div className="min-w-0">
                              <span className="font-mono text-xs text-slate-500 mr-2 tabular-nums">
                                {mod}
                              </span>
                              <span className="text-slate-900 font-medium">
                                {title}
                              </span>
                            </div>
                            <span className="text-xs text-slate-500 shrink-0 tabular-nums">
                              {meta}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="pt-4 flex items-center justify-between text-xs text-slate-500">
                      <span>Includes spoken scripts &amp; slide outlines</span>
                      <button
                        type="button"
                        onClick={() => onStartConversation({ mission: "teach" })}
                        className="text-teal-700 hover:text-teal-900 font-semibold whitespace-nowrap"
                      >
                        Draft a course →
                      </button>
                    </div>
                  </div>
                )}

                {previewTab === "document" && (
                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between bg-white">
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs text-slate-500">
                          Document Analysis Preview · Invoice Check
                        </p>
                        <h3 className="font-display text-lg font-semibold text-slate-950 mt-1">
                          Line-Item Arithmetic &amp; Key Takeaways
                        </h3>
                      </div>
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
                        <div className="flex justify-between text-slate-700">
                          <span>Printing &amp; stationery (4 × 12,500)</span>
                          <span className="font-mono tabular-nums">50,000 RWF</span>
                        </div>
                        <div className="flex justify-between text-slate-700">
                          <span>Delivery service</span>
                          <span className="font-mono tabular-nums">5,000 RWF</span>
                        </div>
                        <div className="pt-2 border-t border-slate-200 flex justify-between font-semibold text-slate-950">
                          <span>Checked subtotal</span>
                          <span className="font-mono tabular-nums">55,000 RWF</span>
                        </div>
                      </div>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        Always confirm final payment details and official sender
                        information before completing a transfer.
                      </p>
                    </div>
                    <div className="pt-4 flex items-center justify-between text-xs text-slate-500">
                      <span>Supports photos, screenshots &amp; uploaded files</span>
                      <button
                        type="button"
                        onClick={() => onStartConversation({ mission: "read" })}
                        className="text-teal-700 hover:text-teal-900 font-semibold whitespace-nowrap"
                      >
                        Analyze a document →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Section — Asymmetric Bento Layout */}
        <section id="capabilities" className="py-20 sm:py-24 bg-white">
          <div className="max-w-6xl mx-auto px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-teal-800 tracking-wide">
                Capabilities
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 text-balance">
                Six practical ways to work with FrontDesk AI
              </h2>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                Move from open questions to structured explanations, plans,
                lessons, and verified next steps inside one workspace.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <article
                    key={cap.num}
                    className={`rounded-2xl border border-slate-200 bg-slate-50/45 p-6 sm:p-7 flex flex-col justify-between transition-colors hover:bg-slate-50 hover:border-slate-300 ${
                      cap.wide ? "lg:col-span-2" : ""
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-4 mb-5">
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {cap.num}
                        </span>
                        <Icon
                          className="w-5 h-5 text-teal-700 shrink-0"
                          aria-hidden="true"
                        />
                      </div>
                      <h3 className="font-display text-xl font-semibold text-slate-950">
                        {cap.title}
                      </h3>
                      <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-xl">
                        {cap.description}
                      </p>
                      <ul className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-slate-700">
                        {cap.items.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <Check
                              className="w-4 h-4 text-teal-700 mt-0.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-200/80">
                      <button
                        type="button"
                        onClick={() => onStartConversation({ mission: cap.mission })}
                        className="text-sm font-semibold text-teal-700 hover:text-teal-900 inline-flex items-center gap-1.5"
                      >
                        <span>{cap.actionLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Interaction Capabilities */}
        <section
          id="features"
          className="py-20 sm:py-24 bg-slate-50/75 border-y border-slate-200/80"
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-teal-800 tracking-wide">
                Interaction modes
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 text-balance">
                Communicate the way the task requires
              </h2>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                Every capability below is labeled honestly so you know what is
                ready today and what remains planned.
              </p>
            </div>

            <div className="mt-12 divide-y divide-slate-200 border-t border-b border-slate-200">
              {INTERACTION_MODES.map((mode) => {
                const Icon = mode.icon;
                const isPlanned = mode.status === "Planned";
                return (
                  <div
                    key={mode.title}
                    className="py-5 sm:py-6 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-start"
                  >
                    <div className="md:col-span-4 flex items-center gap-3">
                      <Icon
                        className={`w-5 h-5 shrink-0 ${
                          isPlanned ? "text-slate-400" : "text-teal-700"
                        }`}
                        aria-hidden="true"
                      />
                      <h3 className="font-display text-base font-semibold text-slate-950">
                        {mode.title}
                      </h3>
                    </div>
                    <p className="md:col-span-6 text-sm text-slate-600 leading-relaxed">
                      {mode.description}
                    </p>
                    <div className="md:col-span-2 md:text-right text-xs font-medium">
                      <span
                        className={
                          isPlanned ? "text-slate-500" : "text-teal-800"
                        }
                      >
                        {mode.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Course Studio Showcase */}
        <section className="py-20 sm:py-24 bg-white">
          <div className="max-w-6xl mx-auto px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-teal-800 tracking-wide">
                Course Studio workflow
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 text-balance">
                From rough course idea to ready-to-teach materials
              </h2>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                Select any stage below to see how FrontDesk helps educators and
                creators structure complete courses, including YouTube teaching
                scripts. Note: FrontDesk helps draft scripts and outlines rather
                than automatically producing edited video files.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Interactive Stage Sequence */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {COURSE_STAGES.map((stage, idx) => {
                  const selected = idx === activeStageIdx;
                  return (
                    <button
                      key={stage.step}
                      type="button"
                      onClick={() => setActiveStageIdx(idx)}
                      className={`text-left rounded-xl border px-4 py-3.5 transition-colors ${
                        selected
                          ? "border-teal-700 bg-teal-50/70 text-slate-950"
                          : "border-slate-200 bg-white hover:bg-slate-50 text-slate-800"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {stage.step}
                        </span>
                        {selected && (
                          <span className="text-xs font-medium text-teal-800">
                            Viewing
                          </span>
                        )}
                      </div>
                      <p className="mt-1 font-display text-sm font-semibold">
                        {stage.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 leading-snug">
                        {stage.summary}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Stage Detail Panel */}
              <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-7 space-y-4">
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  Stage {activeStage.step} of 08 · {activeStage.title}
                </p>
                <h3 className="font-display text-xl font-semibold text-slate-950">
                  {activeStage.sampleTitle}
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {activeStage.sampleBody}
                </p>
                <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Classroom &amp; YouTube script preparation
                  </span>
                  <button
                    type="button"
                    onClick={() => onStartConversation({ mission: "teach" })}
                    className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    Start a course
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Multilingual Assistance */}
        <section className="py-20 sm:py-24 bg-slate-50/75 border-y border-slate-200/80">
          <div className="max-w-6xl mx-auto px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-teal-800 tracking-wide">
                Multilingual design
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 text-balance">
                Built around English, Kinyarwanda and French
              </h2>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">
                Switch languages anytime and communicate naturally, including
                everyday code-switching. Accuracy still varies by dialect,
                accent, and topic, and we do not claim equal proficiency across
                all languages until thoroughly evaluated.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  lang: "en" as LanguageCode,
                  name: "English",
                  note: "Work, research, code & global learning",
                  example:
                    "“Help me compare these two project plans and list the key risks before I decide.”",
                },
                {
                  lang: "rw" as LanguageCode,
                  name: "Kinyarwanda",
                  note: "Everyday guidance & code-switching support",
                  example:
                    "“Ndashaka gusobanukirwa iyi nyandiko n’ibyo ngomba kwitaho mbere yo kwishyura.”",
                },
                {
                  lang: "fr" as LanguageCode,
                  name: "French",
                  note: "Formal documents, study & communication",
                  example:
                    "« Aide-moi à préparer un plan clair pour mon cours et des exercices pratiques. »",
                },
              ].map((item) => (
                <div
                  key={item.lang}
                  className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h3 className="font-display text-lg font-semibold text-slate-950">
                        {item.name}
                      </h3>
                      <Globe
                        className="w-4 h-4 text-teal-700 shrink-0"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-xs text-slate-500">{item.note}</p>
                    <p className="mt-4 text-sm text-slate-700 leading-relaxed">
                      {item.example}
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => onStartConversation({ language: item.lang })}
                      className="text-xs font-semibold text-teal-700 hover:text-teal-900 inline-flex items-center gap-1"
                    >
                      <span>Start in {item.name}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="py-20 sm:py-24 bg-white">
          <div className="max-w-6xl mx-auto px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-teal-800 tracking-wide">
                How it works
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 text-balance">
                Three calm steps from idea to outcome
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-10">
              {[
                {
                  num: "01",
                  title: "Tell FrontDesk what you want to accomplish",
                  body: "Type a message, speak aloud, share a screenshot, or upload a document. Say whether you want a quick answer or a thorough deep dive.",
                },
                {
                  num: "02",
                  title: "Work together through conversation",
                  body: "Ask follow-up questions, change direction, clarify assumptions, or pick up saved project context when signed in.",
                },
                {
                  num: "03",
                  title: "Receive clear, usable outputs",
                  body: "Leave with explanations, structured plans, lesson scripts, document takeaways, or saved transcripts you can download and share.",
                },
              ].map((step) => (
                <div key={step.num} className="pt-5 border-t border-slate-300">
                  <span className="font-mono text-xs text-teal-800 tabular-nums">
                    {step.num}
                  </span>
                  <h3 className="mt-3 font-display text-lg font-semibold text-slate-950">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    {step.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Trust & Privacy / About */}
        <section
          id="about"
          className="py-20 sm:py-24 bg-slate-50/75 border-y border-slate-200/80"
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-teal-800 tracking-wide">
                Trust, privacy &amp; honesty
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 text-balance">
                Clear boundaries you can inspect and control
              </h2>
              <p className="mt-4 text-base text-slate-600 leading-relaxed">
                FrontDesk AI is built by FrontDesk Technology in Kigali, Rwanda.
                It is designed to be genuinely helpful while staying honest
                about what it is and what it cannot guarantee.
              </p>
            </div>

            <div className="lg:col-span-7 divide-y divide-slate-200 border-t border-b border-slate-200">
              {[
                {
                  title: "Transparent AI identity",
                  body: "FrontDesk clearly identifies itself as an AI system and never pretends to be a human professional.",
                },
                {
                  title: "Permission-based microphone and camera access",
                  body: "Audio, camera, and screen sharing require browser permission and can be turned off anytime. No hidden recording.",
                },
                {
                  title: "User control over memory",
                  body: "Signed-in users can view, correct, delete individual memories, clear history, disable persistent memory, and control optional language-improvement consent.",
                },
                {
                  title: "Responsible handling of personal information",
                  body: "Private account memories stay separated by verified account ownership. Optional Kinyarwanda language contributions are off by default.",
                },
                {
                  title: "AI can make mistakes",
                  body: "Verify important financial, legal, medical, and time-sensitive details with official sources or qualified professionals.",
                },
              ].map((item) => (
                <div key={item.title} className="py-4 flex items-start gap-3">
                  <ShieldCheck
                    className="w-5 h-5 text-teal-700 mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-950">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                      {item.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-22 sm:py-28 bg-white">
          <div className="max-w-3xl mx-auto px-5 sm:px-8 text-center">
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-950 text-balance">
              Whatever you’re working on, start here.
            </h2>
            <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed">
              Bring a question, an idea, a challenge or a project. Let’s work
              through it.
            </p>
            <div className="mt-8 flex items-center justify-center">
              <button
                type="button"
                onClick={() => onStartConversation()}
                className="px-7 py-3.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span>Start a conversation</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-slate-50/70">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-12 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <p className="font-display text-base font-bold text-slate-950">
              FrontDesk AI
            </p>
            <p className="text-xs text-slate-500 mt-1">
              © 2026 FrontDesk Technology · Kigali, Rwanda
            </p>
          </div>
          <nav
            aria-label="Footer"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600"
          >
            <button
              type="button"
              onClick={() => scrollToSection("features")}
              className="hover:text-slate-950 transition-colors"
            >
              Product
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("capabilities")}
              className="hover:text-slate-950 transition-colors"
            >
              Capabilities
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("about")}
              className="hover:text-slate-950 transition-colors"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => setLegalModal("privacy")}
              className="hover:text-slate-950 transition-colors"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal("terms")}
              className="hover:text-slate-950 transition-colors"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={onOpenContactHub}
              className="hover:text-slate-950 transition-colors"
            >
              Contact
            </button>
          </nav>
        </div>
      </footer>

      {/* Honest In-App Legal Notice Dialog */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={legalModal === "privacy" ? "Privacy Policy" : "Terms of Service"}
        >
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-950">
                {legalModal === "privacy" ? "Privacy Policy Summary" : "Terms of Service Summary"}
              </h2>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Close dialog"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-sm text-slate-600 leading-relaxed max-h-[70vh] overflow-y-auto">
              {legalModal === "privacy" ? (
                <>
                  <p>
                    FrontDesk AI requests microphone, camera, or screen access
                    only when you interact with live voice or visual features.
                    Conversation clip saving runs locally in your browser and is
                    not uploaded automatically.
                  </p>
                  <p>
                    Persistent conversational memory is available only when you
                    sign in with Google. Signed-in users control retention
                    rules, can edit or delete individual memories, can clear all
                    history, and can turn persistent memory off anytime.
                  </p>
                  <p>
                    Optional Kinyarwanda language improvement contributions are
                    strictly opt-in and off by default. Unconsented private
                    conversations are never added to the dataset.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    FrontDesk AI provides AI-assisted explanations, drafts,
                    research summaries, and educational preparation. It is an AI
                    system, not a licensed doctor, lawyer, accountant, or human
                    representative.
                  </p>
                  <p>
                    AI responses can contain errors or outdated details. Always
                    verify critical information, deadlines, prices, and official
                    procedures with primary sources before acting.
                  </p>
                  <p>
                    Official company details, project enquiries, and support
                    requests are managed through the in-app FrontDesk Company
                    Hub.
                  </p>
                </>
              )}
            </div>
            <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
