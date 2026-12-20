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
  const [envLevel, setEnvLevel] = useState(0);
  const [headPhase, setHeadPhase] = useState(0);

  const outputLevelRef = useRef(outputLevel);
  const isSpeakingRef = useRef(isSpeaking);
  outputLevelRef.current = outputLevel;
  isSpeakingRef.current = isSpeaking;

  // Reset image error state when switching presenters
  useEffect(() => {
    setImgError(false);
    setViseme("closed");
    setEnvLevel(0);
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

  // Real-time audio-locked lip-sync engine (45ms envelope sampler)
  // Mouth ONLY moves when real sound leaves the speakers — zero silent flapping.
  useEffect(() => {
    let smooth = 0;
    let phase = 0;
    let lastViseme: Viseme = "closed";
    let holdTicks = 0;

    const timer = window.setInterval(() => {
      const raw = Math.max(0, Math.min(1, outputLevelRef.current));
      // Fast attack on syllables, gentle natural release on pauses
      const coeff = raw > smooth ? 0.65 : 0.36;
      smooth = smooth + (raw - smooth) * coeff;
      if (smooth < 0.008) smooth = 0;

      setEnvLevel((prev) => (Math.abs(prev - smooth) > 0.015 ? smooth : prev));

      let target: Viseme;
      if (smooth >= 0.22) {
        target = "open";
      } else if (smooth >= 0.055) {
        target = "mid";
      } else {
        target = "closed";
      }

      // Brief 1-tick hysteresis keeps mouth smooth during quick consonant dips
      if (target !== lastViseme) {
        if (target === "closed" && holdTicks < 1 && smooth > 0.025) {
          holdTicks += 1;
        } else {
          holdTicks = 0;
          lastViseme = target;
          setViseme(target);
        }
      } else {
        holdTicks = 0;
      }

      if (smooth > 0.04) {
        phase = (phase + 1) % 360;
        setHeadPhase(phase);
      }
    }, 45);

    return () => {
      window.clearInterval(timer);
    };
  }, [presenterName]);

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

  const actuallySpeaking = envLevel >= 0.035;
  const clampedIn = Math.max(0, Math.min(1, inputLevel));
  const activeLevel = actuallySpeaking ? envLevel : isListening ? clampedIn : 0;

  // Natural GPU-composited head motion driven strictly by live speech energy
  const motionStyle = useMemo<React.CSSProperties>(() => {
    if (actuallySpeaking) {
      const liftY = -1.5 - envLevel * 5.0 + Math.sin(headPhase * 0.24) * 1.6;
      const swayX = Math.sin(headPhase * 0.14) * 2.2;
      const tiltDeg = Math.sin(headPhase * 0.18) * 0.85;
      const scale = 1.022 + envLevel * 0.022;
      return {
        transform: `scale(${scale.toFixed(4)}) translate3d(${swayX.toFixed(2)}px, ${liftY.toFixed(2)}px, 0) rotate(${tiltDeg.toFixed(2)}deg)`,
        transition: "transform 130ms cubic-bezier(0.22, 1, 0.36, 1)",
        willChange: "transform",
      };
    }

    const listenTilt = isListening && clampedIn > 0.06 ? clampedIn * 1.1 : 0;
    return {
      transform: `scale(1.016) rotate(${listenTilt.toFixed(2)}deg)`,
      transition: "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
      willChange: "transform",
    };
  }, [actuallySpeaking, clampedIn, envLevel, headPhase, isListening]);

  // Show blink layer only when eyes should blink (avoiding conflict on wide open vowel)
  const showBlink = isBlinking && viseme === "closed";

  const frameClass = `absolute inset-0 w-full h-full object-cover ${frames.objectPosition} pointer-events-none select-none`;

  return (
    <div className="absolute inset-0 bg-[#12171B] overflow-hidden select-none">
      {/* Multi-frame pixel-aligned talking & blinking portrait */}
      {!imgError ? (
        <div
          className={`absolute inset-0 ${!actuallySpeaking ? "presenter-breathe" : ""} ${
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
          opacity: actuallySpeaking ? 0.25 + envLevel * 0.65 : isListening ? 0.16 : 0,
        }}
      />

      {/* Top & bottom contrast scrims for crisp legibility */}
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/50 via-black/15 to-transparent pointer-events-none" />
      <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/65 via-black/25 to-transparent pointer-events-none" />

      {/* Clean non-overlapping presenter badge parked top-left below the header */}
      <div className="absolute top-[60px] sm:top-[64px] left-3.5 sm:left-5 z-20 flex flex-col items-start gap-1.5 pointer-events-none max-w-[calc(100%-124px)] sm:max-w-[65%]">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-white text-xs font-medium shadow-md">
          <div className="flex items-center gap-0.5 h-3" aria-hidden="true">
            {BAR_WEIGHTS.map((w, idx) => {
              const barScale =
                actuallySpeaking || isListening
                  ? Math.max(
                      0.28,
                      Math.min(1, 0.28 + activeLevel * w * 1.45)
                    )
                  : 0.28;
              return (
                <span
                  key={idx}
                  className={`w-0.5 h-3 rounded-full transition-transform duration-75 ${
                    actuallySpeaking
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
              : actuallySpeaking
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
