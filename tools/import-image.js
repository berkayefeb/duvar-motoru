// Convert one of the user's pictures into portrait data (luminance + RGB332 per cell, 336x150 cells).
// The picture is composed for the whole screen first: empty borders are trimmed, wide pictures cover the screen,
// tall or square ones stand in the middle over a blurred, darkened copy of themselves so nothing is left empty.
window.importImage = ({ key, name, rel, url }) => {
  const img = new Image();
  img.onerror = () => send({ action: 'saveUser', key, name, rel });
  img.onload = () => {
    const GW = 336, GH = 150, SW = 1008, SH = 672;                 // cell grid, and the "screen" it stands for (3:2)
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const lumOf = (d, i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];

    // 1) trim empty (near-black or transparent) borders so a small figure on a big black canvas gets enlarged
    const pv = mk(96, 96), px = pv.getContext('2d', { willReadFrequently: true });
    px.drawImage(img, 0, 0, 96, 96);
    const pd = px.getImageData(0, 0, 96, 96).data;
    let x0 = 96, x1 = -1, y0 = 96, y1 = -1;
    for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) { const i = (y * 96 + x) * 4; if (pd[i + 3] > 40 && lumOf(pd, i) > 26) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    let sx = 0, sy = 0, sw = img.width, sh = img.height;
    if (x1 > x0 && y1 > y0 && (x1 - x0 + 1) * (y1 - y0 + 1) < 96 * 96 * 0.62) {
      const pad = 0.07, bx0 = Math.max(0, x0 / 96 - pad), bx1 = Math.min(1, (x1 + 1) / 96 + pad), by0 = Math.max(0, y0 / 96 - pad), by1 = Math.min(1, (y1 + 1) / 96 + pad);
      sx = bx0 * img.width; sy = by0 * img.height; sw = (bx1 - bx0) * img.width; sh = (by1 - by0) * img.height;
    }
    // the subject as its own canvas (max 640 px tall) so its background can be handled before compositing
    const fh = Math.min(900, Math.round(sh)), fw = Math.max(8, Math.round(fh * sw / sh));
    const fg = mk(fw, fh), fx2 = fg.getContext('2d', { willReadFrequently: true });
    fx2.imageSmoothingQuality = 'high'; fx2.drawImage(img, sx, sy, sw, sh, 0, 0, fw, fh);
    const fid = fx2.getImageData(0, 0, fw, fh), d = fid.data, at = (x, y) => (y * fw + x) * 4;

    // 2) a light, truly flat background (white renders): flood-fill it away from the border
    const corners = [[1, 1], [fw - 2, 1], [1, fh - 2], [fw - 2, fh - 2]].map(([a, b]) => at(a, b));
    const cm = [0, 1, 2].map(k => corners.reduce((s, i) => s + d[i + k], 0) / 4);
    const near = (i, tol) => Math.abs(d[i] - cm[0]) + Math.abs(d[i + 1] - cm[1]) + Math.abs(d[i + 2] - cm[2]) < tol;
    let bN = 0, bFlat = 0;
    for (let x = 0; x < fw; x += 3) for (const y of [1, fh - 2]) { bN++; if (near(at(x, y), 40)) bFlat++; }
    for (let y = 0; y < fh; y += 3) for (const x of [1, fw - 2]) { bN++; if (near(at(x, y), 40)) bFlat++; }
    const lightBg = corners.filter(i => d[i + 3] > 200 && lumOf(d, i) > 150).length >= 3, flatBg = bFlat / bN > 0.8;
    let cutout = corners.filter(i => d[i + 3] < 40).length >= 3;       // already transparent
    if (lightBg && flatBg) {
      const seen = new Uint8Array(fw * fh), stack = [];
      for (let x = 0; x < fw; x++) stack.push(x, 0, x, fh - 1);
      for (let y = 0; y < fh; y++) stack.push(0, y, fw - 1, y);
      while (stack.length) {
        const y = stack.pop(), x = stack.pop(); if (x < 0 || y < 0 || x >= fw || y >= fh) continue;
        const p = y * fw + x; if (seen[p]) continue; seen[p] = 1;
        const i = p * 4; if (!near(i, 36)) continue;
        d[i + 3] = 0;
        stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
      }
      fx2.putImageData(fid, 0, 0); cutout = true;
    }

    // 3) compose the screen
    const sc = mk(SW, SH), s = sc.getContext('2d', { willReadFrequently: true });
    s.fillStyle = '#000'; s.fillRect(0, 0, SW, SH); s.imageSmoothingQuality = 'high';
    const a = fw / fh;
    const backdrop = (alpha) => {                                  // blurred, enlarged, dark copy filling the screen
      const tiny = mk(30, 20), t2 = tiny.getContext('2d'); t2.fillStyle = '#000'; t2.fillRect(0, 0, 30, 20);
      const k = Math.max(30 / fw, 20 / fh) * 1.25; t2.drawImage(fg, (30 - fw * k) / 2, (20 - fh * k) / 2, fw * k, fh * k);
      s.globalAlpha = alpha; s.drawImage(tiny, -SW * 0.06, -SH * 0.06, SW * 1.12, SH * 1.12); s.globalAlpha = 1;
    };
    if (!cutout && a >= 1.15 && a <= 2.4) {                        // wide picture: cover the whole screen, keep the top
      const k = Math.max(SW / fw, SH / fh), w = fw * k, h = fh * k;
      s.drawImage(fg, (SW - w) / 2, (SH - h) * 0.3, w, h);
    } else {                                                       // tall, square, very wide or cut-out
      backdrop(cutout ? 0.32 : 0.5);
      let h = SH, w = h * a; if (w > SW) { w = SW; h = w / a; }
      const m = mk(Math.round(w), Math.round(h)), mc = m.getContext('2d');
      mc.imageSmoothingQuality = 'high'; mc.drawImage(fg, 0, 0, m.width, m.height);
      if (!cutout) {                                               // feather the picture's own edges into the backdrop
        mc.globalCompositeOperation = 'destination-in';
        const f = Math.min(0.12, 54 / m.width), gx = mc.createLinearGradient(0, 0, m.width, 0);
        gx.addColorStop(0, 'rgba(0,0,0,0)'); gx.addColorStop(f, '#000'); gx.addColorStop(1 - f, '#000'); gx.addColorStop(1, 'rgba(0,0,0,0)');
        mc.fillStyle = gx; mc.fillRect(0, 0, m.width, m.height);
        if (h < SH - 4) { const gy = mc.createLinearGradient(0, 0, 0, m.height); gy.addColorStop(0, 'rgba(0,0,0,0)'); gy.addColorStop(0.08, '#000'); gy.addColorStop(0.92, '#000'); gy.addColorStop(1, 'rgba(0,0,0,0)'); mc.fillStyle = gy; mc.fillRect(0, 0, m.width, m.height); }
      }
      s.drawImage(m, (SW - w) * 0.5, (SH - h) / 2);
    }

    // 4) down to the cell grid, auto levels, pack
    const cv = document.getElementById("work"); cv.width = GW; cv.height = GH; const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.imageSmoothingQuality = 'high'; cx.drawImage(sc, 0, 0, GW, GH);
    const id = cx.getImageData(0, 0, GW, GH), g = id.data;
    const hist = new Uint32Array(256); let n = 0, sum = 0;
    for (let i = 0; i < g.length; i += 4) { const l = lumOf(g, i) | 0; if (l > 12) { hist[l]++; n++; sum += l; } }
    let acc = 0, hi = 255; for (let l = 255; l > 0; l--) { acc += hist[l]; if (acc > n * 0.02) { hi = l; break; } }
    const gain = Math.min(2.2, 235 / Math.max(60, hi)), gamma = n && sum / n * gain < 85 ? 0.75 : 1;
    let bin = '', hx = 0, hy = 0, sat = 0;
    for (let i = 0; i < g.length; i += 4) {
      const f = v => Math.min(255, 255 * Math.pow(Math.min(1, v * gain / 255), gamma));
      const r = f(g[i]), gg = f(g[i + 1]), b = f(g[i + 2]);
      g[i] = r; g[i + 1] = gg; g[i + 2] = b;
      bin += String.fromCharCode((0.2126 * r + 0.7152 * gg + 0.0722 * b) | 0, ((r >> 5) << 5) | ((gg >> 5) << 2) | (b >> 6));
      const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
      if (mx > 90 && mx - mn > 50) {
        const hue = mx === r ? ((gg - b) / (mx - mn)) % 6 : mx === gg ? (b - r) / (mx - mn) + 2 : (r - gg) / (mx - mn) + 4;
        const wgt = (mx - mn) / 255; hx += Math.cos(hue * Math.PI / 3) * wgt; hy += Math.sin(hue * Math.PI / 3) * wgt; sat += wgt;
      }
    }
    const hue = (Math.atan2(hy, hx) * 180 / Math.PI + 360) % 360, strong = sat > 250 && Math.hypot(hx, hy) / sat > 0.25;
    const fx = !strong ? 'moon' : hue < 20 || hue >= 330 ? 'crimson' : hue < 70 ? 'bluefire' : hue < 200 ? 'stars' : hue < 255 ? 'lightning' : 'shadow';
    const hsl = (hh, ss, l) => { const k = m => (m + hh / 30) % 12, aa = ss * Math.min(l, 1 - l), f = m => l - aa * Math.max(-1, Math.min(k(m) - 3, Math.min(9 - k(m), 1))); return [f(0) * 255 | 0, f(8) * 255 | 0, f(4) * 255 | 0]; };
    const color = strong ? hsl(hue, 1, 0.62) : [170, 215, 255];
    send({ action: 'saveUser', key, name, rel, w: GW, h: GH, data: btoa(bin), fx, color });
  };
  img.src = url;
};
