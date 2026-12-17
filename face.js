// Face tracking with face-api.js on the CPU backend.
// Small on purpose: about 1.9 MB of runtime and models instead of 18 MB,
// and no WebGL anywhere. It gives 68 points, which is plenty for glasses,
// a mustache, a cap and a local eye/lip magnifier.

const VERSION = '1.7.15';

const SOURCES = [
  {bundle: './face-api.esm.js', models: '.', label: 'repo'},
  {bundle: `https://cdn.jsdelivr.net/npm/@vladmandic/face-api@${VERSION}/dist/face-api.esm.js`, models: `https://cdn.jsdelivr.net/npm/@vladmandic/face-api@${VERSION}/model`, label: 'cdn'},
];

let api = null;
let loadPromise = null;

export function webglState() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    return gl ? 'نعم' : 'لا';
  } catch (e) {
    return 'لا';
  }
}

export async function ensureFaceApi(onState) {
  const say = (s) => { if (onState) onState(s); };
  if (api) return api;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const errors = [];
    for (let i = 0; i < SOURCES.length; i++) {
      const src = SOURCES[i];
      say({phase: 'loading', attempt: i + 1, total: SOURCES.length});
      let mod;
      try {
        mod = await import(/* @vite-ignore */ src.bundle);
      } catch (e) {
        errors.push(`${src.label} bundle: ${(e && e.message) || e}`);
        continue;
      }
      try {
        const fa = mod.default && mod.default.nets ? mod.default : mod;
        await fa.tf.setBackend('cpu');
        await fa.tf.ready();
        await fa.nets.tinyFaceDetector.loadFromUri(src.models);
        await fa.nets.faceLandmark68Net.loadFromUri(src.models);
        api = {fa, label: src.label};
        return api;
      } catch (e) {
        errors.push(`${src.label} models: ${(e && e.message) || e}`);
      }
    }
    loadPromise = null;
    throw new Error(errors.join(' | '));
  })();
  return loadPromise;
}

const SMOOTH = 0.55;

function mean(pts, idx) {
  let x = 0, y = 0, n = 0;
  for (const i of idx) {
    if (pts[i]) { x += pts[i].x; y += pts[i].y; n++; }
  }
  return n ? {x: x / n, y: y / n} : null;
}

export class Tracker {
  constructor(onState) {
    this.latest = null;
    this.busy = false;
    this.ready = false;
    this.frames = 0;
    this.misses = 0;
    this.onState = onState || null;
    this.label = '';
  }

  _say(s) { if (this.onState) this.onState(s); }

  async init() {
    const src = await ensureFaceApi((s) => this._say(s));
    this.fa = src.fa;
    this.label = src.label;
    this.opts = new this.fa.TinyFaceDetectorOptions({inputSize: 224, scoreThreshold: 0.35});
    this.ready = true;
    this._say({phase: 'ready', source: src.label});
  }

  // 68 face-api points -> the metric set the overlays use
  _toMetrics(pts, w, h) {
    const n = (p) => ({x: p.x / w, y: p.y / h});
    const eyeA = mean(pts, [36, 37, 38, 39, 40, 41]);
    const eyeB = mean(pts, [42, 43, 44, 45, 46, 47]);
    if (!eyeA || !eyeB) return null;
    const tl = pts[1], tr = pts[15], ml = pts[48], mr = pts[54], mt = pts[51], mb = pts[57], nose = pts[33];
    const brow = mean(pts, [21, 22]);
    if (!tl || !tr || !ml || !mr || !mt || !mb || !nose || !brow) return null;
    const ed = Math.hypot(eyeB.x - eyeA.x, eyeB.y - eyeA.y) || 1;
    return {
      a: n(eyeA),
      b: n(eyeB),
      ml: n(ml), mr: n(mr), mt: n(mt), mb: n(mb),
      nose: n(nose),
      forehead: {x: brow.x / w, y: Math.max(0, brow.y - ed * 0.55) / h},
      tl: n(tl), tr: n(tr),
    };
  }

  send(source, ts) {
    if (!this.ready || this.busy) return false;
    this.busy = true;
    const w = source.width, h = source.height;
    this.fa
      .detectSingleFace(source, this.opts)
      .withFaceLandmarks(true)
      .then((res) => {
        if (!res || !res.landmarks) {
          this.misses++;
          if (this.misses > 4 && this.latest) {
            this.latest = null;
            this._say({phase: 'noface'});
          }
          return;
        }
        const m = this._toMetrics(res.landmarks.positions, w, h);
        if (!m) return;
        this.misses = 0;
        this.frames++;
        if (!this.latest) {
          this.latest = m;
          this._say({phase: 'tracking'});
        } else {
          const s = {};
          for (const k in m) {
            const o = this.latest[k];
            s[k] = {x: o.x + (m[k].x - o.x) * SMOOTH, y: o.y + (m[k].y - o.y) * SMOOTH};
          }
          this.latest = s;
        }
      })
      .catch((e) => {
        this._say({phase: 'error', error: (e && e.message) || String(e)});
      })
      .then(() => {
        this.busy = false;
      });
    return true;
  }
}
