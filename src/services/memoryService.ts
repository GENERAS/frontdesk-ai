import type {
  AccessibilityPrefs,
  CopilotState,
  ExplanationDepth,
  GeminiVoiceName,
  InteractionFormat,
  LanguageCode,
  MissionId,
  SavedTaskRecord,
} from "../types";

const A11Y_PREFS_KEY = "frontdesk_a11y_prefs_v1";
const SAVED_TASKS_KEY = "frontdesk_saved_tasks_v1";
const PRESENTER_PREFS_KEY = "frontdesk_presenter_prefs_v1";
const LANG_PREF_KEY = "frontdesk_lang_pref_v1";

export const DEFAULT_ACCESSIBILITY_PREFS: AccessibilityPrefs = {
  readAloud: false,
  liveCaptions: true,
  largeText: false,
  largeControls: false,
  highContrast: false,
  reducedMotion: false,
  simpleLanguage: false,
  slowSpeech: false,
  cameraDescriptions: true,
  proactivity: "helpful",
  depthLevel: 2,
  responseFormat: "auto",
};

const VALID_VOICES = new Set<GeminiVoiceName>([
  "Orus",
  "Charon",
  "Puck",
  "Kore",
  "Aoede",
  "Zephyr",
]);

/**
 * Layer 2 & 3 Memory Service (guest-first localStorage adapter).
 * Clean interface allows swapping to Firestore/cloud storage later without changing UI code.
 */
export function loadAccessibilityPrefs(): AccessibilityPrefs {
  try {
    const raw = window.localStorage.getItem(A11Y_PREFS_KEY);
    if (!raw) return DEFAULT_ACCESSIBILITY_PREFS;
    const parsed = JSON.parse(raw) as Partial<AccessibilityPrefs>;
    const proactivity =
      parsed.proactivity === "quiet" ||
      parsed.proactivity === "helpful" ||
      parsed.proactivity === "guided"
        ? parsed.proactivity
        : "helpful";
    const rawDepth = Number(parsed.depthLevel);
    const depthLevel: ExplanationDepth =
      rawDepth === 1 || rawDepth === 2 || rawDepth === 3 || rawDepth === 4 || rawDepth === 5
        ? rawDepth
        : 2;
    const validFormats = new Set<InteractionFormat>([
      "auto",
      "concise",
      "detailed",
      "lesson",
      "debate",
      "report",
      "discussion",
      "step_by_step",
      "research",
    ]);
    const responseFormat: InteractionFormat =
      parsed.responseFormat && validFormats.has(parsed.responseFormat)
        ? parsed.responseFormat
        : "auto";
    return {
      readAloud: Boolean(parsed.readAloud),
      liveCaptions:
        typeof parsed.liveCaptions === "boolean" ? parsed.liveCaptions : true,
      largeText: Boolean(parsed.largeText),
      largeControls: Boolean(parsed.largeControls),
      highContrast: Boolean(parsed.highContrast),
      reducedMotion: Boolean(parsed.reducedMotion),
      simpleLanguage: Boolean(parsed.simpleLanguage),
      slowSpeech: Boolean(parsed.slowSpeech),
      cameraDescriptions:
        typeof parsed.cameraDescriptions === "boolean"
          ? parsed.cameraDescriptions
          : true,
      proactivity,
      depthLevel,
      responseFormat,
    };
  } catch {
    return DEFAULT_ACCESSIBILITY_PREFS;
  }
}

export function saveAccessibilityPrefs(prefs: AccessibilityPrefs): void {
  try {
    window.localStorage.setItem(A11Y_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLanguagePref(): LanguageCode {
  try {
    const raw = window.localStorage.getItem(LANG_PREF_KEY);
    if (raw === "rw" || raw === "en" || raw === "fr") return raw;
  } catch {
    // ignore
  }
  return "rw";
}

export function saveLanguagePref(lang: LanguageCode): void {
  try {
    window.localStorage.setItem(LANG_PREF_KEY, lang);
  } catch {
    // ignore
  }
}

export function loadPresenterPrefs(
  fallbackFaceId: string,
  fallbackVoiceName: GeminiVoiceName
): { simliFaceId: string; voiceName: GeminiVoiceName } {
  try {
    const raw = window.localStorage.getItem(PRESENTER_PREFS_KEY);
    if (!raw) {
      return { simliFaceId: fallbackFaceId, voiceName: fallbackVoiceName };
    }
    const parsed = JSON.parse(raw) as {
      simliFaceId?: string;
      voiceName?: GeminiVoiceName;
    };
    return {
      simliFaceId:
        typeof parsed.simliFaceId === "string" && parsed.simliFaceId.trim()
          ? parsed.simliFaceId.trim()
          : fallbackFaceId,
      voiceName:
        parsed.voiceName && VALID_VOICES.has(parsed.voiceName)
          ? parsed.voiceName
          : fallbackVoiceName,
    };
  } catch {
    return { simliFaceId: fallbackFaceId, voiceName: fallbackVoiceName };
  }
}

export function savePresenterPrefs(
  simliFaceId: string,
  voiceName: GeminiVoiceName
): void {
  try {
    window.localStorage.setItem(
      PRESENTER_PREFS_KEY,
      JSON.stringify({ simliFaceId, voiceName })
    );
  } catch {
    // ignore
  }
}

export function loadSavedTasks(): SavedTaskRecord[] {
  try {
    const raw = window.localStorage.getItem(SAVED_TASKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedTaskRecord[]) : [];
  } catch {
    return [];
  }
}

function writeSavedTasks(tasks: SavedTaskRecord[]): void {
  try {
    window.localStorage.setItem(SAVED_TASKS_KEY, JSON.stringify(tasks));
  } catch {
    // ignore
  }
}

export function saveTaskFromCopilot(
  copilot: CopilotState,
  mission: MissionId
): SavedTaskRecord[] {
  const existing = loadSavedTasks();
  const now = Date.now();
  const allDone =
    copilot.steps.length > 0 && copilot.steps.every((s) => s.status === "done");
  const record: SavedTaskRecord = {
    id: `task-${now}`,
    title: copilot.taskTitle,
    mission,
    summary: copilot.screenSummary,
    steps: copilot.steps,
    savedAt: now,
    updatedAt: now,
    status: allDone ? "completed" : "in_progress",
  };
  const next = [record, ...existing.slice(0, 19)];
  writeSavedTasks(next);
  return next;
}

export function saveTaskFromDocument(
  title: string,
  summary: string,
  stepLabels: string[],
  mission: MissionId
): SavedTaskRecord[] {
  const existing = loadSavedTasks();
  const now = Date.now();
  const steps = stepLabels.map((label, idx) => ({
    id: `doc-step-${idx + 1}`,
    label,
    status: (idx === 0 ? "active" : "pending") as "active" | "pending",
  }));
  const record: SavedTaskRecord = {
    id: `task-${now}`,
    title: title || "Saved Document Review",
    mission,
    summary,
    steps,
    savedAt: now,
    updatedAt: now,
    status: "in_progress",
  };
  const next = [record, ...existing.slice(0, 19)];
  writeSavedTasks(next);
  return next;
}

export function deleteSavedTask(id: string): SavedTaskRecord[] {
  const next = loadSavedTasks().filter((task) => task.id !== id);
  writeSavedTasks(next);
  return next;
}

export function clearAllLocalMemory(): void {
  try {
    window.localStorage.removeItem(SAVED_TASKS_KEY);
    window.localStorage.removeItem(A11Y_PREFS_KEY);
    window.localStorage.removeItem(PRESENTER_PREFS_KEY);
    window.localStorage.removeItem(LANG_PREF_KEY);
  } catch {
    // ignore
  }
}
