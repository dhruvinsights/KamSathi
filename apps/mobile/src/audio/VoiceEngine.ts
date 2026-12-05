import {
  AudioBufferQueueSourceNode,
  AudioContext,
  AudioManager,
  AudioRecorder,
} from 'react-native-audio-api';
import { floatToPcm16, level, pcm16ToFloat, resample, SpeechGain } from './pcm';
import type { ServerEvent } from '../types';

const MIC_RATE = 16000;
const SPEAKER_RATE = 24000;

export type EngineCallbacks = {
  onEvent: (e: ServerEvent) => void;
  onSpeaking: (speaking: boolean) => void;
  onLevel: (level: number) => void;
  onClose: (reason: { code: number; unexpected: boolean }) => void;
};

/**
 * Owns the microphone, the speaker queue and the live WebSocket to the agent.
 * Audio up: PCM16 16 kHz mono binary frames. Audio down: PCM16 24 kHz mono binary frames.
 */
export class VoiceEngine {
  private ws: WebSocket | null = null;
  private ctx: AudioContext | null = null;
  private queue: AudioBufferQueueSourceNode | null = null;
  private recorder: AudioRecorder | null = null;
  private queued = 0;
  /** When the audio queued so far will have finished playing (ms, Date.now() clock). */
  private playUntil = 0;
  private speakingTimer: ReturnType<typeof setTimeout> | null = null;
  private speakingNow = false;
  private muted = false;
  private gain = new SpeechGain();
  private closing = false;

  constructor(private readonly url: string, private readonly cb: EngineCallbacks) {}

  async start(): Promise<void> {
    const permission = await AudioManager.requestRecordingPermissions();
    if (permission !== 'Granted') throw new Error('mic_permission_denied');

    // voiceChat / inCommunication engage the platform echo canceller so the agent's own
    // voice from the loudspeaker is not heard as the worker interrupting.
    AudioManager.setSystemOptions({
      ios: { category: 'playAndRecord', mode: 'voiceChat', options: ['defaultToSpeaker', 'allowBluetoothHFP'] },
      android: { mode: 'inCommunication', communicationDevice: 'speaker' },
    });
    await AudioManager.setAudioSessionActivity(true);

    // Mic first: starting it switches the phone to call-style routing, which disconnects any speaker
    // stream opened before it (Android AAudio error -895). The speaker is opened after, on the final route.
    await this.startMic();
    this.openSpeaker();

    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(this.url);
      ws.binaryType = 'arraybuffer';
      this.ws = ws;
      const timer = setTimeout(() => reject(new Error('connect_timeout')), 10000);
      ws.onopen = () => { clearTimeout(timer); resolve(); };
      ws.onerror = () => { clearTimeout(timer); reject(new Error('connect_failed')); };
      ws.onclose = (e) => {
        clearTimeout(timer);
        const unexpected = !this.closing;
        this.teardownAudio();
        this.cb.onClose({ code: e.code, unexpected });
      };
      ws.onmessage = (m) => {
        if (typeof m.data === 'string') {
          let evt: ServerEvent;
          try { evt = JSON.parse(m.data); } catch { return; }
          if (evt.type === 'interrupted') this.flushSpeaker();
          this.cb.onEvent(evt);
        } else if (m.data instanceof ArrayBuffer) {
          this.play(m.data);
        }
      };
    });

    await this.ensureRunning();
  }

  private openSpeaker() {
    this.ctx = new AudioContext({ sampleRate: SPEAKER_RATE });
    this.resetQueue();
  }

  private resuming: Promise<void> | null = null;
  private lastRebuild = 0;

  /**
   * Makes sure the speaker is playing. If the stream was disconnected by a route change (headphones,
   * Bluetooth, a phone call), it cannot resume, so it is rebuilt on the current route.
   */
  private ensureRunning(): Promise<void> {
    if (!this.ctx || this.ctx.state === 'running') return Promise.resolve();
    if (this.resuming) return this.resuming;
    this.resuming = (async () => {
      const ctx = this.ctx;
      try { await ctx?.resume(); } catch {}
      if (this.ctx && this.ctx === ctx && ctx.state !== 'running' && Date.now() - this.lastRebuild > 1500 && !this.closing) {
        this.lastRebuild = Date.now();
        try { this.queue?.stop(); } catch {}
        ctx.close().catch(() => {});
        this.openSpeaker();
        try { await this.ctx?.resume(); } catch {}
        if (__DEV__) console.log('[voice] speaker rebuilt, context', this.ctx?.state);
      }
    })().finally(() => { this.resuming = null; });
    return this.resuming;
  }

  /** Speaking follows the real length of the audio, so Sathi's mouth stops exactly when the voice does. */
  private setSpeaking(on: boolean) {
    if (this.speakingNow === on) return;
    this.speakingNow = on;
    this.cb.onSpeaking(on);
  }

  private async startMic(): Promise<void> {
    const recorder = new AudioRecorder({ androidInputPreset: 'voiceCommunication', iosVoiceProcessing: true });
    this.recorder = recorder;
    recorder.onAudioReady({ sampleRate: MIC_RATE, bufferLength: MIC_RATE / 10, channelCount: 1 }, ({ buffer }) => {
      if (this.muted || this.ws?.readyState !== WebSocket.OPEN) return;
      const raw = buffer.getChannelData(0);
      const samples = this.gain.process(resample(raw, buffer.sampleRate, MIC_RATE));
      this.cb.onLevel(level(samples));
      this.ws.send(floatToPcm16(samples));
    });
    const r = await recorder.start();
    if (r.status === 'error') throw new Error(`mic_start_failed: ${r.message}`);
  }

  private resetQueue() {
    if (!this.ctx) return;
    const q = this.ctx.createBufferQueueSource();
    q.connect(this.ctx.destination);
    q.onbufferended = () => { this.queued = Math.max(0, this.queued - 1); };
    q.start();
    this.queue = q;
    this.queued = 0;
  }

  private play(data: ArrayBuffer) {
    if (!this.ctx || !this.queue || data.byteLength < 2) return;
    const samples = pcm16ToFloat(data);
    const buf = this.ctx.createBuffer(1, samples.length, SPEAKER_RATE);
    buf.copyToChannel(samples, 0);
    if (this.ctx.state !== 'running') {
      // Hold this chunk until the speaker is back, so no words are lost.
      this.ensureRunning().then(() => { if (this.ctx?.state === 'running') this.play(data); });
      return;
    }
    this.queue.enqueueBuffer(buf);
    this.queued++;
    const now = Date.now();
    this.playUntil = Math.max(this.playUntil, now) + (samples.length / SPEAKER_RATE) * 1000;
    this.setSpeaking(true);
    if (this.speakingTimer) clearTimeout(this.speakingTimer);
    this.speakingTimer = setTimeout(() => { this.speakingTimer = null; this.setSpeaking(false); }, this.playUntil - now + 250);
  }

  /** Barge-in: drop everything not yet played. */
  flushSpeaker() {
    this.queue?.clearBuffers();
    this.queued = 0;
    this.playUntil = 0;
    if (this.speakingTimer) clearTimeout(this.speakingTimer);
    this.speakingTimer = null;
    this.setSpeaking(false);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) this.cb.onLevel(0);
  }

  sendText(text: string) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ type: 'text', text }));
  }

  private teardownAudio() {
    if (this.speakingTimer) clearTimeout(this.speakingTimer);
    this.speakingTimer = null;
    this.setSpeaking(false);
    try { this.recorder?.clearOnAudioReady(); } catch {}
    this.recorder?.stop().catch(() => {});
    this.recorder = null;
    try { this.queue?.stop(); } catch {}
    this.queue = null;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    AudioManager.setAudioSessionActivity(false).catch(() => {});
  }

  async stop() {
    this.closing = true;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try { this.ws.send(JSON.stringify({ type: 'end' })); } catch {}
      this.ws.close(1000);
    } else {
      this.teardownAudio();
    }
    this.ws = null;
  }
}
