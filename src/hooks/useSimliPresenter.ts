import { useCallback, useEffect, useRef, useState } from "react";
import { LogLevel, SimliClient } from "simli-client";
import type { ApiSettingsConfig } from "../types";
import { getApiUrl } from "../utils/backendUrl";

export type SimliConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "fallback";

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
  const connectingRef = useRef(false);
  const onSpeakingChangeRef = useRef(onSpeakingChange);

  useEffect(() => {
    onSpeakingChangeRef.current = onSpeakingChange;
  }, [onSpeakingChange]);

  const stopSimli = useCallback(async () => {
    connectingRef.current = false;
    setSimliSpeaking(false);
    if (clientRef.current) {
      try {
        await clientRef.current.stop();
      } catch {
        // ignore stop errors
      }
      clientRef.current = null;
    }
    setSimliState("idle");
  }, []);

  const startSimli = useCallback(async (): Promise<boolean> => {
    if (dataSaver || !apiSettings.enableSimliAvatar) {
      await stopSimli();
      return false;
    }

    if (clientRef.current && simliState === "connected") {
      return true;
    }

    if (connectingRef.current) {
      return false;
    }

    if (!apiSettings.simliFaceId.trim()) {
      setSimliNote("No Simli Face ID configured — using responsive studio presenter.");
      setSimliState("fallback");
      return false;
    }

    if (!videoRef.current || !audioRef.current) {
      setSimliState("fallback");
      return false;
    }

    connectingRef.current = true;
    setSimliState("connecting");
    setSimliNote(null);

    try {
      const response = await fetch(getApiUrl("/api/simli/token"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          faceId: apiSettings.simliFaceId.trim(),
          apiKeyOverride: apiSettings.simliApiKeyOverride.trim() || undefined,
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
          "Simli avatar service is unavailable on this host — using studio presenter."
        );
      }

      if (!response.ok || !data.session_token) {
        throw new Error(data.error || "Unable to create Simli session token.");
      }

      if (clientRef.current) {
        await clientRef.current.stop().catch(() => undefined);
        clientRef.current = null;
      }

      const client = new SimliClient(
        data.session_token,
        videoRef.current,
        audioRef.current,
        data.iceServers ?? null,
        LogLevel.ERROR,
        "livekit"
      );

      client.on("start", () => {
        setSimliState("connected");
        setSimliNote(null);
      });

      client.on("speaking", () => {
        setSimliSpeaking(true);
        onSpeakingChangeRef.current?.(true);
      });

      client.on("silent", () => {
        setSimliSpeaking(false);
        onSpeakingChangeRef.current?.(false);
      });

      client.on("stop", () => {
        setSimliSpeaking(false);
        onSpeakingChangeRef.current?.(false);
      });

      client.on("error", (detail) => {
        setSimliNote(
          detail || "Simli WebRTC stream interrupted — switched to studio presenter."
        );
        setSimliState("fallback");
        setSimliSpeaking(false);
      });

      client.on("startup_error", (detail) => {
        setSimliNote(
          detail || "Simli avatar could not connect — switched to studio presenter."
        );
        setSimliState("fallback");
        setSimliSpeaking(false);
      });

      clientRef.current = client;
      await client.start();
      setSimliState("connected");
      connectingRef.current = false;
      return true;
    } catch (err) {
      connectingRef.current = false;
      const msg =
        err instanceof Error
          ? err.message
          : "Simli session unavailable — using studio presenter fallback.";
      setSimliNote(msg);
      setSimliState("fallback");
      return false;
    }
  }, [
    apiSettings.enableSimliAvatar,
    apiSettings.simliApiKeyOverride,
    apiSettings.simliFaceId,
    dataSaver,
    simliState,
    stopSimli,
  ]);

  const sendPcm16Audio = useCallback((pcm16Bytes: Uint8Array): boolean => {
    const client = clientRef.current;
    if (!client || pcm16Bytes.length === 0) return false;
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
    isSimliActive: simliState === "connected" && !dataSaver && apiSettings.enableSimliAvatar,
    startSimli,
    stopSimli,
    sendPcm16Audio,
    clearAudioBuffer,
  };
}
