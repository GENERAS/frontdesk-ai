import { useCallback, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { auth, googleProvider } from "../lib/firebase";
import {
  addUserMemory,
  buildReturningUserContext,
  deleteAllUserHistory,
  deleteKinyarwandaSample,
  deleteUserConversation,
  deleteUserMemory,
  ensureUserProfile,
  listUserConversations,
  listUserKinyarwandaSamples,
  listUserMemories,
  saveConversationSummary,
  submitKinyarwandaSample,
  updateUserMemory,
  updateUserPrivacyProfile,
} from "../services/cloudMemoryService";
import type {
  ConversationSummaryItem,
  DatasetLanguageId,
  DatasetNoiseClass,
  KinyarwandaLanguageSample,
  LanguageCode,
  MemoryCategory,
  PersistentMemoryItem,
  RetentionDays,
  ReturningUserContext,
  UserPrivacyProfile,
} from "../types";

export function useUserMemory(language: LanguageCode) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserPrivacyProfile | null>(null);
  const [memories, setMemories] = useState<PersistentMemoryItem[]>([]);
  const [conversations, setConversations] = useState<ConversationSummaryItem[]>([]);
  const [samples, setSamples] = useState<KinyarwandaLanguageSample[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(
    async (activeUser: User) => {
      setLoading(true);
      setError(null);
      try {
        const userProfile = await ensureUserProfile(
          activeUser.uid,
          activeUser.displayName || "FrontDesk User",
          language
        );
        const [memList, convList, sampleList] = await Promise.all([
          listUserMemories(activeUser.uid),
          listUserConversations(activeUser.uid),
          listUserKinyarwandaSamples(activeUser.uid),
        ]);
        setProfile(userProfile);
        setMemories(memList);
        setConversations(convList);
        setSamples(sampleList);
      } catch (err) {
        setError(
          err instanceof Error
            ? "Could not load your saved memories. Please check your connection."
            : String(err)
        );
      } finally {
        setLoading(false);
      }
    },
    [language]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser && nextUser.emailVerified) {
        void loadAll(nextUser);
      } else {
        setProfile(null);
        setMemories([]);
        setConversations([]);
        setSamples([]);
      }
    });
    return unsub;
  }, [loadAll]);

  const signIn = useCallback(async () => {
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        typeof (err as { code?: unknown }).code === "string"
          ? (err as { code: string }).code
          : "";
      const host =
        typeof window !== "undefined" ? window.location.hostname : "this domain";

      if (
        code === "auth/popup-closed-by-user" ||
        code === "auth/cancelled-popup-request"
      ) {
        setError(null);
        return;
      }
      if (code === "auth/unauthorized-domain") {
        setError(
          `This domain (${host}) is not authorized in Firebase Authentication. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`
        );
        return;
      }
      if (code === "auth/popup-blocked") {
        setError(
          "Your browser blocked the Google sign-in popup. Allow popups for this site and try again (or open the link in Chrome/Safari)."
        );
        return;
      }
      if (code === "auth/operation-not-supported-in-this-environment") {
        setError(
          "Google sign-in is not supported in this in-app browser. Open this link in Chrome or Safari and try again."
        );
        return;
      }
      if (code === "auth/network-request-failed") {
        setError(
          "Network error while contacting Google Sign-In. Check your internet connection and try again."
        );
        return;
      }
      if (code === "auth/user-disabled") {
        setError("This account has been disabled.");
        return;
      }
      setError(
        code
          ? `Sign-in could not complete (${code}). Please try again.`
          : "Sign-in could not complete. Please allow popups and try again."
      );
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setError(null);
    await signOut(auth);
  }, []);

  const updateProfile = useCallback(
    async (
      patch: Partial<{
        memoryEnabled: boolean;
        allowDatasetContribution: boolean;
        retentionDays: RetentionDays;
        preferredLanguage: LanguageCode;
        preferredRegion: string;
      }>
    ) => {
      if (!user) return;
      setError(null);
      try {
        await updateUserPrivacyProfile(user.uid, patch);
        setProfile((prev) => (prev ? { ...prev, ...patch, updatedAt: Date.now() } : prev));
      } catch {
        setError("Could not update privacy settings right now.");
      }
    },
    [user]
  );

  const createMemory = useCallback(
    async (input: {
      category: MemoryCategory;
      title: string;
      content: string;
      source?: string;
      permittedForGreeting?: boolean;
      sensitive?: boolean;
    }) => {
      if (!user) return;
      setError(null);
      try {
        const created = await addUserMemory(user.uid, {
          ...input,
          language,
          retentionDays: profile?.retentionDays ?? 90,
        });
        setMemories((prev) => [created, ...prev]);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save memory.");
      }
    },
    [language, profile?.retentionDays, user]
  );

  const editMemory = useCallback(
    async (
      memoryId: string,
      patch: Partial<{
        category: MemoryCategory;
        title: string;
        content: string;
        permittedForGreeting: boolean;
        sensitive: boolean;
      }>
    ) => {
      if (!user) return;
      setError(null);
      try {
        await updateUserMemory(user.uid, memoryId, patch);
        setMemories((prev) =>
          prev.map((m) =>
            m.id === memoryId
              ? {
                  ...m,
                  ...patch,
                  permittedForGreeting: patch.sensitive
                    ? false
                    : patch.permittedForGreeting ?? m.permittedForGreeting,
                  updatedAt: Date.now(),
                }
              : m
          )
        );
      } catch {
        setError("Could not update memory.");
      }
    },
    [user]
  );

  const removeMemory = useCallback(
    async (memoryId: string) => {
      if (!user) return;
      setError(null);
      try {
        await deleteUserMemory(user.uid, memoryId);
        setMemories((prev) => prev.filter((m) => m.id !== memoryId));
      } catch {
        setError("Could not delete memory.");
      }
    },
    [user]
  );

  const saveSession = useCallback(
    async (input: {
      title: string;
      summary: string;
      topics: string[];
      unfinishedTask?: string;
      openQuestion?: string;
      messageCount: number;
    }) => {
      if (!user || !profile?.memoryEnabled) return;
      try {
        const created = await saveConversationSummary(user.uid, {
          ...input,
          language,
        });
        setConversations((prev) => [created, ...prev].slice(0, 25));
      } catch {
        // non-fatal background save
      }
    },
    [language, profile?.memoryEnabled, user]
  );

  const removeConversation = useCallback(
    async (conversationId: string) => {
      if (!user) return;
      setError(null);
      try {
        await deleteUserConversation(user.uid, conversationId);
        setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      } catch {
        setError("Could not delete conversation summary.");
      }
    },
    [user]
  );

  const clearAllHistory = useCallback(async () => {
    if (!user) return;
    setError(null);
    try {
      await deleteAllUserHistory(user.uid);
      setMemories([]);
      setConversations([]);
    } catch {
      setError("Could not clear all history right now.");
    }
  }, [user]);

  const addLanguageSample = useCallback(
    async (input: {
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
    }) => {
      if (!user) return;
      setError(null);
      try {
        const created = await submitKinyarwandaSample(user.uid, input);
        setSamples((prev) => [created, ...prev]);
        return created;
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Enable Kinyarwanda improvement consent in Privacy first."
        );
        return undefined;
      }
    },
    [user]
  );

  const removeLanguageSample = useCallback(
    async (sampleId: string) => {
      if (!user) return;
      setError(null);
      try {
        await deleteKinyarwandaSample(sampleId);
        setSamples((prev) => prev.filter((s) => s.id !== sampleId));
      } catch {
        setError("Could not remove sample.");
      }
    },
    [user]
  );

  const returningUserContext: ReturningUserContext | undefined =
    user && user.emailVerified
      ? buildReturningUserContext(profile, memories, conversations)
      : undefined;

  return {
    authReady,
    user,
    profile,
    memories,
    conversations,
    samples,
    loading,
    error,
    clearError: () => setError(null),
    signIn,
    signOutUser,
    updateProfile,
    createMemory,
    editMemory,
    removeMemory,
    saveSession,
    removeConversation,
    clearAllHistory,
    addLanguageSample,
    removeLanguageSample,
    returningUserContext,
  };
}
