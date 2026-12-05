/** Float32 [-1, 1] -> little-endian PCM16. */
export function floatToPcm16(input: Float32Array): ArrayBuffer {
  const out = new DataView(new ArrayBuffer(input.length * 2));
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    out.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return out.buffer;
}

/** Little-endian PCM16 -> Float32 [-1, 1]. */
export function pcm16ToFloat(buffer: ArrayBuffer): Float32Array<ArrayBuffer> {
  const view = new DataView(buffer);
  const n = Math.floor(buffer.byteLength / 2);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = view.getInt16(i * 2, true) / 0x8000;
  return out;
}

/** Linear resampler; the recorder may not honour the requested rate on every device. */
export function resample(input: Float32Array, from: number, to: number): Float32Array {
  if (from === to || !from) return input;
  const ratio = from / to;
  const n = Math.floor(input.length / ratio);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const pos = i * ratio;
    const i0 = Math.floor(pos);
    const i1 = Math.min(i0 + 1, input.length - 1);
    const t = pos - i0;
    out[i] = input[i0] * (1 - t) + input[i1] * t;
  }
  return out;
}

/** RMS level 0..1 for the mic meter. */
export function level(input: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < input.length; i += 4) sum += input[i] * input[i];
  return Math.min(1, Math.sqrt(sum / Math.max(1, input.length / 4)) * 4);
}

/**
 * Speech-aware automatic gain. Learns the background noise floor and lifts only sound that rises clearly
 * above it (speech) towards a steady level, up to 4×, so a quiet voice on a loud floor still reaches Gemini
 * clearly while steady machine hum is not amplified. A soft limiter prevents clipping.
 */
export class SpeechGain {
  private floor = 0.01;
  private gain = 1;

  process(input: Float32Array): Float32Array {
    let sum = 0;
    for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
    const rms = Math.sqrt(sum / Math.max(1, input.length));
    // Floor follows quiet stretches quickly and loud ones very slowly.
    this.floor = rms < this.floor ? this.floor * 0.7 + rms * 0.3 : this.floor * 1.003;
    this.floor = Math.min(Math.max(this.floor, 0.0005), 0.2);
    const speaking = rms > this.floor * 2.5;
    const target = speaking ? Math.min(4, Math.max(1, 0.09 / Math.max(rms, 1e-4))) : 1;
    // Rise fast enough for the first syllable, fall back gently.
    this.gain += (target - this.gain) * (target > this.gain ? 0.5 : 0.15);
    const out = new Float32Array(input.length);
    for (let i = 0; i < input.length; i++) out[i] = Math.tanh(input[i] * this.gain);
    return out;
  }
}
