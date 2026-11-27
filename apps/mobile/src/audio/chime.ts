import { AudioContext, AudioManager } from 'react-native-audio-api';

/**
 * The opening "hello" chime: three soft bell tones synthesized on the fly, no audio file.
 * Uses the iOS 'ambient' category so it mixes with other audio and respects the silent switch.
 */
export async function playChime(): Promise<void> {
  try {
    AudioManager.setSystemOptions({ ios: { category: 'ambient', mode: 'default', options: ['mixWithOthers'] } });
    const ctx = new AudioContext();
    const t0 = ctx.currentTime + 0.06;
    // E5 → B5 → E6 with a quiet octave-down partial for warmth.
    const notes: [freq: number, at: number, gain: number][] = [
      [659.25, 0, 0.16], [329.63, 0, 0.05],
      [987.77, 0.13, 0.14],
      [1318.51, 0.26, 0.12], [659.25, 0.26, 0.04],
    ];
    for (const [freq, at, peak] of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0 + at);
      gain.gain.setValueAtTime(0.0001, t0 + at);
      gain.gain.exponentialRampToValueAtTime(peak, t0 + at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 1.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0 + at);
      osc.stop(t0 + at + 1.2);
    }
    setTimeout(() => { ctx.close().catch(() => {}); }, 1800);
  } catch {
    // Sound is a nicety; never block startup on it.
  }
}
