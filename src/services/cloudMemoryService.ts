import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../lib/firebase";
import type {
  ConversationSummaryItem,
  DatasetLanguageId,
  DatasetNoiseClass,
  DatasetSplit,
  KinyarwandaLanguageSample,
  LanguageCode,
  MemoryCategory,
  PersistentMemoryItem,
  RetentionDays,
  ReturningUserContext,
  UserPrivacyProfile,
} from "../types";

const MAX_DISPLAY_NAME = 120;
const MAX_REGION = 80;
const MAX_TITLE = 160;
const MAX_CONV_TITLE = 180;
const MAX_CONTENT = 1200;
const MAX_SUMMARY = 1500;
const MAX_SOURCE = 120;
const MAX_TASK = 300;
const MAX_QUESTION = 300;
const MAX_TRANSCRIPT = 1000;
const MAX_CONTEXT = 400;
const MAX_MEANING = 400;
const MAX_EVAL_NOTE = 300;

function clip(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === "number") return val;
  return Date.now();
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, "_").slice(0, 96);
}

/**
 * Deterministic speaker-independent sample identifier & split assignment.
 * Separates train/val/test by anonymized speaker hash so the same speaker never leaks across splits.
 */
export function buildSpeakerAssignment(uid: string): {
  speakerSampleId: string;
  datasetSplit: DatasetSplit;
} {
  let hash = 2166136261;
  const input = `frontdesk_rw_spk_${uid}`;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const unsigned = hash >>> 0;
  const hex = unsigned.toString(16).padStart(8, "0");
  const bucket = unsigned % 10;
  const datasetSplit: DatasetSplit =
    bucket < 7 ? "train" : bucket < 8 ? "val" : "test";
  return {
    speakerSampleId: `spk_${hex}`,
    datasetSplit,
  };
}

export function isExpired(updatedAtMs: number, retentionDays: RetentionDays): boolean {
  if (!retentionDays || retentionDays <= 0) return false;
  const maxAgeMs = retentionDays * 24 * 60 * 60 * 1000;
  return Date.now() - updatedAtMs > maxAgeMs;
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  language: LanguageCode
): Promise<UserPrivacyProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, "users", uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid,
        displayName: String(data.displayName ?? displayName ?? "").slice(0, MAX_DISPLAY_NAME),
        memoryEnabled: Boolean(data.memoryEnabled),
        allowDatasetContribution: Boolean(data.allowDatasetContribution),
        retentionDays: (
          data.retentionDays === 0 ||
          data.retentionDays === 30 ||
          data.retentionDays === 90 ||
          data.retentionDays === 365
            ? data.retentionDays
            : 90
        ) as RetentionDays,
        preferredLanguage: (
          data.preferredLanguage === "rw" ||
          data.preferredLanguage === "en" ||
          data.preferredLanguage === "fr"
            ? data.preferredLanguage
            : language
        ) as LanguageCode,
        preferredRegion: String(data.preferredRegion ?? "").slice(0, MAX_REGION),
        createdAt: toMs(data.createdAt),
        updatedAt: toMs(data.updatedAt),
      };
    }

    const safeName = clip(displayName || "FrontDesk User", MAX_DISPLAY_NAME);
    await setDoc(ref, {
      uid,
      displayName: safeName,
      memoryEnabled: true,
      allowDatasetContribution: false,
      retentionDays: 90,
      preferredLanguage: language,
      preferredRegion: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid,
      displayName: safeName,
      memoryEnabled: true,
      allowDatasetContribution: false,
      retentionDays: 90,
      preferredLanguage: language,
      preferredRegion: "",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserPrivacyProfile(
  uid: string,
  patch: Partial<{
    displayName: string;
    memoryEnabled: boolean;
    allowDatasetContribution: boolean;
    retentionDays: RetentionDays;
    preferredLanguage: LanguageCode;
    preferredRegion: string;
  }>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.displayName !== undefined) {
      payload.displayName = clip(patch.displayName, MAX_DISPLAY_NAME);
    }
    if (patch.memoryEnabled !== undefined) {
      payload.memoryEnabled = Boolean(patch.memoryEnabled);
    }
    if (patch.allowDatasetContribution !== undefined) {
      payload.allowDatasetContribution = Boolean(patch.allowDatasetContribution);
    }
    if (patch.retentionDays !== undefined) {
      payload.retentionDays = patch.retentionDays;
    }
    if (patch.preferredLanguage !== undefined) {
      payload.preferredLanguage = patch.preferredLanguage;
    }
    if (patch.preferredRegion !== undefined) {
      payload.preferredRegion = clip(patch.preferredRegion, MAX_REGION);
    }
    await updateDoc(doc(db, "users", uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listUserMemories(
  uid: string
): Promise<PersistentMemoryItem[]> {
  const path = `users/${uid}/memories`;
  try {
    const q = query(
      collection(db, "users", uid, "memories"),
      where("ownerId", "==", uid),
      orderBy("updatedAt", "desc"),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        category: (data.category ?? "history") as MemoryCategory,
        title: String(data.title ?? ""),
        content: String(data.content ?? ""),
        source: String(data.source ?? "conversation"),
        language: (data.language ?? "rw") as LanguageCode,
        permittedForGreeting: Boolean(data.permittedForGreeting),
        sensitive: Boolean(data.sensitive),
        retentionDays: (data.retentionDays ?? 90) as RetentionDays,
        createdAt: toMs(data.createdAt),
        updatedAt: toMs(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addUserMemory(
  uid: string,
  input: {
    category: MemoryCategory;
    title: string;
    content: string;
    source?: string;
    language: LanguageCode;
    permittedForGreeting?: boolean;
    sensitive?: boolean;
    retentionDays?: RetentionDays;
  }
): Promise<PersistentMemoryItem> {
  const id = makeDocId("mem");
  const path = `users/${uid}/memories/${id}`;
  const title = clip(input.title, MAX_TITLE);
  const content = clip(input.content, MAX_CONTENT);
  if (!title || !content) {
    throw new Error("Memory title and details are required.");
  }
  const source = clip(input.source || "user_note", MAX_SOURCE);
  const permittedForGreeting = input.sensitive
    ? false
    : Boolean(input.permittedForGreeting ?? true);
  const sensitive = Boolean(input.sensitive ?? false);
  const retentionDays = input.retentionDays ?? 90;
  try {
    await setDoc(doc(db, "users", uid, "memories", id), {
      ownerId: uid,
      category: input.category,
      title,
      content,
      source,
      language: input.language,
      permittedForGreeting,
      sensitive,
      retentionDays,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      id,
      ownerId: uid,
      category: input.category,
      title,
      content,
      source,
      language: input.language,
      permittedForGreeting,
      sensitive,
      retentionDays,
      createdAt: now,
      updatedAt: now,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateUserMemory(
  uid: string,
  memoryId: string,
  patch: Partial<{
    category: MemoryCategory;
    title: string;
    content: string;
    source: string;
    language: LanguageCode;
    permittedForGreeting: boolean;
    sensitive: boolean;
    retentionDays: RetentionDays;
  }>
): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.category !== undefined) payload.category = patch.category;
    if (patch.title !== undefined) payload.title = clip(patch.title, MAX_TITLE);
    if (patch.content !== undefined) payload.content = clip(patch.content, MAX_CONTENT);
    if (patch.source !== undefined) payload.source = clip(patch.source, MAX_SOURCE);
    if (patch.language !== undefined) payload.language = patch.language;
    if (patch.sensitive !== undefined) {
      payload.sensitive = Boolean(patch.sensitive);
      if (patch.sensitive) payload.permittedForGreeting = false;
    }
    if (patch.permittedForGreeting !== undefined && !patch.sensitive) {
      payload.permittedForGreeting = Boolean(patch.permittedForGreeting);
    }
    if (patch.retentionDays !== undefined) payload.retentionDays = patch.retentionDays;
    await updateDoc(doc(db, "users", uid, "memories", memoryId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteUserMemory(uid: string, memoryId: string): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "memories", memoryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function listUserConversations(
  uid: string
): Promise<ConversationSummaryItem[]> {
  const path = `users/${uid}/conversations`;
  try {
    const q = query(
      collection(db, "users", uid, "conversations"),
      where("ownerId", "==", uid),
      orderBy("updatedAt", "desc"),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        title: String(data.title ?? ""),
        summary: String(data.summary ?? ""),
        language: (data.language ?? "rw") as LanguageCode,
        topics: Array.isArray(data.topics) ? data.topics.map(String).slice(0, 8) : [],
        unfinishedTask: String(data.unfinishedTask ?? ""),
        openQuestion: String(data.openQuestion ?? ""),
        messageCount: Number(data.messageCount ?? 0),
        createdAt: toMs(data.createdAt),
        updatedAt: toMs(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveConversationSummary(
  uid: string,
  input: {
    title: string;
    summary: string;
    language: LanguageCode;
    topics: string[];
    unfinishedTask?: string;
    openQuestion?: string;
    messageCount: number;
  }
): Promise<ConversationSummaryItem> {
  const id = makeDocId("conv");
  const path = `users/${uid}/conversations/${id}`;
  const title = clip(input.title || "Conversation", MAX_CONV_TITLE);
  const summary = clip(input.summary || "Session summary", MAX_SUMMARY);
  const topics = input.topics
    .map((t) => clip(t, 60))
    .filter(Boolean)
    .slice(0, 8);
  const unfinishedTask = clip(input.unfinishedTask || "", MAX_TASK);
  const openQuestion = clip(input.openQuestion || "", MAX_QUESTION);
  const messageCount = Math.max(0, Math.min(5000, Math.round(input.messageCount)));

  try {
    await setDoc(doc(db, "users", uid, "conversations", id), {
      ownerId: uid,
      title,
      summary,
      language: input.language,
      topics,
      unfinishedTask,
      openQuestion,
      messageCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      id,
      ownerId: uid,
      title,
      summary,
      language: input.language,
      topics,
      unfinishedTask,
      openQuestion,
      messageCount,
      createdAt: now,
      updatedAt: now,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteUserConversation(
  uid: string,
  conversationId: string
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "conversations", conversationId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function deleteAllUserHistory(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    const [memSnap, convSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, "users", uid, "memories"),
          where("ownerId", "==", uid),
          limit(100)
        )
      ),
      getDocs(
        query(
          collection(db, "users", uid, "conversations"),
          where("ownerId", "==", uid),
          limit(100)
        )
      ),
    ]);
    const batch = writeBatch(db);
    for (const d of memSnap.docs) batch.delete(d.ref);
    for (const d of convSnap.docs) batch.delete(d.ref);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function listUserKinyarwandaSamples(
  uid: string
): Promise<KinyarwandaLanguageSample[]> {
  const path = "kinyarwandaSamples";
  try {
    const q = query(
      collection(db, "kinyarwandaSamples"),
      where("contributorUid", "==", uid),
      orderBy("createdAt", "desc"),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        contributorUid: String(data.contributorUid ?? uid),
        speakerSampleId: String(data.speakerSampleId ?? ""),
        datasetSplit: (data.datasetSplit ?? "train") as DatasetSplit,
        transcript: String(data.transcript ?? ""),
        languageId: (data.languageId ?? "rw") as DatasetLanguageId,
        regionNote: String(data.regionNote ?? ""),
        noiseClass: (data.noiseClass ?? "clean") as DatasetNoiseClass,
        conversationContext: String(data.conversationContext ?? ""),
        intendedMeaning: String(data.intendedMeaning ?? ""),
        hasAudioConsent: Boolean(data.hasAudioConsent),
        consentConfirmed: Boolean(data.consentConfirmed),
        humanEvalScore: Number(data.humanEvalScore ?? 0),
        humanEvalNote: String(data.humanEvalNote ?? ""),
        createdAt: toMs(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function submitKinyarwandaSample(
  uid: string,
  input: {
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
  }
): Promise<KinyarwandaLanguageSample> {
  if (!input.consentConfirmed) {
    throw new Error("Informed consent is required before submitting a language sample.");
  }
  const id = makeDocId("kws");
  const path = `kinyarwandaSamples/${id}`;
  const { speakerSampleId, datasetSplit } = buildSpeakerAssignment(uid);
  const transcript = clip(input.transcript, MAX_TRANSCRIPT);
  if (!transcript) {
    throw new Error("Transcript text is required.");
  }
  const regionNote = clip(input.regionNote || "", MAX_REGION);
  const conversationContext = clip(input.conversationContext || "", MAX_CONTEXT);
  const intendedMeaning = clip(input.intendedMeaning || "", MAX_MEANING);
  const humanEvalScore = Math.max(0, Math.min(5, Math.round(input.humanEvalScore)));
  const humanEvalNote = clip(input.humanEvalNote || "", MAX_EVAL_NOTE);

  try {
    await setDoc(doc(db, "kinyarwandaSamples", id), {
      contributorUid: uid,
      speakerSampleId,
      datasetSplit,
      transcript,
      languageId: input.languageId,
      regionNote,
      noiseClass: input.noiseClass,
      conversationContext,
      intendedMeaning,
      hasAudioConsent: Boolean(input.hasAudioConsent),
      consentConfirmed: true,
      humanEvalScore,
      humanEvalNote,
      createdAt: serverTimestamp(),
    });
    return {
      id,
      contributorUid: uid,
      speakerSampleId,
      datasetSplit,
      transcript,
      languageId: input.languageId,
      regionNote,
      noiseClass: input.noiseClass,
      conversationContext,
      intendedMeaning,
      hasAudioConsent: Boolean(input.hasAudioConsent),
      consentConfirmed: true,
      humanEvalScore,
      humanEvalNote,
      createdAt: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteKinyarwandaSample(sampleId: string): Promise<void> {
  const path = `kinyarwandaSamples/${sampleId}`;
  try {
    await deleteDoc(doc(db, "kinyarwandaSamples", sampleId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Builds the privacy-filtered context sent to the live assistant ONLY for authenticated users
 * with persistent memory enabled. Sensitive memories are excluded from unprompted greetings.
 */
export function buildReturningUserContext(
  profile: UserPrivacyProfile | null,
  memories: PersistentMemoryItem[],
  conversations: ConversationSummaryItem[]
): ReturningUserContext | undefined {
  if (!profile || !profile.memoryEnabled) return undefined;
  const activeMemories = memories
    .filter((m) => m.permittedForGreeting && !m.sensitive && !isExpired(m.updatedAt, m.retentionDays))
    .slice(0, 6)
    .map((m) => ({
      category: m.category,
      title: m.title,
      content: m.content,
    }));
  const activeConversations = conversations
    .filter((c) => !isExpired(c.updatedAt, profile.retentionDays))
    .slice(0, 3)
    .map((c) => ({
      title: c.title,
      summary: c.summary,
      unfinishedTask: c.unfinishedTask,
      openQuestion: c.openQuestion,
    }));

  return {
    isAuthenticated: true,
    displayName: profile.displayName || undefined,
    memories: activeMemories,
    recentConversations: activeConversations,
  };
}
