import { useCallback, useEffect, useRef, useState } from "react";
import { LogLevel, SimliClient } from "simli-client";
import type { ApiSettingsConfig, GeminiVoiceName } from "../types";
import { getApiUrl } from "../utils/backendUrl";

export type SimliConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "fallback";

export type PresenterMotion = "idle" | "listening" | "speaking";

export interface PresetSimliFace {
  name: string;
  role: string;
  id: string;
  gender: "male" | "female";
  defaultVoice: GeminiVoiceName;
  ijwiSpeakerId: number;
}

export interface VoicePreset {
  name: GeminiVoiceName;
  label: string;
  tone: string;
  gender: "male" | "female";
  ijwiSpeakerId: number;
}

export const VOICE_PRESETS: VoicePreset[] = [
  { name: "Orus", label: "Orus", tone: "Steady male", gender: "male", ijwiSpeakerId: 1 },
  { name: "Charon", label: "Charon", tone: "Calm deep male", gender: "male", ijwiSpeakerId: 1 },
  { name: "Puck", label: "Puck", tone: "Upbeat male", gender: "male", ijwiSpeakerId: 1 },
  { name: "Kore", label: "Kore", tone: "Warm female", gender: "female", ijwiSpeakerId: 0 },
  { name: "Aoede", label: "Aoede", tone: "Natural female", gender: "female", ijwiSpeakerId: 0 },
  { name: "Zephyr", label: "Zephyr", tone: "Bright female", gender: "female", ijwiSpeakerId: 0 },
];

export const PRESET_SIMLI_FACES: PresetSimliFace[] = [
  {
    name: "Lukas",
    role: "Male · Tech",
    id: "a36d66df-a23d-4569-996b-d0e990019857",
    gender: "male",
    defaultVoice: "Orus",
    ijwiSpeakerId: 1,
  },
  {
    name: "Mateo",
    role: "Male · Tutor",
    id: "99767950-9d68-4783-a305-9118006d3363",
    gender: "male",
    defaultVoice: "Puck",
    ijwiSpeakerId: 1,
  },
  {
    name: "Anna",
    role: "Female · Guide",
    id: "14c60d62-6ebf-424d-b626-1f4f91c33b04",
    gender: "female",
    defaultVoice: "Kore",
    ijwiSpeakerId: 0,
  },
  {
    name: "Zahra",
    role: "Female · Sharp",
    id: "a6d08e06-038a-4b32-84ae-b02e0f0f1140",
    gender: "female",
    defaultVoice: "Aoede",
    ijwiSpeakerId: 0,
  },
  {
    name: "Elena",
    role: "Female · Coach",
    id: "80459b57-2d66-4ca7-8682-59e1c649bc53",
    gender: "female",
    defaultVoice: "Zephyr",
    ijwiSpeakerId: 0,
  },
  {
    name: "Claire",
    role: "Female · Helper",
    id: "5a83913c-411b-4afd-8432-b7d685e2aee6",
    gender: "female",
    defaultVoice: "Kore",
    ijwiSpeakerId: 0,
  },
];

export const DEFAULT_MALE_FACE_ID = PRESET_SIMLI_FACES[0].id;
export const DEFAULT_VOICE_NAME: GeminiVoiceName = "Orus";

interface UseSimliPresenterOptions {
  apiSettings: ApiSettingsConfig;
  dataSaver: boolean;
  onSpeakingChange?: (speaking: boolean) => void;
}

export function useSimliPresenter({
  apiSettings,
  dataSaver,
  onSpeakingChange,
}: UseSimliPresenterOptions) {
  const [simliState, setSimliState] = useState<SimliConnectionState>("idle");
  const [simliSpeaking, setSimliSpeaking] = useState(false);
  const [simliNote, setSimliNote] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const clientRef = useRef<SimliClient | null>(null);
  const activeRef = useRef(false);
  const simliStateRef = useRef<SimliConnectionState>("idle");
  const activeFaceIdRef = useRef<string>("");
  const connectingPromiseRef = useRef<Promise<boolean> | null>(null);
  const nodResetTimerRef = useRef<number | null>(null);
  const lastMotionRef = useRef<PresenterMotion>("idle");
  const onSpeakingChangeRef = useRef(onSpeakingChange);
  const settingsRef = useRef(apiSettings);
  const dataSaverRef = useRef(dataSaver);

  useEffect(() => {
    onSpeakingChangeRef.current = onSpeakingChange;
  }, [onSpeakingChange]);

  useEffect(() => {
    settingsRef.current = apiSettings;
    dataSaverRef.current = dataSaver;
  }, [apiSettings, dataSaver]);

  const setStateSynced = useCallback((next: SimliConnectionState) => {
    simliStateRef.current = next;
    activeRef.current = next === "connected";
    setSimliState(next);
  }, []);

  const ensureMediaPlayback = useCallback(() => {
    if (videoRef.current) {
      // Keep video muted so browsers always autoplay decoded human frames immediately; audio plays on audioRef
      videoRef.current.muted = true;
      void videoRef.current.play().catch(() => undefined);
    }
    if (audioRef.current) {
      void audioRef.current.play().catch(() => undefined);
    }
  }, []);

  const stopSimli = useCallback(async () => {
    if (nodResetTimerRef.current) {
      window.clearTimeout(nodResetTimerRef.current);
      nodResetTimerRef.current = null;
    }
    connectingPromiseRef.current = null;
    activeFaceIdRef.current = "";
    activeRef.current = false;
    setSimliSpeaking(false);
    if (clientRef.current) {
      const existing = clientRef.current;
      clientRef.current = null;
      try {
        await existing.stop();
      } catch {
        // ignore stop errors
      }
    }
    setStateSynced("idle");
  }, [setStateSynced]);

  const startSimli = useCallback(
    async (faceIdOverride?: string, forceRestart = false): Promise<boolean> => {
      const currentSettings = settingsRef.current;
      const targetFaceId = (
        faceIdOverride ?? currentSettings.simliFaceId
      ).trim();

      if (dataSaverRef.current || !currentSettings.enableSimliAvatar) {
        await stopSimli();
        return false;
      }

      if (
        !forceRestart &&
        clientRef.current &&
        activeRef.current &&
        activeFaceIdRef.current === targetFaceId
      ) {
        ensureMediaPlayback();
        return true;
      }

      if (!forceRestart && connectingPromiseRef.current) {
        return connectingPromiseRef.current;
      }

      if (!targetFaceId) {
        setSimliNote("No live presenter Face ID set — using portrait.");
        setStateSynced("fallback");
        return false;
      }

      if (!videoRef.current || !audioRef.current) {
        setStateSynced("fallback");
        return false;
      }

      if (forceRestart && clientRef.current) {
        const previous = clientRef.current;
        clientRef.current = null;
        activeRef.current = false;
        setSimliSpeaking(false);
        await previous.stop().catch(() => undefined);
      }

      setStateSynced("connecting");
      setSimliNote(null);

      const orientation =
        typeof window !== "undefined" && window.innerWidth < 768
          ? "portrait"
          : "landscape";

      const connectPromise = (async (): Promise<boolean> => {
        try {
          const response = await fetch(getApiUrl("/api/simli/token"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              faceId: targetFaceId,
              apiKeyOverride:
                currentSettings.simliApiKeyOverride.trim() || undefined,
              orientation,
            }),
          });

          const rawText = await response.text();
          let data: {
            session_token?: string;
            iceServers?: RTCIceServer[] | null;
            error?: string;
          } = {};
          try {
            data = JSON.parse(rawText);
          } catch {
            throw new Error(
              "Live presenter server unavailable — switched to portrait."
            );
          }

          if (!response.ok || !data.session_token) {
            throw new Error(
              data.error || "Unable to create live presenter session."
            );
          }

          if (!videoRef.current || !audioRef.current) {
            setStateSynced("fallback");
            return false;
          }

          if (clientRef.current) {
            await clientRef.current.stop().catch(() => undefined);
            clientRef.current = null;
          }

          const videoEl = videoRef.current;
          const audioEl = audioRef.current;
          videoEl.muted = true;
          videoEl.playsInline = true;

          // Safety net: promote to connected as soon as video element actually decodes frames
          const onVideoReady = () => {
            if (videoEl.videoWidth > 0 && clientRef.current) {
              void videoEl.play().catch(() => undefined);
              activeFaceIdRef.current = targetFaceId;
              setStateSynced("connected");
              setSimliNote(null);
            }
          };
          videoEl.addEventListener("loadeddata", onVideoReady, { once: true });
          videoEl.addEventListener("playing", onVideoReady, { once: true });

          const attachAndStart = async (
            transportMode: "livekit" | "p2p",
            token: string,
            ice: RTCIceServer[] | null
          ) => {
            const client = new SimliClient(
              token,
              videoEl,
              audioEl,
              ice,
              LogLevel.ERROR,
              transportMode
            );

            client.on("start", () => {
              if (clientRef.current !== client) return;
              activeFaceIdRef.current = targetFaceId;
              setStateSynced("connected");
              setSimliNote(null);
              ensureMediaPlayback();
            });

            client.on("speaking", () => {
              if (clientRef.current !== client) return;
              setSimliSpeaking(true);
              onSpeakingChangeRef.current?.(true);
            });

            client.on("silent", () => {
              if (clientRef.current !== client) return;
              setSimliSpeaking(false);
              onSpeakingChangeRef.current?.(false);
            });

            client.on("stop", () => {
              if (clientRef.current !== client) return;
              activeRef.current = false;
              setSimliSpeaking(false);
              onSpeakingChangeRef.current?.(false);
            });

            client.on("error", (detail) => {
              if (clientRef.current !== client) return;
              console.warn("Simli error:", detail);
              setSimliNote(
                detail || "Live video interrupted — tap Retry for live human."
              );
              setStateSynced("fallback");
              setSimliSpeaking(false);
            });

            client.on("startup_error", (detail) => {
              if (clientRef.current !== client) return;
              console.warn(`Simli ${transportMode} startup_error:`, detail);
            });

            clientRef.current = client;
            await client.start();
            return client;
          };

          let startedClient: SimliClient | null = null;
          try {
            try {
              startedClient = await attachAndStart(
                "livekit",
                data.session_token,
                data.iceServers ?? null
              );
            } catch (livekitErr) {
              console.warn("Simli LiveKit failed, retrying with P2P TURN:", livekitErr);
              const prevClient = clientRef.current as SimliClient | null;
              if (prevClient) {
                await prevClient.stop().catch(() => undefined);
                clientRef.current = null;
              }
              const retryRes = await fetch(getApiUrl("/api/simli/token"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  faceId: targetFaceId,
                  apiKeyOverride:
                    currentSettings.simliApiKeyOverride.trim() || undefined,
                  orientation,
                }),
              });
              const retryData = (await retryRes.json()) as {
                session_token?: string;
                iceServers?: RTCIceServer[] | null;
              };
              const retryToken = retryData.session_token || data.session_token;
              startedClient = await attachAndStart(
                "p2p",
                retryToken,
                retryData.iceServers ?? data.iceServers ?? null
              );
            }
          } finally {
            videoEl.removeEventListener("loadeddata", onVideoReady);
            videoEl.removeEventListener("playing", onVideoReady);
          }

          if (!startedClient || clientRef.current !== startedClient) return false;
          activeFaceIdRef.current = targetFaceId;
          setStateSynced("connected");
          ensureMediaPlayback();
          return true;
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : "Live presenter unavailable — tap Retry.";
          console.warn("Simli presenter failed to start:", msg);
          setSimliNote(msg);
          setStateSynced("fallback");
          return false;
        } finally {
          connectingPromiseRef.current = null;
        }
      })();

      connectingPromiseRef.current = connectPromise;
      return connectPromise;
    },
    [ensureMediaPlayback, setStateSynced, stopSimli]
  );

  const waitUntilReady = useCallback(
    async (timeoutMs = 1800): Promise<boolean> => {
      if (activeRef.current && clientRef.current) return true;
      const inflight = connectingPromiseRef.current;
      if (!inflight) return false;
      return Promise.race([
        inflight,
        new Promise<boolean>((resolve) =>
          window.setTimeout(() => resolve(activeRef.current), timeoutMs)
        ),
      ]);
    },
    []
  );

  const setPresenterMotion = useCallback((motion: PresenterMotion) => {
    const client = clientRef.current;
    lastMotionRef.current = motion;
    if (!client || !activeRef.current) return;
    try {
      if (motion === "listening") {
        client.setCamera(
          { zoom: 1.06, rot_x_off: -2.0, pos_y_off: 0.04 },
          { lerpSeconds: 0.55 }
        );
      } else if (motion === "speaking") {
        client.setCamera(
          { zoom: 1.01, rot_x_off: 0, pos_y_off: 0 },
          { lerpSeconds: 0.45 }
        );
      } else {
        client.setCamera(null, { lerpSeconds: 0.65 });
      }
    } catch {
      // Safe no-op on non-Trinity-2 custom faces
    }
  }, []);

  const triggerNod = useCallback(() => {
    const client = clientRef.current;
    if (!client || !activeRef.current) return;
    try {
      client.setCamera(
        { zoom: 1.07, rot_x_off: 4.5, pos_y_off: 0.08 },
        { lerpSeconds: 0.16 }
      );
      if (nodResetTimerRef.current) {
        window.clearTimeout(nodResetTimerRef.current);
      }
      nodResetTimerRef.current = window.setTimeout(() => {
        if (clientRef.current && activeRef.current) {
          setPresenterMotion(lastMotionRef.current);
        }
      }, 240);
    } catch {
      // Safe no-op on non-Trinity-2 custom faces
    }
  }, [setPresenterMotion]);

  const sendPcm16Audio = useCallback((pcm16Bytes: Uint8Array): boolean => {
    const client = clientRef.current;
    if (!client || !activeRef.current || pcm16Bytes.length === 0) return false;
    try {
      // Chunk into 4096-byte (128ms @ 16kHz mono) WebRTC DataChannel frames
      const CHUNK_SIZE = 4096;
      for (let offset = 0; offset < pcm16Bytes.length; offset += CHUNK_SIZE) {
        const slice = pcm16Bytes.subarray(
          offset,
          Math.min(offset + CHUNK_SIZE, pcm16Bytes.length)
        );
        client.sendAudioData(slice);
      }
      return true;
    } catch {
      return false;
    }
  }, []);

  const clearAudioBuffer = useCallback(() => {
    try {
      clientRef.current?.ClearBuffer();
    } catch {
      // ignore
    }
    setSimliSpeaking(false);
  }, []);

  // Automatically pause Simli video frames when Data-Saver Mode is enabled
  useEffect(() => {
    if (dataSaver || !apiSettings.enableSimliAvatar) {
      void stopSimli();
    }
  }, [dataSaver, apiSettings.enableSimliAvatar, stopSimli]);

  useEffect(() => {
    return () => {
      void stopSimli();
    };
  }, [stopSimli]);

  return {
    videoRef,
    audioRef,
    simliState,
    simliSpeaking,
    simliNote,
    isSimliActive:
      simliState === "connected" && !dataSaver && apiSettings.enableSimliAvatar,
    startSimli,
    waitUntilReady,
    stopSimli,
    sendPcm16Audio,
    clearAudioBuffer,
    setPresenterMotion,
    triggerNod,
  };
}
