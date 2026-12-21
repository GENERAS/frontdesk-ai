import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Globe,
  MessageCircle,
  Share2,
  Video,
  X,
} from "lucide-react";
import type { LanguageCode } from "../types";
import type { RecordedConversation } from "../hooks/useConversationRecorder";

interface ShareDialogProps {
  open: boolean;
  onClose: () => void;
  language: LanguageCode;
  activeTopic?: string;
  lastRecording?: RecordedConversation | null;
}

const PUBLIC_APP_ORIGIN = "https://frontdeskairwanda.vercel.app";

function isPrivatePreviewHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower.startsWith("ais-dev-") ||
    lower.startsWith("ais-pre-") ||
    lower === "localhost" ||
    lower === "127.0.0.1"
  );
}

function buildShareUrl(language: LanguageCode, topic?: string): {
  url: string;
  usedPublicFallback: boolean;
} {
  const usedPublicFallback =
    typeof window !== "undefined" &&
    isPrivatePreviewHost(window.location.hostname);
  const origin =
    typeof window === "undefined" || usedPublicFallback
      ? PUBLIC_APP_ORIGIN
      : window.location.origin;
  const pathname =
    typeof window === "undefined" || usedPublicFallback
      ? "/"
      : window.location.pathname;
  const base = `${origin}${pathname}`;
  const params = new URLSearchParams();
  params.set("lang", language);
  if (topic && topic.trim()) {
    params.set("topic", topic.trim().slice(0, 80));
  }
  return { url: `${base}?${params.toString()}`, usedPublicFallback };
}

function buildShareMessage(
  language: LanguageCode,
  url: string,
  topic?: string
): { title: string; text: string } {
  if (language === "rw") {
    return {
      title: "FrontDesk Rwanda — Ubufasha bwa AI Imbonankubone",
      text: topic
        ? `Ganira imbonankubone na FrontDesk Rwanda kuri "${topic}" mu Kinyarwanda, Icyongereza cyangwa Igifaransa: ${url}`
        : `Ganira imbonankubone na FrontDesk Rwanda — umufasha wa AI uvuga Ikinyarwanda, Icyongereza n'Igifaransa, asoma inyandiko akanafasha mu buzima bwa buri munsi: ${url}`,
    };
  }
  if (language === "fr") {
    return {
      title: "FrontDesk Rwanda — Assistant IA Multilingue en Direct",
      text: topic
        ? `Échangez en direct avec FrontDesk Rwanda sur « ${topic} » en kinyarwanda, français ou anglais : ${url}`
        : `Découvrez FrontDesk Rwanda — un assistant IA en direct en kinyarwanda, français et anglais pour vos démarches, documents et apprentissages : ${url}`,
    };
  }
  return {
    title: "FrontDesk Rwanda — Live Multilingual AI Assistant",
    text: topic
      ? `Talk face-to-face with FrontDesk Rwanda about "${topic}" in natural Kinyarwanda, English, or French: ${url}`
      : `Meet FrontDesk Rwanda — talk face-to-face with a live AI assistant in natural Kinyarwanda, English, and French for everyday help, documents, and learning: ${url}`,
  };
}

export const ShareDialog: React.FC<ShareDialogProps> = ({
  open,
  onClose,
  language,
  activeTopic,
  lastRecording,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const { url: shareUrl, usedPublicFallback } = useMemo(
    () => buildShareUrl(language, activeTopic),
    [activeTopic, language]
  );
  const shareMeta = useMemo(
    () => buildShareMessage(language, shareUrl, activeTopic),
    [activeTopic, language, shareUrl]
  );

  if (!open) return null;

  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const handleCopyText = async (value: string, kind: "link" | "caption") => {
    try {
      await navigator.clipboard.writeText(value);
      if (kind === "link") {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      } else {
        setCopiedCaption(true);
        setTimeout(() => setCopiedCaption(false), 1800);
      }
      setShareNote(kind === "link" ? "Link & message copied." : "Post caption copied.");
    } catch {
      setShareNote("Select and copy the link manually.");
    }
  };

  const handleNativeShareApp = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: shareMeta.title,
        text: shareMeta.text,
        url: shareUrl,
      });
      setShareNote("Shared.");
    } catch {
      // user canceled
    }
  };

  const handleNativeShareVideo = async () => {
    if (!lastRecording) return;
    try {
      const resp = await fetch(lastRecording.url);
      const blob = await resp.blob();
      const file = new File([blob], lastRecording.filename, {
        type: blob.type || "video/webm",
      });
      if (
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: shareMeta.title,
          text: shareMeta.text,
          files: [file],
        });
        setShareNote("Video shared.");
        return;
      }
      // Fallback: copy caption & prompt user to upload downloaded clip
      await handleCopyText(shareMeta.text, "caption");
      setShareNote(
        "Your browser does not attach video files directly — download the video below and paste the copied caption on WhatsApp, TikTok, or X."
      );
    } catch {
      setShareNote(
        "Download the video file first, then share it with the copied link above."
      );
    }
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareMeta.text)}`;
  const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareMeta.text)}`;
  const linkedinHref = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Share FrontDesk Rwanda"
    >
      <div className="w-full max-w-md max-h-[92dvh] flex flex-col rounded-2xl bg-slate-950 border border-white/15 text-slate-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-teal-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">
              Share FrontDesk Rwanda
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-white/10 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto">
          {/* Rich Non-Generic Link Preview Card */}
          <div className="rounded-xl overflow-hidden border border-white/12 bg-slate-900">
            <div className="flex gap-3 p-3 items-center">
              <img
                src="/assets/aistudio/image_7ea7fa5a.png"
                alt="FrontDesk Rwanda live AI presenter"
                className="w-16 h-16 rounded-lg object-cover object-top shrink-0 border border-white/10"
              />
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider text-teal-300 font-semibold flex items-center gap-1">
                  <Globe className="w-3 h-3" aria-hidden="true" />
                  <span>FrontDesk Rwanda · RW / EN / FR</span>
                </div>
                <div className="text-xs font-semibold text-white truncate mt-0.5">
                  {shareMeta.title}
                </div>
                <p className="text-[11px] text-slate-300 line-clamp-2 mt-0.5">
                  Live face-to-face AI assistant in natural Kinyarwanda, English,
                  and French.
                </p>
              </div>
            </div>
            <div className="px-3 py-2 bg-black/40 border-t border-white/10 flex items-center gap-2">
              <code className="text-[11px] text-slate-300 truncate flex-1 font-mono">
                {shareUrl}
              </code>
              <button
                type="button"
                onClick={() => void handleCopyText(shareMeta.text, "link")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-semibold shrink-0"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3 h-3" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy link</span>
                  </>
                )}
              </button>
            </div>
            {usedPublicFallback && (
              <p className="px-3 py-2 bg-teal-950/50 border-t border-teal-500/25 text-[11px] text-teal-100 leading-snug">
                Using the public link so anyone on mobile can open it without signing in.
              </p>
            )}
          </div>

          {/* Share Recorded Video Section (when a clip is ready) */}
          {lastRecording && (
            <div className="rounded-xl border border-teal-500/30 bg-teal-950/30 p-3 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-teal-200">
                <Video className="w-4 h-4" aria-hidden="true" />
                <span>Share your conversation clip</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleNativeShareVideo()}
                  className="flex-1 min-h-[44px] px-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share video</span>
                </button>
                <a
                  href={lastRecording.url}
                  download={lastRecording.filename}
                  className="min-h-[44px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Video</span>
                </a>
                <button
                  type="button"
                  onClick={() => void handleCopyText(shareMeta.text, "caption")}
                  className="min-h-[44px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  {copiedCaption ? (
                    <Check className="w-3.5 h-3.5 text-teal-300" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>Caption</span>
                </button>
              </div>
            </div>
          )}

          {/* Direct Platform Share Shortcuts */}
          <div className="grid grid-cols-3 gap-2">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] rounded-xl bg-emerald-700/80 hover:bg-emerald-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>
            <a
              href={xHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <span>Share on X</span>
            </a>
            <a
              href={linkedinHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] rounded-xl bg-sky-700/85 hover:bg-sky-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <span>LinkedIn</span>
            </a>
          </div>

          {canNativeShare && (
            <button
              type="button"
              onClick={() => void handleNativeShareApp()}
              className="w-full min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>More share options…</span>
            </button>
          )}

          {shareNote && (
            <p className="text-[11px] text-teal-200 leading-relaxed" role="status">
              {shareNote}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
