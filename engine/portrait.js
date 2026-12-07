// Duvar Motoru — ASCII portrait engine (v3).
// Renders a character picture (window.PORTRAIT: luminance + RGB332 per cell) as small glowing characters that
// fill the whole screen. The picture layer is drawn once (it is static) on its own fine grid, so it can be sharp;
// the themed effect (window.PORTRAIT_FX) animates on a coarser grid underneath and shines through with a
// screen blend, plus drifting motes and a soft aura in the theme colour.
(function () {
  const FPS = 20, CW = 7, CH = 11;
  const RAMP = " .'`:-~=+*cxoe%#&@";
  const P = window.PORTRAIT, FX = window.PORTRAIT_FX || { type: 'stars', color: [150, 200, 255] };
  const bin = Uint8Array.from(atob(P.data), ch => ch.charCodeAt(0));
  const c = document.getElementById('c'), g = document.getElementById('glow');
  const pc = document.createElement("canvas");                 // the picture layer (static, drawn once)
  const pg = document.createElement("canvas");                 // its glow (static too; only its opacity animates)
  for (const [el, z] of [[pc, 1], [c, 2], [pg, 3], [g, 4]]) { el.style.position = 'fixed'; el.style.inset = '0'; el.style.width = '100vw'; el.style.height = '100vh'; el.style.zIndex = z; }
  pg.style.cssText += ";filter:blur(8px) brightness(1.5) saturate(1.5);mix-blend-mode:screen;opacity:.8;animation:dmBreathe 5s ease-in-out infinite";
  document.head.insertAdjacentHTML("beforeend", "<style>@keyframes dmBreathe{0%,100%{opacity:.68}50%{opacity:.9}}</style>");
  c.after(pc); c.after(pg);
  const scan = document.getElementById("scan"); if (scan) scan.style.zIndex = 5;
  const ctx = c.getContext('2d'), gctx = g.getContext('2d'), pctx = pc.getContext('2d');
  const [tr, tg, tb] = FX.color;
  document.body.style.background = `radial-gradient(ellipse at 50% 46%, rgba(${tr},${tg},${tb},.20) 0%, rgba(${tr},${tg},${tb},.06) 38%, #000 78%)`;
  let W, H, DPR, COLS, ROWS, chb, cob, parts = [], bolts = [], slashes = [], motes = [], A;

  const PAL = [], PIDX = new Map();
  const pal = s => { if (!PIDX.has(s)) { PIDX.set(s, PAL.length); PAL.push(s); } return PIDX.get(s); };
  const theme = (k, a = 1) => pal(`rgba(${Math.min(255, tr * k) | 0},${Math.min(255, tg * k) | 0},${Math.min(255, tb * k) | 0},${a})`);
  const TH = [theme(.5, .35), theme(.8, .6), theme(1, .9), theme(1.35, 1)];
  const WHITE = pal('rgba(255,255,255,1)'), DIM = pal('rgba(140,150,180,.25)');
  const rnd = Math.random;
  function hash(a, b) { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); }

  // where the bright subject is (fractions of the screen) -> anchors for the effects
  let bx0 = 1, bx1 = 0, by0 = 1, by1 = 0;
  for (let y = 0; y < P.h; y += 2) for (let x = 0; x < P.w; x += 2) if (bin[(y * P.w + x) * 2] > 110) { const fx = x / P.w, fy = y / P.h; if (fx < bx0) bx0 = fx; if (fx > bx1) bx1 = fx; if (fy < by0) by0 = fy; if (fy > by1) by1 = fy; }
  if (bx1 <= bx0) { bx0 = .3; bx1 = .7; by0 = .1; by1 = .9; }
  bx0 = Math.max(bx0, .22); bx1 = Math.min(bx1, .78); by0 = Math.max(by0, .08);   // keep effects around the middle

  function drawPicture() {                  // once per resize: every cell as a coloured character
    pc.width = W * DPR; pc.height = H * DPR; pctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const cw = W / P.w, ch = H / P.h;
    pctx.font = `bold ${Math.max(5, ch * 1.08).toFixed(1)}px Menlo, Monaco, monospace`; pctx.textBaseline = 'top';
    const buckets = new Map(), q4 = v => Math.min(255, (v / 24 | 0) * 24 + 12);
    for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w; x++) {
      const i = (y * P.w + x) * 2, l = bin[i]; if (l < 12) continue;
      const rgb = bin[i + 1], k = 1.18;
      const col = (q4(((rgb >> 5) * 36 + 8) * k) << 16) | (q4((((rgb >> 2) & 7) * 36 + 8) * k) << 8) | q4(((rgb & 3) * 85 + 10) * k);
      let a = buckets.get(col); if (!a) buckets.set(col, a = []);
      a.push(x, y, Math.min(RAMP.length - 1, 1 + (l / 256 * (RAMP.length - 1)) | 0));
    }
    for (const [col, a] of buckets) {
      pctx.fillStyle = `rgb(${col >> 16},${(col >> 8) & 255},${col & 255})`;
      for (let k = 0; k < a.length; k += 3) pctx.fillText(RAMP[a[k + 2]], a[k] * cw, a[k + 1] * ch);
    }
    pg.width = Math.ceil(W / 5); pg.height = Math.ceil(H / 5);
    pg.getContext("2d").drawImage(pc, 0, 0, pg.width, pg.height);
  }
  function resize() {
    DPR = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    c.width = W * DPR; c.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.width = Math.ceil(W / 5); g.height = Math.ceil(H / 5);
    ctx.font = `bold ${CH}px Menlo, Monaco, monospace`; ctx.textBaseline = 'top';
    COLS = Math.ceil(W / CW); ROWS = Math.ceil(H / CH);
    chb = new Array(COLS * ROWS); cob = new Uint16Array(COLS * ROWS);
    A = { left: bx0 * COLS, right: bx1 * COLS, top: by0 * ROWS, bottom: Math.min(by1, .96) * ROWS };
    A.cx = (A.left + A.right) / 2; A.cy = (A.top + A.bottom) / 2;
    motes = Array.from({ length: 90 }, () => ({ q: rnd() * COLS, r: rnd() * ROWS, s: .2 + rnd() * .8, ph: rnd() * 6.3 }));
    drawPicture();
  }
  const put = (q, r, ch, col) => { q |= 0; r |= 0; if (q < 0 || r < 0 || q >= COLS || r >= ROWS) return; const i = r * COLS + q; chb[i] = ch; cob[i] = col; };
  const putIfEmpty = (q, r, ch, col) => { q |= 0; r |= 0; if (q < 0 || r < 0 || q >= COLS || r >= ROWS) return; const i = r * COLS + q; if (chb[i] === undefined) { chb[i] = ch; cob[i] = col; } };

  // ---------- effects ----------
  const effects = {
    lightning(t, a) {                       // jagged bolts jumping out of the figure, sparks
      if (rnd() < 0.14) {
        let q = a.cx + (rnd() - .5) * (a.right - a.left) * .6, r = a.cy + (rnd() - .4) * (a.bottom - a.top) * .6;
        const pts = [[q, r]], dir = rnd() < .5 ? -1 : 1, n = 8 + rnd() * 14 | 0;
        for (let k = 0; k < n; k++) { q += dir * (2 + rnd() * 5); r += (rnd() - .5) * 5; pts.push([q, r]); }
        bolts.push({ pts, life: 0 });
      }
      bolts = bolts.filter(b => ++b.life < 5);
      for (const b of bolts) for (let k = 0; k < b.pts.length - 1; k++) {
        const [q1, r1] = b.pts[k], [q2, r2] = b.pts[k + 1], steps = Math.max(Math.abs(q2 - q1), Math.abs(r2 - r1)) | 0;
        for (let s = 0; s <= steps; s++) { const f = s / Math.max(1, steps); put(q1 + (q2 - q1) * f, r1 + (r2 - r1) * f, Math.abs(r2 - r1) > Math.abs(q2 - q1) ? '|' : (r2 > r1 ? '\\' : '/'), b.life < 2 ? WHITE : TH[3 - Math.min(2, b.life - 2)]); }
      }
      sparks(a, 3, '*+.', true);
    },
    gravity(t, a) {                         // dark spheres orbiting, matter spiralling into them
      const gx = a.left - 6, gy = a.cy - 4;
      for (let k = 0; k < 3; k++) {
        const ang = t * (0.8 + k * .3) + k * 2.1, rad = 10 + k * 7;
        const sx = gx + Math.cos(ang) * rad * 1.6, sy = gy + Math.sin(ang) * rad * .7, R = 2.2 + k * .6;
        for (let r = -R - 2; r <= R + 2; r++) for (let q = -(R + 2) * 1.6; q <= (R + 2) * 1.6; q++) {
          const d = Math.hypot(q / 1.6, r);
          if (d < R) put(sx + q, sy + r, ' ', DIM);
          else if (d < R + 1.2) put(sx + q, sy + r, 'o', TH[3]);
          else if (d < R + 2 && Math.sin(Math.atan2(r, q) * 3 - t * 4) > .3) put(sx + q, sy + r, '.', TH[1]);
        }
      }
      if (parts.length < 160) parts.push({ a: rnd() * 6.28, r: 30 + rnd() * 25, s: .5 + rnd() });
      parts = parts.filter(p => (p.a += .04 * p.s * (40 / p.r), p.r -= .18 * p.s, p.r > 3));
      for (const p of parts) put(gx + Math.cos(p.a) * p.r * 1.6, gy + Math.sin(p.a) * p.r * .6, p.r < 10 ? '*' : '.', TH[p.r < 10 ? 3 : 1]);
    },
    shadow(t, a) {                          // dark wisps rising, glowing eyes in the dark
      if (parts.length < 260) parts.push({ q: rnd() * COLS, r: ROWS - rnd() * 10, life: 0, s: rnd() });
      parts = parts.filter(p => (p.life++, p.r -= .35 + p.s * .3, p.q += Math.sin(t * 2 + p.s * 9) * .3, p.life < 80));
      for (const p of parts) putIfEmpty(p.q, p.r, p.life < 25 ? '%' : p.life < 50 ? ':' : '.', TH[p.life < 25 ? 2 : p.life < 50 ? 1 : 0]);
      for (let k = 0; k < 6; k++) {
        if (Math.sin(t * .7 + k * 2.3) <= .35) continue;
        const side = k % 2 ? COLS - 6 - (k * 13 % Math.max(8, COLS - a.right - 10)) : 6 + (k * 17 % Math.max(8, a.left - 10)), r = 10 + (k * 23 % (ROWS - 24));
        put(side, r, 'o', TH[3]); put(side + 3, r, 'o', TH[3]); put(side - 1, r - 1, '\\', TH[1]); put(side + 4, r - 1, '/', TH[1]);
      }
    },
    bluefire(t, a) {                         // flames licking up along the bottom, embers
      for (let q = 0; q < COLS; q++) {
        const h = (Math.sin(q * .45 + t * 7) * .5 + .5) * (Math.sin(q * .13 - t * 3) * .5 + .7) * (10 + 8 * Math.exp(-Math.pow((q - a.cx) / (COLS * .3), 2)));
        for (let y = 0; y < h; y++) putIfEmpty(q, ROWS - 4 - y, y > h - 2 ? "'" : y > h * .5 ? '^' : 'A', TH[Math.min(3, Math.floor((1 - y / h) * 4))]);
      }
      sparks(a, 4, '*.', false);
    },
    moon(t, a) {                            // big crescent moon, drifting leaves
      const mq = COLS * .14, mr = ROWS * .26, R = ROWS * .15;
      for (let r = -R; r <= R; r++) for (let q = -R * 1.6; q <= R * 1.6; q++) {
        const d = Math.hypot(q / 1.6, r), d2 = Math.hypot(q / 1.6 - R * .45, r + R * .15);
        if (d < R && d2 > R * .85) put(mq + q, mr + r, d > R - 1 ? '@' : (hash(q, r) < .5 ? '%' : '#'), TH[d > R - 1.5 ? 3 : 2]);
        else if (d < R * 1.35 && d >= R && Math.sin(Math.atan2(r, q) * 5 + t) > .4 && d2 > R * .85) put(mq + q, mr + r, '.', TH[0]);
      }
      if (parts.length < 50) parts.push({ q: rnd() * COLS, r: -2, s: .3 + rnd() * .5, ph: rnd() * 6 });
      parts = parts.filter(p => (p.r += p.s * .5, p.q += Math.sin(t + p.ph) * .4 - .2, p.r < ROWS + 2));
      for (const p of parts) putIfEmpty(p.q, p.r, ['~', "'", '`', '-'][Math.floor(t * 3 + p.ph) % 4], TH[2]);
    },
    stars(t, a) {                           // twinkling stars, floating crystals, shooting stars
      for (let k = 0; k < 140; k++) { const q = (k * 71) % COLS, r = (k * 37) % ROWS, tw = Math.sin(t * 2 + k); if (tw > .2) putIfEmpty(q, r, tw > .85 ? '*' : '.', TH[tw > .85 ? 3 : 1]); }
      for (let k = 0; k < 7; k++) {
        const ang = t * .4 + k * .9, q = a.cx + Math.cos(ang) * (a.right - a.left) * .7, r = a.cy + Math.sin(ang * 1.3) * (a.bottom - a.top) * .35 + Math.sin(t * 2 + k) * 2;
        put(q, r - 1, '^', TH[3]); put(q - 1, r, '<', TH[2]); put(q + 1, r, '>', TH[2]); put(q, r, '#', TH[3]); put(q, r + 1, 'v', TH[2]);
      }
      if (rnd() < .02) bolts.push({ q: rnd() * COLS * .5, r: rnd() * ROWS * .3, life: 0 });
      bolts = bolts.filter(b => ++b.life < 18);
      for (const b of bolts) for (let k = 0; k < 8; k++) put(b.q + b.life * 2.5 - k * 1.6, b.r + b.life * .8 - k * .5, k ? '-' : '*', TH[k < 2 ? 3 : 1]);
    },
    crimson(t, a) {                         // slash marks cutting the air, embers rising
      if (rnd() < .07) slashes.push({ q: rnd() * COLS, r: rnd() * ROWS, len: 20 + rnd() * 40, ang: (rnd() - .5) * 1.2 + (rnd() < .5 ? 0 : Math.PI / 2), life: 0 });
      slashes = slashes.filter(s => ++s.life < 9);
      for (const s of slashes) for (let k = -s.len / 2; k < s.len / 2; k++) {
        const w = 1 - Math.abs(k) / (s.len / 2); if (w < .1) continue;
        putIfEmpty(s.q + Math.cos(s.ang) * k * 1.6, s.r + Math.sin(s.ang) * k * .6, s.life < 3 ? '=' : '-', s.life < 3 ? WHITE : TH[Math.max(0, 3 - (s.life >> 1))]);
      }
      sparks(a, 3, '^*.', false);
    },
  };
  function sparks(a, n, chars, fast) {
    for (let k = 0; k < n; k++) if (parts.length < 200) parts.push({ q: a.left + rnd() * (a.right - a.left), r: a.bottom - rnd() * (a.bottom - a.top) * .4, vq: (rnd() - .5) * (fast ? 2 : .5), vr: -(.3 + rnd() * (fast ? 1.5 : .7)), life: 0 });
    parts = parts.filter(p => (p.life++, p.q += p.vq, p.r += p.vr, p.life < 40 && p.r > 0));
    for (const p of parts) putIfEmpty(p.q, p.r, chars[Math.min(chars.length - 1, p.life / 14 | 0)], TH[Math.max(0, 3 - (p.life / 10 | 0))]);
  }

  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - last < 1000 / FPS - 1) return;
    last = now;
    const t = now / 1000;
    chb.fill(undefined);
    (effects[FX.type] || effects.stars)(t, A);
    for (const m of motes) {                 // slow drifting dust in the theme colour, everywhere
      m.r -= .06 * m.s; m.q += Math.sin(t * .5 + m.ph) * .05;
      if (m.r < -1) { m.r = ROWS + 1; m.q = rnd() * COLS; }
      const tw = Math.sin(t * 1.5 + m.ph * 3);
      if (tw > -.2) putIfEmpty(m.q, m.r, tw > .8 ? '*' : '.', TH[tw > .8 ? 2 : 0]);
    }
    ctx.clearRect(0, 0, W, H);
    const buckets = PAL.map(() => []);
    for (let i = 0; i < chb.length; i++) if (chb[i] !== undefined) buckets[cob[i]].push(i);
    for (let p = 0; p < PAL.length; p++) {
      const bk = buckets[p]; if (!bk.length) continue;
      ctx.fillStyle = PAL[p];
      for (const i of bk) ctx.fillText(chb[i], (i % COLS) * CW, Math.floor(i / COLS) * CH);
    }
    gctx.clearRect(0, 0, g.width, g.height);
    gctx.drawImage(c, 0, 0, g.width, g.height);
  }
  addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);
})();
