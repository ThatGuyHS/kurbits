// Kurbits props and effects: everything the horse meets, collects, kicks up and smashes through.
// K.Props paints obstacles and pickups (baked per season). K.Fx is pooled painted marks, the bloom trail and the weather.
(function () {
  'use strict';
  const K = window.K, C = K.C, TAU = K.TAU, clamp = K.clamp, lerp = K.lerp, ease = K.ease;
  const PI = Math.PI, sin = Math.sin, cos = Math.cos;

  /* ------------------------------------------------------------------ brushes */

  // Closed smooth shape through points [x,y,x,y,...]
  function blob(c, p, color) {
    const n = p.length / 2;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(p[0], p[1]);
    for (let i = 0; i < n; i++) {
      const a = ((i + n - 1) % n) * 2, b = i * 2, d = ((i + 1) % n) * 2, e = ((i + 2) % n) * 2;
      c.bezierCurveTo(p[b] + (p[d] - p[a]) / 6, p[b + 1] + (p[d + 1] - p[a + 1]) / 6,
        p[d] - (p[e] - p[b]) / 6, p[d + 1] - (p[e + 1] - p[b + 1]) / 6, p[d], p[d + 1]);
    }
    c.fill();
  }

  // Hand-cut polygon: straight edges, corners eased by r
  function cut(c, p, color, r) {
    const n = p.length / 2;
    r = r === undefined ? 1.6 : r;
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const a = ((i + n - 1) % n) * 2, b = i * 2, d = ((i + 1) % n) * 2;
      const x = p[b], y = p[b + 1];
      let ux = p[a] - x, uy = p[a + 1] - y, vx = p[d] - x, vy = p[d + 1] - y;
      const ul = Math.hypot(ux, uy) || 1, vl = Math.hypot(vx, vy) || 1;
      const ru = Math.min(r, ul / 2) / ul, rv = Math.min(r, vl / 2) / vl;
      if (i) c.lineTo(x + ux * ru, y + uy * ru); else c.moveTo(x + ux * ru, y + uy * ru);
      c.quadraticCurveTo(x, y, x + vx * rv, y + vy * rv);
    }
    c.closePath();
    c.fill();
  }

  // One brush pull from A to B, width w0 to w1, bowed sideways by bend
  function brush(c, x0, y0, x1, y1, w0, w1, bend, color) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, nx = -uy, ny = ux;
    const mx = (x0 + x1) / 2 + nx * bend, my = (y0 + y1) / 2 + ny * bend, a = w0 / 2, b = w1 / 2, m = (a + b) / 2 + 0.2;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x0 + nx * a, y0 + ny * a);
    c.quadraticCurveTo(mx + nx * m, my + ny * m, x1 + nx * b, y1 + ny * b);
    c.quadraticCurveTo(x1 + ux * b * 1.3, y1 + uy * b * 1.3, x1 - nx * b, y1 - ny * b);
    c.quadraticCurveTo(mx - nx * m, my - ny * m, x0 - nx * a, y0 - ny * a);
    c.quadraticCurveTo(x0 - ux * a * 1.3, y0 - uy * a * 1.3, x0 + nx * a, y0 + ny * a);
    c.fill();
  }

  // Ribbon along a sampled curve f(u) -> [x,y]; width w0 to w1
  function ribbon(c, f, n, w0, w1, color) {
    const L = [], R = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, p = f(u), q = f(Math.min(1, u + 0.01)), o = f(Math.max(0, u - 0.01));
      const dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1, w = lerp(w0, w1, u) / 2;
      L.push(p[0] - dy / l * w, p[1] + dx / l * w);
      R.push(p[0] + dy / l * w, p[1] - dx / l * w);
    }
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(L[0], L[1]);
    for (let i = 2; i < L.length; i += 2) c.lineTo(L[i], L[i + 1]);
    for (let i = R.length - 2; i >= 0; i -= 2) c.lineTo(R[i], R[i + 1]);
    c.closePath();
    c.fill();
  }

  // A comma that really curls: the pull starts at `ang` and turns by `bend` radians on its way to the tip.
  // tip 0 = needle, 0.5 = blunt feather end. light paints the outer edge of the loaded brush.
  function lick(c, x, y, len, w, ang, bend, color, light, tip) {
    const n = 20, L = [], R = [], I = [], J = [], sd = bend >= 0 ? 1 : -1;
    let px = x, py = y, u0 = 0;
    tip = tip || 0;
    for (let i = 0; i <= n; i++) {
      const u = Math.pow(i / n, 1.7), a = ang + bend * Math.pow(u, 1.25), nx = sin(a) * sd, ny = -cos(a) * sd;     // normal on the outer side of the curl
      const body = u < 0.16 ? Math.sqrt(1 - Math.pow(1 - u / 0.16, 2)) * 0.98 : 1;
      const tail = u < 0.2 ? 1 : lerp(1 - Math.pow((u - 0.2) / 0.8, 1.35), 1 - Math.pow((u - 0.2) / 0.8, 5), tip);
      const h = w / 2 * body * tail;
      px += cos(a) * len * (u - u0); py += sin(a) * len * (u - u0); u0 = u;
      L.push(px + nx * h, py + ny * h); R.push(px - nx * h, py - ny * h);
      if (u > 0.05 && u < 0.93) { I.push(px + nx * h * 0.86, py + ny * h * 0.86); J.push(px + nx * h * 0.12 * (1 - u), py + ny * h * 0.12 * (1 - u)); }
    }
    const path = (A, B, col) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(A[0], A[1]);
      for (let i = 2; i < A.length; i += 2) c.lineTo(A[i], A[i + 1]);
      for (let i = B.length - 2; i >= 0; i -= 2) c.lineTo(B[i], B[i + 1]);
      c.closePath(); c.fill();
    };
    path(L, R, color);
    if (light) path(I, J, light);
  }

  function dot(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, r * 1.06, r * 0.94, x * 0.7 + y, 0, TAU);
    c.fill();
  }

  // Split wooden pole: base, shade on the lower/right side, light on the upper/left side, a few grain pulls
  function pole(c, x0, y0, x1, y1, w, T, r) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
    let nx = -uy, ny = ux;
    if (nx * 0.55 + ny > 0) { nx = -nx; ny = -ny; }     // n points to the light
    const h = w / 2, at = (u, v) => [x0 + dx * u + nx * v, y0 + dy * u + ny * v];
    const j = () => (r() - 0.5) * w * 0.16;
    const top = [h + j(), h * 1.06 + j(), h * 0.92 + j(), h + j()], bot = [-h + j(), -h * 0.92 + j(), -h * 1.08 + j(), -h + j()];
    const us = [0, 0.32, 0.68, 1], P = [], S = [], Li = [];
    for (let i = 0; i < 4; i++) P.push(...at(us[i] + (i === 3 ? 0.012 : 0), top[i]));
    for (let i = 3; i >= 0; i--) P.push(...at(us[i], bot[i]));
    cut(c, P, T.b, 1.4);
    for (let i = 0; i < 4; i++) S.push(...at(us[i], -h * 0.18 + j()));
    for (let i = 3; i >= 0; i--) S.push(...at(us[i], bot[i]));
    cut(c, S, T.s, 1.2);
    for (let i = 0; i < 4; i++) Li.push(...at(us[i] + 0.006, top[i]));
    for (let i = 3; i >= 0; i--) Li.push(...at(us[i] + 0.006, h * 0.36 + j()));
    cut(c, Li, T.l, 1);
    const g = Math.max(1, Math.round(l / 34));
    for (let i = 0; i < g; i++) {
      const u = 0.08 + r() * 0.7, v = (r() - 0.55) * w * 0.55, p = at(u, v), q = at(Math.min(0.97, u + 0.1 + r() * 0.16), v + j());
      brush(c, p[0], p[1], q[0], q[1], 1.3, 0.4, 0, T.d);
    }
  }

  /* ------------------------------------------------------------- season pigments */

  const WOOD = [
    { l: '#F8ECD4', b: '#C2A987', s: '#64492F', d: '#2F2018', withy: '#8A4A22', withyL: '#D98B3E' },
    { l: '#F6ECDD', b: '#AFA09A', s: '#4E3D42', d: '#251A20', withy: '#7E2E1B', withyL: '#D8683A' },
    { l: '#D9D3D6', b: '#A2949A', s: '#54495A', d: '#221D2C', withy: '#7C3F2A', withyL: '#C98250' },
    { l: '#E3CDA9', b: '#94765A', s: '#54392B', d: '#291A15', withy: '#8F1D14', withyL: '#D4633A' }
  ];
  const HAY = [
    { l: '#FBE7A6', b: '#E3BC57', s: '#A97426', d: '#5B3A17' },
    { l: '#FCEBB9', b: '#DDB660', s: '#8D5A22', d: '#43260F' },
    { l: '#EBD9A4', b: '#BF9A52', s: '#6F5134', d: '#2D2430' },
    { l: '#F7DC8C', b: '#CF9F3C', s: '#85581D', d: '#3F2712' }
  ];
  const ROCK = [
    { l: '#C9CFCB', b: '#7F8A93', s: '#454E5F', d: '#272C3A', li: '#E9C65A', li2: '#D8E0C4', moss: '#5C8B3E', mossL: '#A9C661' },
    { l: '#D3D3CE', b: '#7E8390', s: '#41445A', d: '#232436', li: '#E88B35', li2: '#DDE0CC', moss: '#5E6E33', mossL: '#A9A84E' },
    { l: '#AFC0D6', b: '#667894', s: '#35425F', d: '#1B2338', li: '#D9A441', li2: '#B9CBD6', moss: '#3C5C57', mossL: '#7C9C88' },
    { l: '#B9C2C4', b: '#6A7684', s: '#394357', d: '#1F2534', li: '#E2A22B', li2: '#DCE7D2', moss: '#4F8747', mossL: '#9CC765' }
  ];
  const BARK = [
    { l: '#FFFAEE', b: '#EFE6D5', s: '#ADA097', d: '#1E1B1C' },
    { l: '#FFFAEE', b: '#EDE3D3', s: '#A2938F', d: '#1E1B1C' },
    { l: '#E9EEF6', b: '#C9D2E1', s: '#7C89A8', d: '#171826' },
    { l: '#FFFAF0', b: '#E9DFD0', s: '#94887F', d: '#1E1B1C' }
  ];
  const PATCH = ['rgba(16,44,30,0.62)', 'rgba(58,30,16,0.58)', 'rgba(24,42,82,0.55)', 'rgba(38,58,48,0.5)'];
  const SNOW = { l: '#FFFFFF', b: '#EDF3FB', s: '#A9C0E0' };

  function patch(c, cx, w, h, s) {
    blob(c, [cx - w, 1, cx - w * 0.55, -h * 0.35, cx, -h * 0.3, cx + w * 0.6, -h * 0.3, cx + w * 1.04, 1.5, cx + w * 0.7, h * 0.62, cx + w * 0.1, h * 0.8, cx - w * 0.6, h * 0.6], PATCH[s]);
  }

  function leafMark(c, x, y, len, ang, col, light) {   // birch leaf: pointed oval with a rib
    c.save(); c.translate(x, y); c.rotate(ang);
    c.fillStyle = col;
    c.beginPath(); c.moveTo(0, 0);
    c.bezierCurveTo(len * 0.2, -len * 0.52, len * 0.65, -len * 0.42, len, 0);
    c.bezierCurveTo(len * 0.65, len * 0.42, len * 0.2, len * 0.52, 0, 0);
    c.fill();
    c.fillStyle = light;
    c.beginPath(); c.moveTo(len * 0.06, -len * 0.05);
    c.bezierCurveTo(len * 0.25, -len * 0.42, len * 0.6, -len * 0.34, len * 0.94, -len * 0.02);
    c.quadraticCurveTo(len * 0.5, -len * 0.1, len * 0.06, -len * 0.05);
    c.fill();
    c.restore();
  }

  function tuft(c, x, y, h, n, cols, r) {
    for (let i = 0; i < n; i++) {
      const f = n > 1 ? i / (n - 1) : 0.5, a = -PI / 2 + (f - 0.5) * 1.5 + (r() - 0.5) * 0.25;
      lick(c, x + (f - 0.5) * h * 0.5, y, h * (0.8 + r() * 0.4) * (1 - Math.abs(f - 0.5) * 0.4), h * 0.25, -PI / 2 + (a + PI / 2) * 0.55, (f - 0.5) * 2.2 + (r() - 0.5) * 0.4, cols[i % 2], cols[2]);
    }
  }

  function anemone(c, x, y, s, col, light) {
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; dot(c, x + cos(a) * s * 0.62, y + sin(a) * s * 0.55, s * 0.42, i < 3 ? col : light); }
    dot(c, x, y, s * 0.3, '#F7DF8A');
  }

  // Seasonal dressing at the foot of an obstacle, x0..x1
  function footing(c, x0, x1, s, r) {
    const w = x1 - x0;
    if (s === 0) {
      const g = ['#2F6B3C', '#5C9A45', '#A9CB63'];
      tuft(c, x0 + 3, 5, 17, 5, g, r); tuft(c, x1 - 4, 5, 15, 5, g, r); tuft(c, x0 + w * (0.4 + r() * 0.2), 6, 10, 4, g, r);
      const fx = x0 + w * (0.24 + r() * 0.1);
      anemone(c, fx, 0, 4.2, '#FFFFFF', '#E9E3D3'); anemone(c, x1 - 13, -4, 3.6, '#F6CB3C', '#E2A22B');
    } else if (s === 1) {
      const cols = [['#E2902B', '#F7C964'], ['#B8321C', '#E8694A'], ['#F0BE48', '#FBE39A'], ['#8A3A1C', '#C8703A']];
      const n = 5 + (r() * 3 | 0);
      tuft(c, x1 - 3, 5, 11, 4, ['#8A6A2C', '#B9903C', '#E1C06A'], r);
      for (let i = 0; i < n; i++) {
        const k = cols[(r() * 4) | 0];
        leafMark(c, x0 - 2 + w * (i + r() * 0.8) / n, 3 + r() * 5, 8 + r() * 4, r() * TAU, k[0], k[1]);
      }
    } else if (s === 2) {
      blob(c, [x0 - 10, 8, x0 - 5, 0, x0 + 6, -5, x0 + 16, -1, x0 + 26, 7, x0 + 8, 10], SNOW.s);
      blob(c, [x0 - 10, 7, x0 - 5, -1, x0 + 5, -6, x0 + 14, -2, x0 + 20, 5, x0 + 6, 7], SNOW.b);
      blob(c, [x1 - 24, 8, x1 - 12, -1, x1 - 2, -5, x1 + 7, 0, x1 + 11, 8, x1 - 6, 10], SNOW.s);
      blob(c, [x1 - 23, 7, x1 - 12, -2, x1 - 3, -6, x1 + 4, -2, x1 + 6, 5, x1 - 8, 7], SNOW.b);
    } else {
      const g = ['#4E8B48', '#7DB255', '#C3DB86'];
      tuft(c, x0 + 4, 5, 11, 4, g, r); tuft(c, x1 - 5, 5, 10, 4, g, r);
      anemone(c, x0 + 13, 1, 4.4, '#4C6FC4', '#7E9CE0'); anemone(c, x0 + 22 + r() * 5, 4, 3.8, '#3F5FB4', '#6F8FD8');
      anemone(c, x1 - 15, 2, 4.2, '#FFFFFF', '#E4E9E4'); anemone(c, x0 + w * 0.6, 4, 3.8, '#4C6FC4', '#7E9CE0');
    }
  }

  // Snow lying along a top edge [x,y,...] left to right
  function snowcap(c, p, th, r) {
    const n = p.length / 2, up = [], dn = [], dl = [];
    for (let i = 0; i < n; i++) {
      const e = i === 0 || i === n - 1 ? 0.25 : 1, k = 0.8 + r() * 0.45;
      up.push(p[i * 2], p[i * 2 + 1] - th * e * k);
      const d = (i % 2 ? 0.75 : 0.2) * th * e;
      dn.unshift(p[i * 2], p[i * 2 + 1] + d + 1);
      dl.unshift(p[i * 2], p[i * 2 + 1] + d - th * 0.42);
    }
    blob(c, up.concat(dn), SNOW.s);
    blob(c, up.concat(dl), SNOW.l);
  }

  /* ----------------------------------------------------------------- obstacles */
  // Local space: x 0..w, ground at y = 0, up is negative.

  function withy(c, x, y, w, T) {
    brush(c, x - w, y + 3.4, x + w, y - 0.4, 3.6, 3, -1.4, T.withy);
    brush(c, x - w, y - 0.6, x + w, y - 4.6, 3.4, 2.8, -1.4, T.withy);
    brush(c, x - w + 1, y + 2.2, x + w - 2, y - 1.4, 1.5, 0.8, -1.2, T.withyL);
    brush(c, x - w + 1, y - 1.8, x + w - 2, y - 5.4, 1.5, 0.8, -1.2, T.withyL);
    K.comma(c, x + w - 1, y - 3, 8, 2.8, -0.5, -0.8, T.withy);
  }

  function paintFence(c, s, r, broken) {
    const T = WOOD[s], back = { l: T.b, b: T.s, s: T.d, d: T.d };
    patch(c, 48, 54, 8, s);
    if (broken) {
      pole(c, 6, 2, 70, -7, 8, T, r); pole(c, 34, 5, 98, 0, 8, T, r); pole(c, 60, -3, 92, -17, 7, T, r);
      pole(c, 22, 3, 19, -24, 8, T, r); pole(c, 76, 3, 80, -17, 8, T, r);
      cut(c, [15, -23, 17, -32, 19, -26, 21.5, -34, 23.5, -23], T.l, 0.6);
      cut(c, [76, -16, 78, -25, 80, -19, 82.5, -26, 84, -16], T.l, 0.6);
      footing(c, 0, 96, s, r);
      return;
    }
    const u = [19, 73];
    pole(c, u[0] + 9, 1, u[0] + 6, -74, 6, back, r);
    pole(c, u[1] + 9, 1, u[1] + 5, -78, 6, back, r);
    // slanted split poles, low one first so each new one rests on the last
    const sl = 0.36, a = [-22, -8, 6, 20, 34, 47];
    for (let k = 0; k < 6; k++) {
      const j = (r() - 0.5) * 2.5, xl = k === 0 ? 58 : k === 1 ? 20 : -5 + r() * 5, xr = k === 5 ? 86 + r() * 6 : 97 + r() * 5;
      const ss = sl + (r() - 0.5) * 0.05;
      pole(c, xl, -(a[k] + j + ss * xl), xr, -(a[k] + j + ss * xr), 9.6 + r() * 1.6, T, r);
      if (s === 2 && k === 5) snowcap(c, [xl, -(a[k] + j + 4 + ss * xl), lerp(xl, xr, 0.33), -(a[k] + 5 + j + ss * lerp(xl, xr, 0.33)), lerp(xl, xr, 0.66), -(a[k] + 5 + j + ss * lerp(xl, xr, 0.66)), xr, -(a[k] + 4 + j + ss * xr)], 6, r);
    }
    for (let i = 0; i < 2; i++) {
      const x = u[i], top = i ? -83 : -80;
      pole(c, x, 4, x - 2.5, top, 8, T, r);
      cut(c, [x - 6.2, top + 1.5, x - 1.5, top - 3, x + 1.8, top + 2.5], T.l, 0.8);
      withy(c, x + 2.5, -60 - i * 6, 7.5, T); withy(c, x + 2.5, -27 - i * 5, 7.5, T);
      if (s === 2) snowcap(c, [x - 8, top + 2, x - 2.5, top - 1, x + 4, top + 2], 5, r);
    }
    footing(c, 0, 96, s, r);
  }

  // Cut end of a log
  function logEnd(c, x, y, rx, ry, s, r) {
    const B = BARK[s], win = s === 2, f = win ? ['#E8B768', '#C98C43', '#8A5230'] : ['#F6CF85', '#E0A047', '#A9651F'];
    const ring = (kx, ky, ox, oy, col) => {
      const p = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, q = 1 + (r() - 0.5) * 0.07; p.push(x + ox + cos(a) * kx * q, y + oy + sin(a) * ky * q); }
      blob(c, p, col);
    };
    ring(rx, ry, 0, 0, B.b);
    // dark birch dashes round the rim
    const n = 5; for (let i = 0; i < n; i++) { const a = r() * 0.6 + i / n * TAU; brush(c, x + cos(a) * rx * 0.93, y + sin(a) * ry * 0.93, x + cos(a + 0.32) * rx * 0.93, y + sin(a + 0.32) * ry * 0.93, 2.2, 1, 0, B.d); }
    ring(rx * 0.84, ry * 0.84, 0.2, 0.2, f[2]);
    ring(rx * 0.8, ry * 0.8, -0.5, -0.6, f[1]);
    ring(rx * 0.62, ry * 0.62, -1.1 * rx / 15, -1.3, f[0]);
    c.strokeStyle = f[2]; c.lineCap = 'round';
    c.lineWidth = 1.3; c.beginPath(); c.ellipse(x - 0.4, y - 0.4, rx * 0.47, ry * 0.47, 0.2, 0.5, 5.6); c.stroke();
    c.lineWidth = 1.1; c.beginPath(); c.ellipse(x - 0.4, y - 0.4, rx * 0.24, ry * 0.24, 0.2, 2.2, 7.6); c.stroke();
    const a = 0.4 + r() * 1.2; brush(c, x, y, x + cos(a) * rx * 0.62, y + sin(a) * ry * 0.62, 0.8, 2, 0, f[2]);
  }

  // A birch log lying across the picture, cut end on the left
  function birchLog(c, x0, x1, y, R, s, r, tilt) {
    const B = BARK[s];
    c.save(); c.translate(x0, y); c.rotate(tilt || 0);
    const L = x1 - x0;
    blob(c, [0, -R, L * 0.3, -R * 1.02, L * 0.65, -R * 0.96, L - 5, -R * 0.96, L + 1, -R * 0.4, L + 1, R * 0.45, L - 5, R * 0.98, L * 0.6, R, L * 0.25, R * 0.97, 0, R], B.s);
    blob(c, [0, -R, L * 0.3, -R * 1.02, L * 0.65, -R * 0.96, L - 5, -R * 0.96, L, -R * 0.3, L - 3, R * 0.25, L * 0.7, R * 0.42, L * 0.35, R * 0.32, 0, R * 0.42], B.b);
    blob(c, [4, -R * 0.92, L * 0.4, -R * 0.95, L - 8, -R * 0.86, L - 6, -R * 0.46, L * 0.55, -R * 0.4, 6, -R * 0.44], B.l);
    const n = Math.round(L / 11);
    for (let i = 0; i < n; i++) {       // lenticels curl round the trunk
      const x = 15 + (L - 24) * (i + r() * 0.7) / n, y0 = -R * (0.9 - r() * 1.1), h = R * (0.25 + r() * 0.55);
      brush(c, x, y0, x + 1.6, Math.min(R * 0.85, y0 + h), 2.6, 0.9, -1.6, B.d);
    }
    for (let i = 0; i < 2; i++) {       // black knot scars
      const x = L * (0.34 + i * 0.36 + r() * 0.1), y0 = -R * (0.2 - i * 0.35);
      cut(c, i ? [x - 3, y0 + 5, x - 2, y0 - 7, x + 3, y0 - 9, x + 4, y0 + 2] : [x - 3, y0 - 8, x + 4, y0 - 5, x + 3, y0 + 8, x - 2, y0 + 4], B.d, 1.6);
      brush(c, x + 6, y0 - 5, x + 7, y0 + 2, 1.6, 0.6, -1, B.d);
    }
    logEnd(c, 1, 0, R * 0.62, R, s, r);
    c.restore();
  }

  function paintLogs(c, s, r, broken) {
    patch(c, 62, 69, 9, s);
    if (broken) {
      birchLog(c, 38, 122, -12, 13, s, r, 0.06); logEnd(c, 14, -14, 14.5, 14.5, s, r); logEnd(c, 60, -8, 13, 13, s, r);
      footing(c, 0, 124, s, r); return;
    }
    cut(c, [6, 0, 8, -34, 116, -34, 119, 0], BARK[s].d, 4);
    const xs = [15, 46.5, 78, 108.5];
    for (let i = 0; i < 4; i++) { const R = 15.6 + (r() - 0.5) * 1.2; logEnd(c, xs[i], -R + 1.5, R, R, s, r); }
    birchLog(c, 9, 123, -44.5, 15, s, r, (r() - 0.5) * 0.02);
    if (s === 2) snowcap(c, [4, -57, 24, -59, 44, -59, 66, -59, 86, -59, 106, -58, 122, -54], 7, r);
    footing(c, 0, 124, s, r);
  }

  function lichen(c, x, y, R, col, r) {
    const n = 5 + (R > 6 ? 2 : 0);
    for (let i = 0; i < n; i++) { const a = i / n * TAU + r() * 0.4; K.comma(c, x + cos(a) * R * 0.95, y + sin(a) * R * 0.75, R * 0.85, R * 0.48, a + PI + 0.35, 0.4, col); }
  }

  function paintStone(c, s, r, broken) {
    const T = ROCK[s];
    patch(c, 42, 48, 9, s);
    if (broken) {
      cut(c, [0, 2, 2, -18, 12, -28, 30, -24, 36, 2], T.s, 4); cut(c, [1, 0, 3, -18, 12, -28, 24, -25, 22, 0], T.b, 4); cut(c, [24, -25, 31, -23, 36, 1, 24, 1], T.l, 2);
      cut(c, [46, 3, 50, -20, 64, -26, 80, -16, 85, 3], T.s, 4); cut(c, [47, 1, 51, -20, 60, -24, 62, 1], T.l, 2); cut(c, [60, -24, 72, -21, 74, 1, 61, 1], T.b, 3);
      cut(c, [36, 4, 39, -7, 46, -6, 48, 4], T.b, 2);
      footing(c, 0, 84, s, r); return;
    }
    const j = () => (r() - 0.5) * 3;
    const q = j(), sil = [0, 1, -2, -16 + q, 4, -37 + q, 17, -51, 34, -55, 54, -54, 72, -46 + q, 82, -29, 86, -10, 83, 2, 42, 4];
    cut(c, sil, T.s, 5);
    cut(c, [0, 0, -2, -16 + q, 4, -37 + q, 17, -51, 34, -55, 54, -54, 62, -47, 55, -34, 60, -14, 50, 2, 20, 3], T.b, 4);
    cut(c, [-1, -17 + q, 4, -37 + q, 17, -51, 34, -55, 54, -54, 58, -48, 40, -42, 23, -39, 15, -27, 9, -13], T.l, 3);
    cut(c, [73, -40, 82, -29, 86, -10, 83, 2, 64, 3, 71, -17], T.d, 4);
    // painted planes: loaded-brush pulls that follow the form
    brush(c, 62, -40, 74, -24, 4, 1, -2, T.b); brush(c, 60, -8, 66, -22, 3.5, 1, 1, T.b);
    brush(c, 22, -8, 40, -5, 3, 1, 1, T.s); brush(c, 34, -28, 50, -26, 2.6, 0.8, 1, T.s); brush(c, 12, -12, 9, -24, 2.4, 0.8, 1, T.b);
    lichen(c, 24 + r() * 6, -31 + j(), 7.5, T.li, r); lichen(c, 45 + r() * 4, -17 + j(), 5.4, T.li2, r); lichen(c, 66, -31 + j(), 4.6, T.li, r); lichen(c, 14, -17, 3.8, T.li2, r);
    if (s === 2) snowcap(c, [2, -36, 13, -47, 27, -53, 42, -54, 57, -51, 70, -43, 78, -33], 8, r);
    else {                                  // moss cushion draped over the shoulder, scalloped lower edge
      const M1 = K.mix(T.moss, '#12301F', 0.42);
      blob(c, [27, -53, 40, -57.5, 56, -56, 69, -48, 78, -36, 80, -27, 75, -25, 70, -31, 65, -30, 60, -38, 53, -37, 48, -45, 40, -43, 35, -49], M1);
      blob(c, [27, -53.5, 40, -58, 56, -56.5, 68, -48.5, 76, -37, 77, -31, 72, -33, 66, -35, 60, -42, 53, -41, 47, -48, 39, -46.5, 34, -51], T.moss);
      for (let i = 0; i < 6; i++) { const f = i / 5, x = lerp(33, 70, f), y = -lerp(56, 45, f * f); if (i !== 2) lick(c, x + r() * 3, y + r() * 4 - 1, 7 + r() * 8, 3.4, 0.2 + f * 0.6, 0.9, i % 2 ? T.mossL : K.mix(T.moss, T.mossL, 0.5), null); }
    }
    footing(c, 0, 84, s, r);
  }

  function hayTier(c, y, x0, x1, drop, H, r) {
    const w = x1 - x0, n = Math.round(w / 9.5);
    const sil = [x0 - 1, y + 6, x0 + 4, y - 7, x0 + w * 0.3, y - 11, x0 + w * 0.6, y - 10, x1 - 5, y - 8, x1 + 1, y + 5];
    for (let i = 5; i >= 0; i--) sil.push(x0 + w * (i + 0.4) / 6, y + drop * (0.72 + r() * 0.12));
    blob(c, sil, H.s);
    for (let i = 0; i < n + 2; i++) {       // long under-strands make the ragged hem
      const f = i / (n + 1), side = f - 0.5;
      lick(c, lerp(x0 + 3, x1 - 3, f), y + 2, drop * (0.95 + r() * 0.3), 8.5, PI / 2 - side * 0.5, -side * 0.9 + (r() - 0.5) * 0.9, i % 2 ? H.s : K.mix(H.s, H.d, 0.4), null);
    }
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
      const f = (i + (pass ? 0.5 : 0)) / (n - 0.5), x = lerp(x0 + 5, x1 - 6, f), side = f - 0.5, dir = side + (r() - 0.5) * 0.9;
      const len = drop * (pass ? 0.72 : 1.0) * (0.86 + r() * 0.3), col = pass ? H.b : (i % 3 ? H.b : K.mix(H.b, H.s, 0.55));
      lick(c, x, y - 6 + pass * 2 + Math.abs(side) * 5, len, pass ? 8.6 : 10.4, PI / 2 - side * 0.55, -dir * 1.15, col, pass || i % 2 === 0 ? H.l : null);
    }
    for (let i = 0; i < 4; i++) lick(c, lerp(x0 + 12, x1 - 18, (i + r() * 0.7) / 4), y + 5, drop * 0.55, 2.4, PI / 2, (r() - 0.5) * 1.2, H.s, null);
    for (let i = 0; i < 6; i++) { const x = lerp(x0 + 6, x1 - 22, i / 5); lick(c, x, y - 6.5, 17, 4, -0.12 + i * 0.05, 0.25, H.l, null); }   // light along the ridge
  }

  function paintHay(c, s, r, broken) {
    const H = HAY[s], T = WOOD[s];
    patch(c, 64, 70, 10, s);
    if (broken) {
      pole(c, 20, 0, 54, -40, 7, T, r); pole(c, 104, 1, 88, -34, 7, T, r);
      hayTier(c, -20, 4, 124, 24, H, r); hayTier(c, -30, 32, 100, 26, H, r);
      footing(c, 0, 128, s, r); return;
    }
    const D = { l: T.b, b: T.s, s: T.d, d: T.d };
    pole(c, 20, 3, 17, -124, 7.5, T, r); pole(c, 109, 3, 112, -121, 7.5, T, r); pole(c, 64, 3, 64, -127, 7.5, T, r);
    pole(c, 40, 2, 62, -36, 6, D, r); pole(c, 88, 2, 68, -36, 6, D, r);
    cut(c, [8, -24, 120, -24, 122, -100, 6, -100], H.d, 3);
    hayTier(c, -39, 2, 126, 33, H, r);
    hayTier(c, -73, 3, 125, 34, H, r);
    hayTier(c, -107, 5, 123, 34, H, r);
    if (s === 2) {
      snowcap(c, [3, -108, 22, -114, 42, -116, 64, -115, 86, -116, 106, -113, 125, -107], 7, r);
      snowcap(c, [-1, -74, 6, -79, 14, -78, 20, -73], 4, r); snowcap(c, [106, -73, 113, -78, 121, -79, 128, -74], 4, r);
      snowcap(c, [-1, -40, 6, -45, 14, -44, 20, -39], 4, r); snowcap(c, [106, -39, 113, -44, 121, -45, 128, -40], 4, r);
    }
    // pole tips stand clear of the top tier
    pole(c, 17.4, -112, 17, -126, 7.5, T, r); pole(c, 64, -114, 64, -129, 7.5, T, r); pole(c, 111.6, -111, 112, -124, 7.5, T, r);
    if (s === 2) for (const q of [[17, -126], [64, -129], [112, -124]]) snowcap(c, [q[0] - 6, q[1] + 1, q[0], q[1] - 1, q[0] + 6, q[1] + 1], 4.5, r);
    footing(c, 0, 128, s, r);
  }

  /* --------------------------------------------------------------------- goose */

  const GOOSE = [
    { w: '#FFFBF1', b: '#F1E9DA', s: '#A9AEBC', g: '#6C7284', gl: '#C9CEDA', gd: '#3B4054' },
    { w: '#FFFBF1', b: '#F1E7D8', s: '#A59FA8', g: '#69677A', gl: '#CFCBD4', gd: '#38354A' },
    { w: '#F4F8FF', b: '#DCE5F3', s: '#8196BC', g: '#4A5A80', gl: '#AEBFDC', gd: '#26314F' },
    { w: '#FFFFFA', b: '#F0EADF', s: '#929BAB', g: '#565E73', gl: '#BBC3D1', gd: '#2F3548' }
  ];
  const BEAK = '#EE7F1E', BEAKD = '#B9500F', BEAKL = '#FBB25A';

  // pose: step (rad), hiss 0..1, flap 0..1 (wing lift), fly (bool)
  function drawGoose(c, s, step, hiss, flap, fly, t) {
    const G = GOOSE[s], rock = fly ? 0 : sin(step) * 0.075, bob = fly ? 0 : -Math.abs(cos(step)) * 2.2;
    // feet
    for (let i = 0; i < 2; i++) {
      const ph = step + i * PI, fx = fly ? 48 + i * 7 : 37 + cos(ph) * 8 + i * 2, up = fly ? 16 + i * 2 : Math.max(0, sin(ph)) * 6;
      const col = i ? BEAK : BEAKD;
      brush(c, 39 + i * 3, -16 + bob, fx + 1, -up - 2, 4.4, 3.2, fly ? -2 : 1, col);
      cut(c, fly ? [fx - 1, -up - 3, fx + 10, -up - 1, fx + 9, -up + 5, fx + 1, -up + 1] : [fx - 9, -up + 1, fx - 1, -up - 4.5, fx + 4, -up - 2, fx + 3.4, -up + 1.4], col, 1);
      if (i) brush(c, fx - 6, -up, fx + 1, -up - 2.4, 0.9, 0.5, 0, BEAKL);
    }
    c.save();
    c.translate(38, -20 + bob); c.rotate(rock); c.translate(-38, 20);
    // far wing
    const part = (l, px, py, a) => { c.save(); c.translate(px, py); if (a) c.rotate(a); K.blit(c, l, -px, -py - 90); c.restore(); };
    part(baked('gf' + s, 90, 90, (q) => { q.translate(0, 90); for (let i = 3; i >= 0; i--) lick(q, 32 + i * 1.6, -36, 25 + i * 2.2, 9.5, -1.95 + i * 0.26, 0.55, G.gd, i % 2 ? G.g : null, 0.5); }), 34, -36, flap * -0.38);
    // tail
    part(baked('gt' + s, 90, 90, (q) => { q.translate(0, 90); for (let i = 0; i < 3; i++) lick(q, 48, -28 + i * 3.4, 18 - i * 2, 7.5, -0.5 + i * 0.3, -0.5, i === 1 ? G.gl : G.g, i ? null : G.gl, 0.45); }), 48, -26, sin(step * 2) * 0.09);
    // body: shade, base, lit chest
    blob(c, [13, -29, 18, -39, 32, -42, 47, -38, 58, -34, 55, -22, 46, -13, 32, -10, 19, -15], G.s);
    blob(c, [13, -30, 18, -39, 32, -42, 46, -38, 54, -33, 47, -25, 36, -19, 24, -17, 16, -21], G.b);
    blob(c, [13.5, -30, 19, -38, 28, -40, 30, -34, 25, -26, 19, -21, 15, -24], G.w);
    brush(c, 27, -14, 40, -14.5, 2.2, 0.8, 1.5, G.b);
    // near wing: half raised, long painted primaries
    part(baked('gn' + s, 90, 90, (q) => {
      q.translate(0, 90);
      for (let i = 4; i >= 0; i--) lick(q, 30 + i * 2.7, -34 + i * 0.8, 29.5 - i * 1.6, 10.5, -1.5 + i * 0.28, 0.6, i % 2 ? G.gd : G.g, G.gl, 0.5);
      for (let i = 2; i >= 0; i--) lick(q, 28 + i * 3.6, -31 + i * 1.2, 17 - i, 9.5, -1.2 + i * 0.36, 0.55, i === 1 ? G.gl : G.b, G.w, 0.6);
    }), 31, -32, flap * -0.52);
    // neck and head
    const hx = lerp(8, -7, hiss), hy = lerp(-57, -44, hiss) + (fly ? 4 : 0), nx = 21, ny = -31;
    const bx = lerp(13, 8, hiss), by = lerp(-34, -29, hiss), qx = lerp(17, 6, hiss), qy = lerp(-52, -50, hiss);
    const N = (u) => { const v = 1 - u; return [v * v * v * nx + 3 * v * v * u * bx + 3 * v * u * u * qx + u * u * u * (hx + 3), v * v * v * ny + 3 * v * v * u * by + 3 * v * u * u * qy + u * u * u * hy]; };
    const N2 = (u) => { const p = N(u); return [p[0] - 1.5, p[1] - 0.8]; };
    ribbon(c, (u) => N(0.1 + u * 0.9), 14, 15, 8, G.s); dot(c, 21.5, -31, 7.6, G.b); ribbon(c, N2, 14, 13, 6, G.w); dot(c, 19.4, -30.6, 6.6, G.w);
    if (s === 2) {        // winter scarf
      const a = N(0.34), b = N(0.5), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), fl = sin(t * 9) * 0.22;
      lick(c, a[0] + 4, a[1] + 1, 19, 8, 0.75 + fl * 0.7, -0.7, C.redDeep, C.red, 0.75);
      lick(c, a[0] + 4, a[1] - 1, 25, 8.5, 0.35 + fl, -0.75 + fl, C.red, C.redLight, 0.8);
      c.save(); c.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); c.rotate(ang);
      cut(c, [-5.5, -8, 5, -7, 5.5, 7, -5, 8], C.red, 3); cut(c, [-2, -8, 1, -7.6, 1.6, 7.4, -1.6, 7.8], C.chalk, 0.6);
      c.restore();
    }
    const nod = lerp(0.12, -0.16, hiss);
    c.save(); c.translate(hx, hy); c.rotate(nod);
    const op = 1.5 + hiss * 4.5;
    // open bill
    cut(c, [-5, 0, -17, 2 + op * 0.6, -15, 4.6 + op * 0.6, -4, 4.6], BEAKD, 1.2);
    if (hiss > 0.25) brush(c, -5, 2, -13.5, 2 + op * 0.25, 2, 1, -0.6, C.pink);
    blob(c, [7, -1, 4, -6, -2, -6.6, -7, -3, -7, 2, -1, 5.4, 5, 4], G.s);
    blob(c, [5, -2, 2, -6, -3, -6.4, -7, -3, -6.6, 1, -1, 3.2, 4, 1.6], G.w);
    cut(c, [-5.4, -4.4, -11, -3, -18.4, 0.6 - op * 0.25, -16.6, 2 - op * 0.2, -5.6, 1.8], BEAK, 1.2);
    brush(c, -7, -2.8, -14, -0.6 - op * 0.2, 1.3, 0.5, 0, BEAKL);
    dot(c, -1.6, -1.6, 1.75, C.black);
    brush(c, 2.6, -5.6, -5.4, -2.9, 1.9, 1, 0.3, C.black);       // furious eyebrow
    if (s === 0) {        // midsummer crown
      const f = [[6, -4, C.leaf], [4.6, -6.6, '#F6CB3C'], [1.2, -8, C.leaf], [-1.6, -8.2, C.red], [-4.6, -7, C.leaf], [2.6, -8.8, '#FFFFFF']];
      for (const q of f) dot(c, q[0], q[1], 2.3, q[2]);
    }
    c.restore();
    c.restore();
  }

  /* ------------------------------------------------------------------- pickups */

  function paintApple(c) {
    c.save(); c.translate(26, 27);
    const P = (k, dx, dy) => [0, -13, 7, -16, 14.5, -12, 17.5, -2, 14, 9, 6, 16, 0, 14.5, -6, 16, -14, 9, -17.5, -2, -14.5, -12, -7, -16].map((v, i) => v * k + (i % 2 ? dy : dx));
    blob(c, P(1.14, 0, 0), C.chalk);
    blob(c, P(1, 0, 0), C.redDeep);
    blob(c, P(0.93, -1, -0.8), C.red);
    K.comma(c, -9.5, -6.5, 17, 7.5, 1.45, -0.42, '#F0A63A', '#FBD98A');
    K.comma(c, -4, -8.5, 13, 4.2, 1.42, -0.2, C.redLight);
    K.comma(c, 8, -9, 17, 4.4, 1.62, 0.42, '#7A150F');
    K.comma(c, -11.4, -5.4, 9.5, 3.4, 1.7, -0.3, '#FFF8E8');
    blob(c, [-5, -12.5, 0, -10.4, 5, -12.6, 0, -13.8], '#6E130E');
    brush(c, 0, -11, 2.5, -20.5, 2.4, 3.2, 1.6, '#4A2A18');
    c.save(); c.translate(2, -16.5); c.rotate(-0.42);
    leafMark(c, -1.6, 0, 20, 0, C.chalk, C.chalk); leafMark(c, 0, 0, 16.5, 0, '#2F7A3E', '#9CCB5B');
    c.restore();
    c.restore();
  }

  function paintShoe(c) {
    c.save(); c.translate(29, 29); c.rotate(0.14);
    const U = (k, w) => {          // horseshoe, open end down... lucky side up: opening at the top
      const f = (u) => { const a = -PI / 2 + 0.74 + u * (TAU - 1.48), up = Math.max(0, -sin(a)); return [cos(a) * 14.8 * k * (1 - 0.06 * up), sin(a) * 15.6 * k + 0.8 - up * up * 5]; };
      return [f, w];
    };
    const band = (k, w, ox, oy, col) => { const f = U(k, w)[0]; c.save(); c.translate(ox, oy); ribbon(c, f, 30, w, w, col); const a = f(0), b = f(1); dot(c, a[0], a[1], w * 0.53, col); dot(c, b[0], b[1], w * 0.53, col); c.restore(); };
    band(1, 14.8, 0.2, 0.3, C.chalk);
    blob(c, [-8, -17, 0, -15, 8, -17, 11, -6, 11, 3, 6, 11, 0, 13, -6, 11, -11, 3, -11, -6], C.blueDeep);   // painted ground inside the bow
    band(1, 11, 0.7, 0.8, '#6B2F10');
    band(1, 9.2, -0.6, -0.7, '#F2B22E');
    // loaded-brush light on the upper left of the band
    const f = U(1.13, 0)[0];
    ribbon(c, (u) => f(0.56 + u * 0.4), 14, 1.2, 3.6, '#FFEDB4');
    ribbon(c, (u) => U(0.87, 0)[0](0.06 + u * 0.36), 14, 1, 2.2, '#FBD064');
    for (let i = 0; i < 7; i++) { if (i === 3) continue; const p = U(1, 0)[0](0.08 + i * 0.14); dot(c, p[0], p[1], 1.75, '#6B2A10'); }
    // a tiny flower in the bow
    const p = U(1, 0)[0](0.5);
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - PI / 2; dot(c, p[0] + cos(a) * 3.1, p[1] + sin(a) * 3.1, 2.3, C.red); }
    dot(c, p[0], p[1], 1.8, C.chalk);
    c.restore();
  }

  /* --------------------------------------------------------------- sprite cache */

  let DPR = clamp(Math.ceil((window.devicePixelRatio || 1) * 4 - 0.1) / 4, 1, 2);
  const cache = new Map();
  const PAD = 16, MAXSPR = 60;
  function baked(key, w, h, paint) {
    let l = cache.get(key);
    if (!l) {
      if (cache.size >= MAXSPR) cache.delete(cache.keys().next().value);
      l = K.layer(w, h, DPR);
      paint(l.ctx);
      cache.set(key, l);
    }
    return l;
  }
  function setDpr(d) {
    d = clamp(Math.ceil((d || 1) * 4 - 0.1) / 4, 1, 2);       // quarter steps, so dragging a window edge does not rebake every frame
    if (Math.abs(d - DPR) > 0.01) { DPR = d; cache.clear(); atlas = null; }
  }

  const SIZE = { fence: [96, 80], logs: [124, 60], stone: [84, 54], hay: [128, 122], goose: [62, 64], apple: [34, 34], shoe: [42, 42] };
  const PAINT = { fence: paintFence, logs: paintLogs, stone: paintStone, hay: paintHay };
  const seasonOf = (s) => Math.round(K.mod(s || 0, 4)) % 4;

  function obstacle(kind, s, v, broken) {
    const z = SIZE[kind];
    return baked(kind + s + v + (broken ? 'x' : ''), z[0] + PAD * 2, z[1] + PAD + 18 + 14, (c) => {
      c.translate(PAD, z[1] + PAD + 4);
      PAINT[kind](c, s, K.rng(11 + v * 17 + z[0]), broken);
    });
  }

  K.Props = {
    sizes: SIZE,
    draw(ctx, p, e) {
      const s = seasonOf(e.season), k = p.kind, z = SIZE[k];
      if (!z) return;
      const seed = p.seed || 0;
      if (PAINT[k]) {
        const l = obstacle(k, s, Math.floor(Math.abs(seed) * (Math.abs(seed) < 1 ? 997 : 1)) % 3, p.broken);
        K.blit(ctx, l, p.x - PAD, p.y - z[1] - PAD - 4);
        return;
      }
      const t = e.t + (seed % 97) * 1.37;
      if (k === 'goose') {
        if (p.broken) return;    // it has flown: K.Fx 'smash' sends it off over the horse's back
        ctx.save();
        ctx.translate(p.x, p.y);
        patch(ctx, 36, 25, 6, s);
        const slow = e.calm ? 0.6 : 1, h = ease(clamp(0.5 + 0.85 * sin(t * 3.1 * slow), 0, 1));
        drawGoose(ctx, s, t * 10.5 * slow, h, h * 0.55 + (e.calm ? 0 : h * 0.14 * sin(t * 26)), false, e.t);
        ctx.restore();
        return;
      }
      // pickups: painted object inside a slow ring of chalk and blue commas
      const bob = sin(t * 2.6) * (e.calm ? 1.5 : 3.5), apple = k === 'apple';
      const ring = baked('ring' + k + s, 84, 84, (c) => {
        const n = 10, R = apple ? 26 : 30;
        for (let i = 0; i < n; i++) {
          const a = i / n * TAU, q = i % 2;
          K.comma(c, 42 + cos(a) * R, 42 + sin(a) * R, q ? 9 : 12, q ? 4 : 5, a + 1.9, 0.5, q ? [C.red, C.blueDeep, C.ochre, C.red][s] : s === 3 ? C.blue : C.chalk);
        }
      });
      const obj = apple ? baked('apple', 52, 54, paintApple) : baked('shoe', 58, 58, paintShoe);
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      ctx.save(); ctx.rotate(t * (e.calm ? 0.15 : 0.7)); K.blit(ctx, ring, -42, -42); ctx.restore();
      ctx.rotate(sin(t * 2.1) * 0.1);
      K.blit(ctx, obj, -obj.w / 2, -obj.h / 2);
      ctx.restore();
    }
  };

  /* ================================================================ EFFECTS ==== */
  /* ------------------------------------------------------------ painted flowers */

  function petal(c, a, r0, r1, w, base, light, chalk) {
    c.save(); c.rotate(a);
    const L = r1 - r0;
    c.fillStyle = base; c.beginPath();
    c.moveTo(r0, -w * 0.16);
    c.bezierCurveTo(r0 + L * 0.3, -w * 0.62, r1 + L * 0.02, -w * 0.72, r1, 0);
    c.bezierCurveTo(r1 + L * 0.02, w * 0.72, r0 + L * 0.3, w * 0.62, r0, w * 0.16);
    c.fill();
    if (light) {
      c.fillStyle = light; c.beginPath();
      c.moveTo(r0 + L * 0.14, -w * 0.2);
      c.bezierCurveTo(r0 + L * 0.42, -w * 0.52, r1 - L * 0.04, -w * 0.56, r1 - L * 0.06, -w * 0.02);
      c.bezierCurveTo(r1 - L * 0.22, -w * 0.26, r0 + L * 0.5, -w * 0.2, r0 + L * 0.14, -w * 0.2);
      c.fill();
    }
    if (chalk) K.comma(c, r1 - L * 0.17, w * 0.08, L * 0.62, w * 0.2, PI, -0.12, chalk);
    c.restore();
  }

  function rosette(c, R, n, q) {
    for (let i = 0; i < n; i++) petal(c, (i + 0.5) / n * TAU, R * 0.2, R, R * 0.74, q.back, null, null);
    for (let i = 0; i < n; i++) petal(c, i / n * TAU, R * 0.2, R * 0.93, R * 0.62, q.base, q.light, C.chalk);
    for (let i = 0; i < n; i++) petal(c, (i + 0.5) / n * TAU, R * 0.12, R * 0.52, R * 0.32, q.in, q.inL, null);
    dot(c, 0, 0, R * 0.25, q.eye);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; dot(c, cos(a) * R * 0.17, sin(a) * R * 0.17, R * 0.042, C.chalk); }
    dot(c, 0, 0, R * 0.075, q.pip);
  }

  // The kurbits itself: a gourd flower stacked in tiers with a plume. Base at (0,0), about 100 tall.
  function gourd(c, q) {
    for (let i = 0; i < 2; i++) { const d = i ? 1 : -1; K.comma(c, d * 5, 0, 34, 12, -PI / 2 + d * 1.15, d * 0.7, C.leaf, C.leafLight); }
    for (let i = -4; i <= 4; i++) {     // plume
      const a = -PI / 2 + i * 0.24, k = Math.abs(i);
      K.comma(c, cos(a) * 14, -56 + sin(a) * 6, 46 - k * 3.5, 11, a, i * 0.09, k % 2 ? q.p2 : q.p1, k % 2 ? q.p2L : q.p1L);
      dot(c, cos(a) * (62 - k * 3) * 0.98, -58 + sin(a) * (50 - k * 3), 2.4, k % 2 ? C.ochre : C.chalk);
    }
    for (let i = -3; i <= 3; i++) petalAt(c, i * 5.5, -44, -PI / 2 + i * 0.36, 25, 17, q.t3, q.t3L, C.chalk);   // collar
    blob(c, [-23, -20, -21, -37, -9, -48, 9, -48, 21, -37, 23, -20, 12, -6, -12, -6], q.b1D);           // bulb
    blob(c, [-22, -21, -20, -37, -9, -47, 6, -47, 13, -36, 13, -20, 5, -8, -12, -7], q.b1);
    for (let i = -2; i <= 2; i++) K.comma(c, i * 7.6, -41 + Math.abs(i) * 3, 27 - Math.abs(i) * 3, 5, PI / 2 + i * -0.12, i * 0.16, i % 2 ? q.b1L : C.chalk);
    for (let i = -3; i <= 3; i++) petalAt(c, i * 6, -9, -PI / 2 + i * 0.5, 20, 14, q.t1, q.t1L, C.chalk);       // skirt
    for (let i = -3; i <= 3; i++) dot(c, i * 5.4, -6 + Math.abs(i) * 1.4, 1.9, C.chalk);
  }
  function petalAt(c, x, y, a, len, w, b, l, ch) { c.save(); c.translate(x, y); petal(c, a, 0, len, w, b, l, ch); c.restore(); }

  function tulip(c, q) {        // base at 0,0, about 60 tall
    for (let i = -2; i <= 2; i++) { const a = -PI / 2 + i * 0.2; K.comma(c, i * 2, -28, 32, 5, a, i * 0.1, q.st, null); dot(c, cos(a) * 36 + i * 2, -28 + sin(a) * 35, 2.5, i % 2 ? C.chalk : C.ochre); }
    petalAt(c, 0, -4, -PI / 2, 46, 26, q.back, null, null);
    petalAt(c, -5, -2, -PI / 2 - 0.5, 48, 24, q.b, q.l, C.chalk); petalAt(c, 5, -2, -PI / 2 + 0.5, 48, 24, q.b, q.l, C.chalk);
    petalAt(c, 0, 0, -PI / 2, 36, 25, q.f, q.fl, C.chalk);
    for (let d = -1; d <= 1; d += 2) lick(c, d * 7, -6, 47, 13, -PI / 2 + d * 0.62, d * 1.85, q.b, q.l);
    for (let i = -1; i <= 1; i++) K.comma(c, i * 6, 0, 17, 7, -PI / 2 + i * 0.75, i * 0.5, C.leaf, C.leafLight);
  }

  function palmette(c, q) {     // base at 0,0, half-round fan about 62 tall
    for (let i = -5; i <= 5; i++) { const a = -PI / 2 + i * 0.3, k = Math.abs(i) % 2; K.comma(c, cos(a) * 54, 0 + sin(a) * 54, 44, 14.5, a + PI, i * 0.05 + 0.05, k ? q.a : q.b, k ? q.aL : q.bL); }
    for (let i = -4; i <= 4; i++) { const a = -PI / 2 + i * 0.33; K.comma(c, cos(a) * 34, sin(a) * 34, 26, 8.5, a + PI, 0.05, i % 2 ? C.chalk : q.c, i % 2 ? null : q.cL); }
    for (let i = -5; i < 5; i++) { const a = -PI / 2 + (i + 0.5) * 0.3; dot(c, cos(a) * 61, sin(a) * 61, 2.3, C.chalk); }
    blob(c, [-15, 0, -13, -12, 0, -18, 13, -12, 15, 0, 0, 6], q.eye);
    for (let i = -2; i <= 2; i++) { const a = -PI / 2 + i * 0.55; dot(c, cos(a) * 10, -1 + sin(a) * 10, 1.8, C.chalk); }
  }

  function bud(c, b, l) { petalAt(c, 0, 0, -PI / 2, 22, 13, b, l, C.chalk); K.comma(c, -2, 1, 13, 5.5, -PI / 2 - 0.5, -0.5, C.leaf, C.leafLight); K.comma(c, 2, 1, 13, 5.5, -PI / 2 + 0.5, 0.5, C.leafDeep, C.leaf); }

  // Leafage. All rooted at 0,0.
  const LG = [[C.leafDeep, C.leaf], [C.leaf, C.leafLight], ['#2C6A5E', '#8FC0A0']];
  function stemUp(c, h, bend, pairs) {
    const f = (u) => [sin(u * PI) * bend, -h * u];
    for (let d = -1; d <= 1; d += 2) lick(c, d * 3, 0, 46, 13, -PI / 2 + d * 0.95, d * 1.35, C.leafDeep, C.leaf);
    ribbon(c, f, 12, 6, 3.4, C.leafDeep); ribbon(c, (u) => { const p = f(u); return [p[0] - 1.1, p[1]]; }, 12, 1.8, 1, C.leafLight);
    for (let i = 0; i < pairs; i++) {       // fronds rise with the stem, then curl out and over
      const p = f(0.04 + i / pairs * 0.66), k = 1 - i / pairs * 0.42;
      for (let d = -1; d <= 1; d += 2) {
        const g = LG[(i + (d > 0 ? 1 : 0)) % 3 ? (i + (d > 0 ? 1 : 0)) % 3 : 1];
        lick(c, p[0] + d * 1.5, p[1], (h * 0.46 + 20) * k, 13 * k, -PI / 2 + d * 0.42, d * 2.25, g[0], g[1]);
      }
    }
    for (let d = -1; d <= 1; d += 2) lick(c, d * 4, -7, 17, 3.6, -PI / 2 + d * 0.75, d * 1.5, C.chalk, null);
  }
  function scroll(c, R) {       // acanthus scroll curling to the right; the eye sits at (R*1.12,-R*0.98)
    const ex = R * 1.12, ey = -R * 0.98, A = PI * 0.82, T = TAU * 1.08;
    const f = (u) => { const a = A + u * T, q = R * (1.12 - 0.86 * u); return [ex + cos(a) * q, ey + sin(a) * q * 0.94 + (1 - u) * (1 - u) * R * 0.42]; };
    lick(c, 2, 0, R * 1.45, 13, -0.5, 0.8, C.leaf, C.leafLight);
    lick(c, -1, 0, R * 1.3, 12.5, -PI / 2 - 0.3, -1.9, C.leaf, C.leafLight);
    for (let i = 7; i >= 0; i--) {
      const u = 0.06 + i * 0.09, p = f(u), a = A + u * T, g = LG[i % 3 ? i % 3 : 1], k = 1 - i * 0.07;
      lick(c, p[0], p[1], R * 0.78 * k, 11.5 * k, a + 0.85, -1.35, g[0], g[1]);
    }
    ribbon(c, f, 34, 7.5, 2.6, C.leafDeep);
    ribbon(c, (u) => { const p = f(0.02 + u * 0.86); return [p[0] - 0.9, p[1] - 0.9]; }, 34, 2.4, 1, C.leafLight);
    for (let i = 0; i < 5; i++) { const p = f(0.12 + i * 0.13); dot(c, p[0], p[1], 1.2, C.chalk); }
  }
  function bush(c) {
    for (let i = 4; i >= 1; i--) for (let d = -1; d <= 1; d += 2) { const g = LG[i % 3 ? i % 3 : 1]; lick(c, d * i * 1.6, 0, 47 - i * 1.5, 13, -PI / 2 + d * i * 0.27, d * (0.7 + i * 0.32), g[0], g[1]); }
    lick(c, 0, 0, 40, 12, -PI / 2 - 0.05, 0.3, C.leaf, C.leafLight);
    for (let d = -1; d <= 1; d += 2) lick(c, d * 5, -8, 20, 3.8, -PI / 2 + d * 0.7, d * 1.4, C.chalk, null);
    for (const q of [[-30, -40, -5], [31, -42, 5], [-15, -50, -3], [17, -49, 3]]) {      // dotted sprigs fill the gaps in the border
      brush(c, q[0] * 0.15, -4, q[0], q[1], 2, 1.2, q[2], C.leafDeep);
      dot(c, q[0], q[1], 3, C.chalk); dot(c, q[0] * 0.92 + 4.5, q[1] + 6, 2.2, C.ochre); dot(c, q[0] * 0.92 - 4.5, q[1] + 5, 2.2, C.pink);
    }
  }
  function tri(c) {             // three wiry stems for buds: tips at (-24,-46) (3,-62) (27,-42)
    for (const q of [[-24, -46, 9], [27, -42, -9], [3, -62, 3]]) { brush(c, 0, 0, q[0], q[1], 4.6, 2.4, q[2], C.leafDeep); brush(c, -0.8, -4, q[0] - 0.8, q[1], 1.4, 0.8, q[2], C.leafLight); }
    for (let i = 2; i >= 0; i--) for (let d = -1; d <= 1; d += 2) { const g = LG[(i + 1) % 3 ? (i + 1) % 3 : 2]; lick(c, d * 2, 0, 24 + i * 7, 11.5, -PI / 2 + d * (0.25 + i * 0.36), d * 1.7, g[0], g[1]); }
  }

  /* --------------------------------------------------------------- sprite atlas */

  let atlas = null;             // {canvas, s:{name:{sx,sy,sw,sh,ax,ay,w,h}}}
  const COMMA = {
    sand: ['#C9A272', '#FBF0D2'], earth: ['#AB8152', '#F0D9AE'], clay: ['#9A6B42', '#E3BE8C'], snow: ['#BFD3EC', '#FFFFFF'], silt: ['#A9927A', '#F0E6D2'],
    grass: [C.leaf, C.leafLight], leafD: [C.leafDeep, C.leaf], chalk: [C.chalk, '#FFFFFF'], red: [C.red, '#F08A6E'], redD: [C.redDeep, C.red],
    ochre: ['#E2A22B', '#FBE09A'], ochreD: [C.ochreDeep, C.ochre], blue: [C.blue, '#A9D0E6'], blueL: ['#6FA6CB', '#F1F7F8'], deep: [C.blueDeep, '#4C86B8'],
    pink: [C.pink, '#FBDCD6'], hay: ['#D8AE4E', '#FBE7A6'], hayD: ['#9A6A25', '#DDB45A'], amber: ['#D9822B', '#F7C66A']
  };
  function sliver(c, L, w, b, l, d) {      // torn wood: one split end, one needle end
    cut(c, [0, 0, L * 0.05, -w * 0.42, L * 0.55, -w * 0.5, L * 0.8, -w * 0.28, L, -w * 0.1, L * 0.8, w * 0.02, L * 0.9, w * 0.3, L * 0.58, w * 0.36, L * 0.1, w * 0.5, L * 0.13, w * 0.12], d, 0.8);
    cut(c, [0, 0, L * 0.05, -w * 0.42, L * 0.55, -w * 0.5, L * 0.8, -w * 0.28, L, -w * 0.1, L * 0.8, 0, L * 0.86, w * 0.2, L * 0.5, w * 0.2, L * 0.12, w * 0.24], b, 0.8);
    cut(c, [L * 0.01, -w * 0.08, L * 0.05, -w * 0.42, L * 0.55, -w * 0.5, L * 0.8, -w * 0.28, L * 0.96, -w * 0.12, L * 0.5, -w * 0.12], l, 0.6);
  }

  function defs() {
    const d = [], add = (n, w, h, ax, ay, p) => d.push({ n, w, h, ax, ay, p });
    for (const k in COMMA) for (let v = 0; v < 2; v++) add('c_' + k + v, 46, 42, 6, 10, (c) => lick(c, 0, 0, 38, v ? 12 : 12.5, 0, v ? 1.75 : 0.55, COMMA[k][0], COMMA[k][1]));
    for (const k of ['sand', 'earth', 'clay', 'silt', 'snow', 'blueL']) add('d_' + k, 44, 36, 6, 28, (c) => lick(c, 0, 0, 58, 12, 0.12, -4.5, COMMA[k][0], COMMA[k][1], -0.35));
    for (let v = 0; v < 3; v++) {
      const W = WOOD[0];
      add('wood' + v, 60, 16, 28, 8, (c) => { c.translate(-27, 0); sliver(c, 54 - v * 13, 10 - v, W.b, W.l, W.s); });
      add('ochrewood' + v, 46, 18, 21, 9, (c) => { c.translate(-20, 0); sliver(c, 40 - v * 8, 11, '#E0A047', '#FBDFA2', '#8A5216'); });
      add('bark' + v, 40, 24, 18, 12, (c) => {
        c.translate(-16, 0); cut(c, [0, -7, 14, -9 + v, 31 - v * 3, -6, 33 - v * 4, 6, 18, 8, 2, 6], '#A2938F', 2.5); cut(c, [0, -7, 14, -9 + v, 31 - v * 3, -6, 30 - v * 3, 1, 2, 2], '#FBF4E6', 2);
        brush(c, 7, -5, 8, 3, 2.2, 0.8, -1, C.black); brush(c, 16, -3, 17, 4, 2.8, 1, -1, C.black); brush(c, 24 - v, -5, 25 - v, 0, 2, 0.7, -1, C.black);
      });
      add('chip' + v, 32, 28, 16, 14, (c) => {
        const q = [[-12, 4, -7, -9, 6, -11, 13, 1, 5, 11, -7, 10], [-10, -4, 2, -10, 12, -3, 8, 9, -6, 8], [-13, 2, -3, -9, 9, -7, 11, 5, -2, 10]][v];
        cut(c, q, '#454E5F', 2); cut(c, q.map((n, i) => n * 0.8 - (i % 2 ? 1.6 : 1.6)), '#8993A0', 2); cut(c, [q[0] * 0.7, q[1] - 3, q[2] * 0.9, q[3] * 0.9, q[4] * 0.6, q[5] * 0.8, 0, -1], '#D3D8D4', 1.5);
        if (v === 1) K.comma(c, 3, 1, 7, 3.6, 0.5, 0.4, '#E9C65A');
      });
      add('feather' + v, 40, 22, 18, 11, (c) => {
        const b = ['#F1E9DA', '#C9CEDA', '#8089A0'][v], l = ['#FFFFFF', '#F4F6FA', '#D5DAE4'][v], w = 1 - v * 0.12;
        c.fillStyle = b; c.beginPath(); c.moveTo(-14, 0); c.bezierCurveTo(-8, -11 * w, 10, -11 * w, 18, -4); c.bezierCurveTo(12, 6, -4, 9 * w, -14, 0); c.fill();
        c.fillStyle = l; c.beginPath(); c.moveTo(-13, -1); c.bezierCurveTo(-6, -10 * w, 9, -10 * w, 17, -4); c.bezierCurveTo(8, -3, -2, -2, -13, -1); c.fill();
        brush(c, -17, 1.4, 12, -3, 1.6, 0.5, 1, '#8A7F78'); brush(c, 2, 5.4, 6, 1, 1.4, 0.5, 0, '#8A7F78');
      });
    }
    add('withy', 30, 28, 8, 8, (c) => lick(c, 0, 0, 34, 4.6, 0, 3.2, '#8A4A22', '#D98B3E'));
    add('disc', 30, 30, 15, 15, (c) => logEnd(c, 0, 0, 13, 13, 0, K.rng(3)));
    add('pip', 14, 10, 5, 5, (c) => { K.comma(c, 0, 0, 7, 5, 0, 0.1, '#3B1D14', '#9A6238'); });
    const LF = [['#E2902B', '#F9CF72'], ['#C2461E', '#EE8752'], ['#F0C24E', '#FCE9A8'], ['#3E7F4B', '#8DB65B']];
    LF.forEach((k, i) => add('leaf' + i, 24, 18, 11, 9, (c) => { leafMark(c, -8, 0, 18, 0, k[0], k[1]); brush(c, -10.5, 1, -6, 0, 1.4, 0.9, 0, '#7A4A20'); }));
    [['#FFFFFF', '#F3D9D8'], ['#FBE4E2', '#EDAFB2'], ['#FFFDF6', '#D5E3EC']].forEach((k, i) => add('petal' + i, 18, 14, 9, 7, (c) => {
      blob(c, [-7, 0, -3, -5, 4, -4.6, 7, -1, 5.5, 0.6, 7, 2.4, 2, 5, -4, 3.6], k[1]); blob(c, [-6.6, -0.4, -3, -4.8, 4, -4.4, 6.6, -1, 1, 1.4, -4, 1.6], k[0]);
    }));
    for (let v = 0; v < 3; v++) add('flake' + v, 16, 16, 8, 8, (c) => {
      const r = K.rng(v + 41), p = []; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, q = 5.4 * (0.8 + r() * 0.35); p.push(cos(a) * q, sin(a) * q * 0.9); }
      blob(c, p, '#B9CDEA'); blob(c, p.map((n) => n * 0.8 - 0.7), '#FFFFFF');
    });
    add('mote', 14, 10, 5, 5, (c) => K.comma(c, 0, 0, 7, 5, 0, 0.3, '#F6D978', '#FFF8DC'));
    [['#F2D04A', '#FFF3B0', '#B7741B'], ['#3D7FC0', '#B9DDF0', '#16305A'], ['#D5502A', '#F7B05A', '#3A1712']].forEach((k, i) => add('wing' + i, 30, 34, 2, 19, (c) => {
      blob(c, [0, 0, 4, 6, 10, 13, 17, 11, 17, 4, 9, -1], k[2]); blob(c, [0, 0, 4, 5, 10, 11, 15, 9.6, 15, 3.6, 8, -1], k[0]);
      blob(c, [0, 0, 5, -10, 14, -17, 24, -16, 23, -6, 12, 1], k[2]); blob(c, [0, 0, 5, -9, 13, -15, 21, -14, 20, -6, 11, 0], k[0]);
      K.comma(c, 16, -11, 13, 5, 2.45, 0.2, k[1]); dot(c, 11, 7, 1.7, k[1]); dot(c, 18, -8.4, 1.8, i === 2 ? C.blue : k[2]);
    }));
    // flower heads
    const Q = {
      red: { back: C.redDeep, base: C.red, light: C.redLight, in: C.ochre, inL: '#FBE09A', eye: C.blueDeep, pip: C.ochre },
      blue: { back: C.blueDeep, base: C.blue, light: C.blueLight, in: C.chalk, inL: null, eye: C.red, pip: C.ochre },
      pink: { back: '#B8483F', base: C.pink, light: '#FBD3CC', in: C.red, inL: C.redLight, eye: C.ochre, pip: C.redDeep },
      ochre: { back: C.ochreDeep, base: C.ochre, light: '#FBE09A', in: C.red, inL: C.redLight, eye: C.blueDeep, pip: C.chalk }
    };
    add('h_red', 84, 84, 42, 42, (c) => rosette(c, 38, 8, Q.red));
    add('h_blue', 72, 72, 36, 36, (c) => rosette(c, 32, 7, Q.blue));
    add('h_pink', 76, 76, 38, 38, (c) => rosette(c, 34, 8, Q.pink));
    add('h_ochre', 48, 48, 24, 24, (c) => rosette(c, 21, 7, Q.ochre));
    add('g_red', 128, 130, 64, 120, (c) => gourd(c, { p1: C.red, p1L: '#F08A6E', p2: C.pink, p2L: '#FBDCD6', t3: C.ochre, t3L: '#FBE09A', b1: C.red, b1D: C.redDeep, b1L: C.pink, t1: C.blue, t1L: C.blueLight }));
    add('g_blue', 128, 130, 64, 120, (c) => gourd(c, { p1: C.ochre, p1L: '#FBE09A', p2: C.red, p2L: '#F08A6E', t3: C.pink, t3L: '#FBDCD6', b1: C.blue, b1D: C.blueDeep, b1L: C.blueLight, t1: C.red, t1L: C.redLight }));
    add('t_red', 96, 78, 48, 70, (c) => tulip(c, { st: C.ochre, back: C.redDeep, b: C.red, l: C.redLight, f: C.ochre, fl: '#FBE09A' }));
    add('t_blue', 96, 78, 48, 70, (c) => tulip(c, { st: C.red, back: C.blueDeep, b: C.blue, l: C.blueLight, f: C.pink, fl: '#FBDCD6' }));
    add('p_pink', 138, 80, 69, 70, (c) => palmette(c, { a: C.pink, aL: '#FBDCD6', b: C.red, bL: '#F08A6E', c: C.ochre, cL: '#FBE09A', eye: C.blueDeep }));
    add('p_ochre', 138, 80, 69, 70, (c) => palmette(c, { a: C.ochre, aL: '#FBE09A', b: C.blue, bL: C.blueLight, c: C.red, cL: C.redLight, eye: C.redDeep }));
    add('b_red', 26, 32, 13, 27, (c) => bud(c, C.red, C.redLight));
    add('b_blue', 26, 32, 13, 27, (c) => bud(c, C.blue, C.blueLight));
    add('b_ochre', 26, 32, 13, 27, (c) => bud(c, C.ochre, '#FBE09A'));
    // leafage
    add('s_tall', 132, 92, 66, 78, (c) => stemUp(c, 66, 5, 3));
    add('s_mid', 124, 78, 62, 64, (c) => stemUp(c, 50, -6, 2));
    add('s_scroll', 128, 112, 48, 98, (c) => scroll(c, 33));
    add('s_bush', 116, 66, 58, 52, bush);
    add('s_tri', 100, 84, 50, 70, tri);
    return d;
  }

  function bakeAtlas() {
    const d = defs().sort((a, b) => b.h - a.h), W = 1000, s = {};
    let x = 1, y = 1, row = 0;
    for (const q of d) {
      if (x + q.w + 2 > W) { x = 1; y += row + 2; row = 0; }
      q.x = x; q.y = y; x += q.w + 2; row = Math.max(row, q.h);
    }
    const l = K.layer(W, y + row + 2, DPR), c = l.ctx;
    for (const q of d) {
      c.save(); c.beginPath(); c.rect(q.x, q.y, q.w, q.h); c.clip();
      c.translate(q.x + q.ax, q.y + q.ay); q.p(c); c.restore();
      s[q.n] = { sx: q.x * DPR, sy: q.y * DPR, sw: q.w * DPR, sh: q.h * DPR, ax: q.ax, ay: q.ay, w: q.w, h: q.h };
    }
    atlas = { canvas: l.canvas, w: W, h: l.h, s };
  }

  // Stamp an atlas sprite with a hand-multiplied transform (much cheaper than save/restore)
  let M = null, A0 = 1;
  function begin(ctx) { if (!atlas) bakeAtlas(); M = ctx.getTransform(); A0 = ctx.globalAlpha; }
  function end(ctx) { ctx.setTransform(M); ctx.globalAlpha = A0; }
  function put(ctx, n, x, y, rot, sx, sy, al) {
    const q = atlas.s[n];
    if (!q || al <= 0.01) return;
    const co = cos(rot), si = sin(rot), a = co * sx, b = si * sx, c = -si * sy, d = co * sy;
    ctx.globalAlpha = al >= 1 ? A0 : al * A0;
    ctx.setTransform(M.a * a + M.c * b, M.b * a + M.d * b, M.a * c + M.c * d, M.b * c + M.d * d, M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f);
    ctx.drawImage(atlas.canvas, q.sx, q.sy, q.sw, q.sh, -q.ax, -q.ay, q.w, q.h);
  }

  /* ---------------------------------------------------------------------- pool */

  const N = 360, pool = [];
  for (let i = 0; i < N; i++) pool.push({ on: false, n: '', x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, rot: 0, vr: 0, s: 1, thin: 0, grow: 0, life: 1, age: 0, al: 1, fol: 1, front: false, align: false, flip: 1, floor: 1e9, flut: 0, sq: 1 });
  let cur = 0, spd = 0, now = 0, groundY = 0, calmFx = false;
  const rnd = K.rng(90210), rr = (a, b) => a + (b - a) * rnd(), pick = (a) => a[(rnd() * a.length) | 0];

  function mark(n, x, y, vx, vy, s, life) {
    let p = null;
    for (let i = 0; i < 40; i++) { cur = (cur + 1) % N; if (!pool[cur].on) { p = pool[cur]; break; } }
    if (!p) { cur = (cur + 1) % N; p = pool[cur]; }
    p.on = true; p.n = n; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.s = s; p.life = life; p.age = 0;
    p.g = 0; p.drag = 0; p.rot = 0; p.vr = 0; p.thin = 0; p.grow = 0; p.al = 1; p.fol = 1; p.front = true; p.align = false;
    p.flip = rnd() < 0.5 ? -1 : 1; p.floor = 1e9; p.flut = 0; p.sq = 1;
    return p;
  }

  /* -------------------------------------------------------------------- blooms */

  // l = leafage sprite, m = mirror allowed, z = 0 back row / 1 front row, h = [head, x, y, scale, rot]
  const FLORA = {
    gourdR: { l: 's_mid', z: 0, k: 1, h: [['g_red', 0, -44, 0.92, 0]] },
    gourdB: { l: 's_mid', z: 0, k: 1, h: [['g_blue', 0, -44, 0.92, 0]] },
    palm: { l: 's_tall', z: 0, k: 1, h: [['p_pink', 0, -62, 0.95, 0]] },
    palmB: { l: 's_tall', z: 0, k: 0.95, h: [['p_ochre', 0, -62, 0.9, 0]] },
    rosR: { l: 's_tall', z: 0, k: 0.95, h: [['h_red', 0, -76, 1, 0]] },
    rosP: { l: 's_mid', z: 0, k: 0.95, h: [['h_pink', 0, -62, 0.95, 0.2]] },
    rosB: { l: 's_mid', z: 1, k: 0.85, h: [['h_blue', 0, -58, 0.95, 0]] },
    tulR: { l: 's_mid', z: 1, k: 0.95, h: [['t_red', 0, -44, 0.9, 0]] },
    tulB: { l: 's_mid', z: 1, k: 0.9, h: [['t_blue', 0, -44, 0.9, 0]] },
    scroll: { l: 's_scroll', z: 1, k: 0.9, m: 1, h: [['h_ochre', 37, -32, 0.8, 0]] },
    scrollB: { l: 's_scroll', z: 1, k: 0.78, m: 1, h: [['b_red', 37, -26, 0.95, 0.5]] },
    bush: { l: 's_bush', z: 1, k: 0.85, h: [['h_ochre', 0, -24, 0.9, 0.3]] },
    buds: { l: 's_tri', z: 1, k: 0.95, h: [['b_red', -24, -45, 1, -0.5], ['b_ochre', 27, -41, 1, 0.55], ['b_blue', 3, -60, 1.15, 0.05]] }
  };
  const RHYTHM = ['gourdR', 'scroll', 'rosB', 'bush', 'palm', 'scrollB', 'tulR', 'buds', 'rosR', 'scroll', 'tulB', 'bush', 'gourdB', 'scrollB', 'buds', 'rosP', 'scroll', 'tulR', 'palmB', 'bush', 'rosB', 'scrollB'];
  const NB = 56, blooms = [];
  for (let i = 0; i < NB; i++) blooms.push({ on: false, f: null, x: 0, y: 0, k: 1, m: 1, ph: 0, age: 0 });
  let bcur = 0, beat = 0, lastBloom = -1e9;
  const HOLD = 1.6, FOLD = 0.45;

  // What a smashed obstacle leaves on the ground, and geese on their way out
  const wrecks = [], geese = [];
  for (let i = 0; i < 4; i++) wrecks.push({ on: false, kind: '', x: 0, s: 0, age: 0 });
  for (let i = 0; i < 3; i++) geese.push({ on: false, x: 0, y: 0, vx: 0, vy: 0, s: 0, age: 0 });
  const claim = (a) => { let q = a[0]; for (const g of a) { if (!g.on) return g; if (g.age > q.age) q = g; } return q; };

  const rings = [];             // bloomstart, at most 3
  for (let i = 0; i < 3; i++) rings.push({ on: false, x: 0, y: 0, age: 0, seed: 0 });
  const RINGH = ['h_red', 'h_ochre', 'h_blue', 'h_pink', 'h_ochre', 'h_red', 'h_blue', 'h_ochre', 'h_pink', 'h_red', 'h_ochre', 'h_blue'];

  // Springy 0 to 1 in T seconds, one soft overshoot
  function pop(a, T) { if (a <= 0) return 0; const u = a >= T ? 0 : a / T - 1; return 1 + 2.9 * u * u * u + 1.9 * u * u; }

  /* -------------------------------------------------------------------- recipes */

  const DUST = [['earth', 'sand', 'silt'], ['clay', 'earth', 'sand'], ['snow', 'blueL', 'chalk'], ['silt', 'earth', 'sand']];

  // A hoof strike rolls up like a painted wave: volutes that start low at the hoof and curl over, plus a few loose dabs.
  function dust(x, y, s, n, power, dir) {
    const cols = DUST[s], q = Math.sqrt(power);
    for (let i = 0; i < n; i++) {
      const roll = i < Math.ceil(n * 0.6), f = i / Math.max(1, n - 1), col = roll ? cols[i % 2] : cols[2];
      const up = roll ? 0.05 + rr(0, 0.3) : rr(0.35, 1.0), a = dir < 0 ? PI + up : -up, v = (roll ? 60 + i * 55 : rr(130, 200)) * power;
      const p = mark((roll ? 'd_' : 'c_') + col + (roll ? '' : 1), x + dir * (roll ? i * 9 * q : 4), y - (roll ? 1 : 5), cos(a) * v + spd * 0.1, sin(a) * v - (roll ? 8 : 20), (roll ? (1.02 - i * 0.24) * rr(0.9, 1.1) : rr(0.28, 0.42)) * q, rr(0.34, 0.48) * (0.8 + 0.2 * power));
      p.rot = a; p.flip = (dir < 0 ? -1 : 1) * (roll ? 1 : -1); p.vr = (dir < 0 ? 1 : -1) * (roll ? rr(1.6, 2.8) : rr(3, 6)); p.drag = 3.4; p.g = roll ? -10 : 260; p.thin = roll ? 0.35 : 0.6; p.grow = 0.6; p.front = false; p.al = 0.95;
    }
  }

  function burst(names, x, y, n, v0, v1, s0, s1, l0, l1, fn) {
    for (let i = 0; i < n; i++) {
      const a = (i + rnd() * 0.7) / n * TAU, v = rr(v0, v1);
      const p = mark(typeof names === 'string' ? names : pick(names), x, y, cos(a) * v, sin(a) * v, rr(s0, s1), rr(l0, l1));
      p.rot = a;
      if (fn) fn(p, a, i);
    }
  }

  const CC = (k) => ['c_' + k + 0, 'c_' + k + 1];
  const smash = {
    fence: { n: 24, bits: ['wood0', 'wood1', 'wood2', 'wood0', 'wood1', 'withy'], s: [0.7, 1.35] },
    logs: { n: 22, bits: ['bark0', 'bark1', 'bark2', 'ochrewood0', 'ochrewood1', 'ochrewood2', 'disc'], s: [0.75, 1.15] },
    stone: { n: 22, bits: ['chip0', 'chip1', 'chip2', 'chip0', 'chip2', 'chip1'], s: [0.35, 1.35] },
    hay: { n: 44, bits: ['c_hay0', 'c_hay1', 'c_hayD0', 'c_hay0', 'c_hayD1', 'wood1'], s: [0.6, 1.15] },
    goose: { n: 24, bits: ['feather0', 'feather0', 'feather1', 'feather2'], s: [0.55, 1.05] }
  };

  const RECIPE = {
    dust(x, y, o) { dust(x, y, seasonOf(o.season), calmFx ? 2 : o.big ? 5 : 4, (o.power || (o.big ? 1.9 : 1)) * rr(0.85, 1.15), -1); },
    land(x, y, o) {
      const s = seasonOf(o.season);
      for (let d = -1; d <= 1; d += 2) dust(x + d * 14, y, s, calmFx ? 3 : 6, 1.9, d);
      for (let i = 0; i < (calmFx ? 0 : 5); i++) { const p = mark(s === 2 ? 'c_chalk0' : s === 1 ? 'leaf' + (i % 3) : 'c_grass0', x + rr(-40, 40), y - 2, rr(-70, 70) + spd * 0.3, -rr(120, 210), rr(0.3, 0.55), rr(0.4, 0.6)); p.g = 620; p.vr = rr(-7, 7); p.rot = rr(-2, -1); p.thin = 0.3; }
    },
    splash(x, y) {
      const n = calmFx ? 12 : 30;
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1), a = -PI * (0.12 + f * 0.76) + rr(-0.06, 0.06), v = rr(240, 470) * (0.72 + 0.4 * sin(f * PI));
        const p = mark(pick(['c_blue0', 'c_blueL0', 'c_blueL1', 'c_chalk0', 'c_deep0', 'c_blue1']), x + (f - 0.5) * -44, y - 2, cos(a) * v + spd * 0.35, sin(a) * v, rr(0.5, 1.15), rr(0.55, 0.85));
        p.g = 1150; p.align = true; p.thin = 0.5; p.grow = 0.35; p.floor = 1e9;
      }
      for (let i = 0; i < 6; i++) { const d = i < 3 ? -1 : 1; const p = mark('c_chalk1', x + d * (12 + (i % 3) * 14), y + 3, d * rr(30, 80), 0, rr(0.5, 0.8), rr(0.4, 0.6)); p.rot = d > 0 ? 0 : PI; p.flip = d; p.thin = 0.8; p.grow = 0.8; p.drag = 2; }
    },
    apple(x, y) {
      burst(CC('red').concat(CC('red'), ['c_redD0', 'c_ochre0']), x, y, calmFx ? 6 : 11, 150, 300, 0.45, 0.8, 0.35, 0.55, (p) => { p.drag = 3; p.thin = 0.7; p.fol = 0.25; p.vr = 2 * p.flip; });
      burst(['leaf3'], x, y, calmFx ? 3 : 6, 110, 220, 0.8, 1.25, 0.6, 0.85, (p) => { p.vy -= 90; p.g = 420; p.vr = rr(-9, 9); p.fol = 0.3; p.flut = 1; });
      burst(['pip'], x, y, calmFx ? 3 : 7, 120, 260, 0.9, 1.2, 0.5, 0.7, (p) => { p.vy -= 60; p.g = 700; p.align = true; p.fol = 0.3; });
      ringOf('chalk', x, y, 10, 24, 150, 0.5);
    },
    shoe(x, y) {
      burst(CC('ochre').concat(CC('ochre'), CC('chalk'), CC('ochreD')), x, y, calmFx ? 9 : 18, 190, 380, 0.55, 1.05, 0.45, 0.7, (p) => { p.drag = 2.8; p.thin = 0.75; p.fol = 0.2; p.vr = 1.6; p.flip = 1; });
      burst(['h_ochre', 'b_red'], x, y, calmFx ? 3 : 6, 130, 210, 0.36, 0.55, 0.55, 0.8, (p) => { p.drag = 2; p.vr = rr(-5, 5); p.fol = 0.2; p.grow = 0.5; });
      ringOf('ochre', x, y, 12, 30, 190, 0.62);
    },
    smash(x, y, o) {
      const k = smash[o.kind] ? o.kind : 'fence', z = SIZE[k], q = smash[k];
      const w = o.w || z[0], h = o.h || z[1], fl = groundY || y + h / 2;
      if (Math.abs(y - fl) < 6) y -= h / 2;                       // ground line given: use the middle instead
      const n = calmFx ? q.n >> 1 : q.n;
      if (k === 'goose') { const g = claim(geese); g.on = true; g.x = x; g.y = y; g.vx = 150; g.vy = -430; g.s = seasonOf(o.season); g.age = 0; }
      else { const g = claim(wrecks); g.on = true; g.kind = k; g.x = x - z[0] / 2; g.s = seasonOf(o.season); g.age = 0; }
      for (let i = 0; i < n; i++) {
        const ox = rr(-0.5, 0.5), oy = rr(-0.5, 0.5), light = k === 'goose' || k === 'hay';
        const p = mark(pick(q.bits), x + ox * w, y + oy * h, spd * rr(0.35, 1.0) + ox * 420 + rr(-60, 120), -rr(140, 520) * (0.8 - oy * 0.7), rr(q.s[0], q.s[1]), rr(0.7, 1.15));
        p.g = k === 'goose' ? 260 : k === 'hay' ? 640 : 1250; p.drag = k === 'goose' ? 2.6 : k === 'hay' ? 1.3 : 0.25;
        p.rot = rnd() * TAU; p.vr = rr(-11, 11) * (light ? 0.6 : 1); p.floor = fl + rr(0, 10); p.flut = k === 'goose' ? 1 : 0; if (k === 'hay') p.sq = 0.55;
      }
      burst(['c_chalk0'], x, y, calmFx ? 5 : 9, 300, 460, 0.45, 0.8, 0.16, 0.26, (p) => { p.drag = 2; p.thin = 0.9; p.fol = 0.3; });
      for (let d = -1; d <= 1; d += 2) dust(x + d * w * 0.3, fl, seasonOf(o.season), calmFx ? 2 : 4, 1.6, d);
    },
    hit(x, y, o) {
      burst(['c_chalk0', 'c_red0', 'c_chalk1', 'c_ochre0'], x, y, calmFx ? 7 : 14, 170, 330, 0.6, 1.1, 0.25, 0.42, (p, a, i) => { p.drag = 3; p.thin = 0.8; p.fol = 0.25; p.s *= i % 2 ? 0.65 : 1; });
      burst(['wood2', 'wood1'], x, y, calmFx ? 2 : 5, 120, 260, 0.45, 0.75, 0.5, 0.7, (p) => { p.vy -= 150; p.g = 1000; p.vr = rr(-9, 9); p.fol = 0.5; });
      for (let d = -1; d <= 1; d += 2) dust(x + d * 12, groundY || y + 40, seasonOf(o.season), calmFx ? 2 : 4, 1.4, d);
    },
    bloomstart(x, y) {
      if (groundY && Math.abs(y - groundY) < 40) y = groundY - 92;    // hoof line given: centre on the body
      const q = claim(rings);
      q.on = true; q.x = x; q.y = y; q.age = 0; q.seed = rnd() * TAU;
      const ks = ['red', 'ochre', 'chalk', 'pink', 'blue', 'grass'];
      for (let i = 0; i < (calmFx ? 12 : 30); i++) {
        const a = i / (calmFx ? 12 : 30) * TAU + rr(-0.05, 0.05), v = rr(330, 560), R = 60;
        const p = mark('c_' + ks[i % 6] + (i % 2), x + cos(a) * R * 1.2, y + sin(a) * R, cos(a) * v * 1.15, sin(a) * v, rr(0.7, 1.35), rr(0.45, 0.75));
        p.rot = a; p.drag = 3.4; p.thin = 0.8; p.fol = 0.12; p.front = i % 3 === 0; p.grow = 0.4; p.flip = 1; p.vr = 0.9;
      }
    },
    bloom(x, y, o) {
      let b = null;
      for (let i = 0; i < NB; i++) { bcur = (bcur + 1) % NB; if (!blooms[bcur].on) { b = blooms[bcur]; break; } }
      if (!b) { bcur = (bcur + 1) % NB; b = blooms[bcur]; }
      const f = FLORA[RHYTHM[beat % RHYTHM.length]]; beat++;
      const near = x - lastBloom;
      if (near > -160 && near < 200) x = lastBloom + clamp(near, 36, 84);      // keep the border evenly planted even if the caller scatters x
      lastBloom = x;
      if (groundY && Math.abs(y - groundY) < 30) y = groundY;
      b.on = true; b.f = f; b.x = x + rr(-6, 6); b.y = y + (f.z ? rr(5, 13) : rr(-3, 3)); b.k = f.k * rr(0.9, 1.1) * (o.scale || 1); b.m = f.m && beat % 4 > 1 ? -1 : 1; b.ph = rnd() * TAU; b.age = 0;
    }
  };

  function ringOf(k, x, y, n, R, v, s) {
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, p = mark('c_' + k + 1, x + cos(a) * R, y + sin(a) * R, cos(a) * v, sin(a) * v, s, 0.32);
      p.rot = a + 1.2; p.flip = 1; p.drag = 4; p.thin = 0.8; p.fol = 0.2; p.vr = 2.5;
    }
  }

  /* ------------------------------------------------------------------- weather */

  const W0 = [], NW = [22, 20, 74, 24];     // per season
  (function () {
    const r = K.rng(77);
    for (let s = 0; s < 4; s++) { const a = []; for (let i = 0; i < NW[s]; i++) a.push({ x: r(), y: r(), z: s === 2 ? (i % 4 === 0 ? 1 : r() * 0.45) : 0.3 + r() * 0.7, ph: r() * TAU, sp: 0.7 + r() * 0.6, rot: r() * TAU, v: (r() * 3) | 0 }); W0.push(a); }
  })();
  const FLY = [{ x: 0.3, y: 0.4, ph: 0, v: 0 }, { x: 0.75, y: 0.62, ph: 2.1, v: 1 }, { x: 0.95, y: 0.25, ph: 4.4, v: 2 }];
  const wrap = (v, a, b) => { const w = b - a; return v < a ? v + w * Math.ceil((a - v) / w) : v > b ? v - w * Math.ceil((v - b) / w) : v; };

  function drawWeather(ctx, view, e, dt) {
    const s = K.mod(e.season || 0, 4), i0 = Math.floor(s) % 4, f = s - Math.floor(s), t = e.t || 0, sp = e.speed || 0, calm = !!e.calm;
    const X0 = -30, X1 = view.W + 30, Y0 = -30, Y1 = view.groundY + 26, WW = X1 - X0, HH = Y1 - Y0;
    const dens = clamp(view.W / 1280, 0.6, 1.15);
    dt = Math.min(dt || 0, 0.05);
    for (let k = 0; k < 2; k++) {
      const se = k ? (i0 + 1) % 4 : i0, w = k ? f : 1 - f;
      if (w < 0.02) continue;
      const A = W0[se], n = Math.min(A.length, Math.round(A.length * dens * (calm ? 0.5 : 1)));
      for (let i = 0; i < n; i++) {
        const q = A[i]; let vx, vy, x, y;
        if (se === 0) { vx = -8 - sp * 0.16 * q.z; vy = sin(t * 0.7 * q.sp + q.ph) * 9 - 2; }
        else if (se === 1) { vx = -34 - sp * 0.42 * q.z + sin(t * 1.3 + q.ph) * 22; vy = 46 * q.sp * (0.75 + 0.45 * sin(t * 2.1 * q.sp + q.ph)); }
        else if (se === 2) { vx = -14 - sp * (q.z === 1 ? 0.5 : 0.14 + 0.2 * q.z) + sin(t * 0.9 + q.ph) * 12; vy = (q.z === 1 ? 92 : 34 + 34 * q.z) * q.sp; }
        else { vx = -24 - sp * 0.34 * q.z + sin(t * 1.1 + q.ph) * 18; vy = 30 * q.sp * (0.8 + 0.5 * sin(t * 1.8 * q.sp + q.ph)); }
        q.x += vx * dt / WW; q.y += vy * dt / HH;
        q.x -= Math.floor(q.x); q.y -= Math.floor(q.y);
        x = X0 + q.x * WW; y = Y0 + q.y * HH;
        const edge = clamp(Math.min(q.y, 1 - q.y) * 14, 0, 1) * w;   // melt away at the ground, never pop
        if (se === 0) put(ctx, 'mote', x, y, sin(t + q.ph) * 0.8, 0.35 + q.z * 0.5, 0.35 + q.z * 0.5, edge * (0.45 + 0.35 * sin(t * 1.4 + q.ph)));
        else if (se === 1) { const fl = sin(t * 3.4 * q.sp + q.ph); put(ctx, 'leaf' + q.v, x, y, q.rot + t * 0.9 * (q.v - 1) + fl * 0.5, 0.45 + q.z * 0.45, (0.45 + q.z * 0.45) * (0.25 + 0.75 * Math.abs(fl)), edge * 0.95); }
        else if (se === 2) { const k2 = q.z === 1 ? 0.62 + q.sp * 0.22 : 0.22 + q.z * 0.42; put(ctx, 'flake' + q.v, x, y, q.rot + sp * 0, k2, k2, edge * (q.z === 1 ? 0.92 : 0.7)); }
        else { const fl = sin(t * 2.7 * q.sp + q.ph); put(ctx, 'petal' + q.v, x, y, q.rot + t * 0.7 + fl * 0.4, 0.45 + q.z * 0.4, (0.45 + q.z * 0.4) * (0.35 + 0.65 * Math.abs(fl)), edge * 0.95); }
      }
      if (se === 0) for (let i = 0; i < (calm ? 1 : 3); i++) {
        const b = FLY[i];
        b.x -= (16 + sp * 0.3) * dt / WW; b.x -= Math.floor(b.x);
        const x = X0 + b.x * WW + sin(t * 1.7 + b.ph) * 18, y = view.groundY - 190 - b.y * 210 + sin(t * 2.3 + b.ph) * 20 + sin(t * 5.1 + b.ph) * 6;
        const fl = Math.abs(cos(t * (calm ? 4 : 10) + b.ph)), tilt = -0.35 + sin(t * 1.7 + b.ph) * 0.25, n2 = 'wing' + b.v, z = 0.72;
        put(ctx, n2, x, y, tilt - 0.5, -z * (0.2 + 0.55 * fl), z * 0.94, w); put(ctx, n2, x, y, tilt + 0.1, z * (0.25 + 0.75 * fl), z, w);
        put(ctx, 'pip', x - 1, y - 3, tilt + PI / 2 + 0.2, 1.3, 0.62, w);
      }
    }
  }

  /* ----------------------------------------------------------------------- API */

  function drawMarks(ctx, front) {
    for (let i = 0; i < N; i++) {
      const p = pool[i];
      if (!p.on || p.front !== front) continue;
      const f = p.age / p.life, fade = f < 0.6 ? 1 : 1 - (f - 0.6) / 0.4;
      const g = p.s * (p.grow ? 1 - p.grow + p.grow * Math.min(1, p.age * 9) : 1), rot = p.align ? Math.atan2(p.vy, p.vx - 0) + PI : p.rot;
      let sy = g * p.sq * p.flip * (1 - p.thin * f);
      if (p.flut) sy *= 0.4 + 0.6 * Math.abs(cos(p.age * 7 + i));
      put(ctx, p.n, p.x, p.y, rot, g, sy, p.al * fade);
    }
  }

  function drawBlooms(ctx, z) {
    const T = clamp(216 / Math.max(spd, 1), 0.19, 0.36);         // the faster the gallop, the quicker they spring
    for (let i = 0; i < NB; i++) {
      const b = blooms[(bcur + 1 + i) % NB];      // oldest first
      if (!b.on || b.f.z !== z) continue;
      const a = b.age, f = b.f, fo = a > HOLD ? clamp((a - HOLD) / FOLD, 0, 1) : 0, e = ease(fo);
      const g = pop(a, T) * (1 - e * 0.94), wide = (0.45 + 0.55 * pop(a, T * 0.85)) * (1 - e * 0.55);
      const rot = 0.34 * Math.exp(-5.5 * a) * cos(13 * a) + sin(now * 2.6 + b.ph) * (calmFx ? 0.02 : 0.045) - e * 0.35 * b.m, al = fo > 0.55 ? 1 - (fo - 0.55) / 0.45 : 1;
      put(ctx, f.l, b.x, b.y, rot, b.k * wide * b.m, b.k * g, al);
      const co = cos(rot), si = sin(rot);
      for (let j = 0; j < f.h.length; j++) {
        const h = f.h[j], hx = h[1] * b.k * wide * b.m, hy = h[2] * b.k * g, hp = pop(a - T * ((z ? 0.12 : 0.3) + j * 0.1), T) * (1 - e * 0.8);
        if (hp <= 0) continue;
        put(ctx, h[0], b.x + co * hx - si * hy, b.y + si * hx + co * hy, rot * 1.6 + h[4] * b.m + (1 - Math.min(1, hp)) * -0.7 * b.m + e * 1.1 * b.m, h[3] * b.k * hp, h[3] * b.k * hp, al);
      }
    }
  }

  function drawRing(ctx, q) {
    const a = q.age, n = RINGH.length, out = a > 0.52 ? ease(clamp((a - 0.52) / 0.36, 0, 1)) : 0, al = out > 0.5 ? 1 - (out - 0.5) * 2 : 1;
    const R = 78 + 74 * pop(a, 0.42) + out * 34, spin = q.seed * 0.1 + a * 0.55;
    for (let i = 0; i < n; i++) {
      const an = i / n * TAU + spin, d = a - (i % 3) * 0.035, g = pop(d, 0.34) * (1 - out * 0.85), x = q.x + cos(an) * R * 1.2, y = q.y + sin(an) * R;
      if (g <= 0) continue;
      for (let j = -1; j <= 1; j += 2) put(ctx, j > 0 ? 'c_grass0' : 'c_leafD0', x, y, an + j * 0.95, 1.55 * g, 1.3 * g * j, al);
      put(ctx, 'c_chalk0', x + cos(an) * 20 * g, y + sin(an) * 20 * g, an, 1.0 * g, 0.7 * g, al);
      const s = RINGH[i] === 'h_ochre' ? 1.05 : 0.86;
      put(ctx, RINGH[i], x, y, an + a * 2 - (1 - Math.min(1, g)) * 1.5, s * g, s * g, al);
    }
  }

  // Bake obstacles for this season and the next a little at a time, so nothing hitches when it first appears
  let warm = 0;
  const scratch = K.layer(8, 8, 1).ctx;
  function prewarm(season) {
    if (++warm % 5) return;
    const s = seasonOf(season), PK = ['fence', 'logs', 'stone', 'hay'];
    if (!cache.has('gn' + s)) { drawGoose(scratch, s, 0, 0, 0, false, 0); return; }
    for (let q = 0; q < 2; q++) for (const k of PK) for (let v = 0; v < 4; v++) {
      const se = (s + q) % 4, br = v === 3, key = k + se + (br ? 2 : v) + (br ? 'x' : '');
      if (!cache.has(key)) { obstacle(k, se, br ? 2 : v, br); return; }
    }
  }

  const NOOPT = {};
  K.Fx = {
    // Seconds between two 'bloom' spawns for a well filled border (one flower per 46 px of ground)
    get bloomEvery() { return clamp(46 / Math.max(spd, 1), 0.034, 0.1); },
    init(view) { if (view) { setDpr(view.dpr); groundY = view.groundY; } if (!atlas) bakeAtlas(); },
    spawn(type, x, y, opt) { const f = RECIPE[type]; if (f) f(x, y, opt || NOOPT); },
    update(dt, scrollDx) {
      if (!(dt > 0)) return;
      dt = Math.min(dt, 0.1); scrollDx = scrollDx || 0; now += dt;
      spd += (Math.min(1200, scrollDx / dt) - spd) * Math.min(1, dt * 12);
      for (let i = 0; i < N; i++) {
        const p = pool[i];
        if (!p.on) continue;
        p.age += dt;
        if (p.age >= p.life || p.x < -160) { p.on = false; continue; }
        if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; }
        p.vy += p.g * dt; p.x += p.vx * dt - scrollDx * p.fol; p.y += p.vy * dt; p.rot += p.vr * dt;
        if (p.flut) p.x += sin(p.age * 8 + i) * 50 * dt;
        if (p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -0.34; p.vx *= 0.55; p.vr *= 0.5; }
      }
      for (let i = 0; i < NB; i++) { const b = blooms[i]; if (!b.on) continue; b.age += dt; b.x -= scrollDx; if (b.age > HOLD + FOLD || b.x < -170) b.on = false; }
      lastBloom -= scrollDx;
      for (const g of wrecks) if (g.on) { g.age += dt; g.x -= scrollDx; if (g.x < -240) g.on = false; }
      for (const g of geese) if (g.on) { g.age += dt; g.x += g.vx * dt - scrollDx * 0.12; g.y += g.vy * dt; g.vy -= 60 * dt; if (g.age > 1.8) g.on = false; }
      for (const q of rings) if (q.on) { q.age += dt; q.x -= scrollDx * 0.06; if (q.age > 0.9) q.on = false; }
    },
    drawBehind(ctx, view, e) {
      setDpr(view.dpr); groundY = view.groundY; calmFx = !!(e && e.calm);
      for (const g of wrecks) if (g.on) { const z = SIZE[g.kind], l = obstacle(g.kind, g.s, 2, true); K.blit(ctx, l, g.x - PAD, groundY - z[1] - PAD - 4); }
      const st = e && e.streams;             // nothing takes root in open water
      if (st) for (let i = 0; i < st.length; i++) for (const b of blooms) if (b.on && b.x > st[i].x - 6 && b.x < st[i].x + st[i].w + 6) b.on = false;
      begin(ctx);
      drawBlooms(ctx, 0); drawBlooms(ctx, 1);
      for (const q of rings) if (q.on) drawRing(ctx, q);
      drawMarks(ctx, false);
      end(ctx);
    },
    drawFront(ctx, view, e) {
      begin(ctx); drawMarks(ctx, true); end(ctx);
      for (const g of geese) if (g.on) {        // off in a huff
        const a = g.age;
        ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(0.3 - a * 0.3 + sin(a * 22) * 0.06); ctx.scale(-1, 1); ctx.translate(-31, 26);
        drawGoose(ctx, g.s, 0, 0.85, -0.1 + 1.5 * sin(a * (calmFx ? 12 : 27)), true, now);
        ctx.restore();
      }
    },
    weather(ctx, view, e, dt) { setDpr(view.dpr); groundY = view.groundY; prewarm(e.season); begin(ctx); drawWeather(ctx, view, e, dt); end(ctx); },
    clear() { for (const p of pool) p.on = false; for (const b of blooms) b.on = false; for (const a of [rings, wrecks, geese]) for (const q of a) q.on = false; beat = 0; lastBloom = -1e9; },
    // dev only
    _debug: { put(ctx, n, x, y, r, sx, sy, a) { begin(ctx); put(ctx, n, x, y, r, sx, sy, a); end(ctx); }, atlas: () => { if (!atlas) bakeAtlas(); return atlas; }, count: () => pool.filter((p) => p.on).length + ':' + blooms.filter((b) => b.on).length, cache }
  };
})();
