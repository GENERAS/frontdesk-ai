import React, { useState } from "react";
import {
  Brain,
  Check,
  Edit3,
  EyeOff,
  Languages,
  LogIn,
  LogOut,
  Plus,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import type { User } from "firebase/auth";
import type {
  ConversationSummaryItem,
  DatasetLanguageId,
  DatasetNoiseClass,
  KinyarwandaLanguageSample,
  LanguageCode,
  MemoryCategory,
  PersistentMemoryItem,
  RetentionDays,
  UserPrivacyProfile,
} from "../types";

interface MemoryPrivacyDrawerProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  profile: UserPrivacyProfile | null;
  memories: PersistentMemoryItem[];
  conversations: ConversationSummaryItem[];
  samples: KinyarwandaLanguageSample[];
  loading: boolean;
  error: string | null;
  onClearError: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdateProfile: (
    patch: Partial<{
      memoryEnabled: boolean;
      allowDatasetContribution: boolean;
      retentionDays: RetentionDays;
      preferredLanguage: LanguageCode;
      preferredRegion: string;
    }>
  ) => Promise<void>;
  onCreateMemory: (input: {
    category: MemoryCategory;
    title: string;
    content: string;
    source?: string;
    permittedForGreeting?: boolean;
    sensitive?: boolean;
  }) => Promise<void>;
  onEditMemory: (
    memoryId: string,
    patch: Partial<{
      category: MemoryCategory;
      title: string;
      content: string;
      permittedForGreeting: boolean;
      sensitive: boolean;
    }>
  ) => Promise<void>;
  onDeleteMemory: (id: string) => Promise<void>;
  onDeleteConversation: (id: string) => Promise<void>;
  onClearAllHistory: () => Promise<void>;
  onAddSample: (input: {
    transcript: string;
    languageId: DatasetLanguageId;
    regionNote?: string;
    noiseClass: DatasetNoiseClass;
    conversationContext?: string;
    intendedMeaning?: string;
    hasAudioConsent: boolean;
    consentConfirmed: boolean;
    humanEvalScore: number;
    humanEvalNote?: string;
  }) => Promise<unknown>;
  onDeleteSample: (id: string) => Promise<void>;
}

type TabKey = "memories" | "privacy" | "language";

const CATEGORY_LABELS: Record<MemoryCategory, string> = {
  summary: "Summary",
  preference: "Preference",
  project: "Project",
  decision: "Decision",
  open_question: "Open Question",
  task: "Active Task",
  support: "Support",
  history: "History",
};

export const MemoryPrivacyDrawer: React.FC<MemoryPrivacyDrawerProps> = ({
  open,
  onClose,
  user,
  profile,
  memories,
  conversations,
  samples,
  loading,
  error,
  onClearError,
  onSignIn,
  onSignOut,
  onUpdateProfile,
  onCreateMemory,
  onEditMemory,
  onDeleteMemory,
  onDeleteConversation,
  onClearAllHistory,
  onAddSample,
  onDeleteSample,
}) => {
  const [tab, setTab] = useState<TabKey>("memories");
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newCategory, setNewCategory] = useState<MemoryCategory>("project");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");

  // Language Lab form
  const [transcript, setTranscript] = useState("");
  const [languageId, setLanguageId] = useState<DatasetLanguageId>("rw-en");
  const [regionNote, setRegionNote] = useState("");
  const [noiseClass, setNoiseClass] = useState<DatasetNoiseClass>("clean");
  const [contextNote, setContextNote] = useState("");
  const [meaningNote, setMeaningNote] = useState("");
  const [hasAudioConsent, setHasAudioConsent] = useState(false);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [evalScore, setEvalScore] = useState(4);
  const [evalNote, setEvalNote] = useState("");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  if (!open) return null;

  const flash = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 2400);
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    await onCreateMemory({
      category: newCategory,
      title: newTitle.trim(),
      content: newContent.trim(),
      source: "user_note",
      permittedForGreeting: true,
      sensitive: false,
    });
    setNewTitle("");
    setNewContent("");
    flash("Memory saved.");
  };

  const handleSubmitSample = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transcript.trim() || !consentConfirmed) return;
    const res = await onAddSample({
      transcript: transcript.trim(),
      languageId,
      regionNote: regionNote.trim(),
      noiseClass,
      conversationContext: contextNote.trim(),
      intendedMeaning: meaningNote.trim(),
      hasAudioConsent,
      consentConfirmed,
      humanEvalScore: evalScore,
      humanEvalNote: evalNote.trim(),
    });
    if (res) {
      setTranscript("");
      setContextNote("");
      setMeaningNote("");
      setEvalNote("");
      setConsentConfirmed(false);
      flash("Consented Kinyarwanda sample added.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Memory, Privacy & Kinyarwanda Language Lab"
    >
      <div className="w-full max-w-md h-full bg-slate-950 border-l border-white/12 text-slate-100 flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-teal-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">
              Memory &amp; Privacy
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close memory panel"
            className="p-1.5 rounded-full hover:bg-white/10 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Account Banner */}
        <div className="px-4 py-3 bg-slate-900/80 border-b border-white/10">
          {user ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {user.displayName || "Signed in"}
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  Private account · {profile?.memoryEnabled ? "Memory ON" : "Memory OFF"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-slate-200 shrink-0"
              >
                <LogOut className="w-3 h-3" />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs text-slate-300 leading-relaxed">
                You are browsing as a guest. FrontDesk never claims to recognize
                visitors who are not signed in. Sign in with Google to save and
                restore your private conversations securely.
              </p>
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="w-full min-h-[38px] rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign in with Google</span>
              </button>
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 border-b border-white/10 text-xs font-semibold">
          {(
            [
              { id: "memories", label: "Memories", icon: Brain },
              { id: "privacy", label: "Privacy", icon: Shield },
              { id: "language", label: "Language Lab", icon: Languages },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`py-2.5 inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                  active
                    ? "border-teal-400 text-teal-300 bg-teal-500/5"
                    : "border-transparent text-slate-400 hover:text-white"
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Alerts */}
        {error && (
          <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-rose-950/70 border border-rose-500/40 text-xs text-rose-100 flex items-start justify-between gap-2">
            <span>{error}</span>
            <button type="button" onClick={onClearError} className="text-rose-200">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {savedNotice && (
          <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-teal-950/70 border border-teal-500/40 text-xs text-teal-100 flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5" />
            <span>{savedNotice}</span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {!user ? (
            <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 text-xs text-slate-300 space-y-2 leading-relaxed">
              <p className="font-semibold text-white">Privacy Guarantee</p>
              <ul className="list-disc pl-4 space-y-1 text-slate-300">
                <li>Your memories belong strictly to your verified account.</li>
                <li>Voice similarity is never used to identify who you are.</li>
                <li>Private conversations are never used for model training unless you explicitly opt in.</li>
                <li>Delete any individual memory or your entire history anytime.</li>
              </ul>
            </div>
          ) : tab === "memories" ? (
            <>
              {/* Add Memory */}
              <form
                onSubmit={(e) => void handleAddMemory(e)}
                className="rounded-xl border border-white/10 bg-slate-900/60 p-3 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-300">
                    Save a personal note or project
                  </span>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as MemoryCategory)}
                    className="bg-slate-950 border border-white/15 rounded-lg px-2 py-1 text-[11px] text-white"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  maxLength={160}
                  placeholder="Title (e.g. Online shop in Kigali)"
                  className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-2 text-xs text-white placeholder:text-slate-500"
                />
                <textarea
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  maxLength={1200}
                  rows={2}
                  placeholder="Details FrontDesk should remember next time..."
                  className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-2 text-xs text-white placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  className="w-full min-h-[34px] rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save memory</span>
                </button>
              </form>

              {/* Saved Memories List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-white">
                    Saved memories ({memories.length})
                  </h3>
                  {(memories.length > 0 || conversations.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        void onClearAllHistory().then(() => flash("All history deleted."));
                      }}
                      className="text-[11px] text-rose-300 hover:text-rose-200 font-semibold"
                    >
                      Delete all history
                    </button>
                  )}
                </div>

                {loading && (
                  <p className="text-xs text-slate-400">Loading your memories…</p>
                )}

                {!loading && memories.length === 0 && (
                  <p className="text-xs text-slate-400 rounded-xl border border-white/10 p-3">
                    No saved memories yet.
                  </p>
                )}

                {memories.map((mem) => (
                  <div
                    key={mem.id}
                    className="rounded-xl border border-white/10 bg-slate-900/70 p-3 space-y-2"
                  >
                    {editingId === mem.id ? (
                      <div className="space-y-2">
                        <input
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          maxLength={160}
                          className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                        />
                        <textarea
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          maxLength={1200}
                          rows={3}
                          className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              void onEditMemory(mem.id, {
                                title: editTitle.trim(),
                                content: editContent.trim(),
                              }).then(() => {
                                setEditingId(null);
                                flash("Memory updated.");
                              });
                            }}
                            className="px-3 py-1 rounded-lg bg-teal-600 text-white text-[11px] font-semibold"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-3 py-1 rounded-lg bg-white/10 text-slate-200 text-[11px]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-teal-300">
                              {CATEGORY_LABELS[mem.category]}
                            </span>
                            <h4 className="text-xs font-semibold text-white">
                              {mem.title}
                            </h4>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(mem.id);
                                setEditTitle(mem.title);
                                setEditContent(mem.content);
                              }}
                              aria-label="Edit memory"
                              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteMemory(mem.id)}
                              aria-label="Delete memory"
                              className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-300"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          {mem.content}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px]">
                          <button
                            type="button"
                            onClick={() =>
                              void onEditMemory(mem.id, {
                                sensitive: !mem.sensitive,
                              })
                            }
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${
                              mem.sensitive
                                ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                                : "border-white/15 text-slate-400"
                            }`}
                          >
                            <EyeOff className="w-3 h-3" />
                            <span>
                              {mem.sensitive ? "Sensitive (hidden from greetings)" : "Mark sensitive"}
                            </span>
                          </button>
                          {!mem.sensitive && (
                            <button
                              type="button"
                              onClick={() =>
                                void onEditMemory(mem.id, {
                                  permittedForGreeting: !mem.permittedForGreeting,
                                })
                              }
                              className={`px-2 py-0.5 rounded-full border ${
                                mem.permittedForGreeting
                                  ? "border-teal-400/50 bg-teal-500/15 text-teal-200"
                                  : "border-white/15 text-slate-400"
                              }`}
                            >
                              {mem.permittedForGreeting
                                ? "Greeting context ON"
                                : "Greeting context OFF"}
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>

              {/* Recent Conversations */}
              <div className="space-y-2 pt-2">
                <h3 className="text-xs font-semibold text-white">
                  Recent conversation summaries ({conversations.length})
                </h3>
                {conversations.length === 0 ? (
                  <p className="text-xs text-slate-400 rounded-xl border border-white/10 p-3">
                    Completed conversations will appear here when Memory is ON.
                  </p>
                ) : (
                  conversations.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-white/10 bg-slate-900/60 p-3 space-y-1"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-white">{c.title}</p>
                        <button
                          type="button"
                          onClick={() => void onDeleteConversation(c.id)}
                          aria-label="Delete conversation summary"
                          className="p-1 rounded hover:bg-rose-500/20 text-rose-300"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-300">{c.summary}</p>
                      {c.unfinishedTask && (
                        <p className="text-[11px] text-teal-300">
                          Next step: {c.unfinishedTask}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </>
          ) : tab === "privacy" ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-white">
                    Persistent memory
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Remember projects, tasks, and summaries across sessions.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(profile?.memoryEnabled)}
                  onChange={(e) =>
                    void onUpdateProfile({ memoryEnabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-teal-500"
                />
              </div>

              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3.5 space-y-2">
                <label className="text-xs font-semibold text-white block">
                  Memory retention rule
                </label>
                <select
                  value={profile?.retentionDays ?? 90}
                  onChange={(e) =>
                    void onUpdateProfile({
                      retentionDays: Number(e.target.value) as RetentionDays,
                    })
                  }
                  className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-2 text-xs text-white"
                >
                  <option value={30}>Keep for 30 days</option>
                  <option value={90}>Keep for 90 days</option>
                  <option value={365}>Keep for 1 year</option>
                  <option value={0}>Keep until I delete it</option>
                </select>
              </div>

              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3.5 space-y-2">
                <label className="text-xs font-semibold text-white block">
                  Voluntary dialect / region preference
                </label>
                <input
                  defaultValue={profile?.preferredRegion ?? ""}
                  onBlur={(e) =>
                    void onUpdateProfile({ preferredRegion: e.target.value })
                  }
                  maxLength={80}
                  placeholder="Optional (e.g. Kigali, Musanze, Huye, Rubavu)"
                  className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-2 text-xs text-white placeholder:text-slate-500"
                />
              </div>

              <div className="rounded-xl border border-teal-500/30 bg-teal-950/25 p-3.5 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-teal-200">
                    Kinyarwanda improvement consent (opt-in)
                  </p>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    OFF by default. When enabled, you may voluntarily submit
                    labeled Kinyarwanda phrases in the Language Lab to improve
                    speech understanding. Private conversations are never used
                    automatically.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(profile?.allowDatasetContribution)}
                  onChange={(e) =>
                    void onUpdateProfile({
                      allowDatasetContribution: e.target.checked,
                    })
                  }
                  className="w-4 h-4 mt-1 accent-teal-500 shrink-0"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {!profile?.allowDatasetContribution ? (
                <div className="rounded-xl border border-amber-400/30 bg-amber-950/25 p-3.5 space-y-2 text-xs text-amber-100">
                  <p className="font-semibold">Consent required</p>
                  <p className="text-[11px] leading-relaxed">
                    To protect privacy, contributing examples to the Kinyarwanda
                    dataset is disabled until you explicitly enable consent in
                    the <strong>Privacy</strong> tab.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab("privacy")}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-[11px] font-semibold"
                  >
                    Open Privacy settings
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleSubmitSample(e)}
                  className="rounded-xl border border-white/10 bg-slate-900/70 p-3.5 space-y-2.5"
                >
                  <p className="text-xs font-semibold text-white">
                    Submit a consented Kinyarwanda example
                  </p>
                  <textarea
                    value={transcript}
                    onChange={(e) => setTranscript(e.target.value)}
                    maxLength={1000}
                    rows={2}
                    placeholder="Accurate spoken transcript (including English/French code-switching if natural)..."
                    className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-2 text-xs text-white placeholder:text-slate-500"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={languageId}
                      onChange={(e) =>
                        setLanguageId(e.target.value as DatasetLanguageId)
                      }
                      className="rounded-lg bg-slate-950 border border-white/15 px-2 py-1.5 text-xs text-white"
                    >
                      <option value="rw">Kinyarwanda (rw)</option>
                      <option value="rw-en">Rw + English code-switch</option>
                      <option value="rw-fr">Rw + French code-switch</option>
                      <option value="en">English (en)</option>
                      <option value="fr">French (fr)</option>
                    </select>
                    <select
                      value={noiseClass}
                      onChange={(e) =>
                        setNoiseClass(e.target.value as DatasetNoiseClass)
                      }
                      className="rounded-lg bg-slate-950 border border-white/15 px-2 py-1.5 text-xs text-white"
                    >
                      <option value="clean">Noise: Clean</option>
                      <option value="indoor">Noise: Indoor</option>
                      <option value="street">Noise: Street</option>
                      <option value="wind">Noise: Wind</option>
                      <option value="crosstalk">Noise: Crosstalk</option>
                    </select>
                  </div>
                  <input
                    value={regionNote}
                    onChange={(e) => setRegionNote(e.target.value)}
                    maxLength={80}
                    placeholder="Optional region / pronunciation note"
                    className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500"
                  />
                  <input
                    value={contextNote}
                    onChange={(e) => setContextNote(e.target.value)}
                    maxLength={400}
                    placeholder="Conversation context (e.g. asking for a job, invoice)"
                    className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500"
                  />
                  <input
                    value={meaningNote}
                    onChange={(e) => setMeaningNote(e.target.value)}
                    maxLength={400}
                    placeholder="Intended meaning (idiom / shortcut explanation)"
                    className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500"
                  />
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                    <label>Native quality score (1–5)</label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={evalScore}
                      onChange={(e) => setEvalScore(Number(e.target.value))}
                      className="w-16 rounded-lg bg-slate-950 border border-white/15 px-2 py-1 text-xs text-white text-center"
                    />
                  </div>
                  <input
                    value={evalNote}
                    onChange={(e) => setEvalNote(e.target.value)}
                    maxLength={300}
                    placeholder="Evaluation note (ASR / understanding / TTS feedback)"
                    className="w-full rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500"
                  />
                  <label className="flex items-start gap-2 text-[11px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={hasAudioConsent}
                      onChange={(e) => setHasAudioConsent(e.target.checked)}
                      className="mt-0.5 accent-teal-500"
                    />
                    <span>I also consent to optional audio evaluation for this sample.</span>
                  </label>
                  <label className="flex items-start gap-2 text-[11px] text-teal-200 font-medium">
                    <input
                      type="checkbox"
                      checked={consentConfirmed}
                      onChange={(e) => setConsentConfirmed(e.target.checked)}
                      className="mt-0.5 accent-teal-500"
                    />
                    <span>
                      I give informed consent to store this anonymized example with
                      speaker-independent train/val/test separation.
                    </span>
                  </label>
                  <button
                    type="submit"
                    disabled={!consentConfirmed || !transcript.trim()}
                    className="w-full min-h-[36px] rounded-lg bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-white text-xs font-semibold"
                  >
                    Submit consented sample
                  </button>
                </form>
              )}

              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-white">
                  Your submitted samples ({samples.length})
                </h3>
                {samples.length === 0 ? (
                  <p className="text-xs text-slate-400 rounded-xl border border-white/10 p-3">
                    No consented samples submitted yet.
                  </p>
                ) : (
                  samples.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl border border-white/10 bg-slate-900/60 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="font-mono text-teal-300">
                          {s.speakerSampleId} · {s.datasetSplit} · {s.languageId}
                        </span>
                        <button
                          type="button"
                          onClick={() => void onDeleteSample(s.id)}
                          aria-label="Delete sample"
                          className="p-1 rounded hover:bg-rose-500/20 text-rose-300"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-white">{s.transcript}</p>
                      {s.intendedMeaning && (
                        <p className="text-[11px] text-slate-300">
                          Meaning: {s.intendedMeaning}
                        </p>
                      )}
                      <p className="text-[10px] text-slate-400">
                        Noise: {s.noiseClass} · Eval: {s.humanEvalScore}/5
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
