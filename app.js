import {applyMagnify} from './warp.js?v=20261217e';
import {drawOverlay} from './effects.js?v=20261217e';
import {Tracker} from './face.js?v=20261217e';
import {VoiceChain} from './voice.js?v=20261217e';

const OUT_W = 720;
const BUILD = '20261217e';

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

function detectWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    return gl ? 'نعم' : 'لا';
  } catch (e) {
    return 'لا';
  }
}

export class CameraApp {
  constructor() {
    this.effect = 'none';
    this.voiceId = 'off';
    this.facing = 'user';
    this.mirror = false;
    this.recording = false;
    this.tracker = null;
    this.voice = null;
    this.video = null;
    this.started = false;
    this.lastFaceAt = 0;
    this.depth = 0.80;
    this.frames = 0;
  }

  mountUI() {
    this.webgl = detectWebGL();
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
      status: document.getElementById('status'),
      rec: document.getElementById('rec'),
      flip: document.getElementById('flip'),
      mirror: document.getElementById('mirror'),
      mirrorLabel: document.getElementById('mirrorLabel'),
      ver: document.getElementById('ver'),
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
    this.sizeOut();
    this.detCanvas = document.createElement('canvas');
    this.detCanvas.width = 360;
    this.detCanvas.height = 640;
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
    on(this.el.mirror, 'click', () => this.toggleMirror());
    on(this.el.monitor, 'click', () => this.toggleMonitor());
    on(this.el.depth, 'input', (e) => {
      this.depth = parseFloat(e.target.value);
      if (this.voice) this.voice.setRatio(this.depth);
    });
    on(this.el.again, 'click', () => this.closeResult());
    on(this.el.share, 'click', () => this.shareLast());

    this.syncMirrorUI();
    this.setDeviceInfo();
    window.addEventListener('resize', () => this.sizeOut());
    window.addEventListener('orientationchange', () => setTimeout(() => this.sizeOut(), 300));
  }

  // portrait canvas that matches the screen, so nothing gets cropped
  sizeOut() {
    const vw = Math.max(1, window.innerWidth || 390);
    const vh = Math.max(1, window.innerHeight || 844);
    let H = Math.round(OUT_W * vh / vw);
    H = Math.min(1600, Math.max(720, H));
    if (H % 2) H += 1;
    this.out.width = OUT_W;
    this.out.height = H;
  }

  status(text, kind) {
    const el = this.el && this.el.status;
    if (!el) return;
    if (!text) {
      el.classList.remove('show');
      el.textContent = '';
      return;
    }
    el.textContent = text;
    el.className = 'show ' + (kind || '');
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

  toggleMirror() {
    this.mirror = !this.mirror;
    this.syncMirrorUI();
    this.toast(this.mirror ? 'الصورة بقت زي المراية' : 'الصورة بقت زي الكاميرا');
  }

  syncMirrorUI() {
    if (!this.el) return;
    if (this.el.mirrorLabel) this.el.mirrorLabel.textContent = this.mirror ? 'مراية' : 'زي الكاميرا';
    if (this.el.mirror) this.el.mirror.classList.toggle('on', this.mirror);
    if (this.el.ver) this.el.ver.textContent = 'v' + BUILD;
  }

  toggleMonitor() {
    if (!this.voice) return;
    const on = !this.voice.monitor;
    this.voice.setMonitor(on);
    if (this.el && this.el.monitor) this.el.monitor.classList.toggle('on', on);
    if (on) this.toast('خليك بالسماعة عشان مايحصلش صفير');
  }

  // ---------- pipeline ----------
  async initPipeline() {
    if (!this.tracker) {
      this.tracker = new Tracker((s) => this.onTrackerState(s));
      await this.tracker.init();
    }
  }

  deviceLine(extra) {
    const d = this.videoDims ? ` · ${this.videoDims}` : '';
    return `v${BUILD} · WebGL: ${this.webgl || 'لا'} · التتبع: ${extra || this.trackerState || 'لسه'}${d}`;
  }

  setDeviceInfo() {
    const el = this.el && this.el.ver;
    if (el) el.textContent = this.deviceLine();
  }

  onTrackerState(s) {
    if (!s) return;
    if (s.phase === 'loading') {
      this.trackerState = `بحمّل (${s.attempt}/${s.total})`;
      this.setDeviceInfo();
      this.status(`بحمّل تتبع الوش… (${s.attempt}/${s.total})`, 'busy');
    } else if (s.phase === 'ready') {
      this.trackerState = 'جاهز';
      this.setDeviceInfo();
      this.status('التتبع جاهز، دور على وشك…', 'ok');
      setTimeout(() => {
        if (this.tracker && this.tracker.latest) this.status('');
      }, 2500);
    } else if (s.phase === 'tracking') {
      this.trackerState = 'شغال';
      this.setDeviceInfo();
      this.status('التتبع شغال', 'ok');
      setTimeout(() => this.status(''), 1800);
    } else if (s.phase === 'noface') {
      this.trackerState = 'مش شايف وش';
      this.setDeviceInfo();
      this.status('مش شايف وش في الصورة', 'warn');
    } else if (s.phase === 'error') {
      this.trackerState = 'وقف';
      this.setDeviceInfo();
      this.status('التتبع وقف: ' + (s.error || ''), 'err');
    }
  }

  async initVoice() {
    if (!this.voice) {
      this.voice = new VoiceChain();
      await this.voice.init();
    }
  }

  async startCamera() {
    const err = this.el && this.el.gateErr;
    if (err) err.textContent = '';
    if (!window.isSecureContext) {
      if (err) err.textContent = 'اللينك لازم يفتح على https عشان الكاميرا تشتغل.';
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (err) err.textContent = 'المتصفح ده مابيدعمش الكاميرا من الويب.';
      return;
    }
    if (this.el && this.el.start) {
      this.el.start.disabled = true;
      this.el.start.textContent = 'بيجهّز...';
    }
    try {
      this.video = this.el.src;
      await this.openVideoStream();
      // the preview comes up even if tracking or the mic fail
      this.started = true;
      if (this.el && this.el.gate) this.el.gate.classList.add('hidden');
      this.sizeOut();
      this.startLoop();

      try {
        await this.initVoice();
        await this.openAudioStream();
        this.voice.attachStream(this.audioStream);
        this.voice.setEffect(this.voiceId === 'deep');
        this.voice.setRatio(this.depth);
        await this.voice.resume();
      } catch (e) {
        this.audioError = (e && e.name === 'NotReadableError')
          ? 'الميكروفون مشغول في تطبيق تاني'
          : 'الميكروفون مش متاح';
        this.toast(this.audioError + '، الفيديو هيتسجل من غير صوت', 4000);
        this.status(this.audioError + ' — التسجيل هيكون من غير صوت', 'warn');
      }

      try {
        this.status('بحمّل تتبع الوش…', 'busy');
        await this.initPipeline();
      } catch (e) {
        this.tracker = null;
        this.status('تتبع الوش مش اتحمّل: ' + ((e && e.message) || e), 'err');
      }
    } catch (e) {
      if (this.el && this.el.start) {
        this.el.start.disabled = false;
        this.el.start.textContent = 'افتح الكاميرا';
      }
      if (err) err.textContent = this.errText(e);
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
    const tries = [
      {facingMode: this.facing, width: {ideal: 1280}, height: {ideal: 720}, frameRate: {ideal: 30}},
      {facingMode: this.facing, width: {ideal: 640}, height: {ideal: 480}},
      {facingMode: this.facing},
    ];
    let stream = null, lastErr = null;
    for (const t of tries) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({audio: false, video: t});
        break;
      } catch (e) {
        lastErr = e;
      }
    }
    if (!stream) throw lastErr || new Error('camera failed');
    this.videoStream = stream;
    this.video.srcObject = stream;
    this.video.muted = true;
    await this.video.play().catch(() => {});
    await new Promise((res) => {
      if (this.video.videoWidth) return res();
      this.video.addEventListener('loadedmetadata', res, {once: true});
      setTimeout(res, 3000);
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

  async startWithMedia(source) {
    this.video = source;
    this.sizeOut();
    try {
      await this.initVoice();
    } catch (e) {}
    try {
      await this.initPipeline();
    } catch (e) {
      this.tracker = null;
      this.status('تتبع الوش مش اتحمّل: ' + ((e && e.message) || e), 'err');
    }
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

  regions(m, vw, vh, s, dx, dy) {
    if (!m || this.warpMode !== 'big') return null;
    const ed = Math.hypot((m.b.x - m.a.x) * vw, (m.b.y - m.a.y) * vh) || 1;
    const mw = Math.hypot((m.mr.x - m.ml.x) * vw, (m.mr.y - m.ml.y) * vh) || ed * 0.5;
    const P = (p) => ({x: p.x * vw * s + dx, y: p.y * vh * s + dy});
    const A = P(m.a), Bp = P(m.b), ML = P(m.ml), MR = P(m.mr), MT = P(m.mt), MB = P(m.mb);
    const eyeR = ed * s * 0.62;
    const mwS = mw * s;
    return [
      {cx: A.x, cy: A.y, rx: eyeR, ry: eyeR * 0.92, k: 1.30},
      {cx: Bp.x, cy: Bp.y, rx: eyeR, ry: eyeR * 0.92, k: 1.30},
      {cx: (ML.x + MR.x) / 2, cy: (MT.y + MB.y) / 2, rx: mwS * 0.78, ry: mwS * 0.42, k: 1.28},
    ];
  }

  renderFrame(ts) {
    const d = this.dims();
    if (!d) return;
    const v = this.video;
    const vw = d.w, vh = d.h;

    if (this.tracker && this.tracker.ready && ts - this._lastSend > 90) {
      const dc = this.detCanvas;
      const dw2 = Math.min(480, vw);
      const dh2 = Math.round(dw2 * vh / vw);
      if (dc.width !== dw2 || dc.height !== dh2) {
        dc.width = dw2;
        dc.height = dh2;
      }
      this.detCtx.drawImage(v, 0, 0, dw2, dh2);
      if (this.tracker.send(dc, ts)) this._lastSend = ts;
    }

    const dims = `${vw}x${vh}/${this.out.width}x${this.out.height}`;
    if (dims !== this.videoDims) {
      this.videoDims = dims;
      this.setDeviceInfo();
    }

    const m = this.tracker ? this.tracker.latest : null;
    if (m) this.lastFaceAt = ts;

    const ctx = this.octx;
    const W = this.out.width, H = this.out.height;
    const s = Math.min(W / vw, H / vh);
    const dw = vw * s, dh = vh * s;
    const dx = (W - dw) / 2, dy = (H - dh) / 2;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    if (this.mirror) {
      ctx.translate(W, 0);
      ctx.scale(-1, 1);
    }
    try {
      ctx.drawImage(v, dx, dy, dw, dh);
    } catch (e) {
      ctx.restore();
      return;
    }

    if (m && this.warpMode === 'big') {
      try {
        applyMagnify(ctx, this.out, this.regions(m, vw, vh, s, dx, dy));
      } catch (e) {}
    }

    if (m) {
      const fx = EFFECTS.find((e) => e.id === this.effect);
      if (fx && fx.overlay) {
        ctx.save();
        ctx.translate(dx, dy);
        ctx.scale(s, s);
        drawOverlay(ctx, m, fx.overlay, vw, vh, this.mirror);
        ctx.restore();
      }
    }
    ctx.restore();

    if (this.el && this.el.hint) {
      const lost = ts - this.lastFaceAt > 1500;
      this.el.hint.classList.toggle('show', lost && this.started && !!this.tracker && this.tracker.ready);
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
    if (this.recording) this.stopRecording();
    else this.beginRecording();
  }

  beginRecording() {
    if (this.recording || !this.started) return;
    const vStream = this.out.captureStream(30);
    const tracks = [vStream.getVideoTracks()[0]];
    const aTrack = this.voice && this.voice.recordTrack;
    if (aTrack) tracks.push(aTrack);
    if (!aTrack) {
      this.status((this.audioError || 'مفيش صوت') + ' — التسجيل ده من غير صوت', 'warn');
    }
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
    if (!aTrack) this.toast('تسجيل من غير صوت: ' + (this.audioError || 'الميكروفون مقفول'), 3500);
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
