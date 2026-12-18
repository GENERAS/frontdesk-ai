const STORAGE_KEY = "frontdesk_backend_url_override";

const RAW_ENV_BACKEND_URL =
  (import.meta.env.VITE_BACKEND_URL as string | undefined) ?? "";

export function normalizeBackendUrl(raw: string): string {
  let cleaned = raw.trim().replace(/^["']|["']$/g, "").trim();
  if (!cleaned) return "";

  // Auto-prepend protocol when users paste a bare host like "my-app.onrender.com"
  if (!/^https?:\/\//i.test(cleaned) && !/^wss?:\/\//i.test(cleaned)) {
    const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(cleaned);
    cleaned = `${isLocal ? "http" : "https"}://${cleaned}`;
  }

  // Convert accidental ws:// or wss:// entry to http(s):// for REST calls
  cleaned = cleaned.replace(/^wss:/i, "https:").replace(/^ws:/i, "http:");

  // Strip trailing slashes and accidental /api or /live suffixes
  cleaned = cleaned.replace(/\/+$/, "");
  cleaned = cleaned.replace(/\/(live|api)(\/health)?$/i, "");
  cleaned = cleaned.replace(/\/+$/, "");

  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "";
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch {
    return "";
  }
}

export function getEnvBackendUrl(): string {
  return normalizeBackendUrl(RAW_ENV_BACKEND_URL);
}

export function getBackendUrlOverride(): string {
  if (typeof window === "undefined") return "";
  try {
    return normalizeBackendUrl(window.localStorage.getItem(STORAGE_KEY) || "");
  } catch {
    return "";
  }
}

export function setBackendUrlOverride(raw: string): string {
  const normalized = normalizeBackendUrl(raw);
  if (typeof window === "undefined") return normalized;
  try {
    if (normalized) {
      window.localStorage.setItem(STORAGE_KEY, normalized);
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
  return normalized;
}

export function getBackendBaseUrl(): string {
  return getBackendUrlOverride() || getEnvBackendUrl();
}

export function getEffectiveBackendOrigin(): string {
  const configured = getBackendBaseUrl();
  if (configured) return configured;
  if (typeof window !== "undefined") return window.location.origin;
  return "";
}

export function getBackendUrlSource(): "override" | "env" | "same-origin" {
  if (getBackendUrlOverride()) return "override";
  if (getEnvBackendUrl()) return "env";
  return "same-origin";
}

export function getApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const base = getBackendBaseUrl();
  if (base) {
    return `${base}${normalizedPath}`;
  }
  return normalizedPath;
}

export function getLiveWsUrl(): string {
  const base = getBackendBaseUrl();
  if (base) {
    const wsBase = base.replace(/^https:/i, "wss:").replace(/^http:/i, "ws:");
    return `${wsBase}/live`;
  }
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/live`;
}
