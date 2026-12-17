// Overlay art for the face effects. Everything is drawn in video-pixel space;
// the caller has already applied the cover transform, so shapes stay glued to
// the face at any preview size.

function px(p, W, H) { return {x: p.x * W, y: p.y * H}; }

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function mid(a, b) { return {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2}; }

export function faceFrame(F, W, H) {
  const a = px(F.a, W, H);          // iris 468
  const b = px(F.b, W, H);          // iris 473
  const ml = px(F.ml, W, H);
  const mr = px(F.mr, W, H);
  const mt = px(F.mt, W, H);
  const mb = px(F.mb, W, H);
  const nose = px(F.nose, W, H);
  const forehead = px(F.forehead, W, H);
  const tl = px(F.tl, W, H);
  const tr = px(F.tr, W, H);

  const eyeDist = dist(a, b) || 1;
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const mouthW = dist(ml, mr) || eyeDist * 0.55;

  return {
    a, b, ml, mr, mt, mb, nose, forehead, tl, tr,
    eyeDist, angle, mouthW,
    eyeMid: mid(a, b),
    mouthMid: mid(ml, mr),
    faceW: dist(tl, tr) || eyeDist * 2.2,
  };
}

// ---- individual effects -------------------------------------------------

function lensPath(ctx, w, h) {
  const hw = w / 2, hh = h / 2;
  ctx.beginPath();
  ctx.moveTo(-hw, -hh * 0.55);
  ctx.bezierCurveTo(-hw * 0.42, -hh * 1.02, hw * 0.52, -hh * 1.02, hw, -hh * 0.42);
  ctx.bezierCurveTo(hw * 0.94, hh * 0.20, hw * 0.44, hh * 1.02, 0, hh * 1.02);
  ctx.bezierCurveTo(-hw * 0.48, hh * 1.02, -hw * 0.96, hh * 0.20, -hw, -hh * 0.55);
  ctx.closePath();
}

function drawAviators(ctx, f) {
  const ed = f.eyeDist;
  const lw = ed * 0.80, lh = ed * 0.68;
  const armW = ed * 0.085;

  // arms back to the temples, drawn first so the lenses sit on top
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#23232a';
  ctx.lineWidth = armW;
  ctx.beginPath();
  ctx.moveTo(f.a.x - lw * 0.45, f.a.y - lh * 0.30);
  ctx.lineTo(f.tl.x, f.tl.y + ed * 0.02);
  ctx.moveTo(f.b.x + lw * 0.45, f.b.y - lh * 0.30);
  ctx.lineTo(f.tr.x, f.tr.y + ed * 0.02);
  ctx.stroke();
  ctx.restore();

  for (const eye of [f.a, f.b]) {
    ctx.save();
    ctx.translate(eye.x, eye.y);
    ctx.rotate(f.angle);

    lensPath(ctx, lw, lh);

    const g = ctx.createLinearGradient(0, -lh / 2, 0, lh / 2);
    g.addColorStop(0, 'rgba(38,46,60,0.94)');
    g.addColorStop(0.45, 'rgba(16,20,28,0.95)');
    g.addColorStop(1, 'rgba(46,54,70,0.92)');
    ctx.fillStyle = g;
    ctx.fill();

    // glass highlight
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = 0.20;
    ctx.fillStyle = '#dfe9ff';
    ctx.beginPath();
    ctx.ellipse(-lw * 0.18, -lh * 0.30, lw * 0.30, lh * 0.16, -0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.lineWidth = ed * 0.055;
    ctx.strokeStyle = '#b9bcc4';
    ctx.stroke();
    ctx.restore();
  }

  // bridge
  const innerA = {x: f.a.x + Math.cos(f.angle) * lw * 0.47, y: f.a.y + Math.sin(f.angle) * lw * 0.47};
  const innerB = {x: f.b.x - Math.cos(f.angle) * lw * 0.47, y: f.b.y - Math.sin(f.angle) * lw * 0.47};
  ctx.save();
  ctx.lineWidth = ed * 0.05;
  ctx.strokeStyle = '#b9bcc4';
  ctx.beginPath();
  ctx.moveTo(innerA.x, innerA.y - lh * 0.12);
  ctx.quadraticCurveTo((innerA.x + innerB.x) / 2, (innerA.y + innerB.y) / 2 - lh * 0.30, innerB.x, innerB.y - lh * 0.12);
  ctx.stroke();
  ctx.restore();
}

function drawMustache(ctx, f) {
  const w = f.mouthW * 1.40;
  const h = f.mouthW * 0.46;
  const cx = f.mouthMid.x;
  const cy = f.mt.y - f.mouthW * 0.20;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(f.angle);
  const hw = w / 2, hh = h / 2;
  ctx.beginPath();
  ctx.moveTo(-hw, -hh * 0.10);
  ctx.bezierCurveTo(-hw * 0.78, -hh * 0.85, -hw * 0.20, -hh * 0.95, 0, -hh * 0.35);
  ctx.bezierCurveTo(hw * 0.20, -hh * 0.95, hw * 0.78, -hh * 0.85, hw, -hh * 0.10);
  ctx.bezierCurveTo(hw * 0.72, hh * 0.80, hw * 0.26, hh * 1.05, 0, hh * 0.52);
  ctx.bezierCurveTo(-hw * 0.26, hh * 1.05, -hw * 0.72, hh * 0.80, -hw, -hh * 0.10);
  ctx.closePath();

  const g = ctx.createLinearGradient(0, -hh, 0, hh);
  g.addColorStop(0, '#2b2124');
  g.addColorStop(0.5, '#171114');
  g.addColorStop(1, '#0d0a0b');
  ctx.fillStyle = g;
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = f.mouthW * 0.10;
  ctx.shadowOffsetY = f.mouthW * 0.03;
  ctx.fill();
  ctx.restore();
}

function drawRoundGlasses(ctx, f) {
  const ed = f.eyeDist;
  const r = ed * 0.62;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#c9a24a';
  ctx.lineWidth = ed * 0.06;
  ctx.beginPath();
  ctx.moveTo(f.a.x - r * 0.95, f.a.y);
  ctx.lineTo(f.tl.x, f.tl.y);
  ctx.moveTo(f.b.x + r * 0.95, f.b.y);
  ctx.lineTo(f.tr.x, f.tr.y);
  ctx.stroke();
  ctx.restore();

  for (const eye of [f.a, f.b]) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(eye.x, eye.y, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(170,215,255,0.14)';
    ctx.fill();
    ctx.lineWidth = ed * 0.055;
    ctx.strokeStyle = '#d9b45c';
    ctx.stroke();
    ctx.restore();
  }

  // bridge
  const gapL = {x: f.a.x + r * Math.cos(f.angle), y: f.a.y + r * Math.sin(f.angle)};
  const gapR = {x: f.b.x - r * Math.cos(f.angle), y: f.b.y - r * Math.sin(f.angle)};
  ctx.save();
  ctx.lineWidth = ed * 0.05;
  ctx.strokeStyle = '#d9b45c';
  ctx.beginPath();
  ctx.moveTo(gapL.x, gapL.y);
  ctx.quadraticCurveTo((gapL.x + gapR.x) / 2, (gapL.y + gapR.y) / 2 - r * 0.28, gapR.x, gapR.y);
  ctx.stroke();
  ctx.restore();
}

function drawCap(ctx, f, mirror) {
  const fw = f.faceW;
  const cx = (f.tl.x + f.tr.x) / 2;
  const eyeY = (f.a.y + f.b.y) / 2;
  const w = fw * 1.20;
  const crownH = fw * 0.62;
  const brimH = fw * 0.13;
  const baseY = eyeY - fw * 0.30 - brimH;   // dome base line, brim hangs below it

  ctx.save();
  ctx.translate(cx, baseY);
  ctx.rotate(f.angle);

  // crown
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  ctx.bezierCurveTo(-w * 0.46, -crownH * 0.98, w * 0.46, -crownH * 0.98, w / 2, 0);
  ctx.quadraticCurveTo(0, brimH * 0.30, -w / 2, 0);
  ctx.closePath();
  const cg = ctx.createLinearGradient(0, -crownH, 0, 0);
  cg.addColorStop(0, '#232b3d');
  cg.addColorStop(0.6, '#161c2a');
  cg.addColorStop(1, '#0e131d');
  ctx.fillStyle = cg;
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = fw * 0.06;
  ctx.shadowOffsetY = fw * 0.02;
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // NY mark
  ctx.save();
  ctx.translate(0, -crownH * 0.46);
  if (mirror) ctx.scale(-1, 1);
  ctx.fillStyle = '#f3f5fb';
  ctx.font = `700 ${Math.round(fw * 0.30)}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NY', 0, 0);
  ctx.restore();

  // brim
  ctx.beginPath();
  ctx.moveTo(-w * 0.52, 0);
  ctx.bezierCurveTo(-w * 0.34, brimH * 1.45, w * 0.34, brimH * 1.45, w * 0.52, 0);
  ctx.bezierCurveTo(w * 0.30, brimH * 0.55, -w * 0.30, brimH * 0.55, -w * 0.52, 0);
  ctx.closePath();
  const bg = ctx.createLinearGradient(0, 0, 0, brimH);
  bg.addColorStop(0, '#0b0f16');
  bg.addColorStop(1, '#1b2230');
  ctx.fillStyle = bg;
  ctx.fill();

  // sheen on the crown
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  ctx.bezierCurveTo(-w * 0.46, -crownH * 0.98, w * 0.46, -crownH * 0.98, w / 2, 0);
  ctx.quadraticCurveTo(0, brimH * 0.30, -w / 2, 0);
  ctx.closePath();
  ctx.clip();
  ctx.globalAlpha = 0.10;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-w * 0.16, -crownH * 0.55, w * 0.26, crownH * 0.30, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---- public -------------------------------------------------------------

export function drawOverlay(ctx, F, effect, W, H, mirror) {
  if (!F) return;
  const f = faceFrame(F, W, H);
  if (effect === 'aviator') {
    drawMustache(ctx, f);
    drawAviators(ctx, f);
  } else if (effect === 'round') {
    drawRoundGlasses(ctx, f);
  } else if (effect === 'cap') {
    drawCap(ctx, f, mirror);
  }
}
