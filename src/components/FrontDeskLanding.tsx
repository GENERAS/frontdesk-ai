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
import { getPresenterFrames } from "../lib/presenterFrames";
import { PRESET_SIMLI_FACES } from "../hooks/useSimliPresenter";
import { FrontDeskAboutPage } from "./FrontDeskAboutPage";

interface FrontDeskLandingProps {
  user: User | null;
  authReady: boolean;
  isOwnerAdmin: boolean;
  onStartConversation: (options?: {
    mission?: MissionId;
    language?: LanguageCode;
    faceId?: string;
  }) => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenSettings?: () => void;
  onOpenContactHub: () => void;
  signInError?: string | null;
  onClearSignInError?: () => void;
}

type PreviewTab = "conversation" | "course" | "document";

interface LandingPresenter {
  name: string;
  faceId: string;
  gender: "male" | "female";
  voice: string;
  role: string;
  language: LanguageCode;
  languageLabel: string;
  summary: string;
  sampleLine: string;
  userLine: string;
  featured: boolean;
}

const getFaceId = (name: string): string =>
  PRESET_SIMLI_FACES.find((f) => f.name.toLowerCase() === name.toLowerCase())?.id ??
  PRESET_SIMLI_FACES[0].id;

const LANDING_PRESENTERS: LandingPresenter[] = [
  {
    name: "Elena",
    faceId: getFaceId("Elena"),
    gender: "female",
    voice: "Zephyr",
    role: "Coach",
    language: "rw",
    languageLabel: "Kinyarwanda",
    summary:
      "Clear, energetic face-to-face explanations for reading messages, planning projects, and teaching lessons aloud.",
    sampleLine:
      "“Ndi FrontDesk AI, kandi niteguye kugufasha gusoma inyandiko, gusobanura amasomo, cyangwa gutegura gahunda yawe.”",
    userLine: "“Ndashaka gutegura isomo rya video — mpera he?”",
    featured: true,
  },
  {
    name: "Lukas",
    faceId: getFaceId("Lukas"),
    gender: "male",
    voice: "Orus",
    role: "Tech & Strategy",
    language: "en",
    languageLabel: "English",
    summary:
      "Steady, calm guidance for working through business decisions, software questions, and structured step-by-step plans.",
    sampleLine:
      "“Let’s break your online shop launch into clear steps: first your product list, then checkout options, then customer messaging.”",
    userLine: "“Help me plan an online shop launch in Kigali.”",
    featured: true,
  },
  {
    name: "Zahra",
    faceId: getFaceId("Zahra"),
    gender: "female",
    voice: "Aoede",
    role: "Everyday Guide",
    language: "rw",
    languageLabel: "Kinyarwanda",
    summary:
      "Warm, natural spoken replies that listen continuously so you can interrupt, ask follow-up questions, or switch topics anytime.",
    sampleLine:
      "“Ndi hano niteguye kugufasha igihe cyose wifuza kuvuga, kwerekana inyandiko, cyangwa kwiga ikintu gishya.”",
    userLine: "“Ndabaza ku mafaranga ari kuri iyi fagitire.”",
    featured: true,
  },
  {
    name: "Anna",
    faceId: getFaceId("Anna"),
    gender: "female",
    voice: "Kore",
    role: "Guide",
    language: "en",
    languageLabel: "English",
    summary: "Patient walkthroughs for websites, applications, and documents.",
    sampleLine:
      "“Share your screen whenever you’re ready and we’ll check each step together.”",
    userLine: "“Walk me through this application form.”",
    featured: false,
  },
  {
    name: "Mateo",
    faceId: getFaceId("Mateo"),
    gender: "male",
    voice: "Puck",
    role: "Tutor",
    language: "fr",
    languageLabel: "French",
    summary: "Upbeat explanations for courses, quizzes, and study revision.",
    sampleLine:
      "« On peut revoir les notions clés ensemble avec des exemples concrets et un petit exercice. »",
    userLine: "« Explique-moi ce chapitre simplement. »",
    featured: false,
  },
  {
    name: "Claire",
    faceId: getFaceId("Claire"),
    gender: "female",
    voice: "Kore",
    role: "Helper",
    language: "fr",
    languageLabel: "French",
    summary: "Clear everyday assistance for drafts, letters, and summaries.",
    sampleLine:
      "« Montre-moi le document et je vais résumer les points essentiels en quelques phrases claires. »",
    userLine: "« Aide-moi à rédiger un message professionnel. »",
    featured: false,
  },
];

const PREVIEW_TABS: Array<{ id: PreviewTab; label: string }> = [
  { id: "conversation", label: "Live presenters" },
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
    summary: "Review lesson notes, transcripts, and split-screen clip recordings.",
    sampleTitle: "Take-home bundle",
    sampleBody:
      "Organized notes, chapter timestamps, and local split-screen WebM clips with synced captions you can save right from your browser.",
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
      "Record uninterrupted YouTube or lesson walkthroughs",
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
    title: "Always-on voice conversations",
    description:
      "Voice starts automatically when your call begins and stays live even as you switch between Elena, Lukas, Zahra, Anna, Mateo, and Claire.",
    status: "Available now",
    icon: Mic,
  },
  {
    title: "Natural text conversations",
    description:
      "Write short questions or extended requests and adjust explanation depth from concise to detailed.",
    status: "Available now",
    icon: MessageSquare,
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
    title: "Automated browser actions & studio video editing",
    description:
      "Direct hands-off website submission and automatic multi-track video editing are not yet enabled.",
    status: "Planned",
    icon: Sparkles,
  },
];

type LegalModalType = "privacy" | "terms" | null;

export const FrontDeskLanding: React.FC<FrontDeskLandingProps> = ({
  user,
  authReady,
  isOwnerAdmin,
  onStartConversation,
  onSignIn,
  onSignOut,
  onOpenSettings,
  onOpenContactHub,
  signInError,
  onClearSignInError,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    const params = new URLSearchParams(window.location.search);
    return (
      params.get("admin") === "1" ||
      params.get("admin") === "true" ||
      window.location.pathname === "/admin" ||
      window.location.hash === "#admin"
    );
  });
  const [activePage, setActivePage] = useState<"home" | "about">(() => {
    if (typeof window === "undefined") return "home";
    const params = new URLSearchParams(window.location.search);
    return params.get("page") === "about" ||
      window.location.pathname === "/about" ||
      window.location.hash === "#about-page"
      ? "about"
      : "home";
  });
  const [previewTab, setPreviewTab] = useState<PreviewTab>("conversation");
  const [selectedHeroPresenterName, setSelectedHeroPresenterName] = useState("Elena");
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [failedPortraits, setFailedPortraits] = useState<Record<string, boolean>>({});
  const [legalModal, setLegalModal] = useState<LegalModalType>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const activeStage = COURSE_STAGES[activeStageIdx];
  const heroPresenter =
    LANDING_PRESENTERS.find((p) => p.name === selectedHeroPresenterName) ??
    LANDING_PRESENTERS[0];
  const heroFrames = getPresenterFrames(heroPresenter.name, heroPresenter.gender);
  const featuredPresenters = LANDING_PRESENTERS.filter((p) => p.featured);
  const additionalPresenters = LANDING_PRESENTERS.filter((p) => !p.featured);

  const markPortraitFailed = (key: string) => {
    setFailedPortraits((prev) => ({ ...prev, [key]: true }));
  };

  const handleSignInClick = async () => {
    setIsSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setIsSigningIn(false);
    }
  };

  const closeAdminModal = () => {
    setAdminModalOpen(false);
    onClearSignInError?.();
    if (typeof window !== "undefined") {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete("admin");
        if (url.pathname === "/admin") url.pathname = "/";
        if (url.hash === "#admin") url.hash = "";
        window.history.replaceState({}, "", url.toString());
      } catch {
        // ignore sandboxed history errors
      }
    }
  };

  const openPage = (page: "home" | "about") => {
    setMobileMenuOpen(false);
    setActivePage(page);
    if (typeof window !== "undefined") {
      try {
        const url = new URL(window.location.href);
        if (page === "about") {
          url.searchParams.set("page", "about");
        } else {
          url.searchParams.delete("page");
        }
        window.history.replaceState({}, "", url.toString());
      } catch {
        // ignore history restrictions in sandboxed frames
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    if (activePage !== "home") {
      setActivePage("home");
      if (typeof window !== "undefined") {
        try {
          const url = new URL(window.location.href);
          url.searchParams.delete("page");
          window.history.replaceState({}, "", url.toString());
        } catch {
          // ignore
        }
        window.setTimeout(() => {
          document.getElementById(id)?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }, 60);
      }
      return;
    }
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 selection:bg-teal-100 selection:text-teal-950">
      {/* Navigation — Clean 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-[72px] flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              openPage("home");
            }}
            className="inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0"
          >
            <img
              src="/assets/frontdesk-mark.png"
              alt="FrontDesk Technology logo"
              className="w-8 h-8 object-contain shrink-0"
            />
            <span>FrontDesk AI</span>
          </a>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-[15px] font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => scrollToSection("presenters")}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Presenters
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
              onClick={() => scrollToSection("features")}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Features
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
              onClick={() => openPage("about")}
              aria-current={activePage === "about" ? "page" : undefined}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                activePage === "about"
                  ? "text-teal-800 font-semibold"
                  : "hover:text-slate-950"
              }`}
            >
              About
            </button>
          </nav>

          {/* Zone 3: Primary CTA (Admin controls shown only to verified owner) */}
          <div className="hidden sm:flex items-center gap-3 shrink-0">
            {isOwnerAdmin && onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-[14px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                <span>Admin Settings</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onStartConversation()}
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[15px] font-semibold transition-colors whitespace-nowrap shrink-0"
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
            className="sm:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="sm:hidden border-t border-slate-200 bg-white px-5 py-4 space-y-3">
            <div className="flex flex-col space-y-1 text-base font-medium text-slate-700">
              <button
                type="button"
                onClick={() => scrollToSection("presenters")}
                className="py-2.5 text-left hover:text-slate-950"
              >
                Presenters
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("capabilities")}
                className="py-2.5 text-left hover:text-slate-950"
              >
                Capabilities
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("features")}
                className="py-2.5 text-left hover:text-slate-950"
              >
                Features
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("how-it-works")}
                className="py-2.5 text-left hover:text-slate-950"
              >
                How it works
              </button>
              <button
                type="button"
                onClick={() => openPage("about")}
                aria-current={activePage === "about" ? "page" : undefined}
                className={`py-2.5 text-left ${
                  activePage === "about"
                    ? "text-teal-800 font-semibold"
                    : "hover:text-slate-950"
                }`}
              >
                About
              </button>
            </div>
            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2.5">
              {isOwnerAdmin && onOpenSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenSettings();
                  }}
                  className="w-full min-h-[46px] py-2.5 px-4 rounded-lg border border-slate-300 text-[15px] font-semibold text-slate-900 hover:bg-slate-50 inline-flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4 text-teal-700" aria-hidden="true" />
                  <span>Admin Settings</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onStartConversation();
                }}
                className="w-full min-h-[46px] py-2.5 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[15px] font-semibold"
              >
                Start a conversation
              </button>
            </div>
          </div>
        )}
      </header>

      {activePage === "about" ? (
        <FrontDeskAboutPage
          onBackHome={() => openPage("home")}
          onStartConversation={() => onStartConversation()}
          onOpenContactHub={onOpenContactHub}
        />
      ) : (
      <main id="top">
        {signInError && (
          <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-4">
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-[15px] text-rose-900"
            >
              {signInError}
            </div>
          </div>
        )}

        {/* Hero Section — Bold, spacious, legible ibyapa-inspired scale */}
        <section className="relative overflow-hidden bg-gradient-to-b from-slate-50/75 via-white to-white border-b border-slate-200/70">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-14 sm:py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-semibold text-teal-800 mb-4">
                AI assistance platform · Kigali, Rwanda
              </p>
              <h1 className="font-display font-bold tracking-[-0.025em] text-slate-950 leading-[1.06] text-balance text-[clamp(2.5rem,4.75vw,3.9rem)]">
                Talk face to face. Learn, create, and get things done.
              </h1>
              <p className="mt-6 text-base sm:text-[1.125rem] text-slate-600 leading-[1.65] max-w-xl">
                Meet FrontDesk AI — a live multilingual assistant in Kinyarwanda,
                English, and French. Voice opens automatically, listens as you
                speak, and stays on as you switch presenters.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() =>
                    onStartConversation({
                      faceId: heroPresenter.faceId,
                      language: heroPresenter.language,
                    })
                  }
                  className="min-h-[48px] px-6 py-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[15px] font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <span>Talk with {heroPresenter.name}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("presenters")}
                  className="min-h-[48px] px-5 py-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-[15px] font-semibold transition-colors whitespace-nowrap"
                >
                  Meet all presenters
                </button>
              </div>

              <p className="mt-7 text-sm text-slate-500 leading-relaxed">
                Kinyarwanda · English · French · Transparent AI assistant · No hidden recording
              </p>
            </div>

            {/* Interactive Live Presenter Preview */}
            <div className="lg:col-span-6 flex flex-col">
              <div className="flex-1 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden flex flex-col">
                {/* Preview chrome bar */}
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    Workspace Preview
                  </span>
                  <div
                    role="tablist"
                    aria-label="Workspace preview views"
                    className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70"
                  >
                    {PREVIEW_TABS.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={previewTab === tab.id}
                        onClick={() => setPreviewTab(tab.id)}
                        className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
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
                    <div className="relative h-72 sm:h-80 bg-slate-900 overflow-hidden">
                      {!failedPortraits[`hero-${heroPresenter.name}`] ? (
                        <img
                          src={heroFrames.closed}
                          alt={`${heroPresenter.name} — FrontDesk AI live presenter`}
                          referrerPolicy="no-referrer"
                          onError={() => markPortraitFailed(`hero-${heroPresenter.name}`)}
                          className={`w-full h-full object-cover ${heroFrames.objectPosition} transition-opacity duration-200`}
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950 flex flex-col items-center justify-center text-slate-200 p-6">
                          <MessageSquare className="w-9 h-9 text-teal-400 mb-2" />
                          <span className="text-base font-medium">
                            {heroPresenter.name} · FrontDesk AI
                          </span>
                        </div>
                      )}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-5">
                        <p className="text-sm text-teal-200 font-semibold mb-1">
                          {heroPresenter.name} · {heroPresenter.voice} voice · {heroPresenter.languageLabel}
                        </p>
                        <p className="text-[15px] text-white leading-snug">
                          {heroPresenter.sampleLine}
                        </p>
                      </div>
                    </div>

                    {/* Presenter Quick Switcher */}
                    <div className="p-4 bg-white space-y-3.5 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-sm text-slate-800 leading-relaxed">
                          <span className="font-semibold text-slate-500 mr-2">You</span>
                          {heroPresenter.userLine}
                        </p>
                        <div className="mt-3.5 flex items-center gap-2 overflow-x-auto pb-1">
                          {LANDING_PRESENTERS.map((presenter) => {
                            const frames = getPresenterFrames(presenter.name, presenter.gender);
                            const isSelected = presenter.name === heroPresenter.name;
                            return (
                              <button
                                key={presenter.name}
                                type="button"
                                onClick={() => setSelectedHeroPresenterName(presenter.name)}
                                className={`inline-flex items-center gap-2 pr-3 pl-1 py-1 rounded-full border text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                                  isSelected
                                    ? "border-teal-700 bg-teal-50 text-teal-950"
                                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                                }`}
                              >
                                <img
                                  src={frames.closed}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className={`w-7 h-7 rounded-full object-cover ${frames.objectPosition}`}
                                />
                                <span>{presenter.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-sm text-slate-600">
                        <span>Mic stays live when switching</span>
                        <button
                          type="button"
                          onClick={() =>
                            onStartConversation({
                              faceId: heroPresenter.faceId,
                              language: heroPresenter.language,
                            })
                          }
                          className="text-teal-700 hover:text-teal-900 font-semibold whitespace-nowrap"
                        >
                          Try {heroPresenter.name} →
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {previewTab === "course" && (
                  <div className="p-6 flex-1 flex flex-col justify-between bg-white">
                    <div className="space-y-4">
                      <div>
                        <p className="text-sm text-slate-500">
                          Sample Course Outline · 4 Modules
                        </p>
                        <h3 className="font-display text-xl font-semibold text-slate-950 mt-1">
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
                            className="py-3 flex items-center justify-between gap-3 text-[15px]"
                          >
                            <div className="min-w-0">
                              <span className="font-mono text-sm text-slate-500 mr-2.5 tabular-nums">
                                {mod}
                              </span>
                              <span className="text-slate-900 font-medium">
                                {title}
                              </span>
                            </div>
                            <span className="text-sm text-slate-500 shrink-0 tabular-nums">
                              {meta}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="pt-4 flex items-center justify-between text-sm text-slate-500">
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
                  <div className="p-6 flex-1 flex flex-col justify-between bg-white">
                    <div className="space-y-4">
                      <div>
                        <p className="text-sm text-slate-500">
                          Document Analysis Preview · Invoice Check
                        </p>
                        <h3 className="font-display text-xl font-semibold text-slate-950 mt-1">
                          Line-Item Arithmetic &amp; Key Takeaways
                        </h3>
                      </div>
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-[15px]">
                        <div className="flex justify-between text-slate-700 gap-4">
                          <span>Printing &amp; stationery (4 × 12,500)</span>
                          <span className="font-mono tabular-nums shrink-0">50,000 RWF</span>
                        </div>
                        <div className="flex justify-between text-slate-700 gap-4">
                          <span>Delivery service</span>
                          <span className="font-mono tabular-nums shrink-0">5,000 RWF</span>
                        </div>
                        <div className="pt-2.5 border-t border-slate-200 flex justify-between font-semibold text-slate-950 gap-4">
                          <span>Checked subtotal</span>
                          <span className="font-mono tabular-nums shrink-0">55,000 RWF</span>
                        </div>
                      </div>
                      <p className="text-[15px] text-slate-600 leading-relaxed">
                        Always confirm final payment details and official sender
                        information before completing a transfer.
                      </p>
                    </div>
                    <div className="pt-4 flex items-center justify-between text-sm text-slate-500">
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

        {/* Meet Your Live Presenters — Showcasing Elena, Lukas, Zahra + Anna, Mateo, Claire */}
        <section id="presenters" className="py-20 sm:py-24 bg-white border-b border-slate-200/70">
          <div className="max-w-6xl mx-auto px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-teal-800">
                Live presenters
              </p>
              <h2 className="mt-2 font-display text-[2rem] sm:text-[2.5rem] font-bold tracking-[-0.02em] leading-[1.12] text-slate-950 text-balance">
                Six studio presenters ready to talk with you live
              </h2>
              <p className="mt-4 text-base sm:text-[1.125rem] text-slate-600 leading-[1.65]">
                Pick Elena, Lukas, Zahra, Anna, Mateo, or Claire anytime. Your
                microphone turns on automatically when the call opens and stays
                active whenever you switch presenters or voices.
              </p>
            </div>

            {/* Featured 3 Presenters matching the user's screenshots */}
            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-7">
              {featuredPresenters.map((presenter) => {
                const frames = getPresenterFrames(presenter.name, presenter.gender);
                const failed = failedPortraits[`card-${presenter.name}`];
                return (
                  <article
                    key={presenter.name}
                    className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between transition-colors hover:border-slate-300"
                  >
                    <div>
                      <div className="relative aspect-[4/3] bg-slate-900 overflow-hidden">
                        {!failed ? (
                          <img
                            src={frames.closed}
                            alt={`${presenter.name} — ${presenter.role} presenter`}
                            referrerPolicy="no-referrer"
                            onError={() => markPortraitFailed(`card-${presenter.name}`)}
                            className={`w-full h-full object-cover ${frames.objectPosition}`}
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950 flex items-center justify-center text-white font-display text-xl font-semibold">
                            {presenter.name}
                          </div>
                        )}
                      </div>
                      <div className="p-6">
                        <p className="text-sm text-slate-500">
                          {presenter.voice} voice · {presenter.role} · {presenter.languageLabel}
                        </p>
                        <h3 className="mt-1.5 font-display text-2xl font-bold text-slate-950">
                          {presenter.name}
                        </h3>
                        <p className="mt-2.5 text-[15px] text-slate-600 leading-[1.6]">
                          {presenter.summary}
                        </p>
                      </div>
                    </div>
                    <div className="px-6 pb-6">
                      <button
                        type="button"
                        onClick={() =>
                          onStartConversation({
                            faceId: presenter.faceId,
                            language: presenter.language,
                          })
                        }
                        className="w-full min-h-[46px] px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-teal-700 text-white text-[15px] font-semibold transition-colors inline-flex items-center justify-center gap-2"
                      >
                        <span>Talk with {presenter.name}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Additional 3 Studio Presenters */}
            <div className="mt-7 grid grid-cols-1 md:grid-cols-3 gap-5">
              {additionalPresenters.map((presenter) => {
                const frames = getPresenterFrames(presenter.name, presenter.gender);
                const failed = failedPortraits[`card-${presenter.name}`];
                return (
                  <button
                    key={presenter.name}
                    type="button"
                    onClick={() =>
                      onStartConversation({
                        faceId: presenter.faceId,
                        language: presenter.language,
                      })
                    }
                    className="text-left rounded-2xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 hover:border-teal-700/50 p-4 flex items-center gap-4 transition-colors"
                  >
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-900 shrink-0">
                      {!failed ? (
                        <img
                          src={frames.closed}
                          alt={`${presenter.name} portrait`}
                          referrerPolicy="no-referrer"
                          onError={() => markPortraitFailed(`card-${presenter.name}`)}
                          className={`w-full h-full object-cover ${frames.objectPosition}`}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white text-sm font-semibold">
                          {presenter.name}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-lg font-bold text-slate-950 truncate">
                        {presenter.name}
                      </p>
                      <p className="text-sm text-slate-500 truncate">
                        {presenter.voice} · {presenter.role} · {presenter.languageLabel}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-teal-700">
                        Start live call →
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Capabilities Section — Asymmetric Bento Layout */}
        <section id="capabilities" className="py-20 sm:py-24 bg-white">
          <div className="max-w-6xl mx-auto px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-teal-800">
                Capabilities
              </p>
              <h2 className="mt-2 font-display text-[2rem] sm:text-[2.5rem] font-bold tracking-[-0.02em] leading-[1.12] text-slate-950 text-balance">
                Six practical ways to work with FrontDesk AI
              </h2>
              <p className="mt-4 text-base sm:text-[1.125rem] text-slate-600 leading-[1.65]">
                Move from open questions to structured explanations, plans,
                lessons, and verified next steps inside one workspace.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
                        <span className="font-mono text-sm text-slate-500 tabular-nums">
                          {cap.num}
                        </span>
                        <Icon
                          className="w-5 h-5 text-teal-700 shrink-0"
                          aria-hidden="true"
                        />
                      </div>
                      <h3 className="font-display text-xl sm:text-[1.375rem] font-bold text-slate-950">
                        {cap.title}
                      </h3>
                      <p className="mt-2.5 text-[15px] sm:text-base text-slate-600 leading-[1.6] max-w-xl">
                        {cap.description}
                      </p>
                      <ul className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-[15px] text-slate-700">
                        {cap.items.map((item) => (
                          <li key={item} className="flex items-start gap-2.5">
                            <Check
                              className="w-4 h-4 text-teal-700 mt-1 shrink-0"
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
                        className="text-[15px] font-semibold text-teal-700 hover:text-teal-900 inline-flex items-center gap-1.5"
                      >
                        <span>{cap.actionLabel}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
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
              <p className="text-sm font-semibold text-teal-800">
                Interaction modes
              </p>
              <h2 className="mt-2 font-display text-[2rem] sm:text-[2.5rem] font-bold tracking-[-0.02em] leading-[1.12] text-slate-950 text-balance">
                Communicate the way the task requires
              </h2>
              <p className="mt-4 text-base sm:text-[1.125rem] text-slate-600 leading-[1.65]">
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
                    className="py-6 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-start"
                  >
                    <div className="md:col-span-4 flex items-center gap-3">
                      <Icon
                        className={`w-5 h-5 shrink-0 ${
                          isPlanned ? "text-slate-400" : "text-teal-700"
                        }`}
                        aria-hidden="true"
                      />
                      <h3 className="font-display text-lg font-semibold text-slate-950">
                        {mode.title}
                      </h3>
                    </div>
                    <p className="md:col-span-6 text-[15px] sm:text-base text-slate-600 leading-[1.6]">
                      {mode.description}
                    </p>
                    <div className="md:col-span-2 md:text-right text-sm font-semibold">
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
              <p className="text-sm font-semibold text-teal-800">
                Course Studio workflow
              </p>
              <h2 className="mt-2 font-display text-[2rem] sm:text-[2.5rem] font-bold tracking-[-0.02em] leading-[1.12] text-slate-950 text-balance">
                From rough course idea to ready-to-teach materials
              </h2>
              <p className="mt-4 text-base sm:text-[1.125rem] text-slate-600 leading-[1.65]">
                Select any stage below to see how FrontDesk helps educators and
                creators structure complete courses and record YouTube lessons
                smoothly from start to finish.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Interactive Stage Sequence */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {COURSE_STAGES.map((stage, idx) => {
                  const selected = idx === activeStageIdx;
                  return (
                    <button
                      key={stage.step}
                      type="button"
                      onClick={() => setActiveStageIdx(idx)}
                      className={`text-left rounded-xl border px-4 py-4 transition-colors ${
                        selected
                          ? "border-teal-700 bg-teal-50/70 text-slate-950"
                          : "border-slate-200 bg-white hover:bg-slate-50 text-slate-800"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-sm text-slate-500 tabular-nums">
                          {stage.step}
                        </span>
                        {selected && (
                          <span className="text-sm font-semibold text-teal-800">
                            Viewing
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 font-display text-base font-bold">
                        {stage.title}
                      </p>
                      <p className="mt-1 text-sm text-slate-600 leading-snug">
                        {stage.summary}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Stage Detail Panel */}
              <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-7 space-y-4">
                <p className="text-sm text-slate-500 font-mono tabular-nums">
                  Stage {activeStage.step} of 08 · {activeStage.title}
                </p>
                <h3 className="font-display text-2xl font-bold text-slate-950">
                  {activeStage.sampleTitle}
                </h3>
                <p className="text-[15px] sm:text-base text-slate-700 leading-[1.65]">
                  {activeStage.sampleBody}
                </p>
                <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
                  <span className="text-sm text-slate-500">
                    Classroom &amp; YouTube preparation
                  </span>
                  <button
                    type="button"
                    onClick={() => onStartConversation({ mission: "teach" })}
                    className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold whitespace-nowrap"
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
              <p className="text-sm font-semibold text-teal-800">
                Multilingual design
              </p>
              <h2 className="mt-2 font-display text-[2rem] sm:text-[2.5rem] font-bold tracking-[-0.02em] leading-[1.12] text-slate-950 text-balance">
                Built around Kinyarwanda, English and French
              </h2>
              <p className="mt-4 text-base sm:text-[1.125rem] text-slate-600 leading-[1.65]">
                Switch languages anytime and communicate naturally, including
                everyday code-switching. Accuracy still varies by dialect,
                accent, and topic, and we continue improving every language
                openly.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  lang: "rw" as LanguageCode,
                  name: "Kinyarwanda",
                  note: "Everyday guidance & code-switching support",
                  example:
                    "“Ndashaka gusobanukirwa iyi nyandiko n’ibyo ngomba kwitaho mbere yo kwishyura.”",
                },
                {
                  lang: "en" as LanguageCode,
                  name: "English",
                  note: "Work, research, code & global learning",
                  example:
                    "“Help me compare these two project plans and list the key risks before I decide.”",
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
                      <h3 className="font-display text-xl font-bold text-slate-950">
                        {item.name}
                      </h3>
                      <Globe
                        className="w-5 h-5 text-teal-700 shrink-0"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-sm text-slate-500">{item.note}</p>
                    <p className="mt-4 text-[15px] sm:text-base text-slate-700 leading-[1.6]">
                      {item.example}
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => onStartConversation({ language: item.lang })}
                      className="text-[15px] font-semibold text-teal-700 hover:text-teal-900 inline-flex items-center gap-1.5"
                    >
                      <span>Start in {item.name}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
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
              <p className="text-sm font-semibold text-teal-800">
                How it works
              </p>
              <h2 className="mt-2 font-display text-[2rem] sm:text-[2.5rem] font-bold tracking-[-0.02em] leading-[1.12] text-slate-950 text-balance">
                Three calm steps from idea to outcome
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-10">
              {[
                {
                  num: "01",
                  title: "Tell FrontDesk what you want to accomplish",
                  body: "Voice starts automatically—just speak aloud, type a message, share a screenshot, or upload a document.",
                },
                {
                  num: "02",
                  title: "Work together through conversation",
                  body: "Interrupt anytime, ask follow-up questions, switch presenters without losing audio, or pick up saved context when signed in.",
                },
                {
                  num: "03",
                  title: "Receive clear, usable outputs",
                  body: "Leave with explanations, structured plans, lesson scripts, split-screen video clips, or saved transcripts you can download and share.",
                },
              ].map((step) => (
                <div key={step.num} className="pt-5 border-t border-slate-300">
                  <span className="font-mono text-sm text-teal-800 tabular-nums">
                    {step.num}
                  </span>
                  <h3 className="mt-3 font-display text-xl font-bold text-slate-950">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 text-[15px] sm:text-base text-slate-600 leading-[1.6]">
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
              <p className="text-sm font-semibold text-teal-800">
                Trust, privacy &amp; honesty
              </p>
              <h2 className="mt-2 font-display text-[2rem] sm:text-[2.5rem] font-bold tracking-[-0.02em] leading-[1.12] text-slate-950 text-balance">
                Clear boundaries you can inspect and control
              </h2>
              <p className="mt-4 text-base sm:text-[1.125rem] text-slate-600 leading-[1.65]">
                FrontDesk AI is built by FrontDesk Technology in Kigali, Rwanda —
                guided by our philosophy: Technology. Systems. Growth.
              </p>
              <button
                type="button"
                onClick={() => openPage("about")}
                className="mt-6 min-h-[44px] inline-flex items-center gap-2 text-[15px] font-semibold text-teal-700 hover:text-teal-900"
              >
                <span>About FrontDesk Technology</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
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
                <div key={item.title} className="py-5 flex items-start gap-3.5">
                  <ShieldCheck
                    className="w-5 h-5 text-teal-700 mt-1 shrink-0"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="text-base font-semibold text-slate-950">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-[15px] text-slate-600 leading-[1.6]">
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
            <h2 className="font-display text-[2.125rem] sm:text-[2.75rem] lg:text-[3.125rem] font-bold tracking-[-0.025em] leading-[1.1] text-slate-950 text-balance">
              Whatever you’re working on, start here.
            </h2>
            <p className="mt-5 text-base sm:text-[1.125rem] text-slate-600 leading-[1.65]">
              Bring a question, an idea, a challenge or a project. Choose a
              presenter and start talking right away.
            </p>
            <div className="mt-8 flex items-center justify-center">
              <button
                type="button"
                onClick={() => onStartConversation()}
                className="min-h-[50px] px-7 py-3.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-base font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span>Start a conversation</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>
      )}

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-slate-50/70">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-12 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <img
              src="/assets/frontdesk-logo-horizontal.png"
              alt="FrontDesk Technology — Technology. Intelligence. Innovation."
              className="h-11 sm:h-12 w-auto object-contain"
            />
            <p className="text-sm text-slate-500 mt-3">
              Technology. Systems. Growth. · © 2026 FrontDesk Technology · Kigali, Rwanda
            </p>
          </div>
          <nav
            aria-label="Footer"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px] text-slate-600"
          >
            <button
              type="button"
              onClick={() => scrollToSection("presenters")}
              className="hover:text-slate-950 transition-colors"
            >
              Presenters
            </button>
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
              onClick={() => openPage("about")}
              className={`transition-colors ${
                activePage === "about"
                  ? "text-teal-800 font-semibold"
                  : "hover:text-slate-950"
              }`}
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
              <h2 className="font-display text-lg font-bold text-slate-950">
                {legalModal === "privacy" ? "Privacy Policy Summary" : "Terms of Service Summary"}
              </h2>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Close dialog"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 text-[15px] text-slate-600 leading-[1.6] max-h-[70vh] overflow-y-auto">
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
            <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="min-h-[42px] px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Private Admin Sign-In Dialog (opened only via /admin, ?admin=1, or #admin) */}
      {adminModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Admin Sign In"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-teal-700" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold text-slate-950">
                  Admin Access
                </h2>
              </div>
              <button
                type="button"
                onClick={closeAdminModal}
                aria-label="Close admin dialog"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-[15px] text-slate-700">
              {signInError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-900 leading-relaxed"
                >
                  {signInError}
                </div>
              )}

              {!user ? (
                <>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Sign in with the verified administrator Google account to
                    manage API keys, presenters, and site settings.
                  </p>
                  <button
                    type="button"
                    disabled={!authReady || isSigningIn}
                    onClick={() => void handleSignInClick()}
                    className="w-full min-h-[46px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {isSigningIn ? "Signing in…" : "Sign in with Google"}
                    </span>
                  </button>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    On mobile, open this link in Chrome or Safari (not inside
                    WhatsApp) so Google sign-in popups are allowed.
                  </p>
                </>
              ) : isOwnerAdmin ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-teal-50 border border-teal-200 p-3.5 flex items-center gap-2.5 text-sm text-teal-950">
                    <UserIcon className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                    <span className="truncate font-medium">
                      Signed in as {user.email}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {onOpenSettings && (
                      <button
                        type="button"
                        onClick={() => {
                          closeAdminModal();
                          onOpenSettings();
                        }}
                        className="w-full min-h-[46px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                      >
                        <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                        <span>Open Admin Settings</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        closeAdminModal();
                        onStartConversation();
                      }}
                      className="w-full min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-semibold"
                    >
                      Open Live Studio
                    </button>
                    <button
                      type="button"
                      onClick={() => void onSignOut()}
                      className="w-full min-h-[42px] px-4 rounded-xl text-slate-600 hover:bg-slate-100 text-sm font-medium"
                    >
                      Sign out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-950 leading-relaxed">
                    Signed in as <strong className="break-all">{user.email}</strong>. This account does not have admin access.
                  </p>
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    className="w-full min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
