import {
  AudioBufferQueueSourceNode,
  AudioContext,
  AudioManager,
  AudioRecorder,
} from 'react-native-audio-api';
import { floatToPcm16, level, pcm16ToFloat, resample } from './pcm';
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
  private muted = false;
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

    this.ctx = new AudioContext({ sampleRate: SPEAKER_RATE });
    this.resetQueue();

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

    await this.startMic();
  }

  private async startMic(): Promise<void> {
    const recorder = new AudioRecorder({ androidInputPreset: 'voiceCommunication', iosVoiceProcessing: true });
    this.recorder = recorder;
    recorder.onAudioReady({ sampleRate: MIC_RATE, bufferLength: MIC_RATE / 10, channelCount: 1 }, ({ buffer }) => {
      if (this.muted || this.ws?.readyState !== WebSocket.OPEN) return;
      const raw = buffer.getChannelData(0);
      const samples = resample(raw, buffer.sampleRate, MIC_RATE);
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
    q.onbufferended = (e) => {
      this.queued = Math.max(0, this.queued - 1);
      if (e.isLastBufferInQueue || this.queued === 0) this.cb.onSpeaking(false);
    };
    q.start();
    this.queue = q;
    this.queued = 0;
  }

  private play(data: ArrayBuffer) {
    if (!this.ctx || !this.queue || data.byteLength < 2) return;
    const samples = pcm16ToFloat(data);
    const buf = this.ctx.createBuffer(1, samples.length, SPEAKER_RATE);
    buf.copyToChannel(samples, 0);
    this.queue.enqueueBuffer(buf);
    if (this.queued++ === 0) this.cb.onSpeaking(true);
  }

  /** Barge-in: drop everything not yet played. */
  flushSpeaker() {
    this.queue?.clearBuffers();
    this.queued = 0;
    this.cb.onSpeaking(false);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) this.cb.onLevel(0);
  }

  sendText(text: string) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ type: 'text', text }));
  }

  private teardownAudio() {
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
