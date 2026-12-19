import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { TranscriptEntry } from "../types";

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
  getMicStream: () => MediaStream | null;
  getAiOutputStream: () => MediaStream | null;
  latestTranscripts: TranscriptEntry[];
  presenterName: string;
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
}

const CANVAS_WIDTH = 1280;
const CANVAS_HEIGHT = 720;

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

function revokeRecordingUrls(rec: RecordedConversation | null) {
  if (!rec) return;
  URL.revokeObjectURL(rec.url);
  if (rec.transcriptTxtUrl) URL.revokeObjectURL(rec.transcriptTxtUrl);
  if (rec.transcriptSrtUrl) URL.revokeObjectURL(rec.transcriptSrtUrl);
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

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines) {
        lines[lines.length - 1] = `${lines[lines.length - 1].slice(0, -1)}…`;
        return lines;
      }
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function drawVoiceStudioBackground(
  ctx: CanvasRenderingContext2D,
  presenterName: string,
  isSpeaking: boolean,
  isMicActive: boolean,
  nowMs: number
) {
  const bg = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  bg.addColorStop(0, "#0D1A18");
  bg.addColorStop(0.55, "#112422");
  bg.addColorStop(1, "#0B141A");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const glow = ctx.createRadialGradient(
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT * 0.42,
    20,
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT * 0.42,
    360
  );
  if (isSpeaking) {
    glow.addColorStop(0, "rgba(20, 184, 166, 0.34)");
    glow.addColorStop(1, "rgba(20, 184, 166, 0)");
  } else {
    glow.addColorStop(0, "rgba(45, 212, 191, 0.16)");
    glow.addColorStop(1, "rgba(45, 212, 191, 0)");
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Clean live-voice bars (never shows the opening static portrait during recording)
  const barCount = 7;
  const barW = 14;
  const gap = 16;
  const totalW = barCount * barW + (barCount - 1) * gap;
  const startX = (CANVAS_WIDTH - totalW) / 2;
  const centerY = CANVAS_HEIGHT * 0.42;

  for (let i = 0; i < barCount; i++) {
    const phase = nowMs / 170 + i * 0.72;
    const base = isSpeaking ? 0.55 + Math.abs(Math.sin(phase)) * 0.9 : isMicActive ? 0.25 + Math.abs(Math.sin(phase * 0.6)) * 0.28 : 0.16;
    const h = Math.max(20, Math.round(115 * base));
    ctx.fillStyle = isSpeaking ? "#5EEAD4" : isMicActive ? "#2DD4BF" : "#475569";
    drawRoundedRect(ctx, startX + i * (barW + gap), centerY - h / 2, barW, h, 8);
    ctx.fill();
  }

  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.font = "700 26px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(presenterName, CANVAS_WIDTH / 2, centerY + 112);
  ctx.fillStyle = "rgba(203,213,225,0.85)";
  ctx.font = "500 16px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    isSpeaking ? "Speaking live · FrontDesk AI" : isMicActive ? "Listening live · FrontDesk AI" : "Live session · FrontDesk AI",
    CANVAS_WIDTH / 2,
    centerY + 140
  );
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
  getMicStream,
  getAiOutputStream,
  latestTranscripts,
  presenterName,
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

  const stateRef = useRef({
    showSimliVideo,
    activeFeed,
    cameraFacing,
    privacyBlur,
    includeUserVideo,
    isSpeaking,
    isMicActive,
    latestTranscripts,
    presenterName,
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
      latestTranscripts,
      presenterName,
    };
  }, [
    showSimliVideo,
    activeFeed,
    cameraFacing,
    privacyBlur,
    includeUserVideo,
    isSpeaking,
    isMicActive,
    latestTranscripts,
    presenterName,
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

      if (s.showSimliVideo && simliVideo && simliVideo.videoWidth > 0) {
        ctx.fillStyle = "#161B20";
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        drawCoverImage(
          ctx,
          simliVideo,
          simliVideo.videoWidth,
          simliVideo.videoHeight,
          0,
          0,
          CANVAS_WIDTH,
          CANVAS_HEIGHT,
          0.2
        );
      } else {
        drawVoiceStudioBackground(
          ctx,
          s.presenterName,
          s.isSpeaking,
          s.isMicActive,
          nowMs
        );
      }

      // Subtle bottom scrim for captions
      const scrim = ctx.createLinearGradient(0, CANVAS_HEIGHT - 220, 0, CANVAS_HEIGHT);
      scrim.addColorStop(0, "rgba(0,0,0,0)");
      scrim.addColorStop(1, "rgba(0,0,0,0.68)");
      ctx.fillStyle = scrim;
      ctx.fillRect(0, CANVAS_HEIGHT - 220, CANVAS_WIDTH, 220);

      // Top-left FrontDesk Live indicator badge
      ctx.save();
      drawRoundedRect(ctx, 28, 24, 248, 40, 20);
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.fill();
      ctx.fillStyle = "#14B8A6";
      ctx.beginPath();
      ctx.arc(52, 44, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "600 15px system-ui, -apple-system, sans-serif";
      ctx.fillText(`FrontDesk AI · ${s.presenterName}`, 68, 49);
      ctx.restore();

      // Top-right user PiP (only include webcam face if user opted in; screen share still respects privacyBlur)
      const pipVideo = pipVideoRef.current;
      const canShowPip =
        (s.activeFeed === "screen" || (s.activeFeed === "webcam" && s.includeUserVideo)) &&
        pipVideo &&
        pipVideo.videoWidth > 0;
      if (canShowPip) {
        const pipW = 280;
        const pipH = Math.round(pipW * (9 / 16));
        const pipX = CANVAS_WIDTH - pipW - 28;
        const pipY = 24;

        ctx.save();
        drawRoundedRect(ctx, pipX, pipY, pipW, pipH, 16);
        ctx.clip();
        ctx.fillStyle = "#0B0F13";
        ctx.fillRect(pipX, pipY, pipW, pipH);

        if (s.privacyBlur && s.activeFeed === "screen") {
          ctx.fillStyle = "rgba(15,23,42,0.92)";
          ctx.fillRect(pipX, pipY, pipW, pipH);
          ctx.fillStyle = "#FCD34D";
          ctx.font = "600 14px system-ui, sans-serif";
          ctx.fillText("Screen hidden (Privacy Blur)", pipX + 42, pipY + pipH / 2);
        } else if (s.activeFeed === "webcam" && s.cameraFacing === "user") {
          ctx.translate(pipX + pipW, pipY);
          ctx.scale(-1, 1);
          drawCoverImage(
            ctx,
            pipVideo,
            pipVideo.videoWidth,
            pipVideo.videoHeight,
            0,
            0,
            pipW,
            pipH,
            0.3
          );
        } else {
          drawCoverImage(
            ctx,
            pipVideo,
            pipVideo.videoWidth,
            pipVideo.videoHeight,
            pipX,
            pipY,
            pipW,
            pipH,
            0.3
          );
        }
        ctx.restore();

        ctx.save();
        drawRoundedRect(ctx, pipX, pipY, pipW, pipH, 16);
        ctx.strokeStyle = "rgba(255,255,255,0.65)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      // Live burned-in transcript caption bar at bottom
      const lastEntry = [...s.latestTranscripts]
        .reverse()
        .find((t) => t.speaker === "assistant" || t.speaker === "user");
      if (lastEntry?.text) {
        const boxW = CANVAS_WIDTH - 96;
        const boxX = 48;
        const boxH = 92;
        const boxY = CANVAS_HEIGHT - boxH - 28;
        ctx.save();
        drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 20);
        ctx.fillStyle = "rgba(255,255,255,0.92)";
        ctx.fill();

        ctx.fillStyle = lastEntry.speaker === "assistant" ? "#0F766E" : "#334155";
        ctx.font = "700 14px system-ui, -apple-system, sans-serif";
        ctx.fillText(
          lastEntry.speaker === "assistant"
            ? `${s.presenterName} (AI)${s.isSpeaking ? " · Speaking" : ""}`
            : "You",
          boxX + 22,
          boxY + 26
        );

        ctx.fillStyle = "#0F172A";
        ctx.font = "500 18px system-ui, -apple-system, sans-serif";
        const lines = wrapText(ctx, lastEntry.text, boxW - 44, 2);
        lines.forEach((line, idx) => {
          ctx.fillText(line, boxX + 22, boxY + 53 + idx * 24);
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
        mimeType ? { mimeType, videoBitsPerSecond: 2_500_000 } : undefined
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
