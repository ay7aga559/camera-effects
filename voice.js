// Voice chain: pitch shift -> warmth filters -> grit -> small room reverb.
// The processed signal is what gets recorded; monitoring is optional.

function makeRoomImpulse(ctx, seconds = 0.8, decay = 3.2) {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
    }
    // short pre-delay so it reads as a room, not a slap
    const pre = Math.floor(rate * 0.012);
    for (let i = len - 1; i >= pre; i--) d[i] = d[i - pre] * 0.7;
    for (let i = 0; i < pre; i++) d[i] = 0;
  }
  return buf;
}

function gritCurve(drive) {
  const n = 1024;
  const curve = new Float32Array(n);
  const k = Math.tanh(drive);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * drive) / k;
  }
  return curve;
}

export class VoiceChain {
  constructor() {
    this.ctx = null;
    this.on = false;
    this.monitor = false;
    this.ratio = 0.80;
  }

  async init() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new Ctx({latencyHint: 'interactive'});
    await this.ctx.audioWorklet.addModule('./voice-worklet.js?v=20261217a');

    const ctx = this.ctx;
    this.dest = ctx.createMediaStreamDestination();

    this.out = ctx.createGain();
    this.out.gain.value = 0.92;
    this.out.connect(this.dest);

    this.monitorGain = ctx.createGain();
    this.monitorGain.gain.value = 0;
    this.out.connect(this.monitorGain);
    this.monitorGain.connect(ctx.destination);

    this.shifter = new AudioWorkletNode(ctx, 'voice-proc', {
      numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
    });
    this.shifter.port.postMessage({ratio: this.ratio});

    this.hp = ctx.createBiquadFilter();
    this.hp.type = 'highpass';
    this.hp.frequency.value = 78;

    this.shelf = ctx.createBiquadFilter();
    this.shelf.type = 'lowshelf';
    this.shelf.frequency.value = 210;
    this.shelf.gain.value = 5.5;

    this.peak = ctx.createBiquadFilter();
    this.peak.type = 'peaking';
    this.peak.frequency.value = 2500;
    this.peak.Q.value = 1.1;
    this.peak.gain.value = -2.5;

    this.lp = ctx.createBiquadFilter();
    this.lp.type = 'lowpass';
    this.lp.frequency.value = 7200;

    this.shaper = ctx.createWaveShaper();
    this.shaper.curve = gritCurve(1.7);
    this.shaper.oversample = '2x';

    this.wet = ctx.createGain();
    this.wet.gain.value = 0.14;
    this.conv = ctx.createConvolver();
    this.conv.buffer = makeRoomImpulse(ctx);
    this.fxOut = ctx.createGain();
    this.fxOut.gain.value = 1;

    this.shifter.connect(this.hp);
    this.hp.connect(this.shelf);
    this.shelf.connect(this.peak);
    this.peak.connect(this.lp);
    this.lp.connect(this.shaper);
    this.shaper.connect(this.fxOut);
    this.shaper.connect(this.conv);
    this.conv.connect(this.wet);
    this.wet.connect(this.fxOut);
    this.fxOut.connect(this.out);

    this.bypass = ctx.createGain();
    this.bypass.gain.value = 1;
    this.bypass.connect(this.out);

    this.src = null;
    return this;
  }

  attach(node) {
    if (this.src) {
      try { this.src.disconnect(); } catch (e) {}
    }
    this.src = node;
    node.connect(this.shifter);
    node.connect(this.bypass);
  }

  attachStream(stream) {
    this.attach(this.ctx.createMediaStreamSource(stream));
  }

  attachElement(el) {
    this.attach(this.ctx.createMediaElementSource(el));
  }

  setEffect(on) {
    this.on = !!on;
    this.bypass.gain.value = this.on ? 0 : 1;
    this.fxOut.gain.value = this.on ? 1 : 0;
  }

  setRatio(r) {
    this.ratio = r;
    if (this.shifter) this.shifter.port.postMessage({ratio: r});
  }

  setMonitor(on) {
    this.monitor = !!on;
    this.monitorGain.gain.value = this.on ? 1 : 0;
  }

  get recordTrack() {
    return this.dest.stream.getAudioTracks()[0] || null;
  }

  async resume() {
    if (this.ctx && this.ctx.state !== 'running') {
      try { await this.ctx.resume(); } catch (e) {}
    }
  }

  close() {
    if (this.ctx) {
      try { this.ctx.close(); } catch (e) {}
      this.ctx = null;
    }
  }
}
