import React, { useEffect, useMemo, useRef, useState } from "react";
import { User } from "lucide-react";
import { getPresenterFrames } from "../lib/presenterFrames";

interface FreeLiveAvatarProps {
  presenterName: string;
  gender: "male" | "female";
  isSpeaking: boolean;
  isListening: boolean;
  isNodding: boolean;
  outputLevel: number;
  inputLevel: number;
  simliConnecting: boolean;
  ownerNotice?: string | null;
  onOpenSettings?: () => void;
  onRetrySimli?: () => void;
}

type Viseme = "closed" | "mid" | "open";

const BAR_WEIGHTS = [0.45, 0.85, 1.0, 0.72, 0.5];

/**
 * $0-cost real-time talking & blinking studio presenter stage.
 * Stacks pixel-aligned expression frames (closed, mid, open, blink) for all six
 * presenters (Lukas, Mateo, Anna, Zahra, Elena, Claire) and cross-fades them at
 * syllable cadence synced to live audio energy — zero paid avatar API required.
 */
export const FreeLiveAvatar: React.FC<FreeLiveAvatarProps> = ({
  presenterName,
  gender,
  isSpeaking,
  isListening,
  isNodding,
  outputLevel,
  inputLevel,
  simliConnecting,
  ownerNotice,
  onOpenSettings,
  onRetrySimli,
}) => {
  const frames = useMemo(
    () => getPresenterFrames(presenterName, gender),
    [presenterName, gender]
  );

  const [imgError, setImgError] = useState(false);
  const [viseme, setViseme] = useState<Viseme>("closed");
  const [isBlinking, setIsBlinking] = useState(false);
  const [headPhase, setHeadPhase] = useState(0);

  const outputLevelRef = useRef(outputLevel);
  const isSpeakingRef = useRef(isSpeaking);
  outputLevelRef.current = outputLevel;
  isSpeakingRef.current = isSpeaking;

  // Reset image error state when switching presenters
  useEffect(() => {
    setImgError(false);
    setViseme("closed");
    setIsBlinking(false);
  }, [frames.closed]);

  // Preload all 4 expression frames for instant zero-flicker swaps
  useEffect(() => {
    const urls = [frames.closed, frames.mid, frames.open, frames.blink];
    urls.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, [frames]);

  // Real-time lip-sync engine driven by live audio energy + natural syllable rhythm
  useEffect(() => {
    if (!isSpeaking) {
      setViseme("closed");
      return;
    }

    let step = 0;
    let cancelled = false;
    let timer = 0;

    const tick = () => {
      if (cancelled || !isSpeakingRef.current) return;
      const lvl = Math.max(0, Math.min(1, outputLevelRef.current));
      step += 1;

      // Combine real audio energy with organic speech syllable cadence
      // so lips still articulate naturally during softer Kinyarwanda/French/English syllables.
      let next: Viseme;
      if (lvl > 0.14) {
        next = step % 4 === 0 ? "mid" : "open";
      } else if (lvl > 0.04) {
        const pattern: Viseme[] = ["mid", "open", "mid", "closed", "open", "mid"];
        next = pattern[step % pattern.length];
      } else {
        // Gentle fallback speech cadence whenever AI turn is marked speaking
        const cadence: Viseme[] = [
          "mid",
          "open",
          "mid",
          "closed",
          "mid",
          "open",
          "closed",
          "mid",
        ];
        next = cadence[step % cadence.length];
      }

      setViseme(next);
      setHeadPhase((p) => (p + 1) % 360);

      // Vary syllable timing slightly (95ms–145ms) so speech feels human, never robotic
      const delay = 95 + Math.floor(Math.random() * 50);
      timer = window.setTimeout(tick, delay);
    };

    tick();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isSpeaking]);

  // Natural autonomous eye-blink loop (every 2.6–5.2s for 135ms)
  useEffect(() => {
    let cancelled = false;
    let blinkTimeout = 0;
    let reopenTimeout = 0;

    const scheduleBlink = () => {
      const wait = 2600 + Math.floor(Math.random() * 2600);
      blinkTimeout = window.setTimeout(() => {
        if (cancelled) return;
        setIsBlinking(true);
        reopenTimeout = window.setTimeout(() => {
          if (cancelled) return;
          setIsBlinking(false);
          scheduleBlink();
        }, 135);
      }, wait);
    };

    scheduleBlink();
    return () => {
      cancelled = true;
      window.clearTimeout(blinkTimeout);
      window.clearTimeout(reopenTimeout);
    };
  }, [presenterName]);

  const clampedOut = Math.max(0, Math.min(1, outputLevel));
  const clampedIn = Math.max(0, Math.min(1, inputLevel));
  const activeLevel = isSpeaking ? Math.max(clampedOut, 0.35) : isListening ? clampedIn : 0;

  // Noticeable yet natural GPU-composited head motion synced to speech
  const motionStyle = useMemo<React.CSSProperties>(() => {
    if (isSpeaking) {
      const liftY = -2.5 - clampedOut * 5.5 + Math.sin(headPhase * 0.35) * 2.2;
      const swayX = Math.sin(headPhase * 0.22) * 3.0;
      const tiltDeg = Math.sin(headPhase * 0.28) * 1.15;
      const scale = 1.028 + clampedOut * 0.024;
      return {
        transform: `scale(${scale.toFixed(4)}) translate3d(${swayX.toFixed(2)}px, ${liftY.toFixed(2)}px, 0) rotate(${tiltDeg.toFixed(2)}deg)`,
        transition: "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)",
        willChange: "transform",
      };
    }

    const listenTilt = isListening && clampedIn > 0.06 ? clampedIn * 1.1 : 0;
    return {
      transform: `scale(1.018) rotate(${listenTilt.toFixed(2)}deg)`,
      transition: "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
      willChange: "transform",
    };
  }, [clampedIn, clampedOut, headPhase, isListening, isSpeaking]);

  // Show blink layer only when eyes should blink (avoiding full-mouth conflict on wide open vowel)
  const showBlink = isBlinking && viseme === "closed";

  const frameClass = `absolute inset-0 w-full h-full object-cover ${frames.objectPosition} pointer-events-none select-none`;

  return (
    <div className="absolute inset-0 bg-[#12171B] overflow-hidden select-none">
      {/* Multi-frame pixel-aligned talking & blinking portrait */}
      {!imgError ? (
        <div
          className={`absolute inset-0 ${!isSpeaking ? "presenter-breathe" : ""} ${
            isNodding ? "presenter-nod" : ""
          }`}
          style={motionStyle}
        >
          {/* Base closed mouth layer (always opacity 1 underneath so zero flicker) */}
          <img
            src={frames.closed}
            alt={`${presenterName}, FrontDesk AI presenter`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className={frameClass}
          />
          {/* Natural blink layer */}
          <img
            src={frames.blink}
            alt=""
            aria-hidden="true"
            className={`${frameClass} transition-opacity duration-75 ${
              showBlink ? "opacity-100" : "opacity-0"
            }`}
          />
          {/* Mid-speech parted mouth layer */}
          <img
            src={frames.mid}
            alt=""
            aria-hidden="true"
            className={`${frameClass} transition-opacity duration-75 ${
              !showBlink && viseme === "mid" ? "opacity-100" : "opacity-0"
            }`}
          />
          {/* Open-vowel speaking mouth layer */}
          <img
            src={frames.open}
            alt=""
            aria-hidden="true"
            className={`${frameClass} transition-opacity duration-75 ${
              !showBlink && viseme === "open" ? "opacity-100" : "opacity-0"
            }`}
          />
        </div>
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#0D1A18] via-[#112422] to-[#0B141A] flex items-center justify-center">
          <User className="w-20 h-20 text-teal-400/60" aria-hidden="true" />
        </div>
      )}

      {/* Subtle studio lighting lift synced with speaking energy */}
      <div
        className="absolute inset-0 pointer-events-none transition-opacity duration-150"
        style={{
          background:
            "radial-gradient(ellipse 68% 58% at 50% 34%, rgba(20, 184, 166, 0.20), transparent 72%)",
          opacity: isSpeaking ? 0.3 + clampedOut * 0.65 : isListening ? 0.18 : 0,
        }}
      />

      {/* Top & bottom contrast scrims for crisp legibility */}
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/50 via-black/15 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/65 via-black/25 to-transparent pointer-events-none" />

      {/* Clean non-overlapping presenter badge parked top-left below the header */}
      <div className="absolute top-[60px] sm:top-[64px] left-3.5 sm:left-5 z-20 flex flex-col items-start gap-1.5 pointer-events-none max-w-[65vw]">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-white text-xs font-medium shadow-md">
          <div className="flex items-center gap-0.5 h-3" aria-hidden="true">
            {BAR_WEIGHTS.map((w, idx) => {
              const barScale =
                isSpeaking || isListening
                  ? Math.max(
                      0.28,
                      Math.min(
                        1,
                        0.28 +
                          (isSpeaking
                            ? (0.35 + ((headPhase + idx * 2) % 5) * 0.16) * w
                            : activeLevel * w * 1.4)
                      )
                    )
                  : 0.28;
              return (
                <span
                  key={idx}
                  className={`w-0.5 h-3 rounded-full transition-transform duration-100 ${
                    isSpeaking
                      ? "bg-teal-300"
                      : isListening
                        ? "bg-emerald-300"
                        : "bg-white/50"
                  }`}
                  style={{ transform: `scaleY(${barScale.toFixed(3)})` }}
                />
              );
            })}
          </div>
          <span className="font-semibold">{presenterName}</span>
          <span className="text-white/75 hidden sm:inline">
            {simliConnecting
              ? "· Connecting HD…"
              : isSpeaking
                ? "· Speaking"
                : isListening
                  ? "· Listening"
                  : "· Ready"}
          </span>
        </div>

        {/* Owner-only quiet Simli notice (never shown to regular visitors) */}
        {ownerNotice && onOpenSettings && (
          <div className="pointer-events-auto inline-flex flex-wrap items-center gap-2 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-[11px] text-slate-200 max-w-xs">
            <span className="truncate max-w-[180px]">{ownerNotice}</span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-teal-300 hover:text-teal-200 font-semibold underline underline-offset-2 whitespace-nowrap"
            >
              Settings
            </button>
            {onRetrySimli && (
              <button
                type="button"
                onClick={onRetrySimli}
                className="text-white/85 hover:text-white font-medium underline underline-offset-2 whitespace-nowrap"
              >
                Retry HD
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
