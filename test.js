import {CameraApp} from './app.js';

const FACE_B64 = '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';

const log = (m) => {
  const el = document.getElementById('log');
  el.textContent = (el.textContent === 'idle' ? '' : el.textContent + '\n') + m;
};

function autocorrF0(data, sr) {
  const start = Math.floor(sr * 1.0);
  const N = Math.floor(sr * 0.12);
  const seg = new Float32Array(N);
  let mean = 0;
  for (let i = 0; i < N; i++) mean += data[start + i] || 0;
  mean /= N;
  for (let i = 0; i < N; i++) seg[i] = (data[start + i] || 0) - mean;

  const minLag = Math.floor(sr / 500);
  const maxLag = Math.floor(sr / 50);
  const ac = new Float64Array(maxLag + 2);
  for (let lag = minLag; lag <= maxLag; lag++) {
    let s = 0;
    for (let i = 0; i < N - lag; i++) s += seg[i] * seg[i + lag];
    ac[lag] = s / (N - lag);
  }
  let peakV = -Infinity;
  for (let lag = minLag + 1; lag < maxLag; lag++) {
    if (ac[lag] > ac[lag - 1] && ac[lag] >= ac[lag + 1]) peakV = Math.max(peakV, ac[lag]);
  }
  for (let lag = minLag + 1; lag < maxLag; lag++) {
    if (ac[lag] > ac[lag - 1] && ac[lag] >= ac[lag + 1] && ac[lag] >= 0.85 * peakV) {
      return sr / lag;
    }
  }
  return 0;
}

function regionStats(video, region) {
  const c = document.createElement('canvas');
  c.width = 240; c.height = 427;
  const ctx = c.getContext('2d');
  ctx.drawImage(video, 0, 0, c.width, c.height);
  const x0 = Math.floor(region.x0 * c.width), x1 = Math.floor(region.x1 * c.width);
  const y0 = Math.floor(region.y0 * c.height), y1 = Math.floor(region.y1 * c.height);
  const d = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
  let dark = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    if (l < 55) dark++;
    n++;
  }
  return dark / n;
}

async function analyze(blob) {
  const url = URL.createObjectURL(blob);
  const v = document.getElementById('check');
  v.src = url;
  await new Promise((res) => {
    v.onloadedmetadata = res;
    v.onerror = res;
    setTimeout(res, 4000);
  });
  const duration = v.duration;
  await new Promise((res) => {
    v.onseeked = res;
    v.currentTime = Math.min(1.2, (duration || 2) * 0.4);
    setTimeout(res, 3000);
  });
  const dark = regionStats(v, {x0: 0.22, x1: 0.78, y0: 0.26, y1: 0.50});

  let f0 = 0, audioOk = false, audioChannels = 0;
  try {
    const buf = await blob.arrayBuffer();
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const decoded = await ac.decodeAudioData(buf.slice(0));
    audioChannels = decoded.numberOfChannels;
    audioOk = decoded.numberOfChannels > 0 && decoded.length > 0;
    f0 = autocorrF0(decoded.getChannelData(0), decoded.sampleRate);
    ac.close();
  } catch (e) {
    log('audio decode failed: ' + e.message);
  }
  URL.revokeObjectURL(url);
  return {
    mime: blob.type, bytes: blob.size, duration: Math.round((duration || 0) * 100) / 100,
    dark: Math.round(dark * 1000) / 1000, f0: Math.round(f0), audioOk, audioChannels,
  };
}

// animated synthetic camera feed drawn from the still portrait
async function makeFeed() {
  const img = new Image();
  img.src = 'data:image/jpeg;base64,' + FACE_B64;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = 480; c.height = 854;
  const ctx = c.getContext('2d');
  const t0 = performance.now();
  const anim = () => {
    const t = (performance.now() - t0) / 1000;
    ctx.fillStyle = '#101014';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.translate(c.width / 2 + 22 * Math.sin(t * 0.55), 330 + 14 * Math.sin(t * 0.8));
    ctx.rotate(0.09 * Math.sin(t * 0.9));
    const s = 1 + 0.03 * Math.sin(t * 1.3);
    ctx.scale(s, s);
    ctx.drawImage(img, -160, -160, 320, 320);
    ctx.restore();
    requestAnimationFrame(anim);
  };
  anim();
  return c;
}

async function run() {
  const report = {started: Date.now(), steps: []};
  try {
    const app = new CameraApp();
    window.app = app;
    app.mountUI();
    const feed = await makeFeed();
    report.feed = {w: feed.width, h: feed.height};

    await app.startWithMedia(feed);

    // synthetic voice: 180 Hz sawtooth through the same chain the mic uses
    const ctx = app.voice.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 180;
    const g = ctx.createGain();
    g.gain.value = 0.18;
    osc.connect(g);
    osc.start();
    app.voice.attach(g);
    app.voice.setEffect(true);
    app.voice.setRatio(0.8);
    report.inputF0 = 180;

    const t0 = performance.now();
    while (performance.now() - t0 < 15000) {
      if (app.tracker && app.tracker.latest) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    report.faceLockedMs = Math.round(performance.now() - t0);
    report.faceFrames = app.tracker ? app.tracker.frames : 0;
    report.face = !!(app.tracker && app.tracker.latest);

    for (const id of ['aviator', 'round', 'cap', 'eyes', 'none']) {
      app.setEffect(id);
      await new Promise((r) => setTimeout(r, 400));
      report.steps.push({effect: id, ok: app.effect === id, frames: app.frames});
    }

    const f0 = app.frames, t1 = performance.now();
    await new Promise((r) => setTimeout(r, 2000));
    report.fps = Math.round((app.frames - f0) / ((performance.now() - t1) / 1000));

    app.setEffect('aviator');
    await new Promise((r) => setTimeout(r, 500));
    const blobA = await app.recordFor(3000);
    report.recWithEffect = await analyze(blobA);

    app.setEffect('none');
    await new Promise((r) => setTimeout(r, 500));
    const blobB = await app.recordFor(3000);
    report.recPlain = await analyze(blobB);

    window.__lastBlob = blobA;
    window.__lastUrl = URL.createObjectURL(blobA);
    report.ok = true;
  } catch (e) {
    report.ok = false;
    report.error = String((e && e.stack) || e);
    log('ERR ' + report.error);
  }
  window.__report = report;
  log(JSON.stringify(report, null, 1));
}

document.getElementById('go').addEventListener('click', run);
