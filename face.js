// Face tracking wrapper around MediaPipe FaceMesh.
// The runtime (wasm + model) is loaded on first use from the repo itself when
// it is there, then from a chain of CDNs. Every step reports its state so the
// app can show it instead of failing silently.

const CDN_VERSION = '0.4.1633559619';
const SOURCES = [
  {script: './fm_face_mesh.js?v=20261217a', base: './', prefix: 'fm_'},
  {script: `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@${CDN_VERSION}/face_mesh.js`, base: `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@${CDN_VERSION}`, prefix: ''},
  {script: `https://fastly.jsdelivr.net/npm/@mediapipe/face_mesh@${CDN_VERSION}/face_mesh.js`, base: `https://fastly.jsdelivr.net/npm/@mediapipe/face_mesh@${CDN_VERSION}`, prefix: ''},
  {script: `https://unpkg.com/@mediapipe/face_mesh@${CDN_VERSION}/face_mesh.js`, base: `https://unpkg.com/@mediapipe/face_mesh@${CDN_VERSION}`, prefix: ''},
];

let chosen = null;
let loadPromise = null;

function loadScript(src, timeoutMs) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      reject(new Error('timeout'));
    }, timeoutMs);
    s.src = src;
    s.async = true;
    s.onload = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve();
    };
    s.onerror = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      reject(new Error('load failed'));
    };
    document.head.appendChild(s);
  });
}

export function ensureFaceMesh(onState) {
  const say = (s) => { if (onState) onState(s); };
  if (typeof window.FaceMesh === 'function' && chosen) {
    return Promise.resolve(chosen);
  }
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const errors = [];
    for (let i = 0; i < SOURCES.length; i++) {
      const src = SOURCES[i];
      if (i === 0 && !src) continue;
      say({phase: 'loading', attempt: i + 1, total: SOURCES.length});
      try {
        await loadScript(src.script, i === 0 ? 6000 : 12000);
      } catch (e) {
        errors.push(`${i === 0 ? 'repo' : 'cdn' + i}: ${e.message}`);
        continue;
      }
      if (typeof window.FaceMesh === 'function') {
        chosen = src;
        return src;
      }
      errors.push(`${i === 0 ? 'repo' : 'cdn' + i}: loaded but no FaceMesh`);
    }
    loadPromise = null;
    throw new Error(errors.join(' | '));
  })();
  return loadPromise;
}

const POINTS = {
  a: 468,      // right iris center (image left)
  b: 473,      // left iris center (image right)
  ml: 61,      // mouth corner left
  mr: 291,     // mouth corner right
  mt: 0,       // upper lip top
  mb: 17,      // lower lip bottom
  nose: 2,     // nose base
  forehead: 10,
  tl: 234,     // temple (image left)
  tr: 454,     // temple (image right)
};

const FALLBACK = {a: [33, 133], b: [362, 263]};

const SMOOTH = 0.55;

export class Tracker {
  constructor(onState) {
    this.latest = null;
    this.busy = false;
    this.ready = false;
    this.frames = 0;
    this.misses = 0;
    this.onState = onState || null;
    this.lastError = null;
  }

  _say(s) { if (this.onState) this.onState(s); }

  async init() {
    const src = await ensureFaceMesh((s) => this._say(s));
    const fm = new window.FaceMesh({
      locateFile: (file) => `${src.base}/${src.prefix}${file}`.replace('//', '/').replace('https:/', 'https://'),
    });
    fm.setOptions({
      maxNumFaces: 1,
      refineLandmarks: true,
      minDetectionConfidence: 0.4,
      minTrackingConfidence: 0.4,
    });
    fm.onResults((r) => this._onResults(r));
    await fm.initialize();
    this.fm = fm;
    this.ready = true;
    this._say({phase: 'ready'});
  }

  _onResults(r) {
    this.busy = false;
    const lm = r.multiFaceLandmarks && r.multiFaceLandmarks[0];
    if (!lm || lm.length < 400) {
      this.misses++;
      if (this.misses > 4) {
        if (this.latest) this._say({phase: 'noface'});
        this.latest = null;
      }
      return;
    }
    this.misses = 0;
    this.frames++;
    const wasLost = !this.latest;

    const m = {};
    for (const k in POINTS) {
      const p = lm[POINTS[k]];
      if (p) m[k] = {x: p.x, y: p.y};
    }
    if (!m.a && lm.length >= 468) {
      for (const k in FALLBACK) {
        const pair = FALLBACK[k];
        const i = lm[pair[0]], j = lm[pair[1]];
        if (i && j) m[k] = {x: (i.x + j.x) / 2, y: (i.y + j.y) / 2};
      }
    }
    if (!m.a || !m.b || !m.ml || !m.mr || !m.forehead || !m.tl || !m.tr) return;

    if (wasLost) this._say({phase: 'tracking'});

    if (!this.latest) {
      this.latest = m;
    } else {
      const s = {};
      for (const k in m) {
        const o = this.latest[k];
        s[k] = {x: o.x + (m[k].x - o.x) * SMOOTH, y: o.y + (m[k].y - o.y) * SMOOTH};
      }
      this.latest = s;
    }
  }

  send(source) {
    if (!this.ready || this.busy) return false;
    this.busy = true;
    try {
      const p = this.fm.send({image: source});
      if (p && p.catch) p.catch((e) => { this.busy = false; this.lastError = String(e); });
    } catch (e) {
      this.busy = false;
      this.lastError = String(e);
    }
    return true;
  }
}
