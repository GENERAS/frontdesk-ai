const RAW_BACKEND_URL = (import.meta.env.VITE_BACKEND_URL as string | undefined)
  ?.trim()
  .replace(/\/+$/, "");

export function getApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  if (RAW_BACKEND_URL) {
    return `${RAW_BACKEND_URL}${normalizedPath}`;
  }
  return normalizedPath;
}

export function getLiveWsUrl(): string {
  if (RAW_BACKEND_URL) {
    const wsBase = RAW_BACKEND_URL.replace(/^https:/i, "wss:").replace(
      /^http:/i,
      "ws:"
    );
    return `${wsBase}/live`;
  }
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/live`;
}
