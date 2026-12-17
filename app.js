import {Warper} from './warp.js';
import {drawOverlay} from './effects.js';
import {Tracker} from './face.js';
import {VoiceChain} from './voice.js';

const OUT_W = 720;
const OUT_H = 1280;
const DET_W = 360;

const EFFECTS = [
  {
    id: 'none', label: 'بدون', overlay: null, warp: null,
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M6 18 18 6"/></svg>',
  },
  {
    id: 'aviator', label: 'أفياتور', overlay: 'aviator', warp: null,
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 8h4.5l1.2 4.4a2.6 2.6 0 0 0 5.1 0L14 8h3"/><path d="M2 8c1.6 0 2.6.6 2.9 2.2M17 8h5l-1.3 3.6c-.6 1.7-2 2.4-3.6 2.1"/></svg>',
  },
  {
    id: 'round', label: 'مدوّرة', overlay: 'round', warp: null,
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="7" cy="12" r="3.6"/><circle cx="17" cy="12" r="3.6"/><path d="M10.6 12h2.8"/></svg>',
  },
  {
    id: 'cap', label: 'كاب NY', overlay: 'cap', warp: 'big',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 14a8 8 0 0 1 16 0"/><path d="M2 14.5h20"/><path d="M9.5 9.5v3M14.5 9.5v3"/></svg>',
  },
  {
    id: 'eyes', label: 'عيون وشفايف', overlay: null, warp: 'big',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 9c2-3 4.5-4.5 6.5-4.5S13 6 15 9c-2 3-4.5 4.5-6.5 4.5S4 12 2 9Z"/><circle cx="8.5" cy="9" r="1.8"/><path d="M8 19c1.5-2 6.5-2 8 0"/></svg>',
  },
];

const VOICES = [
  {
    id: 'off', label: 'صوتك',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  },
  {
    id: 'deep', label: 'غليظ',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 10c1.5-3 3-4 4.5-4S11.5 7 13 10c-1.5 3-3 4-4.5 4S5.5 13 4 10Z"/><path d="M13 14c1.2-2.4 2.4-3.2 3.6-3.2S19.8 11.6 21 14c-1.2 2.4-2.4 3.2-3.6 3.2S14.2 16.4 13 14Z"/></svg>',
  },
];

export class CameraApp {
  constructor() {
    this.effect = 'none';
    this.voiceId = 'off';
    this.facing = 'user';
    this.recording = false;
    this.tracker = null;
    this.voice = null;
    this.warper = null;
    this.video = null;
    this.started = false;
    this.lastFaceAt = 0;
    this.depth = 0.80;
    this.frames = 0;
  }

  // ---------- UI ----------
  mountUI() {
    this.el = {
      out: document.getElementById('out'),
      src: document.getElementById('src'),
      fxRow: document.getElementById('fxRow'),
      voiceRow: document.getElementById('voiceRow'),
      voiceOpts: document.getElementById('voiceOpts'),
      depth: document.getElementById('depth'),
      gate: document.getElementById('gate'),
      start: document.getElementById('start'),
      gateErr: document.getElementById('gateErr'),
      hint: document.getElementById('hint'),
      rec: document.getElementById('rec'),
      flip: document.getElementById('flip'),
      monitor: document.getElementById('monitor'),
      timer: document.getElementById('timer'),
      timerText: document.getElementById('timerText'),
      result: document.getElementById('result'),
      preview: document.getElementById('preview'),
      dl: document.getElementById('dl'),
      share: document.getElementById('share'),
      again: document.getElementById('again'),
      toast: document.getElementById('toast'),
    };

    this.out = this.el.out;
    this.octx = this.out.getContext('2d');
    this.out.width = OUT_W;
    this.out.height = OUT_H;
    this.glCanvas = document.createElement('canvas');
    this.detCanvas = document.createElement('canvas');
    this.detCanvas.width = DET_W;
    this.detCanvas.height = Math.round(DET_W * OUT_H / OUT_W);
    this.detCtx = this.detCanvas.getContext('2d', {alpha: false});

    if (this.el.fxRow) {
      for (const fx of EFFECTS) {
        const b = document.createElement('button');
        b.className = 'pill' + (fx.id === this.effect ? ' sel' : '');
        b.dataset.id = fx.id;
        b.innerHTML = `${fx.icon}<span>${fx.label}</span>`;
        b.addEventListener('click', () => this.setEffect(fx.id));
        this.el.fxRow.appendChild(b);
      }
    }
    if (this.el.voiceRow) {
      for (const v of VOICES) {
        const b = document.createElement('button');
        b.className = 'pill' + (v.id === this.voiceId ? ' sel' : '');
        b.dataset.id = v.id;
        b.innerHTML = `${v.icon}<span>${v.label}</span>`;
        b.addEventListener('click', () => this.setVoice(v.id));
        this.el.voiceRow.appendChild(b);
      }
    }

    const on = (el, ev, fn) => { if (el) el.addEventListener(ev, fn); };
    on(this.el.start, 'click', () => this.startCamera());
    on(this.el.rec, 'click', () => this.toggleRecord());
    on(this.el.flip, 'click', () => this.flipCamera());
    on(this.el.monitor, 'click', () => this.toggleMonitor());
    on(this.el.depth, 'input', (e) => {
      this.depth = parseFloat(e.target.value);
      if (this.voice) this.voice.setRatio(this.depth);
    });
    on(this.el.again, 'click', () => this.closeResult());
    on(this.el.share, 'click', () => this.shareLast());
  }

  toast(msg, ms = 2600) {
    const t = this.el && this.el.toast;
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => t.classList.remove('show'), ms);
  }

  setEffect(id) {
    this.effect = id;
    const fx = EFFECTS.find((e) => e.id === id) || EFFECTS[0];
    this.warpMode = fx.warp;
    if (!this.el || !this.el.fxRow) return;
    for (const b of this.el.fxRow.children) {
      b.classList.toggle('sel', b.dataset.id === id);
    }
  }

  setVoice(id) {
    this.voiceId = id;
    if (this.el && this.el.voiceRow) {
      for (const b of this.el.voiceRow.children) {
        b.classList.toggle('sel', b.dataset.id === id);
      }
    }
    const on = id === 'deep';
    if (this.el && this.el.voiceOpts) this.el.voiceOpts.classList.toggle('show', on);
    if (this.voice) this.voice.setEffect(on);
  }

  toggleMonitor() {
    if (!this.voice) return;
    const on = !this.voice.monitor;
    this.voice.setMonitor(on);
    this.el.monitor.classList.toggle('on', on);
    if (on) this.toast('خليك بالسماعة عشان مايحصلش صفير');
  }

  // ---------- pipeline ----------
  async initPipeline() {
    if (!this.warper) this.warper = new Warper(this.glCanvas);
    if (!this.tracker) {
      this.tracker = new Tracker();
      await this.tracker.init();
    }
  }

  async initVoice() {
    if (!this.voice) {
      this.voice = new VoiceChain();
      await this.voice.init();
    }
  }

  async startCamera() {
    const err = this.el.gateErr;
    err.textContent = '';
    if (!window.isSecureContext) {
      err.textContent = 'اللينك لازم يفتح على https عشان الكاميرا تشتغل.';
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      err.textContent = 'المتصفح ده مابيدعمش الكاميرا من الويب.';
      return;
    }
    this.el.start.disabled = true;
    this.el.start.textContent = 'بيجهّز...';
    try {
      await this.initPipeline();
      await this.initVoice();
      this.video = this.el.src;
      await this.openVideoStream();
      await this.openAudioStream();
      this.voice.attachStream(this.audioStream);
      this.voice.setEffect(this.voiceId === 'deep');
      this.voice.setRatio(this.depth);
      await this.voice.resume();
      this.started = true;
      this.el.gate.classList.add('hidden');
      this.startLoop();
    } catch (e) {
      this.el.start.disabled = false;
      this.el.start.textContent = 'افتح الكاميرا';
      err.textContent = this.errText(e);
    }
  }

  errText(e) {
    const n = (e && (e.name || '')) + '';
    if (n === 'NotAllowedError' || n === 'SecurityError') {
      return 'محتاج إذن الكاميرا. من علامة القفل جنب اللينك، اسمح للكاميرا والميكروفون، وبعدين جرّب تاني.';
    }
    if (n === 'NotFoundError' || n === 'OverconstrainedError') {
      return 'مالقيتش كاميرا على الجهاز ده.';
    }
    if (n === 'NotReadableError') {
      return 'الكاميرا مشغولة في تطبيق تاني. اقفل التطبيق وجرّب تاني.';
    }
    return 'حصلت مشكلة: ' + ((e && e.message) || n || 'مش معروف');
  }

  async openVideoStream() {
    if (this.videoStream) {
      for (const t of this.videoStream.getTracks()) t.stop();
    }
    const want = {
      facingMode: this.facing,
      width: {ideal: 720},
      height: {ideal: 1280},
      frameRate: {ideal: 30, max: 30},
    };
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({audio: false, video: want});
    } catch (e) {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: {facingMode: this.facing},
      });
    }
    this.videoStream = stream;
    this.video.srcObject = stream;
    this.video.muted = true;
    await this.video.play().catch(() => {});
    await new Promise((res) => {
      if (this.video.videoWidth) return res();
      this.video.addEventListener('loadedmetadata', res, {once: true});
    });
  }

  async openAudioStream() {
    if (this.audioStream) return;
    this.audioStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });
  }

  async flipCamera() {
    this.facing = this.facing === 'user' ? 'environment' : 'user';
    if (!this.started) return;
    try {
      await this.openVideoStream();
    } catch (e) {
      this.toast('مش قادر أبدّل الكاميرا');
    }
  }

  // file / canvas driven source (used by the self test)
  async startWithMedia(source) {
    this.video = source;
    await this.initPipeline();
    await this.initVoice();
    this.started = true;
    if (this.el && this.el.gate) this.el.gate.classList.add('hidden');
    this.startLoop();
  }

  startLoop() {
    if (this.raf) return;
    this._lastSend = 0;
    const tick = (ts) => {
      this.raf = requestAnimationFrame(tick);
      this.renderFrame(ts);
    };
    this.raf = requestAnimationFrame(tick);
  }

  dims() {
    const v = this.video;
    if (!v) return null;
    const w = v.videoWidth || v.width || 0;
    const h = v.videoHeight || v.height || 0;
    if (!w || !h) return null;
    if (v.tagName !== 'CANVAS' && v.readyState < 2) return null;
    return {w, h};
  }

  _deform(m, W, H) {
    if (!m || this.warpMode !== 'big') return null;
    const ed = Math.hypot((m.b.x - m.a.x) * W, (m.b.y - m.a.y) * H) || 1;
    const rH = (ed * 0.80) / H;
    const mw = Math.hypot((m.mr.x - m.ml.x) * W, (m.mr.y - m.ml.y) * H) || ed * 0.5;
    return {
      eyes: [
        {x: m.a.x, y: m.a.y, r: rH, s: 0.42},
        {x: m.b.x, y: m.b.y, r: rH, s: 0.42},
      ],
      mouth: {
        x: (m.ml.x + m.mr.x) / 2,
        y: (m.mt.y + m.mb.y) / 2,
        rx: (mw * 0.95) / H,
        ry: (mw * 0.42) / H,
        s: 0.40,
      },
    };
  }

  renderFrame(ts) {
    const d = this.dims();
    if (!d) return;
    const v = this.video;
    const vw = d.w, vh = d.h;

    if (this.tracker && ts - this._lastSend > 30) {
      const dc = this.detCanvas;
      this.detCtx.drawImage(v, 0, 0, dc.width, dc.height);
      if (this.tracker.send(dc)) this._lastSend = ts;
    }

    const m = this.tracker ? this.tracker.latest : null;
    if (m) this.lastFaceAt = ts;

    this.warper.draw(v, this._deform(m, vw, vh));

    const ctx = this.octx;
    const W = this.out.width, H = this.out.height;
    const s = Math.max(W / vw, H / vh);
    const dw = vw * s, dh = vh * s;
    const dx = (W - dw) / 2, dy = (H - dh) / 2;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(this.glCanvas, dx, dy, dw, dh);

    if (m) {
      const fx = EFFECTS.find((e) => e.id === this.effect);
      if (fx && fx.overlay) {
        ctx.save();
        ctx.translate(dx, dy);
        ctx.scale(s, s);
        drawOverlay(ctx, m, fx.overlay, vw, vh);
        ctx.restore();
      }
    }

    if (this.el && this.el.hint) {
      const lost = ts - this.lastFaceAt > 1500;
      this.el.hint.classList.toggle('show', lost && this.started);
      if (lost) this.el.hint.textContent = 'قف قصاد الكاميرا وخلي وشك واضح';
    }
    this.frames++;
  }

  // ---------- recording ----------
  pickMime() {
    const list = [
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9,opus',
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4',
      'video/webm',
    ];
    for (const m of list) {
      if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m;
    }
    return '';
  }

  toggleRecord() {
    if (this.recording) {
      this.stopRecording();
    } else {
      this.beginRecording();
    }
  }

  beginRecording() {
    if (this.recording || !this.started) return;
    const vStream = this.out.captureStream(30);
    const tracks = [vStream.getVideoTracks()[0]];
    if (this.voice && this.voice.recordTrack) tracks.push(this.voice.recordTrack);
    const stream = new MediaStream(tracks);
    const mimeType = this.pickMime();
    const opts = {videoBitsPerSecond: 4000000, audioBitsPerSecond: 128000};
    if (mimeType) opts.mimeType = mimeType;
    let rec;
    try {
      rec = new MediaRecorder(stream, opts);
    } catch (e) {
      this.toast('التسجيل مش مدعوم على المتصفح ده');
      return;
    }
    this.chunks = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) this.chunks.push(e.data); };
    rec.onstop = () => {
      const type = rec.mimeType || mimeType || 'video/webm';
      const blob = new Blob(this.chunks, {type});
      this.recording = false;
      clearInterval(this._timerI);
      if (this.el) {
        this.el.rec.classList.remove('rec');
        this.el.timer.classList.remove('show');
      }
      for (const t of vStream.getTracks()) t.stop();
      this.lastBlob = blob;
      this.lastMime = type;
      if (this._resolveRec) {
        const r = this._resolveRec;
        this._resolveRec = null;
        r(blob);
      } else {
        this.showResult(blob, type);
      }
    };
    this.recorder = rec;
    rec.start(1000);
    this.recording = true;
    this.recStartedAt = performance.now();
    if (this.el) {
      this.el.rec.classList.add('rec');
      this.el.timer.classList.add('show');
      this.el.timerText.textContent = '0:00';
    }
    clearInterval(this._timerI);
    this._timerI = setInterval(() => {
      const sec = Math.floor((performance.now() - this.recStartedAt) / 1000);
      if (this.el) {
        this.el.timerText.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      }
      if (sec >= 60) this.stopRecording();
    }, 250);
  }

  stopRecording() {
    if (!this.recording) return Promise.resolve(null);
    return new Promise((resolve) => {
      if (!this._resolveRec) this._resolveRec = resolve;
      try { this.recorder.stop(); } catch (e) { resolve(null); }
    });
  }

  recordFor(ms) {
    this.beginRecording();
    return new Promise((resolve) => {
      this._resolveRec = resolve;
      setTimeout(() => this.stopRecording(), ms);
    });
  }

  showResult(blob, type) {
    if (!this.el) return;
    const url = URL.createObjectURL(blob);
    const ext = type.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
    const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
    const name = `kamira-${stamp}.${ext}`;
    this.lastName = name;
    this.lastUrl = url;
    this.el.preview.src = url;
    this.el.dl.href = url;
    this.el.dl.download = name;
    this.el.result.classList.add('show');
    this.el.preview.play().catch(() => {});
  }

  closeResult() {
    if (!this.el) return;
    this.el.result.classList.remove('show');
    this.el.preview.pause();
    if (this.lastUrl) URL.revokeObjectURL(this.lastUrl);
    this.lastUrl = null;
  }

  async shareLast() {
    if (!this.lastBlob) return;
    try {
      const file = new File([this.lastBlob], this.lastName || 'kamira.mp4', {type: this.lastMime});
      if (navigator.canShare && navigator.canShare({files: [file]})) {
        await navigator.share({files: [file]});
      } else {
        this.toast('المشاركة مش متاحة، نزّل الفيديو');
      }
    } catch (e) {
      if (e && e.name !== 'AbortError') this.toast('المشاركة اتلغت');
    }
  }
}
