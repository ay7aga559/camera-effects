// Local magnifier drawn with plain Canvas2D: no WebGL, no shaders.
// For each region we copy the pixels around it back in at a larger scale,
// masked by a soft radial alpha so the edge fades instead of showing a seam.

const tmp = document.createElement('canvas');

export function applyMagnify(ctx, source, regions) {
  if (!regions || !regions.length) return;
  for (const r of regions) {
    const w = Math.round(r.rx * 2);
    const h = Math.round(r.ry * 2);
    if (w < 8 || h < 8) continue;
    if (tmp.width !== w || tmp.height !== h) {
      tmp.width = w;
      tmp.height = h;
    }
    const t = tmp.getContext('2d');
    t.setTransform(1, 0, 0, 1, 0, 0);
    t.clearRect(0, 0, w, h);

    const k = r.k || 1.3;
    const sw = w / k;
    const sh = h / k;
    // pull the source around the region centre and blow it up to fill the box
    t.drawImage(source, r.cx - sw / 2, r.cy - sh / 2, sw, sh, 0, 0, w, h);

    // soft elliptical falloff: full strength in the middle, gone at the edge
    t.save();
    t.globalCompositeOperation = 'destination-in';
    t.translate(w / 2, h / 2);
    t.scale(1, h / w);
    const g = t.createRadialGradient(0, 0, 0, 0, 0, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.62, 'rgba(0,0,0,1)');
    g.addColorStop(0.85, 'rgba(0,0,0,0.75)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    t.fillStyle = g;
    t.beginPath();
    t.arc(0, 0, w / 2, 0, Math.PI * 2);
    t.fill();
    t.restore();

    ctx.drawImage(tmp, r.cx - w / 2, r.cy - h / 2);
  }
}
