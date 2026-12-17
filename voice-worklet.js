// AudioWorklet: granular pitch shifter for the deep-voice effect.
// Two read heads sweep a delay line at `ratio` speed and crossfade with
// complementary Hann weights, so the jump when a head wraps is silent.
// ratio < 1 lowers the pitch (and the formants, which is what makes the
// voice sound chesty rather than just detuned).

class VoiceProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = 0.80;
    const sr = sampleRate;
    this.bufLen = Math.max(4096, Math.ceil(sr * 0.25));
    this.buf = new Float32Array(this.bufLen);
    this.w = 0;
    this.D = Math.round(sr * 0.058);   // longest delay between head jumps
    this.ph = 0;
    this.port.onmessage = (e) => {
      const d = e.data || {};
      if (typeof d.ratio === 'number') {
        this.ratio = Math.min(1, Math.max(0.5, d.ratio));
      }
    };
  }

  _read(pos) {
    const L = this.bufLen;
    let p = pos % L;
    if (p < 0) p += L;
    const i0 = p | 0;
    const i1 = i0 + 1 >= L ? 0 : i0 + 1;
    const f = p - i0;
    return this.buf[i0] * (1 - f) + this.buf[i1] * f;
  }

  process(inputs, outputs) {
    const out = outputs[0][0];
    const input = inputs[0] && inputs[0][0];
    const n = out.length;
    if (!input) {
      out.fill(0);
      return true;
    }
    const D = this.D;
    const step = (1 - this.ratio) / D;
    const PI = Math.PI;

    for (let i = 0; i < n; i++) {
      this.buf[this.w] = input[i];

      this.ph += step;
      if (this.ph >= 1) this.ph -= 1;
      const ph2 = this.ph >= 0.5 ? this.ph - 0.5 : this.ph + 0.5;

      const s1 = Math.sin(PI * this.ph);
      const g1 = s1 * s1;
      const g2 = 1 - g1;

      const a = this._read(this.w - this.ph * D);
      const b = this._read(this.w - ph2 * D);

      out[i] = g1 * a + g2 * b;
      this.w = this.w + 1 >= this.bufLen ? 0 : this.w + 1;
    }
    return true;
  }
}

registerProcessor('voice-proc', VoiceProcessor);
