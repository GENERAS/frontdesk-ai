/**
 * Manual 16-bit PCM encoding, decoding, resampling (24kHz/WAV -> 16kHz PCM16 for Simli),
 * and gapless audio playback utilities.
 */

export function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function float32ToPcm16Base64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  return uint8ToBase64(new Uint8Array(buffer));
}

export function createSafeAudioContext(sampleRate?: number): AudioContext {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) {
    throw new Error("Web Audio is not supported on this browser.");
  }
  if (sampleRate) {
    try {
      return new AudioCtx({ sampleRate });
    } catch {
      return new AudioCtx();
    }
  }
  return new AudioCtx();
}

export function pcm16Base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const byteLength = binary.length;
  const bytes = new Uint8Array(byteLength);
  for (let i = 0; i < byteLength; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(byteLength / 2);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    const int16 = view.getInt16(i * 2, true);
    float32[i] = int16 / (int16 < 0 ? 0x8000 : 0x7fff);
  }
  return float32;
}

/**
 * Resamples Float32 audio from any sample rate to 16kHz mono PCM16 little-endian bytes
 * required by SimliClient.sendAudioData().
 */
export function resampleFloat32To16kPcm16Bytes(
  samples: Float32Array,
  sourceSampleRate: number
): Uint8Array {
  if (samples.length === 0) return new Uint8Array(0);
  const targetRate = 16000;
  const ratio = sourceSampleRate / targetRate;
  const outLength = Math.max(1, Math.floor(samples.length / ratio));
  const buffer = new ArrayBuffer(outLength * 2);
  const view = new DataView(buffer);

  for (let i = 0; i < outLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = samples[Math.min(idx, samples.length - 1)];
    const s1 = samples[Math.min(idx + 1, samples.length - 1)];
    const interp = s0 + (s1 - s0) * frac;
    const clamped = Math.max(-1, Math.min(1, interp));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }

  return new Uint8Array(buffer);
}

export function gemini24kBase64ToSimli16kPcm16(base64: string): Uint8Array {
  const float32 = pcm16Base64ToFloat32(base64);
  return resampleFloat32To16kPcm16Bytes(float32, 24000);
}

let sharedDecodeCtx: AudioContext | null = null;

function getSharedDecodeCtx(): AudioContext {
  if (!sharedDecodeCtx || sharedDecodeCtx.state === "closed") {
    sharedDecodeCtx = createSafeAudioContext();
  }
  return sharedDecodeCtx;
}

/**
 * Decodes an encoded audio file (WAV/MP3/OGG from IjwiLab TTS) into 16kHz mono PCM16 bytes
 * and also returns the decoded AudioBuffer for fallback direct playback.
 */
export async function decodeAudioBlobTo16kPcm16(
  arrayBuffer: ArrayBuffer
): Promise<{ pcm16: Uint8Array; audioBuffer: AudioBuffer }> {
  const decodeCtx = getSharedDecodeCtx();
  const audioBuffer = await decodeCtx.decodeAudioData(arrayBuffer.slice(0));
  const channels = audioBuffer.numberOfChannels;
  const length = audioBuffer.length;
  const mono = new Float32Array(length);

  if (channels === 1) {
    mono.set(audioBuffer.getChannelData(0));
  } else {
    for (let c = 0; c < channels; c++) {
      const ch = audioBuffer.getChannelData(c);
      for (let i = 0; i < length; i++) {
        mono[i] += ch[i] / channels;
      }
    }
  }

  const pcm16 = resampleFloat32To16kPcm16Bytes(mono, audioBuffer.sampleRate);
  return { pcm16, audioBuffer };
}

export function computeRmsLevel(samples: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i] * samples[i];
  }
  const rms = Math.sqrt(sum / Math.max(1, samples.length));
  return Math.min(1, rms * 4.5);
}

export class PcmAudioPlayer {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private nextStartTime = 0;
  private activeSources = new Set<AudioBufferSourceNode>();
  private timeData: Uint8Array<ArrayBuffer> | null = null;

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = createSafeAudioContext(24000);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.25;
      this.analyser.connect(this.ctx.destination);
      try {
        this.recordDest = this.ctx.createMediaStreamDestination();
        this.analyser.connect(this.recordDest);
      } catch {
        this.recordDest = null;
      }
      this.timeData = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getOutputMediaStream(): MediaStream | null {
    this.ensureContext();
    return this.recordDest ? this.recordDest.stream : null;
  }

  public isContextSuspended(): boolean {
    return Boolean(this.ctx && this.ctx.state === "suspended");
  }

  public resumeContext(): Promise<void> {
    if (!this.ctx) return Promise.resolve();
    if (this.ctx.state === "suspended") {
      return this.ctx.resume().catch(() => undefined);
    }
    return Promise.resolve();
  }

  public enqueueBase64Pcm(base64: string, onPlaybackEnded?: () => void) {
    const ctx = this.ensureContext();
    const float32 = pcm16Base64ToFloat32(base64);
    if (float32.length === 0) return;

    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.copyToChannel(new Float32Array(float32), 0);
    this.scheduleAudioBuffer(buffer, onPlaybackEnded);
  }

  public enqueueAudioBuffer(sourceBuffer: AudioBuffer, onPlaybackEnded?: () => void) {
    const ctx = this.ensureContext();
    const buffer = ctx.createBuffer(
      sourceBuffer.numberOfChannels,
      sourceBuffer.length,
      sourceBuffer.sampleRate
    );
    for (let c = 0; c < sourceBuffer.numberOfChannels; c++) {
      buffer.copyToChannel(new Float32Array(sourceBuffer.getChannelData(c)), c);
    }
    this.scheduleAudioBuffer(buffer, onPlaybackEnded);
  }

  private scheduleAudioBuffer(buffer: AudioBuffer, onPlaybackEnded?: () => void) {
    const ctx = this.ensureContext();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    if (this.analyser) {
      source.connect(this.analyser);
    } else {
      source.connect(ctx.destination);
    }

    const now = ctx.currentTime;
    if (this.nextStartTime < now + 0.01) {
      this.nextStartTime = now + 0.02;
    }

    const startAt = this.nextStartTime;
    this.nextStartTime = startAt + buffer.duration;
    this.activeSources.add(source);

    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0 && onPlaybackEnded) {
        onPlaybackEnded();
      }
    };

    source.start(startAt);
  }

  public interrupt() {
    for (const source of this.activeSources) {
      try {
        source.stop();
      } catch {
        // ignore
      }
    }
    this.activeSources.clear();
    if (this.ctx) {
      this.nextStartTime = this.ctx.currentTime;
    } else {
      this.nextStartTime = 0;
    }
  }

  public isPlaying(): boolean {
    return this.activeSources.size > 0;
  }

  public isActuallyPlaying(): boolean {
    return Boolean(
      this.ctx && this.ctx.state === "running" && this.activeSources.size > 0
    );
  }

  public getRemainingPlaybackSec(): number {
    if (!this.ctx || this.activeSources.size === 0) return 0;
    return Math.max(0, this.nextStartTime - this.ctx.currentTime);
  }

  public getOutputLevel(): number {
    if (
      !this.analyser ||
      !this.timeData ||
      !this.ctx ||
      this.ctx.state !== "running" ||
      this.activeSources.size === 0
    ) {
      return 0;
    }
    this.analyser.getByteTimeDomainData(this.timeData);
    let sumSq = 0;
    for (let i = 0; i < this.timeData.length; i++) {
      const normalized = (this.timeData[i] - 128) / 128;
      sumSq += normalized * normalized;
    }
    const rms = Math.sqrt(sumSq / this.timeData.length);
    return Math.min(1, rms * 3.8);
  }

  public playWarmAckCue() {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public dispose() {
    this.interrupt();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.analyser = null;
      this.timeData = null;
    }
  }
}
