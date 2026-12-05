import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ApiSettingsConfig,
  AppMode,
  BlackboardLesson,
  BlackboardQuiz,
  ClientLiveMessage,
  CopilotState,
  LanguageCode,
  PresenterStatus,
  ServerLiveMessage,
  TranscriptEntry,
  VoiceRouteMode,
} from "../types";
import {
  computeRmsLevel,
  decodeAudioBlobTo16kPcm16,
  float32ToPcm16Base64,
  gemini24kBase64ToSimli16kPcm16,
  PcmAudioPlayer,
} from "../utils/audio";

interface UseLiveSessionOptions {
  mode: AppMode;
  language: LanguageCode;
  dataSaver: boolean;
  apiSettings: ApiSettingsConfig;
  isSimliActive: boolean;
  onStartSimli: () => Promise<boolean>;
  onSendSimliPcm16: (pcm16: Uint8Array) => boolean;
  onClearSimliBuffer: () => void;
  onCopilotUpdate: (update: CopilotState) => void;
  onBlackboardLesson: (lesson: BlackboardLesson) => void;
  onBlackboardQuiz: (quiz: BlackboardQuiz) => void;
}

export function useLiveSession({
  mode,
  language,
  dataSaver,
  apiSettings,
  isSimliActive,
  onStartSimli,
  onSendSimliPcm16,
  onClearSimliBuffer,
  onCopilotUpdate,
  onBlackboardLesson,
  onBlackboardQuiz,
}: UseLiveSessionOptions) {
  const [isConnected, setIsConnected] = useState(false);
  const [isMicActive, setIsMicActive] = useState(false);
  const [micAvailable, setMicAvailable] = useState(true);
  const [status, setStatus] = useState<PresenterStatus>("ready");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [inputLevel, setInputLevel] = useState(0);
  const [outputLevel, setOutputLevel] = useState(0);
  const [voiceRouteMode, setVoiceRouteMode] =
    useState<VoiceRouteMode>("gemini-fallback");

  const wsRef = useRef<WebSocket | null>(null);
  const playerRef = useRef<PcmAudioPlayer | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);

  const isMicActiveRef = useRef(false);
  const modeRef = useRef(mode);
  const languageRef = useRef(language);
  const dataSaverRef = useRef(dataSaver);
  const isSimliActiveRef = useRef(isSimliActive);
  const ijwiKeyRef = useRef(apiSettings.ijwiLabApiKeyOverride);

  // Buffers for Kinyarwanda IjwiLab TTS + instant fallback to Gemini native voice
  const rwTextBufferRef = useRef<string>("");
  const rwFallbackAudioQueueRef = useRef<string[]>([]);
  const rwTurnFailedRef = useRef<boolean>(false);
  const rwTtsQueueRef = useRef<Promise<void>>(Promise.resolve());
  const rwAbortControllerRef = useRef<AbortController | null>(null);

  const callbacksRef = useRef({
    onStartSimli,
    onSendSimliPcm16,
    onClearSimliBuffer,
    onCopilotUpdate,
    onBlackboardLesson,
    onBlackboardQuiz,
  });

  useEffect(() => {
    modeRef.current = mode;
    languageRef.current = language;
    dataSaverRef.current = dataSaver;
    isSimliActiveRef.current = isSimliActive;
    ijwiKeyRef.current = apiSettings.ijwiLabApiKeyOverride;

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const msg: ClientLiveMessage = { type: "context", mode, language };
      wsRef.current.send(JSON.stringify(msg));
    }

    if (language === "rw") {
      setVoiceRouteMode("simli-ijwilab");
    } else if (isSimliActive) {
      setVoiceRouteMode("simli-gemini");
    } else {
      setVoiceRouteMode("gemini-fallback");
    }
  }, [
    mode,
    language,
    dataSaver,
    isSimliActive,
    apiSettings.ijwiLabApiKeyOverride,
  ]);

  useEffect(() => {
    callbacksRef.current = {
      onStartSimli,
      onSendSimliPcm16,
      onClearSimliBuffer,
      onCopilotUpdate,
      onBlackboardLesson,
      onBlackboardQuiz,
    };
  }, [
    onStartSimli,
    onSendSimliPcm16,
    onClearSimliBuffer,
    onCopilotUpdate,
    onBlackboardLesson,
    onBlackboardQuiz,
  ]);

  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      if (playerRef.current) {
        setOutputLevel(playerRef.current.getOutputLevel());
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const appendTranscript = useCallback(
    (speaker: "user" | "assistant" | "system", text: string) => {
      if (!text.trim()) return;
      setTranscripts((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.speaker === speaker && !last.isFinal && speaker !== "system") {
          const updated = [...prev];
          updated[updated.length - 1] = {
            ...last,
            text: last.text + text,
            timestamp: Date.now(),
          };
          return updated;
        }
        return [
          ...prev,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            speaker,
            text: text.trimStart(),
            timestamp: Date.now(),
            isFinal: speaker === "system",
          },
        ];
      });
    },
    []
  );

  const finalizeActiveTranscripts = useCallback(() => {
    setTranscripts((prev) =>
      prev.map((entry) => (entry.isFinal ? entry : { ...entry, isFinal: true }))
    );
  }, []);

  const playGeminiNativeChunks = useCallback((chunks: string[]) => {
    for (const base64 of chunks) {
      if (isSimliActiveRef.current) {
        const pcm16 = gemini24kBase64ToSimli16kPcm16(base64);
        const sent = callbacksRef.current.onSendSimliPcm16(pcm16);
        if (!sent) {
          playerRef.current?.enqueueBase64Pcm(base64);
        }
      } else {
        playerRef.current?.enqueueBase64Pcm(base64, () => {
          setStatus((prev) => (prev === "explaining" ? "listening" : prev));
        });
      }
    }
  }, []);

  const dispatchIjwiLabSpeech = useCallback(
    (sentence: string) => {
      const cleanText = sentence
        .replace(/[*_`#]/g, "")
        .replace(/\s+/g, " ")
        .trim();
      if (!cleanText) return;

      rwTtsQueueRef.current = rwTtsQueueRef.current.then(async () => {
        if (rwTurnFailedRef.current) return;
        const controller = new AbortController();
        rwAbortControllerRef.current = controller;

        try {
          setStatus("explaining");
          const res = await fetch("/api/ijwilab/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: cleanText,
              lang: "rw",
              speakerId: 0,
              apiKeyOverride: ijwiKeyRef.current.trim() || undefined,
            }),
            signal: controller.signal,
          });

          if (!res.ok) {
            throw new Error(`IjwiLab TTS HTTP ${res.status}`);
          }

          const arrayBuffer = await res.arrayBuffer();
          const { pcm16, audioBuffer } = await decodeAudioBlobTo16kPcm16(arrayBuffer);

          setVoiceRouteMode("simli-ijwilab");
          // Discard fallback Gemini audio once IjwiLab audio succeeds
          rwFallbackAudioQueueRef.current = [];

          if (isSimliActiveRef.current) {
            const sent = callbacksRef.current.onSendSimliPcm16(pcm16);
            if (!sent) {
              playerRef.current?.enqueueAudioBuffer(audioBuffer, () => {
                setStatus((prev) => (prev === "explaining" ? "listening" : prev));
              });
            }
          } else {
            playerRef.current?.enqueueAudioBuffer(audioBuffer, () => {
              setStatus((prev) => (prev === "explaining" ? "listening" : prev));
            });
          }
        } catch (err) {
          if (controller.signal.aborted) return;
          console.warn("IjwiLab TTS fallback to Gemini native voice:", err);
          rwTurnFailedRef.current = true;
          setVoiceRouteMode("gemini-fallback");
          if (rwFallbackAudioQueueRef.current.length > 0) {
            const buffered = [...rwFallbackAudioQueueRef.current];
            rwFallbackAudioQueueRef.current = [];
            playGeminiNativeChunks(buffered);
          }
        }
      });
    },
    [playGeminiNativeChunks]
  );

  const stopMicrophone = useCallback(() => {
    isMicActiveRef.current = false;
    setIsMicActive(false);
    setInputLevel(0);

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    if (inputAudioCtxRef.current) {
      void inputAudioCtxRef.current.close();
      inputAudioCtxRef.current = null;
    }
    if (micStreamRef.current) {
      for (const track of micStreamRef.current.getTracks()) {
        track.stop();
      }
      micStreamRef.current = null;
    }
  }, []);

  const startMicrophone = useCallback(async (existingStream?: MediaStream) => {
    if (isMicActiveRef.current) return true;
    try {
      const stream = existingStream
        ? existingStream
        : await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
      if (!existingStream) {
        micStreamRef.current = stream;
      } else {
        // Clone/reference audio tracks without owning video tracks
        micStreamRef.current = new MediaStream(stream.getAudioTracks());
      }

      if (stream.getAudioTracks().length === 0) {
        throw new Error("No audio track available in microphone stream.");
      }

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      inputAudioCtxRef.current = inputCtx;
      if (inputCtx.state === "suspended") {
        await inputCtx.resume();
      }

      const source = inputCtx.createMediaStreamSource(
        new MediaStream(stream.getAudioTracks())
      );
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      source.connect(processor);
      processor.connect(inputCtx.destination);

      isMicActiveRef.current = true;
      setIsMicActive(true);
      setMicAvailable(true);

      processor.onaudioprocess = (event) => {
        if (!isMicActiveRef.current) return;
        const samples = event.inputBuffer.getChannelData(0);
        setInputLevel(computeRmsLevel(samples));

        if (wsRef.current?.readyState === WebSocket.OPEN) {
          const base64 = float32ToPcm16Base64(samples);
          const payload: ClientLiveMessage = { type: "audio", data: base64 };
          wsRef.current.send(JSON.stringify(payload));
        }
      };
      return true;
    } catch (err) {
      setMicAvailable(false);
      setIsMicActive(false);
      isMicActiveRef.current = false;
      const msg =
        err instanceof Error
          ? err.message
          : "Microphone access unavailable. You can still type or share your screen.";
      setErrorMessage(msg);
      return false;
    }
  }, []);

  const ensureSession = useCallback((): Promise<WebSocket> => {
    if (!dataSaverRef.current && !isSimliActiveRef.current) {
      void callbacksRef.current.onStartSimli();
    }

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      return Promise.resolve(wsRef.current);
    }

    return new Promise((resolve, reject) => {
      if (!playerRef.current) {
        playerRef.current = new PcmAudioPlayer();
      }
      playerRef.current.ensureContext();

      setErrorMessage(null);
      setStatus("connecting");

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${protocol}//${window.location.host}/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        const initMsg: ClientLiveMessage = {
          type: "init",
          mode: modeRef.current,
          language: languageRef.current,
        };
        ws.send(JSON.stringify(initMsg));
        setIsConnected(true);
        resolve(ws);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as ServerLiveMessage;
          switch (msg.type) {
            case "ready":
              setStatus("listening");
              break;
            case "status":
              setStatus(msg.status);
              break;
            case "audio":
              setStatus("explaining");
              if (languageRef.current === "rw" && !rwTurnFailedRef.current) {
                // Buffer Gemini audio for fallback while IjwiLab TTS synthesizes Kinyarwanda
                rwFallbackAudioQueueRef.current.push(msg.data);
              } else {
                playGeminiNativeChunks([msg.data]);
              }
              break;
            case "inputTranscript":
              appendTranscript("user", msg.text);
              break;
            case "outputTranscript":
              appendTranscript("assistant", msg.text);
              if (languageRef.current === "rw") {
                rwTextBufferRef.current += msg.text;
                // Stream sentence-by-sentence into IjwiLab TTS when a full clause finishes
                const match = rwTextBufferRef.current.match(/^([\s\S]*?[.!?]\s+)/);
                if (match && match[1].trim().length >= 24) {
                  const sentence = match[1];
                  rwTextBufferRef.current = rwTextBufferRef.current.slice(sentence.length);
                  dispatchIjwiLabSpeech(sentence);
                }
              }
              break;
            case "interrupted":
              rwAbortControllerRef.current?.abort();
              rwTextBufferRef.current = "";
              rwFallbackAudioQueueRef.current = [];
              rwTurnFailedRef.current = false;
              playerRef.current?.interrupt();
              callbacksRef.current.onClearSimliBuffer();
              finalizeActiveTranscripts();
              setStatus("listening");
              break;
            case "turnComplete":
              finalizeActiveTranscripts();
              if (languageRef.current === "rw") {
                const remainder = rwTextBufferRef.current.trim();
                rwTextBufferRef.current = "";
                if (remainder && !rwTurnFailedRef.current) {
                  dispatchIjwiLabSpeech(remainder);
                }
                rwTtsQueueRef.current = rwTtsQueueRef.current.then(() => {
                  rwTurnFailedRef.current = false;
                  rwFallbackAudioQueueRef.current = [];
                });
              }
              if (!playerRef.current?.isPlaying()) {
                setStatus("listening");
              }
              break;
            case "copilotUpdate":
              callbacksRef.current.onCopilotUpdate(msg.payload);
              break;
            case "blackboardLesson":
              callbacksRef.current.onBlackboardLesson(msg.payload);
              break;
            case "blackboardQuiz":
              callbacksRef.current.onBlackboardQuiz(msg.payload);
              break;
            case "error":
              setErrorMessage(msg.message);
              setStatus("error");
              break;
          }
        } catch (err) {
          console.error("Failed to parse WebSocket message:", err);
        }
      };

      ws.onerror = () => {
        setErrorMessage("Live connection interrupted. Please try reconnecting.");
        setStatus("error");
        reject(new Error("WebSocket error"));
      };

      ws.onclose = () => {
        setIsConnected(false);
        stopMicrophone();
        setStatus("ready");
        wsRef.current = null;
      };
    });
  }, [
    appendTranscript,
    dispatchIjwiLabSpeech,
    finalizeActiveTranscripts,
    playGeminiNativeChunks,
    stopMicrophone,
  ]);

  const disconnectSession = useCallback(() => {
    stopMicrophone();
    rwAbortControllerRef.current?.abort();
    rwTextBufferRef.current = "";
    rwFallbackAudioQueueRef.current = [];
    playerRef.current?.interrupt();
    callbacksRef.current.onClearSimliBuffer();
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsConnected(false);
    setStatus("ready");
  }, [stopMicrophone]);

  const toggleMicrophone = useCallback(async () => {
    if (!playerRef.current) {
      playerRef.current = new PcmAudioPlayer();
    }
    playerRef.current.ensureContext();

    if (isMicActiveRef.current) {
      isMicActiveRef.current = false;
      setIsMicActive(false);
      setInputLevel(0);
      if (micStreamRef.current) {
        for (const t of micStreamRef.current.getAudioTracks()) {
          t.enabled = false;
        }
      }
      return;
    }

    if (micStreamRef.current && micStreamRef.current.getAudioTracks().some((t) => t.readyState === "live")) {
      for (const t of micStreamRef.current.getAudioTracks()) {
        t.enabled = true;
      }
      isMicActiveRef.current = true;
      setIsMicActive(true);
      await ensureSession();
      return;
    }

    await ensureSession();
    await startMicrophone();
  }, [ensureSession, startMicrophone]);

  const sendTextPrompt = useCallback(
    async (text: string, displayInTranscript = true) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      if (!playerRef.current) {
        playerRef.current = new PcmAudioPlayer();
      }
      playerRef.current.ensureContext();

      if (displayInTranscript) {
        finalizeActiveTranscripts();
        appendTranscript("user", trimmed);
      }

      const ws = await ensureSession();
      const payload: ClientLiveMessage = { type: "text", text: trimmed };
      ws.send(JSON.stringify(payload));
    },
    [appendTranscript, ensureSession, finalizeActiveTranscripts]
  );

  const sendVideoFrame = useCallback((base64Jpeg: string) => {
    if (!base64Jpeg) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const payload: ClientLiveMessage = { type: "video", data: base64Jpeg };
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  const clearTranscripts = useCallback(() => {
    setTranscripts([]);
  }, []);

  useEffect(() => {
    return () => {
      stopMicrophone();
      rwAbortControllerRef.current?.abort();
      playerRef.current?.dispose();
      wsRef.current?.close();
    };
  }, [stopMicrophone]);

  return {
    isConnected,
    isMicActive,
    micAvailable,
    status,
    errorMessage,
    transcripts,
    inputLevel,
    outputLevel,
    voiceRouteMode,
    ensureSession,
    disconnectSession,
    toggleMicrophone,
    startMicrophone,
    stopMicrophone,
    sendTextPrompt,
    sendVideoFrame,
    clearTranscripts,
    clearError: () => setErrorMessage(null),
  };
}
