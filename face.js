// Face tracking wrapper around MediaPipe FaceMesh.
// The runtime (wasm + model) is loaded from a CDN on first use, with a mirror
// as fallback, so the site itself is only text files.

const CDN_BASES = [
  'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4.1633559619',
  'https://unpkg.com/@mediapipe/face_mesh@0.4.1633559619',
];

let cdnBase = null;
let loadPromise = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('failed to load ' + src));
    document.head.appendChild(s);
  });
}

export function ensureFaceMesh() {
  if (typeof window.FaceMesh === 'function') {
    return Promise.resolve(cdnBase || CDN_BASES[0]);
  }
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    for (const base of CDN_BASES) {
      try {
        await loadScript(base + '/face_mesh.js');
      } catch (e) {
        continue;
      }
      if (typeof window.FaceMesh === 'function') {
        cdnBase = base;
        return base;
      }
    }
    loadPromise = null;
    throw new Error('مكتبة تتبع الوش ماحملتش');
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

// fallbacks if iris landmarks are missing
const FALLBACK = {
  a: [33, 133],
  b: [362, 263],
};

const SMOOTH = 0.55;

export class Tracker {
  constructor() {
    this.latest = null;
    this.raw = null;
    this.busy = false;
    this.ready = false;
    this.frames = 0;
    this.misses = 0;
    this.lastResultAt = 0;
    this.onMetrics = null;
  }

  async init() {
    const base = await ensureFaceMesh();
    const fm = new window.FaceMesh({
      locateFile: (file) => `${base}/${file}`,
    });
    fm.setOptions({
      maxNumFaces: 1,
      refineLandmarks: true,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    fm.onResults((r) => this._onResults(r));
    await fm.initialize();
    this.fm = fm;
    this.ready = true;
  }

  _onResults(r) {
    this.busy = false;
    const lm = r.multiFaceLandmarks && r.multiFaceLandmarks[0];
    if (!lm || lm.length < 400) {
      this.misses++;
      if (this.misses > 4) {
        this.latest = null;
        this.raw = null;
      }
      return;
    }
    this.misses = 0;
    this.frames++;
    this.lastResultAt = performance.now();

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

    this.raw = m;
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
    if (this.onMetrics) this.onMetrics(this.latest);
  }

  // feed a frame; skips while the previous frame is still being processed
  send(source) {
    if (!this.ready || this.busy) return false;
    this.busy = true;
    this.fm.send({image: source}).catch(() => { this.busy = false; });
    return true;
  }
}
