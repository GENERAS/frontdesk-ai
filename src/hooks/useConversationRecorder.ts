import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { LanguageCode, RecordedChapter, TranscriptEntry } from "../types";
import { getPresenterFrames } from "../lib/presenterFrames";

export interface UseConversationRecorderOptions {
  simliVideoRef: RefObject<HTMLVideoElement | null>;
  simliAudioRef: RefObject<HTMLAudioElement | null>;
  pipVideoRef: RefObject<HTMLVideoElement | null>;
  showSimliVideo: boolean;
  activeFeed: "webcam" | "screen" | "screenshot" | "off";
  cameraFacing: "user" | "environment";
  privacyBlur: boolean;
  includeUserVideo?: boolean;
  isSpeaking: boolean;
  isMicActive: boolean;
  outputLevel?: number;
  inputLevel?: number;
  presenterGender?: "male" | "female";
  language?: LanguageCode;
  getMicStream: () => MediaStream | null;
  getAiOutputStream: () => MediaStream | null;
  latestTranscripts: TranscriptEntry[];
  presenterName: string;
  chapters?: RecordedChapter[];
}

export interface RecordedConversation {
  url: string;
  filename: string;
  mimeType: string;
  durationSec: number;
  sizeBytes: number;
  transcriptTxtUrl: string | null;
  transcriptTxtFilename: string | null;
  transcriptSrtUrl: string | null;
  transcriptSrtFilename: string | null;
  transcriptCount: number;
  chaptersTxtUrl: string | null;
  chaptersTxtFilename: string | null;
  chaptersCount: number;
}

const CANVAS_WIDTH = 1280;
const CANVAS_HEIGHT = 720;
const HALF_W = CANVAS_WIDTH / 2;

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
    "video/mp4",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return "";
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatSrtTime(ms: number): string {
  const safe = Math.max(0, Math.floor(ms));
  const h = Math.floor(safe / 3_600_000);
  const m = Math.floor((safe % 3_600_000) / 60_000);
  const s = Math.floor((safe % 60_000) / 1000);
  const mil = safe % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(mil).padStart(3, "0")}`;
}

function buildTranscriptFiles(
  entries: TranscriptEntry[],
  startedAtMs: number,
  durationSec: number,
  presenterName: string,
  stamp: string
): {
  txtUrl: string | null;
  txtFilename: string | null;
  srtUrl: string | null;
  srtFilename: string | null;
  count: number;
} {
  const sessionEntries = entries.filter(
    (e) =>
      (e.speaker === "assistant" || e.speaker === "user") &&
      e.text.trim().length > 0 &&
      e.timestamp >= startedAtMs - 1500
  );
  if (sessionEntries.length === 0) {
    return {
      txtUrl: null,
      txtFilename: null,
      srtUrl: null,
      srtFilename: null,
      count: 0,
    };
  }

  const txtLines = [
    `FrontDesk AI Rwanda — Conversation Transcript (${presenterName})`,
    `Recorded: ${new Date(startedAtMs).toISOString()}`,
    `Duration: ${formatClock(durationSec * 1000)}`,
    "",
    ...sessionEntries.map((entry) => {
      const relMs = Math.max(0, entry.timestamp - startedAtMs);
      const who = entry.speaker === "assistant" ? `${presenterName} (AI)` : "You";
      return `[${formatClock(relMs)}] ${who}: ${entry.text.trim()}`;
    }),
  ];
  const txtBlob = new Blob([txtLines.join("\n")], {
    type: "text/plain;charset=utf-8",
  });

  const srtBlocks = sessionEntries.map((entry, idx) => {
    const startMs = Math.max(0, entry.timestamp - startedAtMs);
    const nextEntry = sessionEntries[idx + 1];
    const nextStartMs = nextEntry
      ? Math.max(startMs + 1200, nextEntry.timestamp - startedAtMs)
      : Math.max(startMs + 3000, durationSec * 1000);
    const endMs = Math.min(Math.max(startMs + 1200, nextStartMs), startMs + 12_000);
    const who = entry.speaker === "assistant" ? `${presenterName} (AI)` : "You";
    return `${idx + 1}\n${formatSrtTime(startMs)} --> ${formatSrtTime(endMs)}\n${who}: ${entry.text.trim()}`;
  });
  const srtBlob = new Blob([srtBlocks.join("\n\n") + "\n"], {
    type: "application/x-subrip;charset=utf-8",
  });

  return {
    txtUrl: URL.createObjectURL(txtBlob),
    txtFilename: `frontdesk-transcript-${stamp}.txt`,
    srtUrl: URL.createObjectURL(srtBlob),
    srtFilename: `frontdesk-captions-${stamp}.srt`,
    count: sessionEntries.length,
  };
}

function buildChaptersFile(
  chapters: RecordedChapter[],
  stamp: string
): { url: string | null; filename: string | null; count: number } {
  const valid = chapters
    .filter((c) => c.title.trim().length > 0)
    .sort((a, b) => a.offsetMs - b.offsetMs);
  if (valid.length === 0) {
    return { url: null, filename: null, count: 0 };
  }
  const normalized = valid.map((c, idx) => ({
    title: c.title.trim(),
    offsetMs: idx === 0 ? 0 : Math.max(0, c.offsetMs),
  }));
  const content = normalized
    .map((c) => `${formatClock(c.offsetMs)} ${c.title}`)
    .join("\n");
  const blob = new Blob([content + "\n"], { type: "text/plain;charset=utf-8" });
  return {
    url: URL.createObjectURL(blob),
    filename: `frontdesk-chapters-${stamp}.txt`,
    count: normalized.length,
  };
}

function revokeRecordingUrls(rec: RecordedConversation | null) {
  if (!rec) return;
  URL.revokeObjectURL(rec.url);
  if (rec.transcriptTxtUrl) URL.revokeObjectURL(rec.transcriptTxtUrl);
  if (rec.transcriptSrtUrl) URL.revokeObjectURL(rec.transcriptSrtUrl);
  if (rec.chaptersTxtUrl) URL.revokeObjectURL(rec.chaptersTxtUrl);
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  focusY = 0.2
) {
  if (!srcW || !srcH) return;
  const srcRatio = srcW / srcH;
  const dstRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;
  if (srcRatio > dstRatio) {
    sw = srcH * dstRatio;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / dstRatio;
    sy = Math.max(0, (srcH - sh) * focusY);
  }
  ctx.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Returns the trailing ~2 short lines of the latest utterance so burned-in
 * captions always stay compact, current, and in lockstep with live speech.
 */
function getTailCaptionLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  // Keep only the most recent ~16 words so subtitles never pile up into a wall of text
  const recent = words.length > 16 ? words.slice(words.length - 16) : words;
  const lines: string[] = [];
  let current = "";
  for (const word of recent) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(-maxLines);
}

interface LoadedFrameSet {
  closed: HTMLImageElement;
  mid: HTMLImageElement;
  open: HTMLImageElement;
  blink: HTMLImageElement;
}

function loadFrameSet(name: string, gender: "male" | "female"): LoadedFrameSet {
  const urls = getPresenterFrames(name, gender);
  const makeImg = (src: string) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = src;
    return img;
  };
  return {
    closed: makeImg(urls.closed),
    mid: makeImg(urls.mid),
    open: makeImg(urls.open),
    blink: makeImg(urls.blink),
  };
}

function drawUserPlaceholderPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  sublabel: string,
  inputLevel: number,
  isMicActive: boolean,
  nowMs: number
) {
  const bg = ctx.createLinearGradient(x, y, x + w, y + h);
  bg.addColorStop(0, "#0F1E1C");
  bg.addColorStop(1, "#0B1218");
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);

  const cx = x + w / 2;
  const cy = y + h * 0.44;

  // Soft studio glow synced to user mic level
  const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 180);
  const intensity = isMicActive ? Math.min(0.42, 0.16 + inputLevel * 0.35) : 0.1;
  glow.addColorStop(0, `rgba(20, 184, 166, ${intensity.toFixed(3)})`);
  glow.addColorStop(1, "rgba(20, 184, 166, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);

  // Clean voice activity bars
  const barCount = 5;
  const barW = 10;
  const gap = 12;
  const totalW = barCount * barW + (barCount - 1) * gap;
  const startX = cx - totalW / 2;
  const weights = [0.55, 0.9, 1.0, 0.78, 0.5];

  for (let i = 0; i < barCount; i++) {
    const wave = isMicActive
      ? 0.25 + inputLevel * 0.95 * weights[i] + Math.abs(Math.sin(nowMs / 180 + i)) * inputLevel * 0.35
      : 0.16;
    const bh = Math.max(14, Math.min(92, Math.round(86 * wave)));
    ctx.fillStyle = isMicActive && inputLevel > 0.04 ? "#34D399" : "#475569";
    drawRoundedRect(ctx, startX + i * (barW + gap), cy - bh / 2, barW, bh, 5);
    ctx.fill();
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.font = "600 22px system-ui, -apple-system, sans-serif";
  ctx.fillText(label, cx, cy + 84);
  ctx.fillStyle = "rgba(203,213,225,0.72)";
  ctx.font = "500 14px system-ui, -apple-system, sans-serif";
  ctx.fillText(sublabel, cx, cy + 110);
  ctx.textAlign = "left";
}

export function useConversationRecorder({
  simliVideoRef,
  simliAudioRef,
  pipVideoRef,
  showSimliVideo,
  activeFeed,
  cameraFacing,
  privacyBlur,
  includeUserVideo = false,
  isSpeaking,
  isMicActive,
  outputLevel = 0,
  inputLevel = 0,
  presenterGender = "male",
  language = "en",
  getMicStream,
  getAiOutputStream,
  latestTranscripts,
  presenterName,
  chapters = [],
}: UseConversationRecorderOptions) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const [lastRecording, setLastRecording] =
    useState<RecordedConversation | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const mixCtxRef = useRef<AudioContext | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);

  // Loaded presenter sprite cache so recorded video renders real talking/blinking human frames
  const frameSetRef = useRef<{ key: string; set: LoadedFrameSet } | null>(null);
  const smoothOutRef = useRef(0);
  const nextBlinkAtRef = useRef(Date.now() + 3000);
  const blinkEndAtRef = useRef(0);

  const stateRef = useRef({
    showSimliVideo,
    activeFeed,
    cameraFacing,
    privacyBlur,
    includeUserVideo,
    isSpeaking,
    isMicActive,
    outputLevel,
    inputLevel,
    presenterGender,
    language,
    latestTranscripts,
    presenterName,
    chapters,
  });

  useEffect(() => {
    stateRef.current = {
      showSimliVideo,
      activeFeed,
      cameraFacing,
      privacyBlur,
      includeUserVideo,
      isSpeaking,
      isMicActive,
      outputLevel,
      inputLevel,
      presenterGender,
      language,
      latestTranscripts,
      presenterName,
      chapters,
    };
  }, [
    showSimliVideo,
    activeFeed,
    cameraFacing,
    privacyBlur,
    includeUserVideo,
    isSpeaking,
    isMicActive,
    outputLevel,
    inputLevel,
    presenterGender,
    language,
    latestTranscripts,
    presenterName,
    chapters,
  ]);

  const cleanupStreams = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mixCtxRef.current) {
      void mixCtxRef.current.close().catch(() => undefined);
      mixCtxRef.current = null;
    }
  }, []);

  const dismissLastRecording = useCallback(() => {
    setLastRecording((prev) => {
      revokeRecordingUrls(prev);
      return null;
    });
  }, []);

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") {
      setIsRecording(false);
      cleanupStreams();
      return;
    }
    try {
      recorder.stop();
    } catch {
      setIsRecording(false);
      cleanupStreams();
    }
  }, [cleanupStreams]);

  const startRecording = useCallback(() => {
    setRecordingError(null);
    if (
      typeof MediaRecorder === "undefined" ||
      typeof HTMLCanvasElement === "undefined" ||
      !("captureStream" in HTMLCanvasElement.prototype)
    ) {
      setRecordingError(
        "This browser does not support in-browser video recording."
      );
      return false;
    }

    if (recorderRef.current && recorderRef.current.state === "recording") {
      return true;
    }

    dismissLastRecording();

    const canvas = canvasRef.current ?? document.createElement("canvas");
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;
    canvasRef.current = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setRecordingError("Could not initialize recording canvas.");
      return false;
    }

    const renderFrame = () => {
      const s = stateRef.current;
      const nowMs = Date.now();
      const simliVideo = simliVideoRef.current;
      const pipVideo = pipVideoRef.current;

      // Ensure active presenter's 4 talking/blinking sprite images are loaded
      const spriteKey = `${s.presenterName}:${s.presenterGender}`;
      if (!frameSetRef.current || frameSetRef.current.key !== spriteKey) {
        frameSetRef.current = {
          key: spriteKey,
          set: loadFrameSet(s.presenterName, s.presenterGender),
        };
      }

      // Smooth audio envelope synced directly to speaker output
      const rawOut = Math.max(0, Math.min(1, s.outputLevel));
      const coeff = rawOut > smoothOutRef.current ? 0.55 : 0.3;
      smoothOutRef.current += (rawOut - smoothOutRef.current) * coeff;
      if (smoothOutRef.current < 0.008) smoothOutRef.current = 0;
      const env = smoothOutRef.current;

      // Natural blink scheduling
      if (nowMs >= nextBlinkAtRef.current) {
        blinkEndAtRef.current = nowMs + 140;
        nextBlinkAtRef.current = nowMs + 2800 + Math.floor(Math.random() * 2500);
      }
      const isBlinking = nowMs < blinkEndAtRef.current && env < 0.06;

      // Background base
      ctx.fillStyle = "#0B1115";
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // ────────────────────────────────────────────────────────────
      // LEFT PANEL (0..640): AI Presenter (Live Simli OR talking/blinking studio avatar)
      // ────────────────────────────────────────────────────────────
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, HALF_W, CANVAS_HEIGHT);
      ctx.clip();

      if (s.showSimliVideo && simliVideo && simliVideo.videoWidth > 0) {
        drawCoverImage(
          ctx,
          simliVideo,
          simliVideo.videoWidth,
          simliVideo.videoHeight,
          0,
          0,
          HALF_W,
          CANVAS_HEIGHT,
          0.18
        );
      } else {
        const set = frameSetRef.current.set;
        const chosen = isBlinking
          ? set.blink
          : env >= 0.22
            ? set.open
            : env >= 0.055
              ? set.mid
              : set.closed;
        const img =
          chosen.complete && chosen.naturalWidth > 0 ? chosen : set.closed;

        if (img.complete && img.naturalWidth > 0) {
          // Subtle live head motion driven strictly by speaking energy
          const scale = env > 0.03 ? 1.02 + env * 0.024 : 1.01;
          const liftY = env > 0.03 ? -env * 4 : Math.sin(nowMs / 1800) * 1.5;
          const drawW = HALF_W * scale;
          const drawH = CANVAS_HEIGHT * scale;
          const dx = (HALF_W - drawW) / 2;
          const dy = (CANVAS_HEIGHT - drawH) / 2 + liftY;
          drawCoverImage(
            ctx,
            img,
            img.naturalWidth,
            img.naturalHeight,
            dx,
            dy,
            drawW,
            drawH,
            0.18
          );
        } else {
          drawUserPlaceholderPanel(
            ctx,
            0,
            0,
            HALF_W,
            CANVAS_HEIGHT,
            s.presenterName,
            "FrontDesk AI Presenter",
            env,
            env > 0.03,
            nowMs
          );
        }
      }
      ctx.restore();

      // ────────────────────────────────────────────────────────────
      // RIGHT PANEL (640..1280): User Webcam / Screen Share (50/50 split-screen!)
      // ────────────────────────────────────────────────────────────
      ctx.save();
      ctx.beginPath();
      ctx.rect(HALF_W, 0, HALF_W, CANVAS_HEIGHT);
      ctx.clip();

      const hasScreen =
        s.activeFeed === "screen" && pipVideo && pipVideo.videoWidth > 0;
      const hasUserWebcam =
        s.activeFeed === "webcam" &&
        s.includeUserVideo &&
        pipVideo &&
        pipVideo.videoWidth > 0;

      if (hasScreen) {
        if (s.privacyBlur) {
          drawUserPlaceholderPanel(
            ctx,
            HALF_W,
            0,
            HALF_W,
            CANVAS_HEIGHT,
            "Screen Hidden",
            "Privacy Blur is turned on",
            s.inputLevel,
            s.isMicActive,
            nowMs
          );
        } else {
          ctx.fillStyle = "#080C10";
          ctx.fillRect(HALF_W, 0, HALF_W, CANVAS_HEIGHT);
          drawCoverImage(
            ctx,
            pipVideo,
            pipVideo.videoWidth,
            pipVideo.videoHeight,
            HALF_W,
            0,
            HALF_W,
            CANVAS_HEIGHT,
            0.5
          );
        }
      } else if (hasUserWebcam) {
        if (s.cameraFacing === "user") {
          ctx.save();
          ctx.translate(CANVAS_WIDTH, 0);
          ctx.scale(-1, 1);
          drawCoverImage(
            ctx,
            pipVideo,
            pipVideo.videoWidth,
            pipVideo.videoHeight,
            0,
            0,
            HALF_W,
            CANVAS_HEIGHT,
            0.22
          );
          ctx.restore();
        } else {
          drawCoverImage(
            ctx,
            pipVideo,
            pipVideo.videoWidth,
            pipVideo.videoHeight,
            HALF_W,
            0,
            HALF_W,
            CANVAS_HEIGHT,
            0.22
          );
        }
      } else {
        drawUserPlaceholderPanel(
          ctx,
          HALF_W,
          0,
          HALF_W,
          CANVAS_HEIGHT,
          "You",
          s.activeFeed === "webcam"
            ? "Face hidden · Tap “include face” during call"
            : s.isMicActive
              ? "Voice live"
              : "Audio only",
          s.inputLevel,
          s.isMicActive,
          nowMs
        );
      }
      ctx.restore();

      // Clean subtle vertical center seam
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      ctx.fillRect(HALF_W - 1, 0, 2, CANVAS_HEIGHT);

      // Gentle dark gradient scrims for crisp readable overlays
      const topScrim = ctx.createLinearGradient(0, 0, 0, 110);
      topScrim.addColorStop(0, "rgba(0, 0, 0, 0.55)");
      topScrim.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = topScrim;
      ctx.fillRect(0, 0, CANVAS_WIDTH, 110);

      const bottomScrim = ctx.createLinearGradient(
        0,
        CANVAS_HEIGHT - 190,
        0,
        CANVAS_HEIGHT
      );
      bottomScrim.addColorStop(0, "rgba(0, 0, 0, 0)");
      bottomScrim.addColorStop(1, "rgba(0, 0, 0, 0.65)");
      ctx.fillStyle = bottomScrim;
      ctx.fillRect(0, CANVAS_HEIGHT - 190, CANVAS_WIDTH, 190);

      // Top-left clean FrontDesk branding + language tag
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.font = "800 22px system-ui, -apple-system, sans-serif";
      ctx.fillText("FrontDesk", 26, 44);

      const langLabel =
        s.language === "rw"
          ? "KINYARWANDA"
          : s.language === "fr"
            ? "FRANÇAIS"
            : "LIVE CALL";
      ctx.font = "700 11px system-ui, -apple-system, sans-serif";
      const badgeW = Math.max(84, ctx.measureText(langLabel).width + 20);
      drawRoundedRect(ctx, 146, 25, badgeW, 24, 12);
      ctx.fillStyle = "rgba(15, 23, 42, 0.68)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#E2E8F0";
      ctx.textAlign = "center";
      ctx.fillText(langLabel, 146 + badgeW / 2, 41);
      ctx.textAlign = "left";
      ctx.restore();

      // Subtle bottom-left site watermark (matches reference composition)
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.72)";
      ctx.font = "600 14px system-ui, -apple-system, sans-serif";
      ctx.fillText("frontdeskairwanda.vercel.app", 26, CANVAS_HEIGHT - 22);
      ctx.restore();

      // ────────────────────────────────────────────────────────────
      // High-contrast burned-in live captions (lower-left highlight style!)
      // Tightly wrapped dark strip with vibrant mint-green text for AI, white for User
      // ────────────────────────────────────────────────────────────
      const lastEntry = [...s.latestTranscripts]
        .reverse()
        .find((t) => (t.speaker === "assistant" || t.speaker === "user") && t.text.trim().length > 0);

      if (lastEntry?.text) {
        ctx.save();
        ctx.font = "700 32px system-ui, -apple-system, sans-serif";
        const maxCapWidth = HALF_W + 140;
        const lines = getTailCaptionLines(ctx, lastEntry.text, maxCapWidth, 2);
        const lineHeight = 46;
        const padX = 16;
        const startX = 28;
        const baseY = CANVAS_HEIGHT - 68 - (lines.length - 1) * lineHeight;

        const textColor = lastEntry.speaker === "assistant" ? "#22E55C" : "#FFFFFF";
        const bgColor = "rgba(15, 20, 24, 0.86)";

        lines.forEach((line, idx) => {
          const textW = ctx.measureText(line).width;
          const y = baseY + idx * lineHeight;
          drawRoundedRect(ctx, startX - padX + 4, y - 34, textW + padX * 2, 44, 6);
          ctx.fillStyle = bgColor;
          ctx.fill();
          ctx.fillStyle = textColor;
          ctx.fillText(line, startX + 4, y);
        });
        ctx.restore();
      }

      rafRef.current = requestAnimationFrame(renderFrame);
    };

    renderFrame();

    // Mix canvas video + available audio sources (user mic + Simli audio + Gemini/IjwiLab fallback)
    const canvasStream = canvas.captureStream(24);
    const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    let attachMissingAudio: () => void = () => undefined;

    try {
      const mixCtx = new AudioContext();
      mixCtxRef.current = mixCtx;
      if (mixCtx.state === "suspended") {
        void mixCtx.resume().catch(() => undefined);
      }
      const dest = mixCtx.createMediaStreamDestination();
      const attachedTrackIds = new Set<string>();

      const attachAudioStream = (stream: MediaStream | null | undefined) => {
        if (!stream || mixCtx.state === "closed") return;
        const tracks = stream
          .getAudioTracks()
          .filter((t) => t.readyState === "live" && !attachedTrackIds.has(t.id));
        if (!tracks.length) return;
        try {
          const src = mixCtx.createMediaStreamSource(new MediaStream(tracks));
          src.connect(dest);
          for (const t of tracks) {
            attachedTrackIds.add(t.id);
          }
        } catch {
          // ignore unmixable stream
        }
      };

      attachMissingAudio = () => {
        attachAudioStream(getMicStream());
        attachAudioStream(
          simliAudioRef.current?.srcObject instanceof MediaStream
            ? simliAudioRef.current.srcObject
            : null
        );
        attachAudioStream(getAiOutputStream());
      };

      attachMissingAudio();
      combinedTracks.push(...dest.stream.getAudioTracks());
    } catch {
      // Fallback: video-only recording if AudioContext mixing fails
    }

    const mixedStream = new MediaStream(combinedTracks);
    const mimeType = pickSupportedMimeType();
    chunksRef.current = [];
    startedAtRef.current = Date.now();
    setElapsedSeconds(0);

    try {
      const recorder = new MediaRecorder(
        mixedStream,
        mimeType ? { mimeType, videoBitsPerSecond: 3_000_000 } : undefined
      );
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const startedAtMs = startedAtRef.current;
        const durationSec = Math.max(
          1,
          Math.round((Date.now() - startedAtMs) / 1000)
        );
        const actualMime = recorder.mimeType || mimeType || "video/webm";
        const ext = actualMime.includes("mp4") ? "mp4" : "webm";
        const blob = new Blob(chunksRef.current, { type: actualMime });
        chunksRef.current = [];
        recorderRef.current = null;
        cleanupStreams();
        setIsRecording(false);

        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          const stamp = new Date()
            .toISOString()
            .replace(/[:.]/g, "-")
            .slice(0, 19);
          const transcriptsBundle = buildTranscriptFiles(
            stateRef.current.latestTranscripts,
            startedAtMs,
            durationSec,
            stateRef.current.presenterName,
            stamp
          );
          const chaptersBundle = buildChaptersFile(
            stateRef.current.chapters,
            stamp
          );
          setLastRecording({
            url,
            filename: `frontdesk-conversation-${stamp}.${ext}`,
            mimeType: actualMime,
            durationSec,
            sizeBytes: blob.size,
            transcriptTxtUrl: transcriptsBundle.txtUrl,
            transcriptTxtFilename: transcriptsBundle.txtFilename,
            transcriptSrtUrl: transcriptsBundle.srtUrl,
            transcriptSrtFilename: transcriptsBundle.srtFilename,
            transcriptCount: transcriptsBundle.count,
            chaptersTxtUrl: chaptersBundle.url,
            chaptersTxtFilename: chaptersBundle.filename,
            chaptersCount: chaptersBundle.count,
          });
        }
      };

      recorder.onerror = () => {
        setRecordingError("Recording interrupted by the browser.");
        cleanupStreams();
        setIsRecording(false);
        recorderRef.current = null;
      };

      recorder.start(1000);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        attachMissingAudio();
        setElapsedSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
      }, 500);
      return true;
    } catch (err) {
      cleanupStreams();
      setRecordingError(
        err instanceof Error
          ? err.message
          : "Could not start recording on this device."
      );
      return false;
    }
  }, [
    cleanupStreams,
    dismissLastRecording,
    getAiOutputStream,
    getMicStream,
    pipVideoRef,
    simliAudioRef,
    simliVideoRef,
  ]);

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupStreams();
    };
  }, [cleanupStreams]);

  return {
    isRecording,
    elapsedSeconds,
    recordingError,
    lastRecording,
    startRecording,
    stopRecording,
    dismissLastRecording,
    clearRecordingError: () => setRecordingError(null),
  };
}
