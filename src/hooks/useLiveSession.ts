import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AgentTaskOutcome,
  ApiSettingsConfig,
  AppMode,
  BlackboardLesson,
  BlackboardQuiz,
  ClientLiveMessage,
  ContentFormat,
  ConversationContextMemory,
  CopilotState,
  ExplanationDepth,
  InteractionFormat,
  LanguageCode,
  LongFormPlan,
  MissionId,
  PresenterStatus,
  ProactivityLevel,
  ProjectEnquiryRecord,
  ResearchResult,
  ReturningUserContext,
  ServerLiveMessage,
  SupportTicketRecord,
  TranscriptEntry,
  VoiceRouteMode,
} from "../types";
import {
  computeRmsLevel,
  createSafeAudioContext,
  decodeAudioBlobTo16kPcm16,
  float32ToPcm16Base64,
  gemini24kBase64ToSimli16kPcm16,
  PcmAudioPlayer,
  resampleFloat32To16kPcm16Bytes,
  uint8ToBase64,
} from "../utils/audio";
import {
  getApiUrl,
  getBackendUrlSource,
  getEffectiveBackendOrigin,
  getLiveWsUrl,
} from "../utils/backendUrl";

interface UseLiveSessionOptions {
  mode: AppMode;
  mission: MissionId;
  language: LanguageCode;
  proactivity: ProactivityLevel;
  simpleLanguage: boolean;
  depthLevel: ExplanationDepth;
  responseFormat: InteractionFormat;
  contentFormat?: ContentFormat;
  returningUserContext?: ReturningUserContext;
  dataSaver: boolean;
  apiSettings: ApiSettingsConfig;
  hasIjwiLabServerKey?: boolean;
  isSimliActive: boolean;
  onStartSimli: () => Promise<boolean>;
  onSendSimliPcm16: (pcm16: Uint8Array) => boolean;
  onClearSimliBuffer: () => void;
  onCopilotUpdate: (update: CopilotState) => void;
  onBlackboardLesson: (lesson: BlackboardLesson) => void;
  onBlackboardQuiz: (quiz: BlackboardQuiz) => void;
  onResearchResult?: (result: ResearchResult) => void;
  onAgentOutcome?: (outcome: AgentTaskOutcome) => void;
  onLongFormPlan?: (plan: LongFormPlan) => void;
  onConversationMemory?: (memory: ConversationContextMemory) => void;
  onProjectEnquiry?: (enquiry: ProjectEnquiryRecord) => void;
  onSupportTicket?: (ticket: SupportTicketRecord) => void;
}

interface DecodedTtsAudio {
  pcm16: Uint8Array;
  audioBuffer: AudioBuffer;
}

export function useLiveSession({
  mode,
  mission,
  language,
  proactivity,
  simpleLanguage,
  depthLevel,
  responseFormat,
  contentFormat = "conversation",
  returningUserContext,
  dataSaver,
  apiSettings,
  hasIjwiLabServerKey = false,
  isSimliActive,
  onStartSimli,
  onSendSimliPcm16,
  onClearSimliBuffer,
  onCopilotUpdate,
  onBlackboardLesson,
  onBlackboardQuiz,
  onResearchResult,
  onAgentOutcome,
  onLongFormPlan,
  onConversationMemory,
  onProjectEnquiry,
  onSupportTicket,
}: UseLiveSessionOptions) {
  const [isConnected, setIsConnected] = useState(false);
  const [isMicActive, setIsMicActive] = useState(false);
  const [micAvailable, setMicAvailable] = useState(true);
  const [status, setStatus] = useState<PresenterStatus>("ready");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [inputLevel, setInputLevel] = useState(0);
  const [outputLevel, setOutputLevel] = useState(0);
  const [isNodding, setIsNodding] = useState(false);
  const [microAckText, setMicroAckText] = useState<string | null>(null);
  const [voiceRouteMode, setVoiceRouteMode] =
    useState<VoiceRouteMode>("gemini-fallback");
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [isAudioSuspended, setIsAudioSuspended] = useState(false);
  const [turnFinishedCount, setTurnFinishedCount] = useState(0);
  const [lastUserInputAt, setLastUserInputAt] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const playerRef = useRef<PcmAudioPlayer | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);

  const isMicActiveRef = useRef(false);
  const isReconnectingVoiceRef = useRef(false);
  const statusRef = useRef<PresenterStatus>("ready");
  const modeRef = useRef(mode);
  const missionRef = useRef(mission);
  const languageRef = useRef(language);
  const proactivityRef = useRef(proactivity);
  const simpleLanguageRef = useRef(simpleLanguage);
  const depthLevelRef = useRef(depthLevel);
  const responseFormatRef = useRef(responseFormat);
  const contentFormatRef = useRef<ContentFormat>(contentFormat);
  const returningUserContextRef = useRef<ReturningUserContext | undefined>(
    returningUserContext
  );
  const dataSaverRef = useRef(dataSaver);
  const isSimliActiveRef = useRef(isSimliActive);
  const ijwiKeyRef = useRef(apiSettings.ijwiLabApiKeyOverride);
  const hasIjwiLabServerKeyRef = useRef(hasIjwiLabServerKey);
  const voiceNameRef = useRef(apiSettings.voiceName);
  const connectingPromiseRef = useRef<Promise<WebSocket> | null>(null);

  // Audio-locked live subtitle reveal queue (keeps captions paced to real speaker audio)
  const pendingCaptionRef = useRef<string>("");
  const captionTurnDoneRef = useRef<boolean>(false);
  const captionCharAccumRef = useRef<number>(0);
  const lastCaptionTickRef = useRef<number>(0);

  // Parallel-fetch, ordered-playback pipeline for Kinyarwanda IjwiLab TTS
  const rwTextBufferRef = useRef<string>("");
  const rwFallbackAudioQueueRef = useRef<string[]>([]);
  const rwTurnFailedRef = useRef<boolean>(false);
  const rwDisabledKeyRef = useRef<string | null>(null);
  const rwPlaybackChainRef = useRef<Promise<void>>(Promise.resolve());
  const rwActiveControllersRef = useRef<Set<AbortController>>(new Set());

  // Pre-cached ultra-short Kinyarwanda micro-acknowledgment ("Yego.") & VAD state
  const rwMicroAckCacheRef = useRef<DecodedTtsAudio | null>(null);
  const rwMicroAckWarmingRef = useRef<boolean>(false);
  const userIsSpeakingRef = useRef<boolean>(false);
  const lastSpeechAtRef = useRef<number>(0);
  const lastMicroAckAtRef = useRef<number>(0);
  const nodTimerRef = useRef<number | null>(null);
  const ackTextTimerRef = useRef<number | null>(null);
  const lastAssistantTurnEndedAtRef = useRef<number>(0);
  const silenceCheckCountRef = useRef<number>(0);
  const hasAssistantSpokenRef = useRef<boolean>(false);

  const callbacksRef = useRef({
    onStartSimli,
    onSendSimliPcm16,
    onClearSimliBuffer,
    onCopilotUpdate,
    onBlackboardLesson,
    onBlackboardQuiz,
    onResearchResult,
    onAgentOutcome,
    onLongFormPlan,
    onConversationMemory,
    onProjectEnquiry,
    onSupportTicket,
  });

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    const prevKey = ijwiKeyRef.current.trim();
    const nextKey = apiSettings.ijwiLabApiKeyOverride.trim();
    modeRef.current = mode;
    missionRef.current = mission;
    languageRef.current = language;
    proactivityRef.current = proactivity;
    simpleLanguageRef.current = simpleLanguage;
    depthLevelRef.current = depthLevel;
    responseFormatRef.current = responseFormat;
    contentFormatRef.current = contentFormat;
    returningUserContextRef.current = returningUserContext;
    dataSaverRef.current = dataSaver;
    isSimliActiveRef.current = isSimliActive;
    ijwiKeyRef.current = apiSettings.ijwiLabApiKeyOverride;
    hasIjwiLabServerKeyRef.current = hasIjwiLabServerKey;
    if (voiceNameRef.current !== apiSettings.voiceName) {
      voiceNameRef.current = apiSettings.voiceName;
      // Clear cached micro-ack so next Kinyarwanda ack matches new voice gender
      rwMicroAckCacheRef.current = null;
    }

    // Reset exhaustion cache if the user provided a different IjwiLab key
    if (prevKey !== nextKey) {
      rwDisabledKeyRef.current = null;
      rwTurnFailedRef.current = false;
      setVoiceNotice(null);
    }

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const msg: ClientLiveMessage = {
        type: "context",
        mode,
        language,
        mission,
        proactivity,
        simpleLanguage,
        depthLevel,
        responseFormat,
        contentFormat,
        returningUserContext,
      };
      wsRef.current.send(JSON.stringify(msg));
    }

    const ijwiDisabled =
      (!nextKey && !hasIjwiLabServerKey) ||
      (rwDisabledKeyRef.current !== null && rwDisabledKeyRef.current === nextKey);
    if (language === "rw" && !ijwiDisabled) {
      setVoiceRouteMode("simli-ijwilab");
    } else if (isSimliActive) {
      setVoiceRouteMode("simli-gemini");
    } else {
      setVoiceRouteMode("gemini-fallback");
    }
  }, [
    mode,
    mission,
    language,
    proactivity,
    simpleLanguage,
    depthLevel,
    responseFormat,
    contentFormat,
    returningUserContext,
    dataSaver,
    isSimliActive,
    apiSettings.ijwiLabApiKeyOverride,
    apiSettings.voiceName,
    hasIjwiLabServerKey,
  ]);

  useEffect(() => {
    callbacksRef.current = {
      onStartSimli,
      onSendSimliPcm16,
      onClearSimliBuffer,
      onCopilotUpdate,
      onBlackboardLesson,
      onBlackboardQuiz,
      onResearchResult,
      onAgentOutcome,
      onLongFormPlan,
      onConversationMemory,
      onProjectEnquiry,
      onSupportTicket,
    };
  }, [
    onStartSimli,
    onSendSimliPcm16,
    onClearSimliBuffer,
    onCopilotUpdate,
    onBlackboardLesson,
    onBlackboardQuiz,
    onResearchResult,
    onAgentOutcome,
    onLongFormPlan,
    onConversationMemory,
    onProjectEnquiry,
    onSupportTicket,
  ]);



  const isIjwiDisabledForCurrentKey = useCallback(() => {
    const currentKey = ijwiKeyRef.current.trim();
    if (!currentKey && !hasIjwiLabServerKeyRef.current) {
      return true;
    }
    return rwDisabledKeyRef.current !== null && rwDisabledKeyRef.current === currentKey;
  }, []);

  const disableIjwiForCurrentKey = useCallback((reason: string) => {
    rwDisabledKeyRef.current = ijwiKeyRef.current.trim();
    rwTurnFailedRef.current = true;
    setVoiceRouteMode(isSimliActiveRef.current ? "simli-gemini" : "gemini-fallback");
    setVoiceNotice(reason);
  }, []);

  const warmKinyarwandaMicroAck = useCallback(async () => {
    if (
      rwMicroAckCacheRef.current ||
      rwMicroAckWarmingRef.current ||
      isIjwiDisabledForCurrentKey()
    ) {
      return;
    }
    rwMicroAckWarmingRef.current = true;
    try {
      const ijwiSpeakerId =
        voiceNameRef.current === "Orus" ||
        voiceNameRef.current === "Charon" ||
        voiceNameRef.current === "Puck"
          ? 1
          : 0;
      const res = await fetch(getApiUrl("/api/ijwilab/tts"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "Yego.",
          lang: "rw",
          speakerId: ijwiSpeakerId,
          apiKeyOverride: ijwiKeyRef.current.trim() || undefined,
        }),
      });
      if (!res.ok) {
        if (res.status === 402) {
          disableIjwiForCurrentKey(
            "IjwiLab TTS has 0 tokens remaining — using Gemini native voice automatically. Add a funded key in API Settings anytime."
          );
        } else if (res.status === 401 || res.status === 403) {
          disableIjwiForCurrentKey(
            "IjwiLab API key rejected — using Gemini native voice automatically."
          );
        }
        return;
      }
      const arr = await res.arrayBuffer();
      rwMicroAckCacheRef.current = await decodeAudioBlobTo16kPcm16(arr);
    } catch {
      // optional pre-warm; soft WebAudio cue handles fallback
    } finally {
      rwMicroAckWarmingRef.current = false;
    }
  }, [disableIjwiForCurrentKey, isIjwiDisabledForCurrentKey]);

  const triggerVadMicroReaction = useCallback(() => {
    const now = performance.now();
    if (now - lastMicroAckAtRef.current < 1600) return;
    lastMicroAckAtRef.current = now;

    setIsNodding(true);
    if (nodTimerRef.current) window.clearTimeout(nodTimerRef.current);
    nodTimerRef.current = window.setTimeout(() => setIsNodding(false), 700);

    const ackPhrase =
      languageRef.current === "rw"
        ? "Yego..."
        : languageRef.current === "fr"
          ? "Oui..."
          : "Mm-hm...";
    setMicroAckText(ackPhrase);
    if (ackTextTimerRef.current) window.clearTimeout(ackTextTimerRef.current);
    ackTextTimerRef.current = window.setTimeout(() => setMicroAckText(null), 950);

    if (
      languageRef.current === "rw" &&
      rwMicroAckCacheRef.current &&
      !playerRef.current?.isPlaying()
    ) {
      const cached = rwMicroAckCacheRef.current;
      if (isSimliActiveRef.current) {
        const sent = callbacksRef.current.onSendSimliPcm16(cached.pcm16);
        if (!sent) {
          playerRef.current?.enqueueAudioBuffer(cached.audioBuffer);
        }
      } else {
        playerRef.current?.enqueueAudioBuffer(cached.audioBuffer);
      }
      return;
    }

    playerRef.current?.playWarmAckCue();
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

  // Drive outputLevel + audio-locked subtitle reveal strictly from the real playback clock
  useEffect(() => {
    let rafId = 0;
    let lastSuspendedCheck = 0;
    const tick = (now: number) => {
      const dtSec =
        lastCaptionTickRef.current > 0
          ? Math.min(0.1, (now - lastCaptionTickRef.current) / 1000)
          : 0;
      lastCaptionTickRef.current = now;

      const player = playerRef.current;
      if (player) {
        setOutputLevel(player.getOutputLevel());
        if (now - lastSuspendedCheck > 400) {
          lastSuspendedCheck = now;
          const suspended = player.isContextSuspended();
          setIsAudioSuspended((prev) => (prev === suspended ? prev : suspended));
        }
      }

      const pending = pendingCaptionRef.current;
      if (pending.length > 0) {
        const playingNow = Boolean(player?.isActuallyPlaying());
        const simliActive = isSimliActiveRef.current;

        if (playingNow || simliActive) {
          const remainingSec = playingNow
            ? player?.getRemainingPlaybackSec() ?? 0
            : 0;
          // Match exact spoken rate when audio duration is known; clamp safely to human pace
          const charsPerSec =
            playingNow && remainingSec > 0.12
              ? Math.min(22, Math.max(9.5, pending.length / remainingSec))
              : 14;

          captionCharAccumRef.current += dtSec * charsPerSec;
          const count = Math.floor(captionCharAccumRef.current);
          if (count > 0) {
            // Snap cleanly to the nearest word boundary when close so words never tear awkwardly
            let cut = Math.min(count, pending.length);
            if (cut < pending.length) {
              const nextSpace = pending.indexOf(" ", cut);
              if (nextSpace !== -1 && nextSpace - cut <= 6) {
                cut = nextSpace + 1;
              }
            }
            const slice = pending.slice(0, cut);
            pendingCaptionRef.current = pending.slice(cut);
            captionCharAccumRef.current = Math.max(
              0,
              captionCharAccumRef.current - cut
            );
            appendTranscript("assistant", slice);
          }
        } else if (captionTurnDoneRef.current && !player?.isPlaying()) {
          // Audio finished playing completely — reveal any final trailing chars cleanly
          pendingCaptionRef.current = "";
          captionCharAccumRef.current = 0;
          captionTurnDoneRef.current = false;
          appendTranscript("assistant", pending);
          finalizeActiveTranscripts();
          setTurnFinishedCount((c) => c + 1);
        }
      } else if (
        captionTurnDoneRef.current &&
        !player?.isPlaying() &&
        !isSimliActiveRef.current
      ) {
        captionTurnDoneRef.current = false;
        finalizeActiveTranscripts();
        setTurnFinishedCount((c) => c + 1);
      }

      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [appendTranscript, finalizeActiveTranscripts]);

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

  const abortPendingIjwiRequests = useCallback(() => {
    for (const controller of rwActiveControllersRef.current) {
      controller.abort();
    }
    rwActiveControllersRef.current.clear();
  }, []);

  /**
   * Parallel-fetch, ordered-playback streaming sentence queue for Kinyarwanda IjwiLab TTS.
   * Each sentence begins fetching immediately while prior sentences play into Simli/Audio.
   */
  const dispatchIjwiLabSentence = useCallback(
    (sentence: string) => {
      if (isIjwiDisabledForCurrentKey()) {
        if (rwFallbackAudioQueueRef.current.length > 0) {
          const buffered = [...rwFallbackAudioQueueRef.current];
          rwFallbackAudioQueueRef.current = [];
          playGeminiNativeChunks(buffered);
        }
        return;
      }

      const cleanText = sentence
        .replace(/[*_`#]/g, "")
        .replace(/\s+/g, " ")
        .trim();
      if (!cleanText || !/[a-zA-Z0-9À-ÿ]/.test(cleanText)) return;

      const controller = new AbortController();
      rwActiveControllersRef.current.add(controller);

      type FetchResult =
        | { status: "ok"; decoded: DecodedTtsAudio }
        | { status: "aborted" }
        | { status: "error"; httpStatus?: number; code?: string; message: string };

      // Return a result object instead of throwing so parallel fetches never trigger unhandled rejections
      const fetchPromise: Promise<FetchResult> = (async () => {
        try {
          const ijwiSpeakerId =
            voiceNameRef.current === "Orus" ||
            voiceNameRef.current === "Charon" ||
            voiceNameRef.current === "Puck"
              ? 1
              : 0;
          const res = await fetch(getApiUrl("/api/ijwilab/tts"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: cleanText,
              lang: "rw",
              speakerId: ijwiSpeakerId,
              apiKeyOverride: ijwiKeyRef.current.trim() || undefined,
            }),
            signal: controller.signal,
          });
          if (!res.ok) {
            let errBody: { code?: string; error?: string } | null = null;
            try {
              errBody = (await res.json()) as { code?: string; error?: string };
            } catch {
              errBody = null;
            }
            return {
              status: "error",
              httpStatus: res.status,
              code: errBody?.code,
              message: errBody?.error || `IjwiLab TTS HTTP ${res.status}`,
            };
          }
          const arrayBuffer = await res.arrayBuffer();
          const decoded = await decodeAudioBlobTo16kPcm16(arrayBuffer);
          return { status: "ok", decoded };
        } catch (err) {
          if (controller.signal.aborted) return { status: "aborted" };
          return {
            status: "error",
            message:
              err instanceof Error ? err.message : "IjwiLab TTS request failed",
          };
        } finally {
          rwActiveControllersRef.current.delete(controller);
        }
      })();

      // Queue ONLY playback order so Sentence N+1 is already downloaded when Sentence N ends
      rwPlaybackChainRef.current = rwPlaybackChainRef.current.then(async () => {
        if (controller.signal.aborted || rwTurnFailedRef.current) return;
        const result = await fetchPromise;
        if (result.status === "aborted" || controller.signal.aborted) return;

        if (result.status === "error") {
          if (
            result.httpStatus === 402 ||
            result.code === "insufficient_tokens"
          ) {
            disableIjwiForCurrentKey(
              "IjwiLab TTS has 0 tokens remaining — using Gemini native voice automatically. Add a funded key in API Settings anytime."
            );
            abortPendingIjwiRequests();
          } else if (result.httpStatus === 401 || result.httpStatus === 403) {
            disableIjwiForCurrentKey(
              "IjwiLab API key rejected — using Gemini native voice automatically."
            );
            abortPendingIjwiRequests();
          } else {
            rwTurnFailedRef.current = true;
            setVoiceRouteMode("gemini-fallback");
            setVoiceNotice(
              "IjwiLab TTS temporarily unavailable — switched to Gemini native voice."
            );
          }

          if (rwFallbackAudioQueueRef.current.length > 0) {
            const buffered = [...rwFallbackAudioQueueRef.current];
            rwFallbackAudioQueueRef.current = [];
            playGeminiNativeChunks(buffered);
          }
          return;
        }

        const { decoded } = result;
        setVoiceRouteMode("simli-ijwilab");
        setMicroAckText(null);
        rwFallbackAudioQueueRef.current = [];
        setStatus("explaining");

        if (isSimliActiveRef.current) {
          const sent = callbacksRef.current.onSendSimliPcm16(decoded.pcm16);
          if (!sent) {
            playerRef.current?.enqueueAudioBuffer(decoded.audioBuffer, () => {
              setStatus((prev) => (prev === "explaining" ? "listening" : prev));
            });
          }
        } else {
          playerRef.current?.enqueueAudioBuffer(decoded.audioBuffer, () => {
            setStatus((prev) => (prev === "explaining" ? "listening" : prev));
          });
        }
      });
    },
    [
      abortPendingIjwiRequests,
      disableIjwiForCurrentKey,
      isIjwiDisabledForCurrentKey,
      playGeminiNativeChunks,
    ]
  );

  const flushReadyRwSentences = useCallback(
    (forceRemainder = false) => {
      let buf = rwTextBufferRef.current;

      // Immediately dispatch every complete sentence ending with ., !, ?, …, or newline
      while (true) {
        const match = buf.match(/^([\s\S]*?[.!?…\n])/);
        if (!match) break;
        const candidate = match[1];
        buf = buf.slice(candidate.length).trimStart();
        if (candidate.trim().length >= 3) {
          dispatchIjwiLabSentence(candidate);
        }
      }

      // If a single unpunctuated clause gets long, split on comma/semicolon for fast start
      if (buf.length > 65) {
        const clauseMatch = buf.match(/^([\s\S]{20,}?[,;:])\s+/);
        if (clauseMatch) {
          const clause = clauseMatch[1];
          buf = buf.slice(clauseMatch[0].length);
          dispatchIjwiLabSentence(clause);
        }
      }

      if (forceRemainder && buf.trim().length > 0) {
        const remainder = buf.trim();
        buf = "";
        dispatchIjwiLabSentence(remainder);
      }

      rwTextBufferRef.current = buf;
    },
    [dispatchIjwiLabSentence]
  );

  const stopMicrophone = useCallback(() => {
    isMicActiveRef.current = false;
    userIsSpeakingRef.current = false;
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

  const startMicrophone = useCallback(
    async (existingStream?: MediaStream) => {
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
          micStreamRef.current = new MediaStream(stream.getAudioTracks());
        }

        if (stream.getAudioTracks().length === 0) {
          throw new Error("No audio track available in microphone stream.");
        }

        const inputCtx = createSafeAudioContext(16000);
        inputAudioCtxRef.current = inputCtx;
        if (inputCtx.state === "suspended") {
          await inputCtx.resume();
        }

        const source = inputCtx.createMediaStreamSource(
          new MediaStream(stream.getAudioTracks())
        );
        // 1024 samples @ 16kHz = 64ms audio frames (4x faster than 4096 / 256ms)
        const processor = inputCtx.createScriptProcessor(1024, 1, 1);
        processorRef.current = processor;

        source.connect(processor);
        processor.connect(inputCtx.destination);

        isMicActiveRef.current = true;
        setIsMicActive(true);
        setMicAvailable(true);

        processor.onaudioprocess = (event) => {
          if (!isMicActiveRef.current) return;
          const samples = event.inputBuffer.getChannelData(0);
          const rms = computeRmsLevel(samples);
          setInputLevel(rms);

          // Voice Activity Detection: >380ms silence after speech triggers instant nod + micro-ack
          const now = performance.now();
          if (rms > 0.085) {
            userIsSpeakingRef.current = true;
            lastSpeechAtRef.current = now;
          } else if (
            userIsSpeakingRef.current &&
            rms < 0.045 &&
            now - lastSpeechAtRef.current > 380
          ) {
            userIsSpeakingRef.current = false;
            if (
              statusRef.current !== "explaining" &&
              !playerRef.current?.isPlaying()
            ) {
              triggerVadMicroReaction();
            }
          }

          if (wsRef.current?.readyState === WebSocket.OPEN) {
            const base64 =
              inputCtx.sampleRate === 16000
                ? float32ToPcm16Base64(samples)
                : uint8ToBase64(
                    resampleFloat32To16kPcm16Bytes(samples, inputCtx.sampleRate)
                  );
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
    },
    [triggerVadMicroReaction]
  );

  const ensureSession = useCallback((): Promise<WebSocket> => {
    if (!dataSaverRef.current && !isSimliActiveRef.current) {
      void callbacksRef.current.onStartSimli();
    }
    if (languageRef.current === "rw") {
      void warmKinyarwandaMicroAck();
    }

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      return Promise.resolve(wsRef.current);
    }

    if (connectingPromiseRef.current && wsRef.current?.readyState === WebSocket.CONNECTING) {
      return connectingPromiseRef.current;
    }

    const promise = new Promise<WebSocket>((resolve, reject) => {
      if (!playerRef.current) {
        playerRef.current = new PcmAudioPlayer();
      }
      playerRef.current.ensureContext();

      setErrorMessage(null);
      setStatus("connecting");

      const ws = new WebSocket(getLiveWsUrl());
      wsRef.current = ws;
      let didOpen = false;
      let didFail = false;

      const diagnoseConnectionFailure = async () => {
        const backendOrigin = getEffectiveBackendOrigin();
        const isSameOrigin = getBackendUrlSource() === "same-origin";
        const healthUrl = getApiUrl("/api/health");

        try {
          const healthRes = await fetch(healthUrl, { cache: "no-store" });
          const text = await healthRes.text();
          let parsed: { ok?: boolean; hasApiKey?: boolean } | null = null;
          try {
            parsed = JSON.parse(text) as { ok?: boolean; hasApiKey?: boolean };
          } catch {
            parsed = null;
          }

          if (healthRes.status === 502 || healthRes.status === 503 || healthRes.status === 504) {
            setErrorMessage(
              `Backend at ${backendOrigin} returned HTTP ${healthRes.status} (it may be waking up or failed to start). Wait ~30 seconds and retry, or check your Render logs.`
            );
            return;
          }

          if (!healthRes.ok || !parsed?.ok) {
            if (isSameOrigin) {
              setErrorMessage(
                `No live voice backend found at ${backendOrigin} (HTTP ${healthRes.status}). If this UI is on Vercel, add your Render URL as VITE_BACKEND_URL in Vercel and redeploy—or paste it into API Settings.`
              );
            } else {
              setErrorMessage(
                `Backend at ${backendOrigin} returned HTTP ${healthRes.status} instead of JSON health status. Make sure Render is a Web Service running "npm start" (not a Static Site).`
              );
            }
            return;
          }

          if (parsed.hasApiKey === false) {
            setErrorMessage(
              `GEMINI_API_KEY is missing on ${backendOrigin}. Add GEMINI_API_KEY in your Render environment variables and redeploy.`
            );
            return;
          }

          setErrorMessage(
            `Backend health check passed at ${backendOrigin}, but the live WebSocket (${getLiveWsUrl()}) failed to connect. Check Render logs and confirm WebSockets are allowed.`
          );
          return;
        } catch {
          if (isSameOrigin) {
            setErrorMessage(
              `Could not reach ${backendOrigin}/api/health. Set your Render backend URL in VITE_BACKEND_URL (and redeploy Vercel) or paste it in API Settings.`
            );
          } else {
            setErrorMessage(
              `Could not reach backend at ${backendOrigin} (network or CORS error). Verify the Render URL is live, uses HTTPS, and is not sleeping.`
            );
          }
        }
      };

      ws.onopen = () => {
        didOpen = true;
        connectingPromiseRef.current = null;
        const initMsg: ClientLiveMessage = {
          type: "init",
          mode: modeRef.current,
          language: languageRef.current,
          mission: missionRef.current,
          voiceName: voiceNameRef.current,
          proactivity: proactivityRef.current,
          simpleLanguage: simpleLanguageRef.current,
          depthLevel: depthLevelRef.current,
          responseFormat: responseFormatRef.current,
          contentFormat: contentFormatRef.current,
          returningUserContext: returningUserContextRef.current,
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
              if (
                languageRef.current === "rw" &&
                !rwTurnFailedRef.current &&
                !isIjwiDisabledForCurrentKey()
              ) {
                rwFallbackAudioQueueRef.current.push(msg.data);
              } else {
                setStatus("explaining");
                playGeminiNativeChunks([msg.data]);
              }
              break;
            case "inputTranscript":
              appendTranscript("user", msg.text);
              silenceCheckCountRef.current = 0;
              lastSpeechAtRef.current = Date.now();
              setLastUserInputAt(Date.now());
              break;
            case "outputTranscript":
              // Pace visible subtitles to the real audio playback clock instead of dumping early
              pendingCaptionRef.current += msg.text;
              captionTurnDoneRef.current = false;
              hasAssistantSpokenRef.current = true;
              if (languageRef.current === "rw" && !isIjwiDisabledForCurrentKey()) {
                rwTextBufferRef.current += msg.text;
                flushReadyRwSentences(false);
              }
              break;
            case "interrupted":
              abortPendingIjwiRequests();
              rwTextBufferRef.current = "";
              rwFallbackAudioQueueRef.current = [];
              rwTurnFailedRef.current = false;
              pendingCaptionRef.current = "";
              captionCharAccumRef.current = 0;
              captionTurnDoneRef.current = false;
              silenceCheckCountRef.current = 0;
              setLastUserInputAt(Date.now());
              playerRef.current?.interrupt();
              callbacksRef.current.onClearSimliBuffer();
              finalizeActiveTranscripts();
              setStatus("listening");
              break;
            case "turnComplete":
              captionTurnDoneRef.current = true;
              lastAssistantTurnEndedAtRef.current = Date.now();
              if (languageRef.current === "rw" && !isIjwiDisabledForCurrentKey()) {
                flushReadyRwSentences(true);
                rwPlaybackChainRef.current = rwPlaybackChainRef.current.then(() => {
                  rwTurnFailedRef.current = false;
                  rwFallbackAudioQueueRef.current = [];
                });
              }
              if (!playerRef.current?.isPlaying()) {
                if (pendingCaptionRef.current.length > 0 && !isSimliActiveRef.current) {
                  const leftover = pendingCaptionRef.current;
                  pendingCaptionRef.current = "";
                  captionCharAccumRef.current = 0;
                  captionTurnDoneRef.current = false;
                  appendTranscript("assistant", leftover);
                } else {
                  captionTurnDoneRef.current = false;
                }
                finalizeActiveTranscripts();
                setStatus("listening");
                setTurnFinishedCount((c) => c + 1);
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
            case "researchResult":
              callbacksRef.current.onResearchResult?.(msg.payload);
              break;
            case "agentOutcome":
              callbacksRef.current.onAgentOutcome?.(msg.payload);
              break;
            case "longFormPlan":
              callbacksRef.current.onLongFormPlan?.(msg.payload);
              break;
            case "conversationMemory":
              callbacksRef.current.onConversationMemory?.(msg.payload);
              break;
            case "projectEnquiry":
              callbacksRef.current.onProjectEnquiry?.(msg.payload);
              break;
            case "supportTicket":
              callbacksRef.current.onSupportTicket?.(msg.payload);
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
        if (didFail) return;
        didFail = true;
        connectingPromiseRef.current = null;
        setStatus("error");
        void diagnoseConnectionFailure();
        if (!didOpen) {
          reject(new Error("WebSocket error"));
        }
      };

      ws.onclose = (event) => {
        // Ignore late close events from a replaced socket (e.g., switching presenter Anna/Lukas/Zahra/Elena)
        if (wsRef.current && wsRef.current !== ws) {
          return;
        }
        connectingPromiseRef.current = null;
        setIsConnected(false);
        if (!isReconnectingVoiceRef.current) {
          stopMicrophone();
        }
        wsRef.current = null;
        if (!didOpen && !didFail && !isReconnectingVoiceRef.current) {
          didFail = true;
          setStatus("error");
          void diagnoseConnectionFailure();
          reject(new Error(`WebSocket closed (${event.code})`));
        } else if (!didFail && !isReconnectingVoiceRef.current) {
          setStatus("ready");
        }
      };
    });

    connectingPromiseRef.current = promise;
    return promise;
  }, [
    abortPendingIjwiRequests,
    appendTranscript,
    finalizeActiveTranscripts,
    flushReadyRwSentences,
    isIjwiDisabledForCurrentKey,
    playGeminiNativeChunks,
    stopMicrophone,
    warmKinyarwandaMicroAck,
  ]);

  const disconnectSession = useCallback(() => {
    stopMicrophone();
    abortPendingIjwiRequests();
    rwTextBufferRef.current = "";
    rwFallbackAudioQueueRef.current = [];
    hasAssistantSpokenRef.current = false;
    silenceCheckCountRef.current = 0;
    lastAssistantTurnEndedAtRef.current = 0;
    playerRef.current?.interrupt();
    callbacksRef.current.onClearSimliBuffer();
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsConnected(false);
    setStatus("ready");
  }, [abortPendingIjwiRequests, stopMicrophone]);

  const toggleMicrophone = useCallback(async () => {
    if (!playerRef.current) {
      playerRef.current = new PcmAudioPlayer();
    }
    playerRef.current.ensureContext();

    if (isMicActiveRef.current) {
      isMicActiveRef.current = false;
      userIsSpeakingRef.current = false;
      setIsMicActive(false);
      setInputLevel(0);
      if (micStreamRef.current) {
        for (const t of micStreamRef.current.getAudioTracks()) {
          t.enabled = false;
        }
      }
      return;
    }

    if (
      micStreamRef.current &&
      micStreamRef.current.getAudioTracks().some((t) => t.readyState === "live")
    ) {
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
        setLastUserInputAt(Date.now());
      }

      silenceCheckCountRef.current = 0;
      lastSpeechAtRef.current = Date.now();
      try {
        const ws = await ensureSession();
        const payload: ClientLiveMessage = { type: "text", text: trimmed };
        ws.send(JSON.stringify(payload));
      } catch {
        // Error state and message are already surfaced via ensureSession()
      }
    },
    [appendTranscript, ensureSession, finalizeActiveTranscripts]
  );

  const sendSilentCue = useCallback((cueText: string) => {
    const trimmed = cueText.trim();
    if (!trimmed) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const payload: ClientLiveMessage = { type: "text", text: trimmed };
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  const sendVideoFrame = useCallback((base64Jpeg: string) => {
    if (!base64Jpeg) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const payload: ClientLiveMessage = { type: "video", data: base64Jpeg };
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  // Proactive Nuance-style silence guide: gently checks in, then introduces all services so the user can jump back in easily (max 3 per quiet stretch, never in Quiet mode)
  useEffect(() => {
    if (!isConnected || proactivity === "quiet" || contentFormat !== "conversation") return;
    const timer = window.setInterval(() => {
      if (wsRef.current?.readyState !== WebSocket.OPEN) return;
      if (!hasAssistantSpokenRef.current) return;
      if (userIsSpeakingRef.current) return;
      if (statusRef.current !== "listening") return;
      if (playerRef.current?.isPlaying()) return;
      if (silenceCheckCountRef.current >= 3) return;

      const lastActivity = Math.max(
        lastAssistantTurnEndedAtRef.current,
        lastSpeechAtRef.current
      );
      if (!lastActivity) return;
      const idleMs = Date.now() - lastActivity;

      if (silenceCheckCountRef.current === 0 && idleMs >= 9_000) {
        silenceCheckCountRef.current = 1;
        sendSilentCue(
          "[LIVE PRESENCE CUE]: The user has been quiet for about 9 seconds after you spoke. Speak naturally and warmly in their selected language (1 short sentence, under 12 words): check if they are still there, thinking, or want to start with something simple right in front of them. Do NOT repeat your last sentence."
        );
      } else if (silenceCheckCountRef.current === 1 && idleMs >= 21_000) {
        silenceCheckCountRef.current = 2;
        sendSilentCue(
          "[LIVE PRESENCE CUE]: The user is still quiet. Warmly and naturally invite them back into conversation (2 to 3 crisp spoken sentences in their selected language) by briefly explaining all the real ways you can help right now: reading and checking documents or invoices, spotting suspicious messages or MoMo scams, guiding live screen steps like IremboGov or RRA, searching online for jobs or scholarships or facts, translating between Kinyarwanda, English, and French, teaching lessons on the blackboard, doing quick math or budget checks, and helping draft CVs, letters, or deep discussions. Be honest you are an AI assistant, keep it friendly and easy to respond to, and invite them to just talk, show their camera, share their screen, or type."
        );
      } else if (silenceCheckCountRef.current === 2 && idleMs >= 42_000) {
        silenceCheckCountRef.current = 3;
        sendSilentCue(
          "[LIVE PRESENCE CUE]: The user has stayed quiet for a while. Give ONE calm, warm closing line in their selected language (under 14 words) saying you are right here whenever they want to talk, show something, or tap a mode, then wait quietly."
        );
      }
    }, 1500);
    return () => window.clearInterval(timer);
  }, [isConnected, proactivity, contentFormat, sendSilentCue]);

  const clearTranscripts = useCallback(() => {
    pendingCaptionRef.current = "";
    captionCharAccumRef.current = 0;
    captionTurnDoneRef.current = false;
    setTranscripts([]);
  }, []);

  useEffect(() => {
    return () => {
      if (nodTimerRef.current) window.clearTimeout(nodTimerRef.current);
      if (ackTextTimerRef.current) window.clearTimeout(ackTextTimerRef.current);
      stopMicrophone();
      abortPendingIjwiRequests();
      playerRef.current?.dispose();
      wsRef.current?.close();
    };
  }, [abortPendingIjwiRequests, stopMicrophone]);

  const prewarmSession = useCallback(() => {
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    void ensureSession().catch(() => undefined);
  }, [ensureSession]);

  const reconnectVoice = useCallback(
    (nextVoice: ApiSettingsConfig["voiceName"], ensureMicOn = false) => {
      voiceNameRef.current = nextVoice;
      rwMicroAckCacheRef.current = null;
      const keepMicAlive = isMicActiveRef.current || ensureMicOn;
      const existing = wsRef.current;
      if (
        !existing ||
        (existing.readyState !== WebSocket.OPEN &&
          existing.readyState !== WebSocket.CONNECTING)
      ) {
        if (ensureMicOn && !isMicActiveRef.current) {
          void startMicrophone();
        }
        return;
      }
      isReconnectingVoiceRef.current = true;
      abortPendingIjwiRequests();
      playerRef.current?.interrupt();
      callbacksRef.current.onClearSimliBuffer();
      wsRef.current = null;
      connectingPromiseRef.current = null;
      try {
        existing.close();
      } catch {
        // ignore close errors
      }
      setIsConnected(false);
      void ensureSession()
        .then(async () => {
          isReconnectingVoiceRef.current = false;
          if (keepMicAlive && !isMicActiveRef.current) {
            await startMicrophone();
          }
        })
        .catch(() => {
          isReconnectingVoiceRef.current = false;
        });
    },
    [abortPendingIjwiRequests, ensureSession, startMicrophone]
  );

  const primeSessionOptions = useCallback(
    (opts: {
      voiceName?: ApiSettingsConfig["voiceName"];
      language?: LanguageCode;
      mission?: MissionId;
    }) => {
      if (opts.voiceName) voiceNameRef.current = opts.voiceName;
      if (opts.language) languageRef.current = opts.language;
      if (opts.mission) missionRef.current = opts.mission;
    },
    []
  );

  const getMicMediaStream = useCallback(() => micStreamRef.current, []);
  const getOutputMediaStream = useCallback(
    () => playerRef.current?.getOutputMediaStream() ?? null,
    []
  );
  const resumeAudio = useCallback(() => {
    setIsAudioSuspended(false);
    return playerRef.current?.resumeContext() ?? Promise.resolve();
  }, []);

  return {
    isConnected,
    isMicActive,
    micAvailable,
    status,
    errorMessage,
    transcripts,
    inputLevel,
    outputLevel,
    isNodding,
    microAckText,
    voiceRouteMode,
    voiceNotice,
    isAudioSuspended,
    turnFinishedCount,
    lastUserInputAt,
    resumeAudio,
    primeSessionOptions,
    getMicMediaStream,
    getOutputMediaStream,
    ensureSession,
    prewarmSession,
    reconnectVoice,
    disconnectSession,
    toggleMicrophone,
    startMicrophone,
    stopMicrophone,
    sendTextPrompt,
    sendSilentCue,
    sendVideoFrame,
    clearTranscripts,
    clearError: () => setErrorMessage(null),
  };
}
