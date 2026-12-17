// Face tracking with MediaPipe Tasks Vision, CPU delegate.
// The CPU path is deliberate: it must work on phones where WebGL is
// unavailable, and it gives the same 478-point face mesh either way.

const VERSION = '0.10.22-rc.20250304';

const SOURCES = [
  {
    bundle: './vision_bundle.mjs',
    wasm: '.',
    model: './face_landmarker.task',
    label: 'repo',
  },
  {
    bundle: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/vision_bundle.mjs`,
    wasm: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`,
    model: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
    label: 'cdn',
  },
];

let chosen = null;
let loadPromise = null;

async function loadBundle(src, timeoutMs) {
  return await new Promise((resolve, reject) => {
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      reject(new Error('timeout'));
    }, timeoutMs);
    import(/* @vite-ignore */ src)
      .then((m) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(m);
      })
      .catch((e) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(e);
      });
  });
}

export function webglState() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    return gl ? 'نعم' : 'لا';
  } catch (e) {
    return 'لا';
  }
}

export async function ensureLandmarker(onState) {
  const say = (s) => { if (onState) onState(s); };
  if (chosen) return chosen;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const errors = [];
    for (let i = 0; i < SOURCES.length; i++) {
      const src = SOURCES[i];
      say({phase: 'loading', attempt: i + 1, total: SOURCES.length, source: src.label});
      let mod;
      try {
        mod = await loadBundle(src.bundle, i === 0 ? 8000 : 20000);
      } catch (e) {
        errors.push(`${src.label}: ${(e && e.message) || e}`);
        continue;
      }
      try {
        const fileset = await mod.FilesetResolver.forVisionTasks(src.wasm);
        const lm = await mod.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: {modelAssetPath: src.model, delegate: 'CPU'},
          runningMode: 'VIDEO',
          numFaces: 1,
          outputFaceBlendshapes: false,
          outputFacialTransformationMatrixes: false,
        });
        chosen = {landmarker: lm, label: src.label};
        return chosen;
      } catch (e) {
        errors.push(`${src.label} model: ${(e && e.message) || e}`);
      }
    }
    loadPromise = null;
    throw new Error(errors.join(' | '));
  })();
  return loadPromise;
}

const POINTS = {
  a: 468, b: 473, ml: 61, mr: 291, mt: 0, mb: 17, nose: 2, forehead: 10, tl: 234, tr: 454,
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
    this.label = '';
    this.lastTs = -1;
  }

  _say(s) { if (this.onState) this.onState(s); }

  async init() {
    const src = await ensureLandmarker((s) => this._say(s));
    this.lm = src.landmarker;
    this.label = src.label;
    this.ready = true;
    this._say({phase: 'ready', source: src.label});
  }

  _extract(lm) {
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
    if (!m.a || !m.b || !m.ml || !m.mr || !m.forehead || !m.tl || !m.tr) return null;
    return m;
  }

  // feed one frame; returns true if the frame was handed to the model
  send(source, ts) {
    if (!this.ready || this.busy) return false;
    this.busy = true;
    try {
      const t = ts > this.lastTs ? ts : this.lastTs + 1;
      this.lastTs = t;
      const res = this.lm.detectForVideo(source, t);
      const lms = res && res.faceLandmarks;
      if (!lms || !lms.length) {
        this.misses++;
        if (this.misses > 4 && this.latest) {
          this.latest = null;
          this._say({phase: 'noface'});
        }
      } else {
        const m = this._extract(lms[0]);
        if (m) {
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
        }
      }
    } catch (e) {
      this._say({phase: 'error', error: (e && e.message) || String(e)});
      this.ready = false;
    } finally {
      this.busy = false;
    }
    return true;
  }
}
