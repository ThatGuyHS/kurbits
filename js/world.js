// Kurbits world: the painted landscape of Dalarna, the running lane and the front plants.
// Everything is painted once per season into offscreen tiles and sprites, then only blitted.
(function () {
  'use strict';
  const K = window.K;
  const TAU = K.TAU, PI = Math.PI, mix = K.mix, lerp = K.lerp, clamp = K.clamp, mod = K.mod;

  // ------------------------------------------------------------------ palettes
  const PAL = [
    { // 0 midsummer: late golden evening
      sky: [[0, '#4C8A9C'], [0.3, '#83B2AC'], [0.56, '#D8D2A2'], [0.8, '#F5C784'], [1, '#F2A56B']],
      cloud: ['#F7D3A0', '#FFF0CB', '#E5A78B'],
      sun: ['#FFF3C2', '#FBDC8F', '#F6C878'],
      haze: '#F3CB8F', mist: 0.35,
      r3: ['#A5B6A9', '#C6C6A6', '#8BA5A5'], r2: ['#6F9A9F', '#93B2A6', '#588792'], r1: ['#437680', '#6B9689', '#33636F'],
      lake: ['#EBC68E', '#84A8A2', '#FFF1C6'], far: ['#4E7F72', '#80A07A'],
      hill: ['#A3AE5C', '#CFC97A', '#7C9554'], spruce: ['#3A6C54', '#74985F', '#285547'], trunk: '#5B4636',
      leaf: ['#7E9F4B', '#B9C566', '#547F48'], bark: ['#F1E4C8', '#C6AD90', '#3A2F2B'], twig: '#5D4A3C',
      meadow: ['#A6B25C', '#CFCB78', '#82994F'], bank: ['#8CA24E', '#B9BD62', '#698846'],
      lane: ['#DEC08C', '#EFD9AB', '#C09A66'], turf: ['#6E9447', '#A5B855', '#4B7741'],
      soil: ['#4A3026', '#573A2B', '#3C2822', '#2F2120'], vine: ['#7C7A3C', '#A79A4C', '#5E5A34'], bloom: ['#C2503A', '#E3A24A', '#D98A83', '#5F88A0'],
      water: ['#3F8391', '#245E72', '#16404F', '#FBE9BE'], bed: '#5D4A38',
      house: ['#B4402B', '#8F3024', '#F4E9D2', '#CDB99C'], roof: ['#8E4A38', '#A9604A', '#6E3A30'], shingle: ['#5C4A44', '#7A645A', '#463937'], win: '#3E5560', door: '#4C7A72',
      flowers: ['#A9649A', '#D9809B', '#7B76B8', '#F6EBD2']
    },
    { // 1 autumn: mist, amber, rowan red
      sky: [[0, '#5D7A93'], [0.32, '#93A5AE'], [0.6, '#D3C9B4'], [0.83, '#F0D0A2'], [1, '#EDB585']],
      cloud: ['#D9D3CA', '#F1E9DA', '#A9A9B2'],
      sun: ['#FFF6DC', '#F7E4BC', '#F1D7A8'],
      haze: '#E9D8BC', mist: 1,
      r3: ['#A9AFBA', '#C6C5C2', '#949DAC'], r2: ['#838FA2', '#A5A9B0', '#707D92'], r1: ['#647184', '#8F8F8C', '#535F72'],
      lake: ['#D3D0C4', '#97A2AC', '#FAF0D8'], far: ['#6F7468', '#B08E55'],
      hill: ['#CDA45C', '#E4C682', '#AE824B'], spruce: ['#4F6B5B', '#8A9566', '#3B554F'], trunk: '#5A4238',
      leaf: ['#DE9B35', '#F3C95F', '#BC6C2C'], bark: ['#EFE4D2', '#BFB0A4', '#352C2E'], twig: '#5B4540',
      meadow: ['#D3AC66', '#E8CB8B', '#B88F52'], bank: ['#C29150', '#DBB168', '#9D6F3E'],
      lane: ['#C9A67B', '#DFC599', '#A37F59'], turf: ['#A97C3C', '#D0A150', '#7C5A34'],
      soil: ['#472420', '#542C25', '#391D1D', '#2C181A'], vine: ['#8A5130', '#B9793A', '#6A3A2A'], bloom: ['#B93A26', '#D99435', '#C46A45', '#6D7F92'],
      water: ['#5E7886', '#3A5466', '#23384A', '#F6E6C8'], bed: '#5A4236',
      house: ['#AC3C2A', '#883025', '#F1E6D3', '#C6B6A2'], roof: ['#80463A', '#9C5D49', '#633630'], shingle: ['#544845', '#736460', '#403738'], win: '#44525C', door: '#5B7A78',
      flowers: ['#B5452C', '#C9772E', '#8A4A3C', '#EAD7AE']
    },
    { // 2 winter: blue night
      sky: [[0, '#0D1C3E'], [0.4, '#16335F'], [0.75, '#2C5783'], [1, '#5E8AA9']],
      cloud: ['#2B4C78', '#4A6F99', '#1E3B66'],
      sun: ['#F7F0DA', '#E3E2D6', '#C9D3DA'],
      haze: '#7BA0BE', mist: 0.35,
      r3: ['#5C83A8', '#A9C6DA', '#446C95'], r2: ['#46709A', '#8FB1CC', '#335B86'], r1: ['#2F557F', '#5F86AB', '#24466E'],
      lake: ['#3A6189', '#234670', '#A9D3D2'], far: ['#24466B', '#4C739A'],
      hill: ['#A7C1D9', '#D3E0EA', '#7F9FC3'], spruce: ['#2B4D70', '#41678D', '#1D395B'], trunk: '#26324C',
      leaf: ['#6F8FB4', '#A9C3DA', '#4F709A'], bark: ['#CFDCE8', '#8BA3C1', '#1C2A48'], twig: '#3D5072',
      meadow: ['#9DB9D5', '#C5D7E6', '#7D9DC2'], bank: ['#B2C9DE', '#DAE6EF', '#8AA8CA'],
      lane: ['#D5E2EC', '#F3F7F6', '#A7BFD8'], turf: ['#E4EDF3', '#FBFBF6', '#A4BDD7'],
      soil: ['#1C2C4C', '#233759', '#162440', '#101B33'], vine: ['#3C5F8E', '#6B90B8', '#2B4872'], bloom: ['#B9CFE0', '#8FB2CF', '#C9574A', '#E8D9B0'],
      water: ['#1F4066', '#0F2443', '#09162E', '#CFE6EE'], bed: '#1A2947',
      house: ['#A2362B', '#7A2A2D', '#DCE4EA', '#9FB2CA'], roof: ['#5A3B48', '#6E4A54', '#432F42'], shingle: ['#333B57', '#485473', '#262D47'], win: '#FFC85C', door: '#35586F',
      flowers: ['#D9E6EE', '#B34A3E', '#8FA9C8', '#FFFFFF'], snow: ['#D8E5EF', '#F7F9F6', '#9DB8D6'], night: true
    },
    { // 3 spring: pale cool morning
      sky: [[0, '#8AC0D4'], [0.38, '#BBDCE0'], [0.72, '#E7E9DD'], [1, '#F7DFD2']],
      cloud: ['#F0F0EA', '#FFFFFA', '#C7D3DC'],
      sun: ['#FFFBE8', '#FCEFD2', '#F8E5CC'],
      haze: '#EDE9E0', mist: 0.6,
      r3: ['#A8C1DB', '#F6F6F1', '#93B0D0'], r2: ['#86A8C8', '#EAF0F0', '#7196BA'], r1: ['#688FAB', '#96B4B8', '#567E9C'],
      lake: ['#CBE0E4', '#8DB6C8', '#FEFBF1'], far: ['#6B9590', '#A3BC98'],
      hill: ['#B2C78F', '#D3DEAA', '#90B081'], spruce: ['#56856F', '#93B286', '#41705E'], trunk: '#665A5C',
      leaf: ['#A7C363', '#D2DE8C', '#83A85B'], bark: ['#F7F3EA', '#C2BCCB', '#3B3442'], twig: '#80688A',
      meadow: ['#AFC884', '#D0DC9F', '#90B277'], bank: ['#9CBA6D', '#C0D388', '#7CA465'],
      lane: ['#D2BE9F', '#E8DBBE', '#AC9678'], turf: ['#7FAA58', '#B3CB6D', '#588B54'],
      soil: ['#3B4038', '#474C40', '#303733', '#262E2E'], vine: ['#6F8C58', '#9DB56C', '#546F4D'], bloom: ['#6F8FC0', '#F1ECDC', '#E2A3A6', '#E3BF55'],
      water: ['#5A9DB2', '#33758D', '#1D5168', '#FFFDF2'], bed: '#5B5A4C',
      house: ['#BC4632', '#983A2F', '#FBF6EA', '#CBC8CB'], roof: ['#97584A', '#B4705C', '#79463F'], shingle: ['#67606A', '#878089', '#504A57'], win: '#58707E', door: '#5B8D93',
      flowers: ['#5C72B8', '#8296D0', '#F8F4E8', '#EFCB5E'], blossom: ['#FBF6EE', '#FFFFFF', '#D9CEDB']
    }
  ];

  // ------------------------------------------------------------------ brushes
  let fresh = null;
  const mk = (w, h, res) => { const l = K.layer(w, h, res); l.w = l.canvas.width / res; l.h = l.canvas.height / res; fresh = l; return l; };
  const seedOf = (r) => 1 + ((r() * 1e6) | 0);
  // one flat brush mark, thick in the middle, pointed at both ends (adds to the current path)
  function lens(ctx, x, y, len, w, a, bend) {
    const c = Math.cos(a), s = Math.sin(a), mx = x + c * len * 0.45, my = y + s * len * 0.45;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(mx - s * (bend + w), my + c * (bend + w), x + c * len, y + s * len);
    ctx.quadraticCurveTo(mx - s * (bend - w), my + c * (bend - w), x, y);
  }
  function dab(ctx, x, y, len, w, a, bend, col) { ctx.fillStyle = col; ctx.beginPath(); lens(ctx, x, y, len, w, a, bend); ctx.fill(); }
  // comma that can be mirrored so the lit edge stays on top
  function comma(ctx, x, y, len, w, a, curl, col, light, flip) {
    if (!flip) return K.comma(ctx, x, y, len, w, a, curl, col, light);
    ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1); K.comma(ctx, 0, 0, len, w, a, curl, col, light); ctx.restore();
  }
  function poly(ctx, col, p, r, j) {
    j = r ? (j === undefined ? 0.7 : j) : 0; const q = () => (j ? (r() - 0.5) * 2 * j : 0);
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(p[0] + q(), p[1] + q());
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i] + q(), p[i + 1] + q());
    ctx.fill();
  }
  function blob(ctx, col, x, y, rx, ry, r, rough, n) {
    n = n || 9; rough = rough === undefined ? 0.12 : rough; const p = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, m = 1 + (r() - 0.5) * 2 * rough; p.push([x + Math.cos(a) * rx * m, y + Math.sin(a) * ry * m]); }
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo((p[n - 1][0] + p[0][0]) / 2, (p[n - 1][1] + p[0][1]) / 2);
    for (let i = 0; i < n; i++) { const b = p[(i + 1) % n]; ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + b[0]) / 2, (p[i][1] + b[1]) / 2); }
    ctx.fill();
  }
  const wave = (seed, TW, spec) => {
    const r = K.rng(seed), t = spec.map((s) => [(s[0] * TAU) / TW, s[1], r() * TAU]);
    return (x) => { let y = 0; for (const q of t) y += q[1] * Math.sin(q[0] * x + q[2]); return y; };
  };
  // deterministic scatter over a wrapping tile. fn(x, rng, i) only for marks that touch [x0,x1]
  function scatter(seed, n, TW, x0, x1, pad, fn) {
    const r = K.rng(seed);
    for (let i = 0; i < n; i++) {
      const x = r() * TW, s = seedOf(r);
      for (let k = -1; k <= 1; k++) { const X = x + k * TW; if (X + pad > x0 && X - pad < x1) fn(X, K.rng(s), i); }
    }
  }
  function wrapEach(list, TW, x0, x1, pad, fn) {
    for (const it of list) for (let k = -1; k <= 1; k++) { const X = it.x + k * TW; if (X + pad > x0 && X - pad < x1) fn(it, X); }
  }
  function ground(ctx, col, x0, x1, top, bot, step) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x0 - 6, bot);
    for (let x = x0 - 6; x <= x1 + 6; x += step || 7) ctx.lineTo(x, top(x));
    ctx.lineTo(x1 + 8, top(x1 + 8)); ctx.lineTo(x1 + 8, bot); ctx.fill();
  }
  function skyAt(P, f) {
    const s = P.sky; f = clamp(f, 0, 1);
    for (let i = 1; i < s.length; i++) if (f <= s[i][0]) return mix(s[i - 1][1], s[i][1], (f - s[i - 1][0]) / (s[i][0] - s[i - 1][0]));
    return s[s.length - 1][1];
  }
  const tuft = (ctx, x, y, h, n, spread, cols, r) => {
    for (let i = 0; i < n; i++) {
      const o = (r() - 0.5) * spread, len = h * (0.5 + r() * 0.5);
      dab(ctx, x + o * h * 0.35, y + 1, len, 0.8 + h * 0.035, -PI / 2 + o, o * len * 0.3, cols[(r() * cols.length) | 0]);
    }
  };

  // ------------------------------------------------------------------ plants
  function spruce(ctx, x, y, h, P, r) {
    const w = h * (0.4 + r() * 0.1), n = Math.max(5, Math.round(h / (h > 240 ? 25 : 17))), c = P.spruce, lean = (r() - 0.5) * h * 0.04;
    poly(ctx, P.trunk, [x - h * 0.018, y, x + h * 0.018, y, x + h * 0.012, y - h * 0.2, x - h * 0.012, y - h * 0.2]);
    poly(ctx, c[2], [x - w * 0.16, y - h * 0.13, x - w * 0.05, y - h * 0.1, x + w * 0.08, y - h * 0.125, x + w * 0.18, y - h * 0.12, x + lean + 1, y - h * 0.95, x + lean - 1, y - h * 0.95]);
    for (let i = 0; i < n; i++) {
      const f = i / n, ty = y - h * (0.2 + f * 0.74), half = w * 0.5 * Math.pow(1 - f, 0.8) + h * 0.02, th = (h / n) * (1.05 - f * 0.35), cx = x + lean * f;
      const a = 0.62 - f * 0.12 + (r() - 0.5) * 0.12;
      comma(ctx, cx + half * 0.12, ty, half * (0.98 + r() * 0.16), th, a, -0.62, c[2], c[0]);
      comma(ctx, cx - half * 0.12, ty, half * (0.98 + r() * 0.16), th, a, -0.62, c[0], c[1], true);
      comma(ctx, cx + half * 0.06, ty + th * 0.1, half * 0.62, th * 0.8, 1.15 + r() * 0.2, -0.45, c[0]);
      comma(ctx, cx - half * 0.1, ty + th * 0.05, half * 0.6, th * 0.75, 1.2 + r() * 0.2, -0.45, mix(c[0], c[1], 0.45), null, true);
      if (P.snow) {
        const s = P.snow;
        comma(ctx, cx - half * 0.2, ty - th * 0.12, half * 0.82, th * 0.55, a - 0.02, -0.6, s[0], s[1], true);
        comma(ctx, cx + half * 0.22, ty - th * 0.08, half * 0.72, th * 0.42, a - 0.02, -0.6, s[2], s[0]);
      }
    }
    dab(ctx, x + lean, y - h * 0.88, h * 0.13, h * 0.012, -PI / 2, 0, c[0]);
    if (P.snow) comma(ctx, x + lean, y - h * 0.955, h * 0.07, h * 0.03, 1.9, 0.2, P.snow[1]);
  }

  // Birch. The same trunk, boughs and hanging veils in every season; only what hangs on them changes.
  function birch(ctx, x, y, h, P, r, o) {
    o = o || {}; const tw = h * (o.thin || 0.036), lean = (r() - 0.45) * h * 0.1, sway = (r() - 0.5) * h * 0.05, B = P.bark;
    const cx = (t) => x + lean * t + sway * Math.sin(t * PI * 1.3), cw = (t) => tw * (1 - t * 0.86) * (t < 0.05 ? 1.35 - t * 7 : 1);
    const boughs = [], veils = [], nb = o.boughs || 13, big = h > 260;
    for (let i = 0; i < nb; i++) {
      const t = 0.37 + (i / nb) * 0.61 + r() * 0.02, side = i % 2 ? 1 : -1, len = h * (0.265 - Math.abs(t - 0.55) * (t > 0.55 ? 0.47 : 0.36)) * (0.82 + r() * 0.36);
      const sx = cx(t), sy = y - h * t, ex = sx + side * len, ey = sy - len * (0.5 + r() * 0.3) * (0.7 + t * 0.7);
      boughs.push([sx, sy, ex, ey, ex + side * len * 0.2, ey + len * 0.24, cw(t) * 0.36, side]);
      for (let k = 0; k < 4; k++) {
        const f = 0.36 + k * 0.23, bx = sx + (ex - sx) * f, by = sy + (ey - sy) * Math.pow(f, 0.72);
        veils.push({ x: bx, y: by, len: h * (0.078 + r() * 0.08) * (1.1 - t * 0.3), side, f, z: r(), s: seedOf(r) });
      }
    }
    for (let k = 0; k < 5; k++) veils.push({ x: cx(1) + (k - 2) * h * 0.018, y: y - h * (0.995 - Math.abs(k - 2) * 0.018), len: h * (0.07 + r() * 0.04), side: k < 2 ? -1 : 1, f: 0.5 + Math.abs(k - 2) * 0.2, z: 0.35 + r() * 0.3, s: seedOf(r) });
    const L = o.leaf || P.leaf, leafy = !P.snow && P !== PAL[3], fan = (v, q, n, w, fn) => { for (let j = 0; j < n; j++) { const o2 = (j / (n - 1) - 0.5) * 2; fn(v.x + o2 * h * 0.026 + (q() - 0.5) * h * 0.012, v.y + (q() - 0.4) * h * 0.02 + Math.abs(o2) * h * 0.012, v.len * (0.72 + q() * 0.42), w * (0.85 + q() * 0.4), PI / 2 - v.side * (0.06 + v.f * 0.2) - o2 * 0.2, -v.side * (0.12 + q() * 0.2) - o2 * 0.18, j); } };
    if (leafy) for (const v of veils) fan(v, K.rng(v.s), 3, h * 0.044, (a, b, l, w, an, c) => comma(ctx, a + h * 0.01, b + h * 0.016, l * 1.08, w, an, c, L[2])); // back of the crown, in shade
    // trunk
    ctx.fillStyle = B[0]; ctx.beginPath();
    for (let i = 0; i <= 16; i++) { const t = i / 16; ctx.lineTo(cx(t) - cw(t) / 2, y - h * t); }
    for (let i = 16; i >= 0; i--) { const t = i / 16; ctx.lineTo(cx(t) + cw(t) / 2, y - h * t); }
    ctx.fill();
    ctx.fillStyle = B[1]; ctx.beginPath();
    for (let i = 0; i <= 16; i++) { const t = i / 16; ctx.lineTo(cx(t) + cw(t) * (0.12 + 0.1 * Math.sin(i * 2.1)), y - h * t); }
    for (let i = 16; i >= 0; i--) { const t = i / 16; ctx.lineTo(cx(t) + cw(t) / 2, y - h * t); }
    ctx.fill();
    const limb = (b, col, th, dy) => { const mx = b[0] + (b[2] - b[0]) * 0.45, my = b[1] + (b[3] - b[1]) * 0.78, kx = (b[2] + b[4]) / 2 + (b[2] - b[0]) * 0.04; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(b[0], b[1] + th + dy); ctx.quadraticCurveTo(mx, my + th * 0.7 + dy, b[2], b[3] + dy); ctx.quadraticCurveTo(kx, b[3] + dy, b[4], b[5] + dy); ctx.quadraticCurveTo(kx, b[3] - th * 0.6 + dy, b[2], b[3] - th * 0.5 + dy); ctx.quadraticCurveTo(mx, my - th * 0.7 + dy, b[0], b[1] - th + dy); ctx.fill(); };
    for (const b of boughs) { limb(b, P.twig, b[6], 0); if (P.snow) limb(b, P.snow[b[7] < 0 ? 1 : 0], Math.max(1.1, b[6] * 0.6), -b[6] * 0.9 - 0.4); }
    // bark marks
    const nm = Math.round(h / 17);
    for (let i = 0; i < nm; i++) {
      const t = 0.02 + r() * 0.8, w = cw(t), sd = r() < 0.55 ? -1 : 1, ln = w * (0.35 + r() * 0.45);
      dab(ctx, cx(t) + (sd * w) / 2, y - h * t, ln, 0.6 + w * 0.06 + r() * w * 0.07, sd < 0 ? 0.06 : PI - 0.06, 0, B[2]);
    }
    for (const b of boughs) if (b[6] > 1.1) dab(ctx, b[0] - b[6] * 1.8, b[1] + b[6] * 1.5, b[6] * 3.6, b[6] * 0.9, -0.25, 0, B[2]);
    for (let i = 0; i < 4; i++) dab(ctx, cx(0) + (i - 1.6) * tw * 0.3 + r() * 2, y + 2, h * (0.02 + r() * r() * 0.07), tw * (0.1 + r() * 0.14), -PI / 2 + (r() - 0.5) * 0.3, 0, mix(B[2], B[1], 0.25));
    if (big) { if (P.snow) { blob(ctx, P.bank[0], cx(0) + 4, y + 2, 34, 9, r, 0.08, 10); blob(ctx, P.bank[1], cx(0) - 6, y + 1, 24, 6, r, 0.08, 10); } else for (let i = 0; i < 8; i++) tuft(ctx, cx(0) + (i - 3.5) * tw * 0.42, y + 3, 11 + r() * 13, 4, 0.9, [P.bank[2], P.bank[0], P.bank[1]], r); }
    // what hangs on it
    if (leafy) for (let i = 0; i < 6; i++) comma(ctx, cx(1) + (i - 2.5) * h * 0.012, y - h * (1.0 - Math.abs(i - 2.5) * 0.012), h * (0.05 - Math.abs(i - 2.5) * 0.008), h * 0.02, -PI / 2 + (i - 2.5) * 0.3, (i - 2.5) * 0.15, i < 3 ? mix(L[0], L[1], 0.6) : L[0]);
    veils.sort((a, b) => a.z - b.z);
    for (const v of veils) {
      const q = K.rng(v.s), lit = v.side < 0 ? v.z > 0.25 : v.z > 0.72;
      if (leafy) {
        const c = v.z < 0.3 ? mix(L[0], L[2], 0.6) : lit ? mix(L[0], L[1], 0.35) : L[0], e = mix(c, L[1], lit ? 0.8 : 0.45);
        fan(v, q, big ? 5 : 4, h * 0.03, (a, b, l, w, an, cu, j) => comma(ctx, a, b, l, w, PI - an, -cu, j % 2 ? c : mix(c, L[2], 0.22), v.z < 0.3 || (j % 2 && !lit) ? null : e, true));
        if (big) for (let i = 0; i < 4; i++) { const f = 0.2 + q() * 0.9; comma(ctx, v.x + (q() - 0.5) * h * 0.07 + v.side * f * v.len * 0.2, v.y + v.len * f, h * (0.016 + q() * 0.01), h * 0.0085, PI / 2 + (q() - 0.5) * 1.2, 0.3, q() < 0.5 ? L[1] : L[0]); }
      } else {
        const n = big ? 6 : 4, tcol = P.snow ? mix(P.snow[0], P.leaf[0], v.z * 0.75) : mix(P.twig, P.haze, v.z * 0.35), pts = [];
        ctx.globalAlpha = P.snow ? 0.8 : 0.9; ctx.fillStyle = tcol; ctx.beginPath();
        fan(v, q, n, 1, (a, b, l, w, an, cu) => { lens(ctx, a, b, l * 1.05, h * 0.0021 + 0.3, an, cu * l * -0.4); pts.push([a, b, l, an]); }); ctx.fill(); ctx.globalAlpha = 1;
        if (!P.snow) for (const g of pts) for (let i = 0; i < 3; i++) { const f = 0.1 + q() * 0.9; comma(ctx, g[0] + Math.cos(g[3]) * g[2] * f + (q() - 0.5) * 3, g[1] + Math.sin(g[3]) * g[2] * f, h * 0.019, h * 0.0095, PI / 2 + (q() - 0.5) * 1.6, 0.3, q() < 0.55 ? L[0] : L[1]); }
        else if (big) for (const g of pts) for (let i = 1; i < 4; i++) dab(ctx, g[0] + Math.cos(g[3]) * g[2] * i * 0.24, g[1] + Math.sin(g[3]) * g[2] * i * 0.24, h * 0.02, 0.6, g[3] + (i % 2 ? 0.7 : -0.7), 0, tcol);
      }
    }
  }

  // Round fruit or rowan tree. Blossoms in spring, turns red in autumn, bare in winter.
  function roundTree(ctx, x, y, h, P, r, rowan, near) {
    const si = PAL.indexOf(P), R = h * 0.36, cy = y - h * 0.62;
    poly(ctx, P.trunk, [x - h * 0.03, y, x + h * 0.03, y, x + h * 0.015, y - h * 0.45, x - h * 0.012, y - h * 0.45]);
    const arms = []; for (let i = 0; i < 9; i++) arms.push([PI * (1.1 + (i / 8) * 0.8), 0.8 + r() * 0.3, seedOf(r)]);
    const tips = []; ctx.fillStyle = P.trunk; ctx.beginPath(); lens(ctx, x, y - h * 0.3, h * 0.62, h * 0.014, -PI / 2, h * 0.02);
    arms.forEach((a, i) => { const q = K.rng(a[2]); a[0] += (q() - 0.5) * 0.24; const up = 1 - Math.abs(i - 4) / 4, sy = y - h * (0.33 + up * 0.2 + q() * 0.05), l = R * (0.98 + up * 0.12) * a[1], ex = x + Math.cos(a[0]) * l, ey = sy + Math.sin(a[0]) * l * 0.92; a[3] = sy; a[4] = l; lens(ctx, x, sy, l, h * 0.009 + 0.3, a[0], (q() - 0.5) * h * 0.06); for (let k = 0; k < 5; k++) { const f = 0.35 + k * 0.15, b = a[0] + (k % 2 ? 0.6 : -0.6) + (q() - 0.5) * 0.3, tl = l * (0.44 - k * 0.05), tx = x + (ex - x) * f, ty = sy + (ey - sy) * f; lens(ctx, tx, ty, tl, h * 0.0042 + 0.25, b, 0); tips.push([tx + Math.cos(b) * tl, ty + Math.sin(b) * tl, b]); } }); ctx.fill();
    if (si === 2) {
      for (const a of arms) dab(ctx, x + Math.cos(a[0]) * a[4] * 0.2, a[3] + Math.sin(a[0]) * a[4] * 0.18 - h * 0.008, a[4] * 0.66, h * 0.006 + 0.4, a[0], 0, P.snow[1]);
      for (const g of tips) { comma(ctx, g[0], g[1] - 1, h * 0.05, h * 0.024, g[2] + PI, 0.2, P.snow[0], P.snow[1]); if (rowan) for (let k = 0; k < 3; k++) blob(ctx, k ? '#B93A2C' : '#D9583F', g[0] + (k - 1) * h * 0.016, g[1] + h * 0.02 + (k % 2) * h * 0.012, h * 0.011 + 0.4, h * 0.011 + 0.4, K.rng(3), 0, 7); } return;
    }
    const L = si === 3 ? (near ? ['#EADFE4', '#F7F1EE', '#C6B7CE'] : P.blossom) : si === 1 ? (near ? ['#DE8246', '#F2AF6C', '#BF6338'] : rowan ? ['#C4482B', '#E07A3C', '#963224'] : ['#D98A35', '#EFBB57', '#AF6230']) : [P.leaf[0], P.leaf[1], P.leaf[2]];
    blob(ctx, L[2], x + R * 0.06, cy + R * 0.1, R * 0.95, R * 0.86, r, 0.08, 10);
    const fine = h > 150, nr = fine ? 7 : 4, ps = fine ? 0.62 : 1;
    if (fine) for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU + r(), d = R * (0.45 + r() * 0.2); blob(ctx, mix(L[0], L[2], 0.5), x + Math.cos(a) * d, cy + Math.sin(a) * d * 0.85, R * 0.5, R * 0.42, r, 0.1, 9); }
    for (let ring = 0; ring < nr; ring++) { // overlapping commas, fat heads outward, like the petals of a painted rose
      const d0 = R * (0.98 - ring * (fine ? 0.145 : 0.27)), cnt = Math.round((17 - ring * (fine ? 2.2 : 4.4)) / ps);
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * TAU + ring * 0.4 + (r() - 0.5) * 0.3, d = d0 * (fine ? 0.86 + r() * 0.3 + 0.08 * Math.sin(a * 3 + 1) : 1), lit = -Math.cos(a) * 0.6 - Math.sin(a) * 0.9 + (r() - 0.5) * (fine ? 1.2 : 0.7) + (ring - 1) * (fine ? 0.05 : 0.12) + (ring > nr - 3 ? 0.55 : 0);
        comma(ctx, x - ring * R * 0.03 + Math.cos(a) * d, cy - ring * R * 0.04 + Math.sin(a) * d * 0.92, R * 0.5 * ps, R * (0.33 - ring * 0.02) * ps, a + PI - 0.35, 0.3, lit > 0.5 ? mix(L[0], L[1], 0.75) : lit > -0.4 ? L[0] : mix(L[0], L[2], 0.8));
      }
    }
    if (rowan && si !== 3) for (let i = 0; i < (h > 150 ? 16 : 9); i++) { const a = r() * TAU, d = r() * R * 0.8; const bs = 0.7 + h * 0.009; for (let k = 0; k < 5; k++) blob(ctx, si === 1 ? (k % 2 ? '#8E1F17' : '#A82A1C') : '#D0683E', x + Math.cos(a) * d + Math.cos(k * 2.4) * bs * 1.25 * Math.sqrt(k), cy + Math.sin(a) * d + Math.sin(k * 2.4) * bs * 1.15 * Math.sqrt(k), bs, bs, r, 0, 7); }
  }

  function lupin(ctx, x, y, h, P, r, col, li) {
    const lean = (r() - 0.5) * 0.2, g = P.turf;
    dab(ctx, x, y, h, h * 0.02 + 0.4, -PI / 2 + lean, 0, g[2]);
    for (let i = 0; i < 5; i++) comma(ctx, x, y - h * 0.18, h * 0.26, h * 0.075, -PI + (i / 4) * PI, 0.25, i < 2 ? g[1] : g[0]);
    for (let i = 0; i < 8; i++) {
      const f = i / 8, py = y - h * (0.4 + f * 0.58) * Math.cos(lean), px = x + Math.sin(lean) * h * (0.4 + f * 0.58), w = h * 0.085 * (1.15 - f * 0.95);
      comma(ctx, px + w * 0.15, py, w * 1.5, w * 1.05, 0.55, -0.2, mix(col, '#3A2F50', 0.22)); comma(ctx, px - w * 0.15, py, w * 1.5, w * 1.05, 0.55, -0.2, col, li, true);
    }
  }
  function anemone(ctx, x, y, s, col, li, r) {
    const n = 6, a0 = r() * TAU;
    for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; comma(ctx, x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.42, s * 0.52, s * 0.52, a + PI, 0.1, i % 2 ? col : li); }
    blob(ctx, '#FBF4DE', x, y, s * 0.2, s * 0.17, r, 0, 7);
  }

  // ------------------------------------------------------------------ buildings (local coordinates, y up is negative, ground at 0)
  function windowAt(ctx, x, y, w, h, P, r) {
    poly(ctx, P.house[2], [x - 1.7, y - 1.7, x + w + 1.7, y - 1.7, x + w + 1.7, y + h + 1.7, x - 1.7, y + h + 1.7], r, 0.4);
    poly(ctx, P.win, [x, y, x + w, y, x + w, y + h, x, y + h]);
    if (P.night) poly(ctx, '#FFE09A', [x, y + h * 0.45, x + w, y + h * 0.35, x + w, y + h, x, y + h]);
    ctx.fillStyle = P.house[2]; ctx.fillRect(x + w / 2 - 0.6, y, 1.2, h); ctx.fillRect(x, y + h * 0.45, w, 1.1);
  }
  function boards(ctx, x0, y0, x1, y1, col, r) {
    ctx.fillStyle = col; ctx.beginPath(); for (let x = x0 + 2; x < x1; x += 3 + r() * 2.4) lens(ctx, x, y0 + r() * 5, (y1 - y0) * (0.6 + r() * 0.4), 0.42, PI / 2, 0); ctx.fill();
  }
  function roofPlane(ctx, P, c, q, r, rows) { // q: ridge left, ridge right, eave right, eave left
    poly(ctx, c[0], q, r, 0.6);
    if (P.snow) {
      const S = P.snow, ex = (q[6] + q[4]) / 2;
      poly(ctx, S[2], [q[0] - 1, q[1] - 2, q[2] + 1, q[3] - 2, q[4] + 1, q[5] - 0.5, q[6] - 1, q[7] - 0.5]);
      ctx.fillStyle = S[0]; ctx.beginPath(); ctx.moveTo(q[0] - 1, q[1] - 3.4); ctx.lineTo(q[2] + 1, q[3] - 3.4); ctx.lineTo(q[4] + 0.5, q[5] - 3);
      const n = 6; for (let i = n - 1; i >= 0; i--) { const x0 = lerp(q[6], q[4], (i + 1) / n), x1 = lerp(q[6], q[4], i / n); ctx.quadraticCurveTo((x0 + x1) / 2, q[7] - 0.5 + r() * 1.2, x1, q[7] - 3.2); }
      ctx.fill();
      dab(ctx, q[0] + 2, q[1] - 1, (q[2] - q[0]) * 0.8, 2.2, 0.03, 0, S[1]); dab(ctx, lerp(q[0], q[6], 0.6) + 5, lerp(q[1], q[7], 0.55), (q[2] - q[0]) * 0.4, 1.5, 0.05, 0, S[1]);
      return;
    }
    rows = rows || 4;
    for (let i = 0; i < rows; i++) {
      const f = (i + 0.6) / rows, xl = lerp(q[0], q[6], f), xr = lerp(q[2], q[4], f), y = lerp(q[1], q[7], f);
      ctx.fillStyle = i % 2 ? c[1] : c[2]; ctx.globalAlpha = 0.75; ctx.beginPath(); for (let x = xl + 1; x < xr - 4; x += 5.5 + r() * 3) lens(ctx, x, y + r(), 5 + r() * 6, 0.75, 0.04, 0); ctx.fill(); ctx.globalAlpha = 1;
    }
    dab(ctx, q[0], q[1] + 0.6, q[2] - q[0], 1, 0, 0, c[1]);
  }
  function chimney(ctx, x, y, P, r) {
    poly(ctx, P.house[2], [x, y, x + 7, y, x + 7, y - 11, x, y - 11], r, 0.4); poly(ctx, P.house[3], [x + 4.4, y, x + 7, y, x + 7, y - 11, x + 4.4, y - 11]);
    poly(ctx, P.shingle[0], [x - 1, y - 10.5, x + 8, y - 10.5, x + 8, y - 13, x - 1, y - 13], r, 0.3);
    if (P.snow) poly(ctx, P.snow[1], [x - 1.4, y - 12.6, x + 8.2, y - 12.6, x + 6.5, y - 16, x + 1, y - 16]);
  }
  const lightPatch = (ctx, P, x, y, w) => { if (P.night) { ctx.globalAlpha = 0.55; dab(ctx, x - 3, y, w, 2.4, 0.08, 1, '#F3CF8E'); dab(ctx, x + 3, y + 4, w * 0.7, 1.5, 0.08, 1, '#F3CF8E'); ctx.globalAlpha = 1; } };

  const BUILD = {
    // long side cottage
    cotA: { w: 118, h: 86, ox: 14, smoke: [66, -68], draw(ctx, P, r) {
      const H = P.house; dab(ctx, -6, 1, 112, 4, 0, 0, P.hill[2]);
      poly(ctx, P.house[3], [0, 0, 84, 0, 84, -5, 0, -5], r, 0.4);
      poly(ctx, H[0], [0, -4, 84, -4, 84, -34, 0, -34], r, 0.5); poly(ctx, H[1], [56, -4, 84, -4, 84, -34, 66, -34]); boards(ctx, 2, -33, 83, -5, H[1], r); poly(ctx, H[1], [0, -34, 84, -34, 84, -31, 0, -30.6]);
      poly(ctx, H[2], [-1, -3, 3, -3, 3, -34, -1, -34], r, 0.3); poly(ctx, H[3], [81, -3, 85, -3, 85, -34, 81, -34], r, 0.3);
      windowAt(ctx, 10, -26, 9, 12, P, r); windowAt(ctx, 27, -26, 9, 12, P, r); windowAt(ctx, 66, -26, 9, 12, P, r);
      poly(ctx, H[2], [44, -3, 58, -3, 58, -29, 44, -29], r, 0.4); poly(ctx, P.door, [46, -3, 56, -3, 56, -27, 46, -27], r, 0.3); dab(ctx, 47, -22, 8, 0.7, 0, 0, H[2]); dab(ctx, 47, -13, 8, 0.7, 0, 0, H[2]);
      chimney(ctx, 62, -54, P, r); roofPlane(ctx, P, P.roof, [3, -58, 81, -58, 90, -33, -6, -33], r, 5);
      dab(ctx, -6, -32.6, 96, 1, 0, 0, H[2]); lightPatch(ctx, P, 8, 5, 34);
    } },
    // gable toward us with a wing going right
    cotB: { w: 122, h: 92, ox: 10, smoke: [67, -76], draw(ctx, P, r) {
      const H = P.house; dab(ctx, -5, 1, 118, 4, 0, 0, P.hill[2]);
      poly(ctx, H[3], [0, 0, 98, -1, 98, -5, 0, -5], r, 0.4);
      poly(ctx, H[1], [40, -3, 98, -4, 98, -32, 40, -33], r, 0.4); boards(ctx, 42, -32, 97, -5, mix(H[1], '#3A1A1C', 0.35), r);
      poly(ctx, H[0], [0, -4, 41, -4, 41, -33, 20.5, -58, 0, -33], r, 0.5); boards(ctx, 2, -34, 40, -5, H[1], r);
      windowAt(ctx, 7, -25, 8, 11, P, r); windowAt(ctx, 26, -25, 8, 11, P, r); windowAt(ctx, 17, -45, 7, 8, P, r);
      windowAt(ctx, 52, -25, 8, 11, P, r); windowAt(ctx, 82, -25, 8, 11, P, r);
      poly(ctx, H[2], [66, -3, 77, -3, 77, -27, 66, -27], r, 0.3); poly(ctx, P.door, [67.7, -3, 75.3, -3, 75.3, -25, 67.7, -25]);
      poly(ctx, H[2], [-1, -3, 2.6, -3, 2.6, -34, -1, -33], r, 0.2); poly(ctx, H[2], [38.6, -3, 42.4, -3, 42.4, -33, 38.6, -34], r, 0.2); poly(ctx, H[3], [95, -3, 98.6, -3, 98.6, -32, 95, -32], r, 0.2);
      chimney(ctx, 63, -57, P, r); roofPlane(ctx, P, P.roof, [20, -61, 84, -60, 104, -31, 43, -31], r, 5);
      poly(ctx, H[2], [-4, -29, 20.5, -61, 20.5, -57, -2, -27.6]); poly(ctx, H[2], [45, -29, 20.5, -61, 20.5, -57, 43, -27.6]);
      if (P.snow) { poly(ctx, P.snow[1], [-6, -30, 20, -65, 21, -61, -3.4, -29]); poly(ctx, P.snow[0], [47, -30, 20, -65, 20, -61, 45, -29]); }
      lightPatch(ctx, P, 4, 5, 34);
    } },
    // two storey farmhouse with porch
    farm: { w: 150, h: 118, ox: 14, smoke: [38, -96], draw(ctx, P, r) {
      const H = P.house; dab(ctx, -8, 1, 142, 5, 0, 0, P.hill[2]);
      poly(ctx, H[3], [0, 0, 114, 0, 114, -5, 0, -5], r, 0.4); poly(ctx, H[0], [0, -4, 114, -4, 114, -56, 0, -56], r, 0.5); poly(ctx, H[1], [84, -4, 114, -4, 114, -56, 94, -56]); boards(ctx, 2, -55, 113, -5, H[1], r);
      poly(ctx, H[1], [0, -56, 114, -56, 114, -53, 0, -52.6]);
      for (const x of [10, 28, 78, 96]) { windowAt(ctx, x, -25, 9, 13, P, r); windowAt(ctx, x, -48, 9, 12, P, r); } windowAt(ctx, 52, -48, 10, 12, P, r);
      poly(ctx, H[2], [-1, -3, 3, -3, 3, -56, -1, -56], r, 0.3); poly(ctx, H[3], [111, -3, 115, -3, 115, -56, 111, -56], r, 0.3);
      poly(ctx, H[2], [46, -3, 68, -3, 68, -28, 57, -37, 46, -28], r, 0.4); poly(ctx, P.door, [51, -3, 63, -3, 63, -25, 51, -25], r, 0.3); poly(ctx, H[1], [49, -28, 57, -34, 65, -28]);
      chimney(ctx, 34, -78, P, r); chimney(ctx, 78, -78, P, r); roofPlane(ctx, P, P.roof, [4, -84, 110, -84, 121, -55, -7, -55], r, 6);
      dab(ctx, -7, -54.6, 128, 1.1, 0, 0, H[2]); lightPatch(ctx, P, 6, 6, 44); lightPatch(ctx, P, 76, 6, 34);
    } },
    barn: { w: 172, h: 96, ox: 14, draw(ctx, P, r) {
      const H = P.house, d = [mix(H[0], P.shingle[2], 0.3), mix(H[1], P.shingle[2], 0.35)]; dab(ctx, -8, 1, 166, 5, 0, 0, P.hill[2]);
      poly(ctx, H[3], [0, 0, 140, 0, 140, -4, 0, -4], r, 0.5); poly(ctx, d[0], [0, -3, 140, -3, 140, -40, 0, -40], r, 0.6); poly(ctx, d[1], [104, -3, 140, -3, 140, -40, 116, -40]); boards(ctx, 2, -39, 138, -4, d[1], r); poly(ctx, d[1], [0, -40, 140, -40, 140, -36.6, 0, -36]);
      for (const x of [46, 68]) { poly(ctx, H[2], [x - 1, -2, x + 21, -2, x + 21, -33, x - 1, -33], r, 0.4); poly(ctx, d[1], [x + 1, -3, x + 19, -3, x + 19, -31, x + 1, -31]); ctx.strokeStyle = H[2]; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x + 1, -3); ctx.lineTo(x + 19, -31); ctx.moveTo(x + 19, -3); ctx.lineTo(x + 1, -31); ctx.stroke(); }
      for (const x of [12, 26, 104, 120]) { poly(ctx, H[2], [x - 1.2, -25, x + 7.2, -25, x + 7.2, -17, x - 1.2, -17], r, 0.3); poly(ctx, P.night ? P.win : P.shingle[2], [x, -24, x + 6, -24, x + 6, -18, x, -18]); }
      poly(ctx, H[2], [-1, -2, 2.6, -2, 2.6, -40, -1, -40], r, 0.3); poly(ctx, H[3], [137.4, -2, 141, -2, 141, -40, 137.4, -40], r, 0.3);
      roofPlane(ctx, P, P.shingle, [6, -74, 134, -74, 149, -38, -9, -38], r, 7); dab(ctx, -9, -37.6, 158, 1, 0, 0, H[2]);
    } },
    // härbre: a log storehouse on stone feet
    harbre: { w: 78, h: 78, ox: 13, draw(ctx, P, r) {
      const S = P.shingle, w = [mix(P.house[1], S[0], 0.55), mix(P.house[1], S[2], 0.75), mix(P.house[0], S[1], 0.6)]; dab(ctx, -6, 1, 70, 3.6, 0, 0, P.hill[2]);
      for (const x of [4, 25, 44]) { poly(ctx, P.house[3], [x, 0, x + 6, 0, x + 4.5, -7, x + 1.5, -7], r, 0.4); poly(ctx, P.house[2], [x - 2, -6, x + 8, -6, x + 7, -8.6, x - 1, -8.6], r, 0.3); }
      poly(ctx, w[0], [2, -8, 52, -8, 52, -26, 2, -26], r, 0.5); poly(ctx, w[0], [-3, -25, 57, -25, 57, -44, -3, -44], r, 0.5); poly(ctx, w[1], [-3, -25, 57, -25, 57, -27, -3, -27]);
      for (let y = -10; y > -43; y -= 3.8) { dab(ctx, y > -25 ? 3 : -2, y, y > -25 ? 48 : 58, 0.6, 0, 0, w[1]); dab(ctx, y > -25 ? 3 : -2, y - 1.6, 26, 0.5, 0, 0, w[2]); }
      poly(ctx, w[1], [20, -9, 33, -9, 33, -24, 20, -24], r, 0.3); poly(ctx, P.door, [22, -10, 31, -10, 31, -23, 22, -23]);
      const roof = P.snow ? P.shingle : [P.turf[0], P.turf[1], P.turf[2]]; roofPlane(ctx, P, roof, [2, -66, 52, -66, 63, -42, -9, -42], r, 4);
      if (!P.snow) for (let i = 0; i < 9; i++) tuft(ctx, 4 + i * 5.6, -65, 6, 3, 0.9, roof, r);
    } },
    church: { w: 196, h: 236, ox: 26, draw(ctx, P, r) {
      const H = P.house, S = P.shingle, wl = [H[2], mix(H[2], H[3], 0.55), H[3]]; dab(ctx, -14, 1, 186, 6, 0, 0, P.hill[2]);
      // nave
      poly(ctx, wl[0], [44, 0, 146, 0, 146, -46, 44, -46], r, 0.5); poly(ctx, wl[1], [104, 0, 146, 0, 146, -46, 118, -46]); poly(ctx, wl[2], [44, -46, 146, -46, 146, -42, 44, -41]);
      const arch = (x, y, w, h) => { ctx.fillStyle = wl[2]; ctx.beginPath(); ctx.moveTo(x - 1.6, y); ctx.lineTo(x - 1.6, y - h + w / 2); ctx.arc(x + w / 2, y - h + w / 2, w / 2 + 1.6, PI, 0); ctx.lineTo(x + w + 1.6, y); ctx.fill(); ctx.fillStyle = P.win; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h + w / 2); ctx.arc(x + w / 2, y - h + w / 2, w / 2, PI, 0); ctx.lineTo(x + w, y); ctx.fill(); ctx.fillStyle = wl[0]; ctx.fillRect(x + w / 2 - 0.6, y - h, 1.2, h); ctx.fillRect(x, y - h * 0.5, w, 1); };
      for (const x of [56, 78, 100, 122]) arch(x, -11, 10, 24);
      roofPlane(ctx, P, S, [44, -86, 138, -86, 152, -45, 40, -45], r, 8);
      // tower
      poly(ctx, wl[0], [2, 0, 46, 0, 46, -98, 2, -98], r, 0.5); poly(ctx, wl[1], [30, 0, 46, 0, 46, -98, 33, -98]); poly(ctx, wl[2], [40, 0, 46, 0, 46, -98, 41, -98]);
      dab(ctx, 0, -66, 48, 1.5, 0, 0, wl[2]);
      arch(17, 0, 14, 25); arch(11, -72, 9, 18); arch(27, -72, 9, 18); arch(19, -38, 9, 15);
      // roof of the tower: a flared skirt, then a tall shingled spire
      const spire = (c, k) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(24 - 28 * k, -96); ctx.quadraticCurveTo(24 - 15 * k, -106, 24 - 11 * k, -126); ctx.quadraticCurveTo(24 - 5 * k, -168, 24, -206); ctx.quadraticCurveTo(29, -168, 35, -126); ctx.quadraticCurveTo(39, -106, 52, -96); ctx.fill(); };
      spire(S[0], 1); ctx.fillStyle = S[2]; ctx.beginPath(); ctx.moveTo(30, -96); ctx.quadraticCurveTo(30, -130, 24, -206); ctx.quadraticCurveTo(29, -168, 35, -126); ctx.quadraticCurveTo(39, -106, 52, -96); ctx.fill();
      ctx.fillStyle = S[1]; ctx.beginPath(); for (let y = -100; y > -196; y -= 5) { const f = (-y - 96) / 110, hw = y > -126 ? lerp(24, 11, (-y - 96) / 30) : 11 * (1 - (-y - 126) / 82); for (let x = 24 - hw + 1; x < 24 + hw * 0.4; x += 4.6) lens(ctx, x + r(), y, 3.6, 0.7, 0.35, 0); } ctx.fill();
      if (P.snow) { comma(ctx, 23, -180, 78, 7, PI / 2 + 0.16, 0.12, P.snow[0], P.snow[1]); comma(ctx, 2, -99, 30, 5, -0.25, -0.2, P.snow[0], P.snow[1]); }
      ctx.fillStyle = P.night ? '#E8C878' : '#D9A02E'; ctx.fillRect(23.2, -223, 1.7, 18); ctx.fillRect(19.6, -218.6, 8.9, 1.7); ctx.beginPath(); ctx.arc(24, -206.5, 2.5, 0, TAU); ctx.fill();
      lightPatch(ctx, P, 54, 5, 44);
    } },
    // maypole: stands all year in Dalarna, leafed and flowered at midsummer, bare rings after
    pole: { w: 96, h: 176, ox: 48, draw(ctx, P, r) {
      const si = PAL.indexOf(P), g = si === 0 ? ['#4F8447', '#8FB256', '#386B42'] : si === 1 ? ['#9A7440', '#BF954F', '#75563A'] : [P.trunk, mix(P.trunk, P.haze, 0.35), P.trunk];
      poly(ctx, si === 0 ? g[2] : P.house[3], [-2, 0, 2, 0, 1.2, -160, -1.2, -160]); dab(ctx, -8, 1, 20, 2, 0, 0, P.hill[2]);
      const ring = (x, y, R) => { ctx.strokeStyle = g[0]; ctx.lineWidth = si < 2 ? R * 0.42 : 1.6; ctx.beginPath(); ctx.ellipse(x, y, R, R * 1.05, 0, 0, TAU); ctx.stroke(); if (si < 2) for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; comma(ctx, x + Math.cos(a) * R, y + Math.sin(a) * R, R * 0.5, R * 0.24, a + 1.2, 0.4, i % 3 === 0 && si === 0 ? ['#D9503A', '#F6EBD2', '#E7B23E'][(i / 3 | 0) % 3] : i % 2 ? g[1] : g[2]); } if (P.snow) comma(ctx, x - R * 0.7, y - R * 0.85, R * 1.5, 3, 0, -0.2, P.snow[0], P.snow[1]); };
      if (si < 2) for (let i = 0; i < 30; i++) comma(ctx, (i % 2 ? 1 : -1) * 1.4, -8 - i * 4.7, 8, 4, (i % 2 ? 0.9 : PI - 0.9), i % 2 ? 0.3 : -0.3, i % 3 ? g[0] : g[1]);
      poly(ctx, g[2], [-34, -128, 34, -128, 34, -131.5, -34, -131.5], r, 0.4); if (si < 2) for (let i = 0; i < 16; i++) comma(ctx, -33 + i * 4.3, -130, 7, 4, i % 2 ? 0.8 : -0.8, 0.3, i % 3 ? g[0] : g[1]);
      ring(-26, -110, 12); ring(26, -110, 12); if (si === 0) { comma(ctx, 0, -158, 22, 6, -0.15, 0.3, '#3D6FA0', '#E7B23E'); comma(ctx, 0, -152, 17, 4, 0.05, 0.3, '#E7B23E'); } blob(ctx, '#D9A02E', 0, -162, 3, 3, r, 0, 8);
      if (P.snow) dab(ctx, -34, -132.5, 68, 1.7, 0, 0, P.snow[1]);
    } },
    // boathouse with a church boat drawn up beside it
    boat: { w: 150, h: 62, ox: 10, draw(ctx, P, r) {
      const H = P.house; dab(ctx, -6, 1, 60, 3, 0, 0, P.hill[2]); poly(ctx, H[1], [0, 0, 44, 0, 44, -22, 22, -38, 0, -22], r, 0.5); boards(ctx, 1, -22, 43, -1, mix(H[1], '#331719', 0.4), r); poly(ctx, P.shingle[2], [10, 0, 34, 0, 34, -19, 10, -19], r, 0.4);
      poly(ctx, H[2], [-4, -18, 22, -41, 22, -37.6, -2, -16.6]); poly(ctx, H[3], [48, -18, 22, -41, 22, -37.6, 46, -16.6]); if (P.snow) { poly(ctx, P.snow[1], [-6, -19, 22, -45, 22, -41, -4, -18]); poly(ctx, P.snow[0], [50, -19, 22, -45, 22, -41, 48, -18]); }
      ctx.fillStyle = P.shingle[0]; ctx.beginPath(); ctx.moveTo(58, -21); ctx.quadraticCurveTo(66, -2, 84, -1); ctx.lineTo(112, -1); ctx.quadraticCurveTo(128, -3, 135, -23); ctx.quadraticCurveTo(122, -11, 97, -10); ctx.quadraticCurveTo(70, -10, 58, -21); ctx.fill();
      dab(ctx, 64, -12, 66, 1.6, 0.02, 4, P.snow ? P.snow[1] : P.shingle[1]);
    } },
    birchS: { w: 130, h: 176, ox: 65, draw(ctx, P, r) { birch(ctx, 0, 0, 158, P, r, { thin: 0.05, boughs: 9 }); } },
    birchT: { w: 130, h: 146, ox: 65, draw(ctx, P, r) { r(); r(); birch(ctx, 0, 0, 128, P, r, { thin: 0.052, boughs: 9 }); } },
    cow: { w: 96, h: 30, ox: 6, draw(ctx, P) { // two mountain cows grazing; gone indoors for the winter
      if (P.night) return; for (const [x, f, c] of [[14, 1, 0], [58, 0, 1]]) { ctx.save(); ctx.translate(x, 0); if (f) { ctx.translate(18, 0); ctx.scale(-1, 1); } const b = c ? '#8A4A34' : '#EFE6D6', s2 = c ? '#6E3829' : '#463A38';
        for (const lx of [1, 4, 13, 16]) dab(ctx, lx, -7, 8.5, 1, PI / 2, 0, b); ctx.fillStyle = b; ctx.beginPath(); ctx.moveTo(0, -13); ctx.quadraticCurveTo(9, -16, 18, -13.5); ctx.quadraticCurveTo(24, -10, 26, -3); ctx.quadraticCurveTo(22.5, -1.6, 21.5, -4); ctx.quadraticCurveTo(20, -8, 17, -7); ctx.quadraticCurveTo(9, -4.4, 1, -6.4); ctx.fill();
        comma(ctx, 5, -11, 9, 4, 0.2, 0.2, s2); comma(ctx, 22, -5.5, 4, 2, 1.1, 0, s2); dab(ctx, 0, -13, 9, 0.6, 1.8, 1, s2); ctx.restore(); }
    } },
    apple: { w: 80, h: 78, ox: 40, draw(ctx, P, r) { roundTree(ctx, 0, 0, 68, P, r, false); } },
    spr: { w: 70, h: 124, ox: 35, draw(ctx, P, r) { spruce(ctx, 0, 0, 112, P, r); } }
  };

  // Village scenes, x measured from the middle of the screen at cam 0. dy sinks a thing into the hill, z orders.
  const VILLAGE = [
    // church village by the lake
    ['spr', -470, 0.95, 0], ['spr', -436, 0.7, 3], ['cotA', -386, 0.92, 2], ['cotB', -300, 0.78, -5], ['birchT', -236, 0.85, 0], ['pole', -152, 0.92, 7], ['cow', -110, 1, 26], ['spr', -84, 0.6, -5], ['spr', -62, 0.78, -3], ['church', -40, 1, 0], ['apple', 146, 0.72, 4], ['apple', 172, 0.9, 7], ['cotA', 318, 0.86, -3], ['birchS', 300, 0.86, -5], ['cotB', 416, 1, 5], ['farm', 540, 0.95, 2], ['apple', 520, 0.8, 9], ['apple', 690, 0.9, 6], ['birchT', 720, 0.9, 0], ['cow', 840, 1, 22],
    // the shore
    ['spr', 900, 0.9, 0], ['spr', 940, 0.66, 2], ['boat', 1120, 1, 7], ['birchT', 1310, 0.9, 1],
    // farm on the slope
    ['barn', 1560, 1, 0], ['harbre', 1745, 1, 5], ['cotB', 1840, 0.9, 1], ['apple', 1960, 1, 6], ['spr', 2000, 0.9, -2],
    ['birchS', 2330, 1, 2], ['cotA', 2390, 0.9, 5], ['spr', 2520, 1, 0], ['spr', 2560, 0.75, 3],
    // summer pasture with storehouses
    ['harbre', 2920, 0.95, 2], ['harbre', 3010, 0.8, -2], ['cotA', 3090, 0.82, 4], ['spr', 3230, 1, 0], ['spr', 3275, 0.8, 2],
    ['boat', 3560, 0.95, 7], ['birchS', 3760, 0.9, 0], ['farm', 3900, 1, 3], ['barn', 4045, 0.86, -3], ['apple', 4220, 1, 5], ['pole', 4330, 0.8, 5],
    ['spr', 4640, 1, 0], ['spr', 4690, 0.8, 2], ['cotB', 4760, 0.92, 4], ['birchT', 4890, 1, 1], ['cotA', 5160, 0.95, 4], ['apple', 5290, 0.9, 5],
    ['harbre', 5560, 1, 3], ['birchS', 5680, 1, 0], ['birchT', 5740, 0.9, 2], ['barn', 6010, 0.95, 1], ['cotA', 6200, 0.95, 4], ['spr', 6340, 0.95, 0]
  ];
  // the list repeats after whole village hill tiles (see World.init)

  // Groves nearer to us: painted as whole groups so they can be composed
  const GROVE = [
    { w: 470, h: 236, draw(ctx, P, r) { // spruce stand, tallest left of centre
      for (const [x, h, d] of [[330, 128, 4], [386, 100, 2], [90, 132, 2], [262, 168, 0], [150, 178, 0], [206, 214, 4], [48, 92, 6], [308, 104, 8], [118, 96, 8], [432, 72, 6]]) spruce(ctx, x, 230 + d * 0.4, h, P, r); } },
    { w: 440, h: 230, draw(ctx, P, r) { // birches with one spruce
      spruce(ctx, 92, 226, 150, P, r); birch(ctx, 250, 228, 206, P, r, { thin: 0.04, boughs: 9 }); spruce(ctx, 40, 230, 96, P, r); birch(ctx, 168, 230, 166, P, r, { thin: 0.042, boughs: 9 }); roundTree(ctx, 352, 230, 92, P, r, true); roundTree(ctx, 400, 232, 62, P, r, false); } },
    { w: 520, h: 210, draw(ctx, P, r) { // low mixed edge
      for (const [x, h] of [[60, 88], [118, 132], [168, 104], [420, 118], [470, 82]]) spruce(ctx, x, 206, h, P, r); roundTree(ctx, 236, 207, 104, P, r, true); birch(ctx, 316, 207, 176, P, r, { thin: 0.042, boughs: 9 }); roundTree(ctx, 376, 208, 74, P, r, false); } },
    { w: 300, h: 250, draw(ctx, P, r) { // three tall spruces
      spruce(ctx, 190, 244, 178, P, r); spruce(ctx, 118, 245, 236, P, r); spruce(ctx, 60, 247, 130, P, r); spruce(ctx, 238, 247, 98, P, r); } }
  ];
  const GROVES = [[-820, 0], [395, 1], [1010, 3], [1580, 0], [2240, 2], [2900, 1], [3360, 3], [3980, 2], [4720, 0], [5290, 1], [5960, 3], [6420, 2], [7190, 0], [7720, 3], [8280, 1]]; const GT = 9000;

  const NEARB = [[1, 0], [1.02, 1], [0.86, 2], [1.08, 3]]; // birch sprites near us: scale, seed
  const BIRCHES = [[512, 0, 0], [1330, 4, 2], [1500, 1, 0], [2420, 5, -4], [2570, 2, 0], [3380, 3, 0], [3560, 4, 0], [4420, 2, -6], [4560, 0, 2], [5480, 5, -4], [5620, 5, 6], [6330, 1, 0], [6500, 4, 2], [7380, 3, -4], [7540, 2, 2], [8360, 0, 0], [9200, 5, -4], [9320, 1, 0]]; const BT = 10200;

  // ------------------------------------------------------------------ the season sets
  let V = null, sets = {}, cur = -1, buf = null, gbuf = null, lastMs = 0, forced = -1;
  const F = { cloud: 0.012, r3: 0.02, r2: 0.036, r1: 0.06, isl: 0.085, village: 0.15, grove: 0.3, meadow: 0.5, birch: 0.64, bank: 0.8, lane: 1, front: 1.35 };

  function metrics(view) {
    const G = view.groundY, S = clamp(G / 575, 0.72, 1.45), T = 1 + (S - 1) * 0.65;
    return { W: view.W, H: view.H, G, dpr: view.dpr || 1, res: Math.min(view.dpr || 1, S > 1.2 ? 1.6 : 2), S, T, hor: Math.round(G - 236 * S), deep: view.H - G,
      sunX: view.W * 0.5 + Math.min(232, view.W * 0.3), sunY: G - 236 * S - 92 * S, R: 33 * S,
      villY: G - 176 * S, groveY: G - 112 * T, meadY: G - 116 * T, bankY: G - 46, soft: Math.min(view.dpr || 1, 1.35) };
  }

  // Generic wrapping strip built in chunks
  function strip(set, name, TW, n, top, height, f, res, paint) {
    const CW = TW / n, st = { TW, CW, n, top, f, chunks: [] }; set.art[name] = st;
    for (let i = 0; i < n; i++) set.steps.push(() => { const l = mk(CW + 2, height, res), c = l.ctx; c.translate(-i * CW, 0); paint(c, i * CW, i * CW + CW + 2, set.P); st.chunks[i] = l; });
  }
  function sprite(set, name, w, h, ox, oy, scale, res, draw) {
    set.steps.push(() => { const l = mk(w * scale, h * scale, res); l.ctx.scale(scale, scale); l.ctx.translate(ox, oy); draw(l.ctx, set.P); l.ox = ox * scale; l.oy = oy * scale; set.art[name] = l; });
  }

  // --- painters for the big strips
  const HILLS3 = [[-1010, 92, 400, 0.1], [-600, 122, 430, -0.12], [-215, 96, 330, 0.14], [105, 70, 300, 0], [500, 104, 350, -0.1], [840, 128, 440, 0.12]];
  const HILLS2 = [[-930, 74, 330, 0.1], [-440, 60, 380, -0.1], [-40, 80, 300, 0.12], [330, 44, 340, 0], [660, 86, 340, 0.1], [1000, 58, 300, -0.1]];
  const HILLS1 = [[-1060, 30, 300, 0], [-760, 44, 330, 0.1], [-330, 26, 300, 0], [40, 40, 290, -0.1], [420, 22, 330, 0], [730, 42, 320, 0.1], [960, 26, 260, 0]];
  function mountains(hills, c, seed, S, base, trees, snowy) {
    return (ctx, x0, x1, P) => {
      const TW = 2200, list = hills.map((h, i) => ({ x: mod(h[0] + 1100, TW), h: h[1] * S, w: h[2], sk: h[3], i })).sort((a, b) => b.h - a.h), n = wave(seed, TW, [[23, 1.6 * S], [41, 1 * S], [67, 0.5 * S]]);
      const col = P[c], prof = (it, u) => it.h * Math.pow(0.5 + 0.5 * Math.cos(PI * clamp(u + it.sk * (1 - u * u), -1, 1)), 0.92);
      wrapEach(list, TW, x0, x1, 460, (it, X) => {
        const r = K.rng(seed + it.i * 13 + 1), path = (dy, from, to) => { ctx.beginPath(); ctx.moveTo(X + from * it.w, base + 40); for (let k = 0; k <= 44; k++) { const u = lerp(from, to, k / 44), x = X + u * it.w; ctx.lineTo(x, base - prof(it, u) - n(mod(x, TW)) * (1 - u * u) + dy); } ctx.lineTo(X + to * it.w, base + 40); };
        const at = (u) => base - prof(it, u) - n(mod(X + u * it.w, TW)) * (1 - u * u);
        ctx.save(); path(0, -1, 1); const b0 = mix(col[0], col[2], r() * 0.25); ctx.fillStyle = b0; ctx.fill(); ctx.clip();
        // shaded flank falls away to the right of the summit
        ctx.fillStyle = mix(b0, col[2], 0.42); ctx.beginPath(); ctx.moveTo(X + it.w * 0.05, base - it.h * 1.3); ctx.bezierCurveTo(X + it.w * 0.12, base - it.h * 0.7, X + it.w * 0.02, base - it.h * 0.45, X + it.w * 0.3, base + 10); ctx.lineTo(X + it.w * 1.1, base + 10); ctx.lineTo(X + it.w, base - it.h * 1.3); ctx.fill();
        // loaded brush commas fan out from the ridge and follow the fall of the slope
        const cnt = Math.round(it.w / (26 * S)) | 1;
        for (let k = 0; k < cnt; k++) {
          const u = -0.8 + (k / (cnt - 1)) * 1.6 + (r() - 0.5) * 0.05, lit = u < 0.06, a = PI / 2 - u * 1.15 + (r() - 0.5) * 0.15, len = prof(it, u) * (0.55 + r() * 0.55) + 8 * S, w = (9 + r() * 8) * S, c1 = lit ? mix(b0, col[1], 0.28 + r() * 0.2) : mix(b0, col[2], 0.75 + r() * 0.2);
          const X1 = X + u * it.w, Y1 = at(u) - w * 0.2;
          if (lit) comma(ctx, X1, Y1, len, w, PI - a, u * 0.35, c1, null, true); else comma(ctx, X1, Y1, len, w, a, -u * 0.35, c1);
        }
        if (snowy) { // snow lies on the tops and runs down in tapering tongues
          const lo = snowy === 2 ? 0.62 : 0.44, m2 = Math.round(it.w / (15 * S));
          for (let k = 0; k < m2; k++) { const u = -lo + (k / (m2 - 1)) * 2 * lo, e = 1 - Math.abs(u) / lo, a = PI / 2 - u * 1.2 + (r() - 0.5) * 0.12, len = it.h * (0.12 + Math.pow(r(), 1.6) * 0.62 * (0.35 + e * 0.65)), w = (7 + e * 9 + r() * 4) * S; comma(ctx, X + u * it.w, at(u) + w * 0.1, len, w, a, -u * 0.4, u < 0.05 ? col[1] : mix(col[1], col[0], 0.38)); }
        }
        ctx.restore();
      });
      if (trees) { // spruce teeth along the crest
        const r = K.rng(seed + 5); ctx.fillStyle = mix(col[0], col[2], 0.3); ctx.beginPath();
        for (let x = 0; x < TW; x += 5 + r() * 5) { const th = (4 + r() * 8) * S, q = r(); for (let k = -1; k <= 1; k++) { const X = x + k * TW; if (X < x0 - 8 || X > x1 + 8) continue; let y = 0; for (const it of list) for (let m = -1; m <= 1; m++) { const u = (x - it.x - m * TW) / it.w; if (u > -1 && u < 1) y = Math.max(y, prof(it, u)); } if (q < 0.88) { ctx.moveTo(X - 2.6 * S, base - y + 5); ctx.lineTo(X, base - y - th); ctx.lineTo(X + 2.8 * S, base - y + 5); } } }
        ctx.fill();
      }
      // haze settles at the foot
      const g = ctx.createLinearGradient(0, base - 110 * S, 0, base + 4); g.addColorStop(0, P.haze + '00'); g.addColorStop(1, P.haze + (trees ? '66' : 'B8'));
      ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = g; ctx.fillRect(x0 - 4, base - 110 * S, x1 - x0 + 8, 114 * S); ctx.globalCompositeOperation = 'source-over';
    };
  }

  function paintSky(ctx, w, h, P, m) {
    const g = ctx.createLinearGradient(0, 0, 0, h); for (const s of P.sky) g.addColorStop(s[0], s[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const r = K.rng(77), n = Math.round((w * h) / 5200);
    for (let i = 0; i < n; i++) { // broad gouache passes, each a little off the tone below it
      const y = r() * h, x = r() * (w + 500) - 350, q = (r() - 0.5) * 0.16; ctx.globalAlpha = 0.2 + r() * 0.25;
      dab(ctx, x, y, 180 + r() * 420, 4 + r() * 13, (r() - 0.5) * 0.05, (r() - 0.5) * 16, skyAt(P, y / h + q));
    }
    ctx.globalAlpha = 1;
    const lx = P.night ? moonX(m) : m.sunX, ly = P.night ? moonY(m) : m.sunY, gl = ctx.createRadialGradient(lx, ly, 0, lx, ly, (P.night ? 150 : 330) * m.S); gl.addColorStop(0, P.sun[2] + (P.night ? '55' : 'B0')); gl.addColorStop(0.45, P.sun[2] + (P.night ? '1C' : '3C')); gl.addColorStop(1, P.sun[2] + '00'); ctx.fillStyle = gl; ctx.fillRect(0, 0, w, h);
    // rings of light round the sun or moon, painted as concentric dashes
    const R = P.night ? 24 * m.S : m.R, sx = P.night ? moonX(m) : m.sunX, sy = P.night ? moonY(m) : m.sunY;
    for (let k = 0; k < 4; k++) { const rr = R * (1.65 + k * 0.62), cnt = 15 + k * 5; ctx.globalAlpha = (P.night ? 0.22 : 0.5) - k * 0.09; for (let i = 0; i < cnt; i++) { const a = (i / cnt) * TAU + k * 0.2; comma(ctx, sx + Math.cos(a) * rr, sy + Math.sin(a) * rr, R * (0.55 + r() * 0.2), R * (0.16 + 0.03 * k), a + PI / 2 + 0.12, 0.25, P.sun[P.night ? 2 : 1]); } }
    ctx.globalAlpha = 1;
    if (P.night) for (let i = 0, c = Math.round((w * h) / 4200); i < c; i++) {
      const x = r() * w, y = Math.pow(r(), 1.3) * h * 0.9, s = 0.6 + r() * r() * 1.9; ctx.globalAlpha = 0.45 + r() * 0.5;
      if (s > 1.7) { ctx.fillStyle = '#F3EFD9'; ctx.beginPath(); for (let k = 0; k < 4; k++) lens(ctx, x, y, s * (k % 2 ? 2.4 : 3.6), s * 0.8, (k * PI) / 2 + 0.2, 0); ctx.fill(); blob(ctx, '#FFF9E8', x, y, s * 0.8, s * 0.8, r, 0, 6); } else blob(ctx, '#DCE6EA', x, y, s, s, r, 0, 6);
    }
    ctx.globalAlpha = 1;
  }
  const moonX = (m) => m.W * 0.5 + Math.min(430, m.W * 0.32), moonY = (m) => Math.max(92, m.hor - 262 * m.S);

  function paintSun(ctx, P, R) {
    const r = K.rng(9);
    if (P.night) {
      blob(ctx, P.sun[0], 0, 0, R, R, r, 0.015, 14); ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R * 0.97, 0, TAU); ctx.clip();
      comma(ctx, R * 0.75, -R * 0.55, R * 2, R * 0.75, 1.95, 0.42, P.sun[2]); comma(ctx, -R * 0.45, -R * 0.3, R * 0.5, R * 0.2, 1.2, 0.4, P.sun[1]); comma(ctx, -R * 0.1, R * 0.35, R * 0.35, R * 0.16, 0.4, 0.4, P.sun[1]); ctx.restore();
    } else { blob(ctx, P.sun[0], 0, 0, R, R, r, 0.02, 14); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; comma(ctx, Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7, R * 0.62, R * 0.26, a + PI - 0.5, 0.5, mix(P.sun[0], P.sun[1], 0.45)); } }
  }

  function paintCloud(ctx, P, i) { // 460 x 140
    const r = K.rng(300 + i * 7), c = P.cloud, n = [5, 4, 6, 3][i % 4], sp = 250 / n, two = (x, y, l, w, a, cu, col, sh) => { comma(ctx, x + w * 0.1, y + w * 0.17, l * 1.03, w, a, cu, sh); comma(ctx, x, y, l, w * 0.94, a, cu, col); };
    for (let k = 0; k < 3; k++) comma(ctx, 150 + k * 60 + r() * 30, 116 + k * 3, 170 + r() * 70, 9, -0.02, -0.06, mix(c[2], c[0], 0.25));
    for (let row = 0; row < 3; row++) {
      const cnt = row === 0 ? n - 1 : n;
      for (let k = cnt - 1; k >= 0; k--) {
        const x = 50 + k * sp + (row === 0 ? sp * 0.55 : row * 6) + (r() - 0.5) * 16, arc = Math.sin(((k + 0.6) / cnt) * PI), y = 82 + row * 13 - arc * (row === 0 ? 40 : 17) + (r() - 0.5) * 5;
        const wd = [40, 34, 21][row] * (0.7 + arc * 0.45), len = [104, 132, 150][row] * (0.85 + r() * 0.35);
        two(x, y, len, wd, 0.12 - row * 0.05, row === 0 ? 0.26 : -0.08, row === 0 ? c[1] : row === 1 ? mix(c[0], c[1], 0.45) : mix(c[0], c[2], 0.35), row === 2 ? c[2] : mix(c[0], c[2], 0.5));
      }
    }
  }

  function paintLake(ctx, W, h, P, m) {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, mix(P.lake[0], P.haze, 0.35)); g.addColorStop(0.4, P.lake[0]); g.addColorStop(1, mix(P.lake[0], P.lake[1], 0.75)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, h);
    const r = K.rng(55);
    for (let i = 0; i < W / 9; i++) { // mountains mirrored as horizontal pulls of the brush
      const y = Math.pow(r(), 1.7) * h * 0.75, x = r() * (W + 200) - 150; ctx.globalAlpha = 0.5 * (1 - y / h); dab(ctx, x, y, 90 + r() * 190, 1 + r() * 2.2, 0, 0, mix(P.r1[0], P.lake[1], 0.4 + r() * 0.4)); }
    for (let i = 0; i < W / 12; i++) { const y = r() * h, x = r() * (W + 200) - 150; ctx.globalAlpha = 0.55; dab(ctx, x, y, 50 + r() * 150, 0.7 + (y / h) * 2, 0, 0, r() < 0.45 ? P.lake[1] : mix(P.lake[0], P.lake[2], 0.6)); }
    // the light on the water, under the sun or moon
    const sx = P.night ? moonX(m) : m.sunX; ctx.globalAlpha = 1;
    for (let i = 0; i < 26; i++) { const f = i / 26, y = 3 + f * h * 0.94, w = (P.night ? 10 : 18) + f * 64 * (0.6 + r() * 0.6); dab(ctx, sx - w + (r() - 0.5) * 22, y, w * 2, 0.8 + f * 1.8, 0, 0, i % 3 === 2 ? P.sun[1] : P.lake[2]); }
  }

  // rolling field with long sweeping strokes and dabs
  function field(ctx, x0, x1, TW, top, h, c, seed, o) {
    ground(ctx, c[0], x0, x1, top, h, 8); ctx.save(); ctx.beginPath(); ctx.moveTo(x0 - 4, h); for (let x = x0 - 4; x <= x1 + 8; x += 8) ctx.lineTo(x, top(x)); ctx.lineTo(x1 + 8, h); ctx.clip();
    scatter(seed, Math.round((TW / 1000) * (o.n || 46)), TW, x0, x1, 420, (x, r) => {
      const d = r(), y = top(mod(x, TW)) + 4 + d * (h - 24), len = 130 + r() * 260, lit = r() < 0.52 - d * 0.2;
      const rust = o.rust && r() < 0.24; ctx.globalAlpha = 0.34 + r() * 0.3; comma(ctx, x, y, rust ? len * 0.6 : len, 7 + r() * 13 + d * 6, (r() - 0.5) * 0.16, (r() - 0.5) * 0.22, rust ? mix(c[0], r() < 0.5 ? '#B4552E' : '#C9772E', 0.5) : lit ? mix(c[0], c[1], 0.75) : mix(c[0], c[2], 0.7));
    });
    ctx.globalAlpha = 1; ctx.restore();
    ctx.globalAlpha = 0.9; scatter(seed + 1, TW / 90, TW, x0, x1, 260, (x, r) => { const y = top(mod(x + 70, TW)); dab(ctx, x, top(mod(x, TW)) + 2, 140 + r() * 60, 1.6 + r() * 1.2, Math.atan2(top(mod(x + 150, TW)) - top(mod(x, TW)), 150), 0, c[1]); }); ctx.globalAlpha = 1;
  }

  // --- the lane tile. y = 0 sits LT px above groundY
  const LT = 40;
  function blossom(ctx, x, y, s, kind, P, ang) {
    const b = P.bloom, v = P.vine;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang || 0);
    if (kind === 0) { // rosette
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; comma(ctx, Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62, s * 0.6, s * 0.62, a + PI, 0.12, b[0], i % 7 > 3 ? mix(b[0], b[2], 0.6) : null); }
      ctx.fillStyle = b[1]; ctx.beginPath(); ctx.arc(0, 0, s * 0.24, 0, TAU); ctx.fill();
    } else if (kind === 1) { // tulip
      for (let i = -2; i <= 2; i++) comma(ctx, i * s * 0.1, 0, s * (1.15 - Math.abs(i) * 0.12), s * 0.42, -PI / 2 + i * 0.42, i * 0.22, i % 2 ? b[1] : b[2], null);
      comma(ctx, -s * 0.05, s * 0.05, s * 0.85, s * 0.3, -PI / 2, 0, b[0]);
    } else if (kind === 2) { // the gourd that gives kurbits its name
      ctx.fillStyle = b[1]; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.62, s * 0.5, 0, 0, TAU); ctx.fill();
      for (let i = -2; i <= 2; i++) dab(ctx, i * s * 0.2, -s * 0.42, s * 0.84, s * 0.045, PI / 2, i * -s * 0.09, mix(b[1], P.soil[0], 0.45)); comma(ctx, -s * 0.28, -s * 0.3, s * 0.45, s * 0.13, 1.9, -0.3, mix(b[1], '#FFF3D8', 0.5));
      for (let i = -1; i <= 1; i++) comma(ctx, 0, -s * 0.46, s * 0.5, s * 0.2, -PI / 2 + i * 0.7, i * 0.4, v[1]);
    } else { // small bell
      for (let i = -1; i <= 1; i++) comma(ctx, 0, 0, s * 0.95, s * 0.44, -PI / 2 + i * 0.5, i * 0.35, b[3], mix(b[3], '#FFFFFF', 0.25));
      for (let i = 0; i < 3; i++) { ctx.fillStyle = b[1]; ctx.beginPath(); ctx.arc((i - 1) * s * 0.36, -s * 1.02, s * 0.09, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
  }
  const DENS = [0.36, 0.83]; // where on the lane tile
  function scrollVine(ctx, x0, x1, TW, yc, A, k, s, P, seed) {
    const L = TW / k, w = (x) => yc + A * Math.sin((x / L) * TAU) + A * 0.22 * Math.sin((x / TW) * TAU * 3 + 1), v = P.vine;
    const line = (col, t, dy) => { ctx.strokeStyle = col; ctx.lineWidth = t; ctx.lineCap = 'round'; ctx.beginPath(); for (let x = x0 - 8; x <= x1 + 8; x += 6) ctx.lineTo(x, w(x) + dy); ctx.stroke(); };
    line(v[2], s * 0.17, s * 0.03); line(v[0], s * 0.1, -s * 0.02);
    for (let i = -1; i <= k * 2; i++) {
      const X = (i * L) / 2 + L / 4, up = mod(i, 2) === 0; // sin is +1 (low on screen) at L/4
      if (X + L < x0 || X - L > x1) continue;
      const dir = up ? -1 : 1, r = K.rng(seed + mod(i, k * 2)), y = yc + (up ? A : -A);
      // a side shoot curls into the hollow of the wave and carries a flower
      const fx = X + L * 0.02, fy = yc - (up ? A : -A) * 0.62 * -1 + dir * A * 1.42;
      const sx = X - L * 0.2, sy = w(sx);
      ctx.strokeStyle = v[0]; ctx.lineWidth = s * 0.1; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(X - L * 0.14, fy + dir * s * 0.1, fx, fy); ctx.stroke();
      for (let q = 0; q < 5; q++) { const lx = X + (q - 2.2) * L * 0.092, ly = w(lx), out = -dir, big = q === 2 ? 1.15 : q === 0 || q === 4 ? 0.72 : 1; comma(ctx, lx, ly + out * s * 0.16, s * (0.92 + r() * 0.2) * big, s * 0.44 * big, out * 0.72, -out * 0.62, q % 2 ? mix(v[0], v[2], 0.5) : v[0], v[1]); }
      comma(ctx, X - L * 0.17, w(X - L * 0.17) + dir * s * 0.2, s * 0.95, s * 0.42, dir * 0.5, dir * 0.6, v[0], v[1]); comma(ctx, X + L * 0.17, w(X + L * 0.17) + dir * s * 0.2, s * 0.95, s * 0.42, PI - dir * 0.5, -dir * 0.6, mix(v[0], v[2], 0.5), v[1]);
      if (s < 40 && DENS.some((d) => Math.abs(mod(fx, TW) - d * TW) < 92)) continue;
      blossom(ctx, fx, fy, s * (0.54 + r() * 0.24), [0, 2, 1, 3, 0, 1, 2, 0, 3, 1, 0, 2, 3, 1, 2, 3][mod(i, k * 2) % 16], P, (up ? 0 : PI) + (r() - 0.5) * 0.4);
    }
  }
  // someone lives down here: a hedgehog and a badger in their dens, asleep except at midsummer
  function den(ctx, x, y, P, kind) {
    const s = P.soil, v = P.vine, r = K.rng(70 + kind), q = (c) => mix(c, P.night ? '#4F75A3' : s[0], P.night ? 0.42 : 0.16), awake = P === PAL[0];
    blob(ctx, mix(s[0], v[0], 0.38), x, y, 66, 36, r, 0.05, 12); blob(ctx, s[3], x, y + 1, 60, 31, r, 0.05, 12);
    for (let i = 0; i < 17; i++) comma(ctx, x - 50 + i * 6.2, y + 21 + Math.sin(i * 1.7) * 2.5, 15 + r() * 7, 5, (i % 2 ? 0 : PI) + (r() - 0.5) * 0.7, 0.3, mix(v[i % 3], s[0], 0.2));
    if (kind === 0) {
      comma(ctx, x + 11, y + 9, 21, 17, 0.22, 0.05, q('#C99F74')); ctx.fillStyle = q('#2A2020'); ctx.beginPath(); ctx.arc(x + 32, y + 14, 2.1, 0, TAU); ctx.fill();
      for (let k = 0; k < 3; k++) for (let i = 0; i < 15 - k * 2; i++) { const a = PI * (0.96 + (i / (14 - k * 2)) * 0.98); comma(ctx, x - 6 + Math.cos(a) * (14 - k * 5), y + 14 + Math.sin(a) * (12 - k * 4), 15 - k * 2, 5.5, a + 0.12, 0.15, q(['#4E372D', '#745342', '#9A7352'][(i + k) % 3]), k === 0 && i % 2 ? q('#D3B081') : null); }
      if (awake) { ctx.fillStyle = q('#1E1716'); ctx.beginPath(); ctx.arc(x + 20, y + 9, 1.8, 0, TAU); ctx.fill(); } else dab(ctx, x + 17, y + 9.5, 6, 0.8, 0.1, 1.6, q('#4E372D'));
    } else {
      comma(ctx, x - 28, y + 8, 62, 30, -0.04, 0.12, q('#6E6A6A'), q('#9B958E')); comma(ctx, x - 36, y + 12, 22, 9, 2.7, -0.4, q('#8A857F'));
      comma(ctx, x + 14, y + 8, 28, 20, 0.28, 0.05, q('#EFE6D6')); comma(ctx, x + 14, y + 2.5, 25, 6, 0.34, 0.1, q('#2A2628')); comma(ctx, x + 13, y + 12.5, 24, 5.5, 0.18, -0.05, q('#2A2628')); comma(ctx, x + 9, y - 2, 7, 6, 2.4, 0.2, q('#2A2628'), q('#EFE6D6'));
      ctx.fillStyle = q('#1E1716'); ctx.beginPath(); ctx.arc(x + 42, y + 16, 2.2, 0, TAU); ctx.fill(); if (awake) { ctx.fillStyle = q('#F6EFE0'); ctx.beginPath(); ctx.arc(x + 24, y + 6.6, 1.4, 0, TAU); ctx.fill(); }
    }
  }
  function paintLane(TW, m) {
    const H = m.deep + LT, far = wave(21, TW, [[9, 1.6], [17, 1.2], [31, 0.8]]), near = wave(22, TW, [[7, 2], [19, 1.6], [37, 1]]);
    const topY = (x) => LT - 15 + far(mod(x, TW)), lipY = (x) => LT + 27 + near(mod(x, TW));
    const strata = [[62, 5, 1], [150, 9, 2], [300, 12, 3]].map(([d, a, c], i) => ({ y: LT + d, w: wave(31 + i, TW, [[3, a], [7, a * 0.6], [13, a * 0.35]]), c }));
    return (ctx, x0, x1, P) => {
      const s = P.soil, L = P.lane, T = P.turf, si = PAL.indexOf(P);
      // earth
      ctx.fillStyle = s[0]; ctx.fillRect(x0 - 2, LT + 20, x1 - x0 + 4, H);
      for (const b of strata) if (b.y < H + 10) { const top = (x) => b.y + b.w(mod(x, TW)); ground(ctx, s[b.c], x0, x1, top, H + 4, 10); ctx.globalAlpha = 0.5; for (let x = Math.floor(x0 / 24) * 24; x < x1 + 24; x += 24) blob(ctx, P.vine[0], x + 6, top(x + 6) - 7, 2, 1.8, K.rng(1 + mod(x, TW)), 0.1, 7); ctx.globalAlpha = 1; }
      scatter(41, (TW * H) / 9000, TW, x0, x1, 180, (x, r) => { const y = LT + 40 + r() * (H - LT); ctx.globalAlpha = 0.16 + r() * 0.16; dab(ctx, x, y, 50 + r() * 110, 2 + r() * 4, (r() - 0.5) * 0.12, (r() - 0.5) * 8, r() < 0.5 ? P.vine[2] : s[3]); }); ctx.globalAlpha = 1;
      // stones resting in the earth
      scatter(43, (TW * (H - LT)) / 21000, TW, x0, x1, 40, (x, r) => { const y = LT + 66 + r() * (H - LT - 50), R = 5 + r() * 9; blob(ctx, mix(s[3], P.lane[2], 0.32), x, y, R * 1.3, R, r, 0.12, 8); comma(ctx, x - R * 0.7, y - R * 0.3, R * 1.4, R * 0.42, -0.25, 0.3, mix(s[1], P.lane[0], 0.45)); });
      // the painted roots
      const k1 = Math.round(TW / 300); scrollVine(ctx, x0, x1, TW, LT + 98, 16, k1, 30, P, 900);
      wrapEach(DENS.map((d, k) => ({ x: TW * d, k })), TW, x0, x1, 80, (it, X) => den(ctx, X, LT + 97, P, it.k));
      if (m.deep > 260) { const k2 = Math.round(TW / 560), room = m.deep - 170; scrollVine(ctx, x0, x1, TW, LT + 160 + room * 0.5, Math.min(62, room * 0.2), k2, Math.min(74, room * 0.26), P, 960); }
      // the track
      ground(ctx, L[0], x0, x1, topY, LT + 34, 6);
      ctx.save(); ctx.beginPath(); ctx.moveTo(x0 - 4, LT + 34); for (let x = x0 - 4; x < x1 + 8; x += 6) ctx.lineTo(x, topY(x)); ctx.lineTo(x1 + 8, LT + 34); ctx.clip();
      scatter(51, TW / 7, TW, x0, x1, 120, (x, r) => { const d = r(), y = LT - 13 + d * 45, lit = r() < 0.55; ctx.globalAlpha = 0.4 + r() * 0.35; comma(ctx, x, y, 22 + r() * 60, 3 + r() * 5, (r() - 0.5) * 0.14 + (r() < 0.5 ? PI : 0), (r() - 0.5) * 0.2, lit ? mix(L[0], L[1], 0.8) : mix(L[0], L[2], 0.42)); });
      const rut = wave(29, TW, [[11, 1.3], [23, 0.9]]); // two wheel ruts with a worn grassy middle
      for (const [ry, rh] of [[LT - 6, 2.6], [LT + 14, 4]]) { ctx.globalAlpha = 0.62; ctx.fillStyle = mix(L[0], L[2], 0.85); ctx.beginPath(); for (let x = x0 - 8; x <= x1 + 8; x += 8) ctx.lineTo(x, ry + rut(mod(x, TW))); for (let x = x1 + 8; x >= x0 - 8; x -= 8) ctx.lineTo(x, ry + rh + rut(mod(x + 31, TW)) * 1.5); ctx.fill(); ctx.globalAlpha = 0.8; scatter(54 + rh, TW / 70, TW, x0, x1, 90, (x, r) => dab(ctx, x, ry + rh + 1 + rut(mod(x, TW)), 26 + r() * 46, 0.9, 0, 0, L[1])); }
      ctx.globalAlpha = 0.85; scatter(56, TW / 30, TW, x0, x1, 30, (x, r) => { const y = LT + 5 + (r() - 0.5) * 5; if (P.snow) dab(ctx, x, y, 20 + r() * 26, 1.8, 0, 0, L[1]); else { dab(ctx, x - 9, y, 22 + r() * 14, 1.5, 0, 0, mix(T[0], L[0], 0.35)); tuft(ctx, x, y, 4 + r() * 5, 4, 1.4, [mix(T[0], L[0], 0.3), mix(T[1], L[0], 0.25)], r); } }); ctx.globalAlpha = 1;
      scatter(53, TW / 46, TW, x0, x1, 12, (x, r) => { const y = LT - 8 + r() * 34, R = 1.4 + r() * 2.4; blob(ctx, L[2], x, y, R * 1.5, R, r, 0.15, 7); blob(ctx, L[1], x - R * 0.3, y - R * 0.35, R * 0.8, R * 0.45, r, 0.1, 6); });
      ctx.restore();
      // far verge
      scatter(61, TW / 13, TW, x0, x1, 30, (x, r) => { const y = topY(x) + 3, h = 6 + r() * 13; if (P.snow) { blob(ctx, r() < 0.5 ? T[0] : T[1], x, y, 14 + r() * 18, 3 + r() * 4, r, 0.1, 8); if (r() < 0.2) tuft(ctx, x, y - 2, h + 6, 3, 0.8, [P.twig, P.leaf[0]], r); } else tuft(ctx, x, y, h, 4, 1.1, [T[0], T[1], T[2], P.bank[0]], r); });
      // near lip: turf hanging over the cut
      const lip = (dy) => (x) => lipY(x) + dy; ground(ctx, T[2], x0, x1, lip(1), LT + 41, 6); ground(ctx, T[0], x0, x1, lip(0), LT + 36, 6);
      if (P.snow) { // soft cushions and a few icicles
        scatter(63, TW / 40, TW, x0, x1, 60, (x, r) => { const y = lipY(x) + 5; blob(ctx, T[2], x + 2, y + 5 + r() * 3, 24 + r() * 20, 7 + r() * 4, r, 0.06, 10); if (r() < 0.45) for (let k = 0; k < 3; k++) dab(ctx, x - 8 + k * 7, y + 9, 9 + r() * 13, 1.7, PI / 2, 0, '#C5DCEA'); });
        scatter(63, TW / 40, TW, x0, x1, 60, (x, r) => { const y = lipY(x) + 5; r(); blob(ctx, T[0], x, y + 1, 24 + r() * 20, 7 + r() * 4, r, 0.06, 10); dab(ctx, x - 20, y - 2, 36, 1.7, 0, -2, T[1]); });
      } else {
        scatter(63, TW / 9, TW, x0, x1, 30, (x, r) => { const y = lipY(x) + 5 + r() * 4, dn = r() < 0.72; comma(ctx, x, y, dn ? 10 + r() * 11 : 8 + r() * 8, 5.5 + r() * 3, dn ? PI / 2 + (r() - 0.5) * 0.9 : -PI / 2 + (r() - 0.5), (r() - 0.5) * 0.7, dn ? (r() < 0.5 ? T[2] : T[0]) : T[r() < 0.5 ? 1 : 0], dn && r() < 0.4 ? T[1] : null); });
        ctx.globalAlpha = 0.9; scatter(65, TW / 60, TW, x0, x1, 120, (x, r) => dab(ctx, x, lipY(x) + 1.5, 50 + r() * 50, 1.3 + r(), 0, 0, T[1])); ctx.globalAlpha = 1;
      }
      if (si === 1) scatter(67, TW / 34, TW, x0, x1, 12, (x, r) => comma(ctx, x, LT - 10 + r() * 40, 7 + r() * 4, 4, r() * TAU, 0.5, ['#C4632D', '#DE9B35', '#B5452C'][(r() * 3) | 0]));
    };
  }

  function buildSteps(si) {
    const m = V, P = PAL[si], set = { si, P, art: {}, steps: [], i: 0, ready: false }, S = m.S, T = m.T, d = m.res;
    const one = (fn) => set.steps.push(fn);
    one(() => { const l = mk(m.W, m.hor + 8, Math.min(1, d)); paintSky(l.ctx, l.w, l.h, P, m); set.art.sky = l; });
    sprite(set, 'sun', 2.4, 2.4, 1.2, 1.2, P.night ? 24 * S : m.R, d, (c) => { c.scale(1 / 100, 1 / 100); paintSun(c, P, 100); });
    for (let i = 0; i < 4; i++) sprite(set, 'cloud' + i, 460, 140, 0, 0, 0.9 * Math.min(S, 1.2), m.soft, (c) => paintCloud(c, P, i));
    const mt = (n, hills, seed, f, trees, top) => strip(set, n, 2200, 2, m.hor - top * S, (top + 3) * S, f, trees ? Math.min(d, 1.6) : m.soft, mountains(hills, n, seed, S, top * S, trees, n === 'r1' ? 0 : si === 2 ? 2 : si === 3 && n === 'r3' ? 1 : 0));
    mt('r3', HILLS3, 11, F.r3, false, 140); mt('r2', HILLS2, 12, F.r2, false, 100); mt('r1', HILLS1, 13, F.r1, true, 62);
    one(() => { const l = mk(m.W, 96 * S, Math.min(d, 1.5)); paintLake(l.ctx, l.w, l.h, P, m); set.art.lake = l; });
    strip(set, 'isl', 2200, 2, m.hor - 40 * S + 4 * S, 90 * S, F.isl, Math.min(d, 1.6), (ctx, x0, x1) => { islands(ctx, x0, x1, P, S); wrapEach([{ x: 1312 }, { x: 560 }], 2200, x0, x1, 80, (it, X) => churchBoat(ctx, X, 62 * S, S, P)); });
    sprite(set, 'mist', 900, 70, 0, 0, S, 0.75, (c) => paintMist(c, P));
    if (P.night) STREAK.forEach((c, i) => sprite(set, 'streak' + i, 40, 262, 20, 244, S, Math.min(1, d), (x) => { x.translate(-20, -244); paintStreak(x, c); }));
    // village hill
    const crest = m.crest; const hh = Math.ceil(m.meadY + 30 - m.villY + 34 * S); strip(set, 'hill', 2400, 3, m.villY - 34 * S, hh, F.village, m.soft, (ctx, x0, x1) => { hill(ctx, x0, x1, P, (x) => 34 * S + crest(mod(x, 2400)), hh, S); haze(ctx, x0, x1, hh, P, 0.3); });
    for (const k in BUILD) { const b = BUILD[k]; sprite(set, k, b.w, b.h + 10, b.ox, b.h, S * 0.92, d, (c) => { b.draw(c, P, K.rng(501 + k.length * 7 + k.charCodeAt(0))); tint(c, b.w, b.h, P, 0.16); }); }
    GROVE.forEach((g, i) => sprite(set, 'g' + i, g.w, g.h, 0, 0, T * 0.94, d, (c) => { g.draw(c, P, K.rng(810 + i)); hazeBox(c, g.w, g.h, P, 0.3); }));
    strip(set, 'meadow', 2400, 3, m.meadY - 26, 26 + m.G - m.meadY + 8, F.meadow, m.soft, (ctx, x0, x1) => meadow(ctx, x0, x1, P, m));
    NEARB.forEach((b, i) => sprite(set, 'b' + i, 400, 520, 200, 512, b[0] * T * 0.98, d, (c) => { birch(c, 0, 0, 442, P, K.rng(640 + b[1] * 3)); }));
    sprite(set, 'b4', 240, 290, 120, 282, T, d, (c) => roundTree(c, 0, 0, 262, P, K.rng(92), true, true) || tint(c, 240, 282, P, P.night ? 0.32 : 0.14));
    sprite(set, 'b5', 230, 340, 115, 332, T, d, (c) => { spruce(c, 44, 0, 214, P, K.rng(94)); spruce(c, -18, 2, 316, P, K.rng(93)); tint(c, 230, 332, P, 0.2); });
    strip(set, 'bank', 2400, 3, m.bankY - 52, 52 + 50, F.bank, Math.min(d, 1.6), (ctx, x0, x1) => bank(ctx, x0, x1, P, m));
    const LW = m.W > 1000 ? 2400 : 1680, n = m.W > 1000 ? 4 : 2; strip(set, 'lane', LW, n, m.G - LT, m.deep + LT, 1, d, paintLane(LW, m));
    sprite(set, 'reed', 150, 44, 75, 40, 1, d, (c) => { const r = K.rng(77), b = P.bank; if (P.snow) { blob(c, b[2], 0, 3, 72, 8, r, 0.06, 12); blob(c, b[0], -14, 0, 54, 8, r, 0.08, 10); blob(c, b[1], 26, -1, 40, 6, r, 0.08, 10); for (let i = 0; i < 4; i++) tuft(c, -40 + i * 26, 0, 24, 3, 0.7, [mix(P.twig, b[0], 0.3)], r); } else { for (let i = 0; i < 19; i++) tuft(c, -66 + i * 7.2, 3, 12 + r() * 15, 4, 0.8, [b[2], P.turf[0], b[1]], r); blob(c, b[0], 0, 0, 70, 4.4, r, 0.22, 14); for (let i = 0; i < 12; i++) comma(c, -58 + i * 10.5 + r() * 5, 1, 7 + r() * 5, 4, PI / 2 + (r() - 0.5) * 0.8, 0.2, b[i % 2 ? 0 : 2]); } });
    sprite(set, 'capL', 124, 160, 78, 50, 1, d, (c) => capSprite(c, P, true)); sprite(set, 'capR', 124, 160, 46, 50, 1, d, (c) => capSprite(c, P, false));
    for (let i = 0; i < 4; i++) sprite(set, 'f' + i, 300, 170, 150, 166, m.frontS, d, (c) => front(c, P, i, K.rng(720 + i)));
    return set;
  }
  function haze(ctx, x0, x1, h, P, a) { const g = ctx.createLinearGradient(0, 0, 0, h); const q = (v) => P.haze + Math.round(v * 255).toString(16).padStart(2, '0'); g.addColorStop(0, q(a * 0.3)); g.addColorStop(1, q(a)); ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = g; ctx.fillRect(x0 - 2, 0, x1 - x0 + 4, h); ctx.restore(); }
  function hazeBox(ctx, w, h, P, a) { haze(ctx, 0, w, h, P, a); }
  function tint(ctx, w, h, P, a) { ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = a; ctx.fillStyle = P.haze; ctx.fillRect(-w, -h, w * 2.2, h + 12); ctx.restore(); }

  // the village slope: strips of field, a cart road winding up from the lake, hedges
  function hill(ctx, x0, x1, P, top, h, S) {
    const TW = 2400, si = PAL.indexOf(P), c = P.hill;
    field(ctx, x0, x1, TW, top, h, c, 71, { n: 40 });
    ctx.save(); ctx.beginPath(); ctx.moveTo(x0 - 4, h); for (let x = x0 - 4; x <= x1 + 8; x += 8) ctx.lineTo(x, top(x)); ctx.lineTo(x1 + 8, h); ctx.clip();
    const crop = [['#D9C36A', '#C9B258'], ['#B98B48', '#A87A40'], [c[1], c[2]], ['#C9D58E', '#8FA672']][si];
    wrapEach([{ x: 250, w: 230, k: 0 }, { x: 700, w: 180, k: 1 }, { x: 1180, w: 260, k: 0 }, { x: 1690, w: 200, k: 1 }, { x: 2140, w: 210, k: 0 }], TW, x0, x1, 300, (it, X) => { // tilled strips seen at a slant
      for (let k = 0; k < 7; k++) { const a = (k / 7 - 0.5) * it.w, y = top(mod(X + a, TW)) + 7 * S; ctx.fillStyle = mix(crop[(k + it.k) % 2], c[0], 0.42); ctx.beginPath(); ctx.moveTo(X + a, y); ctx.lineTo(X + a + it.w / 7 + 0.5, y + 1); ctx.quadraticCurveTo(X + a * 1.5 + it.w / 6, y + 16 * S, X + a * 2.1 + it.w / 3.6 - 20, y + 46 * S); ctx.lineTo(X + a * 2.1 - 20, y + 46 * S); ctx.quadraticCurveTo(X + a * 1.5, y + 16 * S, X + a, y); ctx.fill(); }
    });
    wrapEach([{ x: 20, d: 1 }, { x: 545, d: -1 }, { x: 1465, d: 1 }, { x: 1950, d: -1 }], TW, x0, x1, 240, (it, X) => { // road
      const y = top(mod(X, TW)) + 2, d = it.d, q = 1.25 * S; ctx.fillStyle = mix(P.lane[0], c[1], 0.3); ctx.beginPath(); ctx.moveTo(X - 3, y); ctx.bezierCurveTo(X + 60 * d * q, y + 10 * q, X - 70 * d * q, y + 22 * q, X + 10 * d * q, y + 38 * q); ctx.bezierCurveTo(X + 60 * d * q, y + 50 * q, X + 70 * d * q, y + 60 * q, X + 20 * d * q, y + 90 * q); ctx.lineTo(X + (20 * d + 40) * q, y + 90 * q); ctx.bezierCurveTo(X + (70 * d + 34) * q, y + 60 * q, X + (60 * d + 22) * q, y + 48 * q, X + (10 * d + 14) * q, y + 36 * q); ctx.bezierCurveTo(X + (-70 * d + 9) * q, y + 22 * q, X + (60 * d + 6) * q, y + 10 * q, X + 3, y); ctx.fill();
    });
    ctx.restore();
    scatter(75, 60, TW, x0, x1, 30, (x, r) => { const y = top(mod(x, TW)) + 6 * S + r() * r() * 46 * S, R = (3.5 + r() * 5) * S; bush(ctx, x, y, R, P, r, 0.25); });
  }
  function bush(ctx, x, y, R, P, r, soft) {
    const si = PAL.indexOf(P), c = si === 1 ? [['#C9853C', '#E3AE55', '#9A5E30'], ['#B5552F', '#D9824A', '#8A3E28']][r() < 0.6 ? 0 : 1] : si === 2 ? [P.snow[0], P.snow[1], P.snow[2]] : [mix(P.leaf[0], P.spruce[0], 0.4), P.leaf[0], P.spruce[0]], q = (k) => mix(c[k], P.meadow[0], soft);
    dab(ctx, x - R * 1.7, y + 0.5, R * 3.6, R * 0.22, 0, 0, P.hill[2]);
    for (let k = 0; k < 9; k++) { const a = PI + ((k + 0.5) / 9) * PI, up = -Math.sin(a); comma(ctx, x + Math.cos(a) * R * 1.35, y + Math.sin(a) * R * 0.85, R * 0.95, R * 0.72, a + PI, 0.2, q(Math.cos(a) < 0.1 ? (up > 0.6 ? 1 : 0) : 2)); }
    for (let k = 0; k < 4; k++) comma(ctx, x + (k - 1.7) * R * 0.55, y - R * 0.28, R * 0.7, R * 0.5, PI / 2 + 0.3, 0.2, q(k < 2 ? 1 : 0));
  }
  // small wooded islands out on the lake
  function islands(ctx, x0, x1, P, S) {
    const base = 40 * S; wrapEach([{ x: 240, w: 120, y: 14 }, { x: 330, w: 60, y: 22 }, { x: 860, w: 90, y: 8 }, { x: 1455, w: 150, y: 20 }, { x: 1530, w: 64, y: 11 }, { x: 1890, w: 100, y: 16 }], 2200, x0, x1, 170 * S, (it, X) => {
      const r = K.rng(it.x), y = base + it.y * S, w = it.w * S * 0.62, c = P.far;
      for (let i = 0; i < 6; i++) { ctx.globalAlpha = 0.45 - i * 0.06; dab(ctx, X - w * (0.95 - i * 0.12) + (r() - 0.5) * 10, y + (3 + i * 2.7) * S, w * 2 * (0.9 - i * 0.12), 1.3 * S, 0, 0, mix(c[0], P.lake[1], 0.35)); } ctx.globalAlpha = 1;
      dab(ctx, X - w * 1.08, y + 1, w * 2.16, 3.4 * S, 0, 0, mix(P.lane[0], c[0], 0.45)); dab(ctx, X - w, y - 0.6 * S, w * 2, 5 * S, 0, -2 * S, mix(c[0], c[1], 0.4));
      for (let i = 0, n = Math.round(w / (4.6 * S)); i < n; i++) { const u = (i + 0.5) / n * 2 - 1, th = (9 + r() * 13) * S * (1 - u * u * 0.6), tx = X + u * w * 0.8, ty = y - 1 * S, leafy = r() < 0.4; if (leafy) { const lc = PAL.indexOf(P) === 1 ? mix(P.leaf[0], P.haze, 0.3) : c[1]; blob(ctx, lc, tx, ty - th * 0.4, th * 0.33, th * 0.42, r, 0.1, 8); } else { ctx.fillStyle = mix(c[0], c[1], r() * 0.25); ctx.beginPath(); ctx.moveTo(tx - th * 0.2, ty); ctx.quadraticCurveTo(tx - th * 0.04, ty - th * 0.5, tx, ty - th); ctx.quadraticCurveTo(tx + th * 0.04, ty - th * 0.5, tx + th * 0.21, ty); ctx.fill(); if (P.snow) dab(ctx, tx - 0.6, ty - th * 0.95, th * 0.7, th * 0.07, PI / 2 + 0.17, 0, P.snow[0]); } }
    });
  }
  function churchBoat(ctx, x, y, S, P) { // the long rowing boats that cross Siljan at midsummer
    if (P.night) return; ctx.save(); ctx.translate(x, y); ctx.scale(S, S); const d = mix(P.shingle[2], P.haze, 0.12);
    for (let i = 0; i < 4; i++) { ctx.globalAlpha = 0.4 - i * 0.08; dab(ctx, -34 + i * 5, 2 + i * 2.4, 74 - i * 9, 1, 0, 0, d); } ctx.globalAlpha = 1;
    for (let i = 0; i < 7; i++) { const px = -23 + i * 7.4; dab(ctx, px + 1, -4, 12, 0.5, 2.45, 0, mix(d, P.lane[0], 0.4)); dab(ctx, px, -3, 7.5, 1.7, -PI / 2 - 0.2, 0, i % 3 === 1 ? P.house[0] : P.house[2]); ctx.fillStyle = d; ctx.beginPath(); ctx.arc(px - 1.7, -11, 1.5, 0, TAU); ctx.fill(); }
    ctx.fillStyle = d; ctx.beginPath(); ctx.moveTo(-42, -14); ctx.quadraticCurveTo(-34, -4, -24, -4.4); ctx.lineTo(28, -4.4); ctx.quadraticCurveTo(38, -4, 46, -15); ctx.quadraticCurveTo(40, 1, 26, 1.6); ctx.lineTo(-22, 1.6); ctx.quadraticCurveTo(-36, 1, -42, -14); ctx.fill(); dab(ctx, -30, -2.8, 62, 0.6, 0, 0, P.house[0]); ctx.restore();
  }
  // cranes: away in autumn, home again in spring
  function cranes(ctx, m, P, t) {
    const S = m.S, dir = P === PAL[1] ? -1 : 1, x0 = mod(m.W * (dir < 0 ? 0.86 : 0.6) + dir * t * 7, m.W + 420) - 210, y0 = m.hor - 196 * S + Math.sin(t * 0.1) * 10;
    ctx.fillStyle = mix(P.r1[2], P.haze, 0.18); ctx.beginPath();
    for (let i = 0; i < 9; i++) { const k = i - 3, x = x0 - dir * Math.abs(k) * 21 * S + (i % 3) * 3, y = y0 + (k < 0 ? k * 9 : k * 6) * S, f = Math.sin(t * 2.6 + i * 0.9) * 0.45, l = 11 * S; lens(ctx, x, y, l, 1 * S, -0.35 - f, 2 * S); lens(ctx, x, y, l, 1 * S, PI + 0.35 + f, -2 * S); lens(ctx, x - dir * 5 * S, y + 0.6, 12 * S, 0.7 * S, dir > 0 ? 0 : PI, 0); }
    ctx.fill();
  }
  function paintMist(ctx, P) { // 900 x 70, long flat pulls of thinned paint
    const r = K.rng(404); for (let i = 0; i < 26; i++) { const f = r(), w = 300 + r() * 420; ctx.globalAlpha = 0.13 + r() * 0.13; dab(ctx, r() * (900 - w), 14 + f * 42, w, 5 + r() * 9, 0, (r() - 0.5) * 6, r() < 0.3 ? mix(P.haze, '#FFFFFF', 0.35) : P.haze); } ctx.globalAlpha = 1;
  }
  const STREAK = ['#86EBBB', '#5FCFC6', '#8E8BDC'];
  function paintStreak(ctx, col) { // 40 x 260, one upright pull of the brush: dense at the foot, thinning upward
    const g = ctx.createLinearGradient(0, 0, 0, 260); g.addColorStop(0, col + '00'); g.addColorStop(0.55, col + '3A'); g.addColorStop(0.9, col + 'A8'); g.addColorStop(1, col + 'E0'); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(4, 244); ctx.bezierCurveTo(8, 170, 14, 90, 22, 0); ctx.bezierCurveTo(28, 90, 34, 170, 36, 238); ctx.quadraticCurveTo(24, 262, 4, 244); ctx.fill();
    ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.moveTo(12, 247); ctx.quadraticCurveTo(16, 130, 23, 30); ctx.quadraticCurveTo(22, 150, 19, 249); ctx.fill(); ctx.globalAlpha = 1;
  }

  function meadow(ctx, x0, x1, P, m) {
    const si = PAL.indexOf(P), TW = 2400, h = 26 + m.G - m.meadY + 8, w = m.meadW, top = (x) => 26 + w(mod(x, TW));
    // bushes on the rim soften the line
    scatter(83, 22, TW, x0, x1, 60, (x, r) => { const n = 1 + (r() * 3) | 0; for (let k = 0; k < n; k++) bush(ctx, x + (k - 1) * 20 + r() * 8, top(x) + 5, 7 + r() * 8, P, r, 0.35); });
    field(ctx, x0, x1, TW, top, h, P.meadow, 81, { n: 62, rust: si === 1 });
    scatter(85, 190, TW, x0, x1, 20, (x, r) => { const d = r(), y = top(x) + 10 + d * (h - 50), q = 4 + d * 6; ctx.globalAlpha = 0.75; if (P.snow) dab(ctx, x, y, 18 + d * 26, 1 + d, 0.02, 0, r() < 0.5 ? P.meadow[1] : P.meadow[2]); else tuft(ctx, x, y, q + 4, 3, 1, [P.meadow[2], P.meadow[1]], r); });
    if (!P.snow) scatter(87, si === 1 ? 24 : si === 3 ? 80 : 46, TW, x0, x1, 70, (x, r) => { const y0 = top(x) + 16 + r() * (h - 70), c = mix(P.flowers[(r() * (si === 3 ? 3 : 4)) | 0], P.meadow[0], 0.42); for (let k = 0; k < 14; k++) { const px = x + (r() - 0.5) * 100, py = y0 + (r() - 0.5) * 16; comma(ctx, px, py, 3 + r() * 3, 2.6, -PI / 2 + (r() - 0.5), 0.2, c); } });
    ctx.globalAlpha = 1; haze(ctx, x0, x1, h, P, 0.1);
  }
  function bank(ctx, x0, x1, P, m) {
    const si = PAL.indexOf(P), TW = 2400, w = m.bankW, top = (x) => 52 + w(mod(x, TW)), c = P.bank;
    scatter(95, 150, TW, x0, x1, 40, (x, r) => { if (P.snow) { if (r() < 0.25) tuft(ctx, x, top(x) + 4, 16 + r() * 14, 4, 0.8, [mix(P.twig, c[0], 0.35)], r); } else tuft(ctx, x, top(x) + 6, 12 + r() * 17, 6, 1, [c[0], c[1], c[2]], r); });
    const soft = (q) => mix(q, P.haze, 0.2);
    scatter(97, 34, TW, x0, x1, 80, (x, r) => { // clumps of the season's flower, softened toward the bank colour
      const n = 2 + (r() * 4) | 0;
      for (let k = 0; k < n; k++) {
        const px = x + (k - n / 2) * 13 + (r() - 0.5) * 8, py = top(px) + 9 + r() * 6;
        if (si === 0) { const q = P.flowers[(r() * 3) | 0]; lupin(ctx, px, py, 34 + r() * 16, P, r, soft(q), soft(mix(q, '#FFF0DC', 0.45))); }
        else if (si === 1) { tuft(ctx, px, py, 22 + r() * 16, 3, 0.7, [soft('#B87A3A'), c[1]], r); if (k % 2) for (let j = 0; j < 5; j++) comma(ctx, px, py - 4 - j * 4, 9 - j, 3.6, j % 2 ? -0.5 : PI + 0.5, j % 2 ? -0.3 : 0.3, soft('#A8492E')); }
        else if (si === 3) anemone(ctx, px, py - 2 - r() * 8, 5 + r() * 2.5, soft(P.flowers[0]), soft(P.flowers[1]), r);
        else blob(ctx, r() < 0.6 ? c[1] : c[0], px, py - 6, 22 + r() * 16, 9 + r() * 5, r, 0.08, 9);
      }
    });
    field(ctx, x0, x1, TW, (x) => top(x) + 8, 102, c, 93, { n: 60, rust: si === 1 });
  }

  // plants close to the eye, rising from the bottom edge
  function front(ctx, P, i, r) {
    const si = PAL.indexOf(P), T = P.turf, dk = (c, f) => mix(c, P.soil[3], f === undefined ? 0.28 : f);
    const blades = (n, h, w) => { for (let k = 0; k < n; k++) { const o = (k / (n - 1) - 0.5) * 2; dab(ctx, o * w, 4, h * (0.55 + r() * 0.45) * (1 - Math.abs(o) * 0.35), 2.4 + r() * 2.2, -PI / 2 + o * 0.5, o * 14, dk([T[0], T[2], T[1]][k % 3], 0.3)); } };
    if (si === 2) { // last summer's umbels, frosted, standing in a drift
      for (let k = 0; k < (i % 2 ? 4 : 2); k++) {
        const x = -52 + k * (i % 2 ? 32 : 78) + r() * 10, h = 84 + r() * 54, a = -PI / 2 + (r() - 0.5) * 0.24, tx = x + Math.cos(a) * h, ty = Math.sin(a) * h, c = dk(P.twig, 0.25); dab(ctx, x, 0, h, 1.7, a, 3, c);
        for (let j = 0; j < 7; j++) { const b = a + (j - 3) * 0.33, q = 19 - Math.abs(j - 3) * 1.4; dab(ctx, tx, ty, q, 0.8, b, 0, c); for (let g = -1; g <= 1; g++) dab(ctx, tx + Math.cos(b) * q * 0.8, ty + Math.sin(b) * q * 0.8, 6, 0.6, b + g * 0.6, 0, c); comma(ctx, tx + Math.cos(b) * q - 3, ty + Math.sin(b) * q - 1, 8, 4.4, 0.1, -0.3, P.snow[0], P.snow[1]); }
      }
      blob(ctx, P.snow[2], 6, 12, 118, 34, r, 0.05, 12); blob(ctx, P.snow[0], -6, 16, 112, 34, r, 0.05, 12); comma(ctx, -80, -6, 120, 9, -0.1, 0.2, P.snow[1]); return;
    }
    if (si === 0) { // lupins and fern
      if (i % 2) { for (let k = 0; k < 7; k++) { const a = -PI / 2 + (k - 3) * 0.32, L = 128 - Math.abs(k - 3) * 14; for (let j = 0; j < 9; j++) { const f = 0.16 + j * 0.092, x = Math.cos(a) * L * f, y = Math.sin(a) * L * f + f * f * 14, q = L * 0.2 * (1.05 - f); comma(ctx, x, y, q, q * 0.42, a + 0.95, 0.3, dk(T[2], 0.25)); comma(ctx, x, y, q, q * 0.42, a - 0.95, -0.3, dk(T[0], 0.22)); } } }
      else { blades(13, 92, 74); [[-52, 104, 0], [-14, 138, 2], [22, 116, 1], [58, 90, 0]].forEach(([x, h, c]) => { const q = dk(P.flowers[c], 0.1); lupin(ctx, x, 6, h, P, r, q, mix(q, '#FFF0DC', 0.4)); }); }
      return;
    }
    if (si === 1) { blades(15, 104, 80); if (i % 2) for (let k = 0; k < 5; k++) { const x = -56 + k * 28, h = 66 + r() * 42; dab(ctx, x, 4, h, 1.6, -PI / 2, 4, dk('#7A3F2A', 0.2)); for (let j = 0; j < 7; j++) comma(ctx, x, -h * (0.3 + j * 0.095), 20 - j * 1.8, 8 - j * 0.5, j % 2 ? -0.5 : PI + 0.5, j % 2 ? -0.35 : 0.35, dk(['#B5452C', '#C9772E'][k % 2], 0.1)); }
      else for (let k = 0; k < 9; k++) { const x = -60 + k * 15, y = -26 - r() * 40; for (let j = 0; j < 3; j++) blob(ctx, dk('#B8281C', 0.05), x + (j - 1) * 6, y + (j % 2) * 5, 4, 4, r, 0.04, 8); } return; }
    blades(13, 66, 74); // spring: blue anemones
    for (let k = 0; k < 6; k++) { const x = -66 + k * 26 + r() * 8, h = 40 + r() * 34; dab(ctx, x, 4, h + 4, 1.5, -PI / 2, 4, dk('#7A5C6E', 0.1)); anemone(ctx, x, -h, 15, dk(P.flowers[0], 0.05), dk(P.flowers[1], 0.02), r); }
    for (let k = 0; k < 5; k++) comma(ctx, -60 + k * 30, 2, 34, 20, -PI / 2 + (k - 2) * 0.3, 0.3, dk(T[2], 0.2), dk(T[0], 0.2));
  }

  // ------------------------------------------------------------------ building and freeing
  function runSteps(set, ms, ctx) {
    const t0 = performance.now();
    while (set.i < set.steps.length) {
      set.steps[set.i++]();
      if (ctx && fresh) ctx.drawImage(fresh.canvas, 0, 0, 1, 1, 0, 0, 1, 1); // the sky is painted over this pixel right after
      if (performance.now() - t0 > ms) break;
    }
    if (set.i >= set.steps.length) { set.ready = true; set.steps = []; }
    return set.ready;
  }
  const canvasesOf = (set) => { const o = []; for (const k in set.art) { const a = set.art[k]; if (a.chunks) for (const c of a.chunks) { if (c) o.push(c.canvas); } else o.push(a.canvas); } return o; };
  // During play a finished season is released a few canvases per frame, so the graphics driver never gets it all at once.
  const trash = []; let settled = 0;
  function free(si, slowly) { const s = sets[si]; if (!s) return; for (const c of canvasesOf(s)) { if (slowly) trash.push(c); else c.width = c.height = 0; } delete sets[si]; }
  function sweep() { for (let i = 0; i < 2 && trash.length; i++) { const c = trash.pop(); c.width = c.height = 0; } }
  function need(si) { if (!sets[si]) sets[si] = buildSteps(si); if (!sets[si].ready) runSteps(sets[si], 1e9); return sets[si]; }

  function tend(ctx, e) { // called once per frame: keep this season and the next, free the rest, paint ahead a little
    const a = Math.floor(mod(e.season, 4)) % 4, f = mod(e.season, 1), b = (a + 1) % 4;
    if (a !== cur) { cur = a; if (forced === a) forced = -1; }
    const keep = forced >= 0 && f === 0 ? forced : b;
    for (const k in sets) if (+k !== a && +k !== keep) free(+k, true);
    sweep(); settled = f === 0 ? settled + 1 : 0;
    if (sets[a] && sets[a].ready && settled > 45 && !trash.length) { if (!sets[keep]) sets[keep] = buildSteps(keep); if (!sets[keep].ready) runSteps(sets[keep], 2, ctx); }
    return { a, b, f };
  }

  // ------------------------------------------------------------------ drawing
  const snap = (v) => Math.round(v * V.dpr) / V.dpr;
  function drawStrip(ctx, st, scroll, W) {
    if (!st) return; let x = -mod(scroll, st.TW), i = 0; const y = snap(st.top);
    for (; x < W; x += st.CW, i++) if (x + st.CW > -2) K.blit(ctx, st.chunks[i % st.n], snap(x), y);
  }
  // Northern lights: upright brush strokes hung along a slowly folding line, with one long bright stroke at the hem
  function aurora(ctx, A, m, P, t, calm) {
    if (calm) t *= 0.35; const W = m.W, S = m.S, span = Math.max(W, 900);
    for (let k = 1; k >= 0; k--) {
      const n = W > 900 ? 60 : 46, fold = span * 0.085, px = (u) => W * 0.5 + span * (0.62 - u * 1.02) + Math.sin(u * 7.5 + t * 0.09 + k * 2.2) * fold + Math.sin(u * 15 - t * 0.07) * fold * 0.3, hem = (u) => m.hor - (k ? 236 : 168) * S + Math.sin(u * 5.2 + t * 0.12 + k * 1.4) * 24 * S + Math.sin(u * 11 - t * 0.16) * 7 * S - u * (k ? 20 : 56) * S;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), env = Math.pow(Math.sin(PI * Math.pow(u, 0.62)), 0.8), fl = 0.62 + 0.38 * Math.sin(u * 23 + t * 0.31 + k) * Math.sin(u * 9 - t * 0.2), a = env * fl * (k ? 0.4 : 0.56); if (a < 0.02) continue;
        const l = A['streak' + (k ? (i % 3 ? 2 : 1) : i % 4 === 3 ? 1 : 0)], hs = 0.55 + 0.4 * (0.5 + 0.5 * Math.sin(u * 13 + t * 0.14 + k)), w = l.w * 1.25; ctx.globalAlpha = a;
        ctx.drawImage(l.canvas, px(u) - w * 0.5, hem(u) - l.oy * hs, w, l.h * hs);
      }
      // the hem
      ctx.fillStyle = k ? '#9C97E4' : '#A6F3CC'; ctx.globalAlpha = k ? 0.3 : 0.5; ctx.beginPath();
      for (let i = 0; i <= 40; i++) { const u = 0.02 + (i / 40) * 0.9; ctx.lineTo(px(u), hem(u) + 3 * S); }
      for (let i = 40; i >= 0; i--) { const u = 0.02 + (i / 40) * 0.9; ctx.lineTo(px(u), hem(u) + 3 * S - 8 * S * Math.pow(Math.sin(PI * Math.pow(i / 40, 0.6)), 0.8)); }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function scene(ctx, set, e, live) {
    const m = V, A = set.art, P = set.P, W = m.W, cam = e.cam, t = e.calm ? e.t * 0.4 : e.t;
    K.blit(ctx, A.sky, 0, 0);
    if (P.night) { aurora(ctx, A, m, P, e.t, e.calm); ctx.drawImage(A.sun.canvas, moonX(m) - A.sun.ox, moonY(m) - A.sun.oy, A.sun.w, A.sun.h); }
    else ctx.drawImage(A.sun.canvas, m.sunX - A.sun.ox, m.sunY - A.sun.oy, A.sun.w, A.sun.h);
    for (const c of m.clouds) { if (P.night) break; const l = A['cloud' + c.k], x = mod(c.x + t * c.v - cam * F.cloud * c.v * 0.3, W + 520) - 480; ctx.globalAlpha = c.a * (W > 1000 ? 0.4 + 0.6 * K.ease(clamp((x + 200 - W * 0.42) / (W * 0.28), 0, 1)) : 1); ctx.drawImage(l.canvas, x, c.y, l.w * c.s, l.h * c.s); }
    ctx.globalAlpha = 1;
    if (set.si & 1) cranes(ctx, m, P, t);
    const mid = W * 0.5 - 1100; // tile centre sits mid screen at cam 0
    const fog = (k, y, f, a) => { const l = A.mist, al = a * P.mist; if (al < 0.03) return; ctx.globalAlpha = al; for (let i = 0; i < 3; i++) { const x = mod(i * (W + 900 * m.S) * 0.37 + k * 330 + t * (3 + k) - cam * f, W + 900 * m.S) - 900 * m.S; ctx.drawImage(l.canvas, x, y, l.w, l.h); } ctx.globalAlpha = 1; };
    drawStrip(ctx, A.r3, cam * F.r3 - mid, W); fog(0, m.hor - 78 * m.S, F.r3, 1); drawStrip(ctx, A.r2, cam * F.r2 - mid, W); fog(1, m.hor - 52 * m.S, F.r2, 0.95);
    K.blit(ctx, A.lake, 0, m.hor);
    drawStrip(ctx, A.r1, cam * F.r1 - mid, W); fog(2, m.hor - 26 * m.S, F.r1, 0.85);
    // moving light on the lake
    const sx = P.night ? moonX(m) : m.sunX; ctx.fillStyle = P.lake[2]; ctx.beginPath();
    for (let i = 0; i < 26; i++) { const q = m.glint[i], y = m.hor + 5 + q.f * 78 * m.S, ph = Math.sin(t * q.v + q.p), w = (14 + q.f * 40) * (0.55 + 0.45 * ph); if (w > 3) lens(ctx, sx + q.x * (30 + q.f * 90) * m.S - w / 2 + ph * 3, y, w, 0.8 + q.f * 1.3, 0, 0); }
    for (let i = 0; i < 20; i++) { const q = m.glint[i + 26], y = m.hor + 10 + q.f * 74 * m.S, ph = Math.sin(t * q.v * 0.7 + q.p); if (ph > 0) lens(ctx, (q.x * 0.5 + 0.5) * W + ph * 6, y, 46 * ph, 0.9, 0, 0); }
    ctx.fill();
    drawStrip(ctx, A.isl, cam * F.isl - mid, W); fog(3, m.hor + 14 * m.S, F.isl, 0.6);
    drawStrip(ctx, A.hill, cam * F.village - W * 0.5, W);
    const vs = m.S, off = cam * F.village;
    for (const it of m.village) {
      const x = mod(it.x * vs - off + W * 0.5 + 320, m.VT) - 320; if (x > W + 120) continue;
      const l = A[it.k], y = m.villY + m.crest(mod(it.x * vs, 2400)) + 5 * vs + it.dy * vs; ctx.drawImage(l.canvas, x - l.ox * it.s, y - l.oy * it.s, l.w * it.s, l.h * it.s);
      const b = BUILD[it.k].smoke; if (b && (P.night || set.si === 1)) smoke(ctx, x + b[0] * 0.92 * vs * it.s, y + b[1] * 0.92 * vs * it.s, P, t + it.x, vs);
    }
    const gs = cam * F.grove; for (const g of GROVES) { const x = mod(g[0] - gs + W * 0.5 + 700, GT) - 700; if (x > W) continue; const l = A['g' + g[1]]; ctx.drawImage(l.canvas, snap(x), snap(m.groveY + 16 - l.h + 6), l.w, l.h); }
    fog(4, m.groveY - 46 * m.S, F.grove, 0.7);
    drawStrip(ctx, A.meadow, cam * F.meadow, W);
    const bs = cam * F.birch; for (const g of BIRCHES) { const x = mod(g[0] - bs + W * 0.5 + 330, BT) - 330; if (x > W + 330) continue; const l = A['b' + g[1]]; ctx.drawImage(l.canvas, snap(x - l.ox), snap(m.bankY + 14 + g[2] - l.oy), l.w, l.h); }
    drawStrip(ctx, A.bank, cam * F.bank, W);
  }
  function smoke(ctx, x, y, P, t, S) {
    ctx.fillStyle = mix(P.haze, P.night ? '#E6EDF2' : '#F6EEDF', 0.55);
    for (let i = 0; i < 6; i++) { const f = mod(t * 0.07 + i / 6, 1); ctx.globalAlpha = 0.62 * (1 - f) * Math.min(1, f * 8); K.comma(ctx, x + f * f * 34 * S + Math.sin(f * 7 + t * 0.3) * 4 * S, y - f * 62 * S, (13 + f * 26) * S, (5 + f * 12) * S, -0.75 + Math.sin(f * 5) * 0.4, 0.5, ctx.fillStyle); }
    ctx.globalAlpha = 1;
  }

  // A stream: the cut in the track, its banks and the moving water. x..x+w is where there is nothing to stand on.
  function stream(ctx, set, s, e) {
    const m = V, P = set.P, G = m.G, w = s.w, x = s.x, W = P.water, so = P.soil, t = e.calm ? e.t * 0.5 : e.t, D = 214, X = (f) => f * w;
    if (x > m.W + 60 || x + w < -60) return;
    ctx.save(); ctx.translate(x, 0);
    // the brook comes round a bend in the meadow and down to the track
    const brook = (c, o) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-3 - o, G - 10); ctx.bezierCurveTo(X(0.2) - o, G - 15, X(0.34) - o, G - 24, X(0.37) - o, G - 35); ctx.quadraticCurveTo(X(0.39) - o, G - 43, X(0.48) - o, G - 50); ctx.lineTo(X(0.78) + o, G - 50); ctx.quadraticCurveTo(X(0.72) + o, G - 42, X(0.8) + o, G - 34); ctx.bezierCurveTo(X(0.92) + o, G - 25, X(1) + o, G - 21, w + 3 + o, G - 10); ctx.fill(); };
    brook(mix(P.bank[2], so[0], 0.3), 3.5); brook(mix(W[1], W[0], 0.45), 0);
    dab(ctx, X(0.38), G - 45, X(0.42), 8, 0, 0, mix(W[0], P.lake[0], 0.35)); dab(ctx, X(0.46), G - 39, X(0.24), 1.4, 0.02, 0, W[3]); dab(ctx, X(0.42), G - 29, X(0.36), 1.7, 0.03, 0, W[3]); dab(ctx, X(0.3), G - 21, X(0.5), 2.4, -0.02, 0, W[0]);
    // earth sides going down under the water, uneven like a real bank
    const cutShape = (c, y, i, d) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(i, y); ctx.bezierCurveTo(i + 6, G + 48, i - 5, G + 70, i + 6, G + 98); ctx.bezierCurveTo(i + 12, G + 130, X(0.2) + i, G + d - 34, X(0.34), G + d - 8); ctx.bezierCurveTo(X(0.5), G + d + 8, X(0.68), G + d + 2, X(0.8) - i, G + d - 30); ctx.bezierCurveTo(w - i - 4, G + 136, w - i - 14, G + 112, w - i - 6, G + 84); ctx.bezierCurveTo(w - i + 5, G + 60, w - i - 6, G + 46, w - i, y); ctx.fill(); };
    cutShape(mix(so[0], W[2], 0.3), G + 34, -9, D + 12); cutShape(mix(so[1], W[1], 0.5), G + 30, -2, D + 2); cutShape(W[2], G + 14, 6, D - 8); for (let i = 0; i < 4; i++) { ctx.globalAlpha = 0.7 - i * 0.13; dab(ctx, X(0.05 + (i % 2) * 0.06), G + 34 + i * 15, X(0.9 - i * 0.13), 13 - i * 2, 0, (i % 2 ? 4 : -4), mix(W[1], W[2], 0.35)); } ctx.globalAlpha = 1;
    ctx.fillStyle = W[1]; ctx.beginPath(); ctx.moveTo(-1, G - 12); ctx.quadraticCurveTo(w * 0.5, G - 15, w + 1, G - 12); ctx.lineTo(w + 1, G + 25); ctx.quadraticCurveTo(w * 0.5, G + 31, -1, G + 25); ctx.fill();
    dab(ctx, X(0.1), G - 7, X(0.8), 7, 0, 0, W[0]); dab(ctx, X(0.3), G + 14, X(0.66), 4, 0, 0, W[0]);
    // strokes that run with the current
    for (let i = 0; i < 11; i++) { const f = mod(t * (0.2 + (i % 3) * 0.06) + i * 0.37, 1), y = G - 9 + (i / 11) * 33, len = (34 + (i % 4) * 15) * Math.sin(f * PI); if (len > 5) K.comma(ctx, 12 + f * (w - 30 - len * 0.7), y, len, 3.2 + (i % 3) * 1.3, 0.03, i % 2 ? 0.14 : -0.14, i % 4 === 3 ? W[2] : W[3]); }
    ctx.fillStyle = W[3]; ctx.beginPath(); for (let i = 0; i < 4; i++) lens(ctx, X(0.04 + i * 0.235), G + 27 + Math.sin(t * 1.7 + i * 1.9) * 1.6, X(0.22), 1.5, 0, Math.sin(t * 1.3 + i) * 3); ctx.fill();
    ctx.globalAlpha = 0.4; for (let i = 0; i < 5; i++) { const f = 0.5 + 0.5 * Math.sin(t * 0.7 + i * 2.1); dab(ctx, X(0.16 + (i % 3) * 0.2) + f * 12, G + 48 + i * 13, 30 + f * 22, 1.8, 0, 3, W[0]); } ctx.globalAlpha = 1;
    ctx.restore();
    const A = set.art, rw = w * 0.5; ctx.drawImage(A.reed.canvas, x + X(0.63) - rw / 2, G - 88, rw, 44); ctx.drawImage(A.capL.canvas, x - A.capL.ox, G - A.capL.oy, A.capL.w, A.capL.h); ctx.drawImage(A.capR.canvas, x + w - A.capR.ox, G - A.capR.oy, A.capR.w, A.capR.h);
  }
  function capSprite(ctx, P, left) { // the end of the track: x = 0 is exactly where the ground stops
    const r = K.rng(left ? 61 : 62), T = P.turf, L = P.lane, so = P.soil; ctx.scale(left ? 1 : -1, 1);
    // broken earth under the turf
    ctx.fillStyle = so[1]; ctx.beginPath(); ctx.moveTo(-40, 38); ctx.lineTo(-6, 33); ctx.lineTo(3, 26); ctx.bezierCurveTo(8, 48, -4, 70, 8, 98); ctx.bezierCurveTo(-6, 92, -12, 60, -40, 38); ctx.fill();
    dab(ctx, 1, 30, 62, 2.2, 1.52, -3, mix(so[0], L[0], 0.42));
    for (const [px, py, R] of [[-7, 47, 5], [-1, 74, 3.4]]) { blob(ctx, mix(L[2], so[1], 0.35), px, py, R * 1.3, R, r, 0.12, 8); dab(ctx, px - R, py - R * 0.35, R * 1.7, R * 0.3, -0.2, 0, mix(L[1], so[1], 0.2)); }
    // the worn, sunlit lip of the track
    ctx.fillStyle = mix(L[2], so[0], 0.2); ctx.beginPath(); ctx.moveTo(-3, -13); ctx.lineTo(0.5, -13); ctx.quadraticCurveTo(4.5, 6, 2, 31); ctx.quadraticCurveTo(-5, 8, -3, -13); ctx.fill();
    dab(ctx, -1, -13, 40, 1.5, PI / 2 + 0.04, -2, L[1]);
    if (P.snow) {
      poly(ctx, '#7FA6C2', [-6, 12, 27, 13, 20, 20, 9, 25, -6, 26], r, 1); poly(ctx, '#D3E5EE', [-6, 9, 29, 11, 19, 17, 8, 21, -6, 22], r, 1); // a shelf of ice
      ctx.fillStyle = P.snow[2]; ctx.beginPath(); ctx.moveTo(-56, -13); ctx.quadraticCurveTo(-16, -22, 0, -17); ctx.quadraticCurveTo(7, -8, 4, 10); ctx.quadraticCurveTo(7, 28, -4, 37); ctx.quadraticCurveTo(-20, 42, -44, 34); ctx.quadraticCurveTo(-18, 30, -9, 20); ctx.quadraticCurveTo(-5, 6, -14, -8); ctx.quadraticCurveTo(-34, -13, -56, -13); ctx.fill();
      ctx.fillStyle = mix(P.snow[0], P.snow[1], 0.55); ctx.beginPath(); ctx.moveTo(-56, -14); ctx.quadraticCurveTo(-16, -24, -2, -19); ctx.quadraticCurveTo(4, -9, 1, 8); ctx.quadraticCurveTo(4, 25, -7, 32); ctx.quadraticCurveTo(-20, 36, -44, 31); ctx.quadraticCurveTo(-14, 27, -6, 16); ctx.quadraticCurveTo(-3, 4, -11, -10); ctx.quadraticCurveTo(-34, -16, -56, -14); ctx.fill();
      for (let i = 0; i < 3; i++) dab(ctx, -20 + i * 7, 33, 11 + r() * 9, 1.7, PI / 2, 0, '#C5DCEA');
    } else {
      for (let i = 0; i < 9; i++) comma(ctx, -30 + i * 3.4, -11 + r() * 2, 13 + r() * 9, 5, -PI / 2 - 0.25 + i * 0.1, 0.3, T[i % 3], i % 3 === 0 ? T[1] : null);
      for (let i = 0; i < 9; i++) comma(ctx, -34 + i * 4.2, 24 + r() * 3, 13 + r() * 9 + i * 0.6, 7.5, PI / 2 + 0.3 - i * 0.07, 0.25, T[i % 2 ? 0 : 2], i % 3 === 1 ? T[1] : null);
    }
  }

  // ------------------------------------------------------------------ public
  const World = (K.World = {
    init(view) {
      for (const k in sets) free(+k); V = metrics(view); cur = -1; forced = -1; buf = gbuf = null;
      const m = V; m.crest = wave(17, 2400, [[1, 9 * m.S], [3, 8 * m.S], [5, 4 * m.S], [9, 1.6 * m.S]]); m.meadW = wave(18, 2400, [[2, 8], [3, 7], [7, 3], [11, 1.5]]); m.bankW = wave(19, 2400, [[3, 4], [5, 4], [11, 2]]);
      m.frontS = clamp((m.deep - 14) / 150, 0.6, 1.5);
      m.VT = Math.ceil((6900 * m.S) / 2400) * 2400; m.village = VILLAGE.map((v) => ({ k: v[0], x: v[1], s: v[2], dy: v[3] })).sort((a, b) => a.dy - b.dy);
      const r = K.rng(5); m.glint = []; for (let i = 0; i < 46; i++) m.glint.push({ x: r() * 2 - 1, f: r(), v: 0.8 + r() * 1.5, p: r() * TAU });
      const sky = m.hor - 120 * m.S; m.clouds = []; const n = sky > 330 ? 6 : 4; for (let i = 0; i < n; i++) m.clouds.push({ k: i % 4, x: 480 + ((i * 0.37 + 0.52) % 1) * (m.W + 520), y: 12 + (i / n) * Math.max(60, sky - 60), v: 3 + i * 0.7, s: 0.55 + ((i * 7) % 4) * 0.13, a: 0.72 });
    },
    // optional: paint a season ahead of time (for example 0 at game over). Returns true when it is ready.
    prepare(si) { forced = si === cur ? -1 : si; return !!(sets[si] && sets[si].ready); },
    drawBack(ctx, view, e) {
      if (!V || V.W !== view.W || V.H !== view.H || V.G !== view.groundY || V.dpr !== (view.dpr || 1)) World.init(view);
      const q = tend(ctx, e), A = need(q.a); ctx.save(); scene(ctx, A, e);
      if (q.f > 0.001) {
        const B = need(q.b), h = V.G + 8; if (!buf) buf = mk(V.W, h, V.dpr); buf.ctx.save(); scene(buf.ctx, B, e); buf.ctx.restore(); ctx.globalAlpha = q.f; K.blit(ctx, buf, 0, 0);
      }
      ctx.restore();
    },
    drawGround(ctx, view, e) {
      const a = Math.floor(mod(e.season, 4)) % 4, f = mod(e.season, 1), A = need(a);
      const lane = (c, set) => { drawStrip(c, set.art.lane, e.cam, V.W); for (const s of e.streams || []) stream(c, set, s, e); };
      ctx.save();
      if (f > 0.001) { // exact cross-dissolve, so the grass edge never thins out
        const top = V.G - 70, h = V.H - top; if (!gbuf) gbuf = [mk(V.W, h, V.dpr), mk(V.W, h, V.dpr)];
        [A, need((a + 1) % 4)].forEach((s, i) => { const c = gbuf[i].ctx; c.clearRect(0, 0, V.W + 2, h + 2); c.save(); c.translate(0, -top); lane(c, s); c.restore(); });
        const c = gbuf[0].ctx; c.save(); c.globalCompositeOperation = 'destination-in'; c.globalAlpha = 1 - f; c.fillStyle = '#000'; c.fillRect(0, 0, V.W + 2, h + 2); c.globalCompositeOperation = 'lighter'; c.globalAlpha = f; K.blit(c, gbuf[1], 0, 0); c.restore(); K.blit(ctx, gbuf[0], 0, top);
      } else lane(ctx, A);
      ctx.restore();
    },
    drawFront(ctx, view, e) {
      const a = Math.floor(mod(e.season, 4)) % 4, f = mod(e.season, 1); ctx.save();
      const put = (set, al) => { ctx.globalAlpha = al; for (let i = 0; i < 9; i++) { const x = mod(i * 760 + ((i * 197) % 310) - e.cam * F.front + 300, 9 * 760) - 300; if (x > V.W + 250) continue; const l = set.art['f' + ((i * 3) % 4)]; ctx.drawImage(l.canvas, x - l.ox, V.H + 6 - l.oy + (i % 3) * 8, l.w, l.h); } };
      put(need(a), 1 - f); if (f > 0.001) put(need((a + 1) % 4), f); ctx.restore();
    },
    _sizes() { const o = {}; const a = sets[cur].art; for (const k in a) { const g = a[k]; o[k] = +(((g.chunks || [g]).reduce((q, c) => q + c.canvas.width * c.canvas.height * 4, 0)) / 1048576).toFixed(2); } return o; },
    stats() { let b = 0; const per = {}; for (const k in sets) { let s = 0; for (const c of canvasesOf(sets[k])) s += c.width * c.height * 4; per[k] = +(s / 1048576).toFixed(1); b += s; } for (const l of [buf].concat(gbuf || [])) if (l) b += l.canvas.width * l.canvas.height * 4; return { mb: +(b / 1048576).toFixed(1), per }; },
    _assets(ctx, view, si, which) { World.init(view); const s = need(si); ctx.fillStyle = PAL[si].meadow[0]; ctx.fillRect(0, 0, view.W, view.H); let x = 10, y = 10, rh = 0; for (const k in s.art) { const a = s.art[k]; if (a.chunks || !new RegExp(which).test(k)) continue; if (x + a.w > view.W) { x = 10; y += rh + 10; rh = 0; } K.blit(ctx, a, x, y); x += a.w + 10; rh = Math.max(rh, a.h); } }
  });
})();
