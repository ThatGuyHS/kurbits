// Kurbits core: shared pigments and painting helpers. Loads first.
(function () {
  'use strict';
  const K = (window.K = window.K || {});

  K.C = {
    red: '#C62F1D', redDeep: '#8F1D14', redLight: '#E4573A', chalk: '#F8F1E1',
    ochre: '#E2A22B', ochreDeep: '#B06E17', blue: '#2A5F92', blueDeep: '#15304F', blueLight: '#7FB0CF',
    leaf: '#3E7F4B', leafDeep: '#1D4B37', leafLight: '#8DB65B', pink: '#E98B8E', black: '#1E1B1C'
  };

  K.TAU = Math.PI * 2;
  K.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  K.lerp = (a, b, f) => a + (b - a) * f;
  K.ease = (f) => f * f * (3 - 2 * f);
  K.mod = (a, n) => ((a % n) + n) % n;

  // Small seeded random. const r = K.rng(7); r() -> 0..1
  K.rng = function (seed) {
    let s = (seed * 2654435761) >>> 0 || 1;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let z = s;
      z = Math.imul(z ^ (z >>> 15), z | 1);
      z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    };
  };

  // Mix two #rrggbb colours, f 0..1. Returns rgb() (cached).
  const mixCache = new Map();
  const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  K.mix = function (a, b, f) {
    const q = Math.round(f * 64);
    const key = a + b + q;
    let v = mixCache.get(key);
    if (!v) {
      const x = hex(a), y = hex(b), g = q / 64;
      v = '#' + x.map((n, i) => Math.round(n + (y[i] - n) * g).toString(16).padStart(2, '0')).join('');
      if (mixCache.size > 4000) mixCache.clear();
      mixCache.set(key, v);
    }
    return v;
  };

  // Offscreen canvas in logical px, already scaled. Returns {canvas, ctx, w, h}. Draw it with K.blit.
  K.layer = function (w, h, dpr) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(w * dpr);
    canvas.height = Math.ceil(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    return { canvas, ctx, w, h };
  };
  K.blit = (ctx, l, x, y) => ctx.drawImage(l.canvas, x, y, l.w, l.h);

  // The kurbits comma stroke: fat round start at (x,y), curling to a point `len` away at `angle`.
  // curl bends it (-1..1). light (optional) paints the lighter edge of a loaded brush.
  K.comma = function (ctx, x, y, len, width, angle, curl, color, light) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const r = width / 2, b = curl * len * 0.55;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.bezierCurveTo(len * 0.38, -r * 1.05 + b * 0.1, len * 0.75, b * 0.45 - r * 0.35, len, b);
    ctx.bezierCurveTo(len * 0.66, b * 0.55 + r * 0.55, len * 0.34, r * 1.15 + b * 0.12, 0, r);
    ctx.bezierCurveTo(-r * 1.25, r, -r * 1.25, -r, 0, -r);
    ctx.fill();
    if (light) {
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.moveTo(-r * 0.35, -r * 0.72);
      ctx.bezierCurveTo(len * 0.36, -r * 0.82 + b * 0.1, len * 0.68, b * 0.4 - r * 0.25, len * 0.92, b * 0.9);
      ctx.bezierCurveTo(len * 0.62, b * 0.42 + r * 0.02, len * 0.3, -r * 0.12 + b * 0.08, -r * 0.1, -r * 0.16);
      ctx.bezierCurveTo(-r * 0.62, -r * 0.2, -r * 0.72, -r * 0.62, -r * 0.35, -r * 0.72);
      ctx.fill();
    }
    ctx.restore();
  };
})();
