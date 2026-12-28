// Kurbits horse: a painted wooden Dala horse on a small skeleton.
// Pose = flat array of numbers. Gaits write a target pose, transitions are inertialised
// (the difference to the new target decays), so steady motion has no lag and switches never pop.
(function () {
  'use strict';
  const K = window.K, C = K.C, TAU = K.TAU;
  const clamp = K.clamp, lerp = K.lerp, ease = K.ease, mod = K.mod;
  const sin = Math.sin, cos = Math.cos, PI = Math.PI;

  // ---------------------------------------------------------------- pose layout
  let n = 0;
  const BX = n++, BY = n++, PITCH = n++, FLEX = n++, LONG = n++,        // body
    NECK = n++, ARCH = n++, NLEN = n++, HEAD = n++,                     // neck angle above horizon, arch, length, head angle (nose down +)
    EAR = n++, EARF = n++, LID = n++, JAW = n++, FLARE = n++, BREATH = n++,
    TANG = n++, TCURL = n++, TWG = n++, TLEN = n++,                      // tail
    MFLOW = n++, MWAVE = n++, AIR = n++;
  const LEG = n; n += 16;                                               // 4 legs x (hoof x, hoof y, hoof angle, pastern load)
  const N = n, NF = LEG, FF = LEG + 4, NH = LEG + 8, FH = LEG + 12;
  const OMEGA = new Float64Array(N).fill(23);
  OMEGA[BX] = OMEGA[BY] = OMEGA[PITCH] = OMEGA[FLEX] = OMEGA[LONG] = 19;
  OMEGA[NECK] = OMEGA[ARCH] = OMEGA[NLEN] = OMEGA[HEAD] = 14;
  OMEGA[EAR] = OMEGA[EARF] = 16;
  OMEGA[TANG] = OMEGA[TCURL] = OMEGA[TWG] = OMEGA[TLEN] = 8;
  OMEGA[MFLOW] = OMEGA[MWAVE] = 9;
  OMEGA[AIR] = 22;
  OMEGA[NF + 1] = OMEGA[FF + 1] = OMEGA[NH + 1] = OMEGA[FH + 1] = 42;   // hooves find the ground quickly

  // ---------------------------------------------------------------- gallop
  // Transverse gallop, near (right) lead: far hind, near hind, far fore, near fore, suspension.
  const STRIKE = { fh: 0, nh: 0.14, ff: 0.30, nf: 0.46 };
  const SX = 46, SY = -106, HX = -50, HY = -111;                        // shoulder and hip pivots at rest
  const strideOf = (sp) => lerp(300, 460, sp), dutyOf = (sp) => lerp(0.27, 0.228, sp);

  // Cubic Hermite through uneven keys; end tangents given.
  function herm(F, V, f, m0, m1) {
    const L = F.length - 1;
    let i = 0;
    while (i < L - 1 && f > F[i + 1]) i++;
    const h = F[i + 1] - F[i], u = (f - F[i]) / h;
    const sl = (a) => (V[a + 1] - V[a]) / (F[a + 1] - F[a]);
    const tan = (a) => {
      if (a === 0) return m0; if (a === L) return m1;
      const h0 = F[a] - F[a - 1], h1 = F[a + 1] - F[a];
      return (sl(a - 1) * h1 + sl(a) * h0) / (h0 + h1);
    };
    const a = tan(i) * h, b = tan(i + 1) * h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * V[i] + (u3 - 2 * u2 + u) * a + (3 * u2 - 2 * u3) * V[i + 1] + (u3 - u2) * b;
  }
  const FKEY = [0, 0.12, 0.28, 0.46, 0.64, 0.80, 0.92, 1];
  const HKEY = [0, 0.13, 0.30, 0.48, 0.66, 0.82, 0.93, 1];
  const ROLL = 0.6;                                                     // hoof roll over the toe at the end of stance

  function legCycle(out, o, q, fore, D, duty, sp) {
    const S = D * duty, c = fore ? SX - 2 : HX - 5;
    if (q < duty) {
      const g = q / duty, r = clamp((g - 0.66) / 0.34, 0, 1), ha = ROLL * r * r;
      out[o] = c + S / 2 - S * g + 7.5 * (1 - cos(ha));
      out[o + 1] = -7.5 * sin(ha);
      out[o + 2] = ha;
      out[o + 3] = 0.42 * sin(PI * Math.min(1, g * 1.05)) - 0.12;
      return;
    }
    const f = (q - duty) / (1 - duty), v = -D * (1 - duty), y0 = -7.5 * sin(ROLL), lift = lerp(0.92, 1.08, sp);
    let X, Y, A, P, F;
    if (fore) {
      F = FKEY;
      X = [-S / 2 + 1, -S / 2 - 13, -S / 2 + 4, -14, 22, 50, S / 2 + 6, S / 2];
      Y = [y0, -17, -37, -46, -39, -23, -8, 0];
      A = [ROLL, 1.2, 1.95, 1.8, 1.0, 0.2, -0.2, 0];
      P = [-0.1, -0.15, -0.2, -0.2, 0, 0.05, -0.1, -0.12];
    } else {
      F = HKEY;
      X = [-S / 2 + 1, -S / 2 - 18, -S / 2 - 5, -6, 38, 64, S / 2 + 13, S / 2];
      Y = [y0, -17, -33, -36, -27, -16, -7, 0];
      A = [ROLL, 1.3, 1.45, 1.05, 0.5, 0.05, -0.15, 0];
      P = [-0.1, -0.2, -0.25, -0.2, 0, 0, -0.1, -0.12];
    }
    let ha = herm(F, A, f, 3, 1.5);
    out[o] = c + herm(F, X, f, v, v);
    out[o + 1] = Math.min(herm(F, Y, f, -110, 60) * lift, -7.5 * Math.abs(sin(ha)));
    out[o + 2] = ha;
    out[o + 3] = herm(F, P, f, -1, 0);
  }

  const wave = (p, at) => cos(TAU * (p - at));

  function gallop(o, ph, sp, bl) {
    const D = strideOf(sp), duty = dutyOf(sp), k = lerp(0.85, 1.12, sp) * (1 + 0.18 * bl);
    o[BX] = 0;
    o[BY] = 2.5 - 5.5 * k * wave(ph, 0.86) + 1.4 * cos(2 * TAU * (ph - 0.1));
    o[PITCH] = -0.005 - 0.072 * k * wave(ph, 0.01);
    o[FLEX] = 0.045 + 0.095 * k * wave(ph, 0.93);
    o[LONG] = -1 - 5 * k * wave(ph, 0.93);
    o[NECK] = lerp(0.80, 0.68, sp) + 0.08 * bl + 0.10 * k * wave(ph, 0.13);
    o[ARCH] = 0.62 + 0.12 * wave(ph, 0.1);
    o[NLEN] = 1.02 - 0.035 * wave(ph, 0.1);
    o[HEAD] = lerp(0.72, 0.60, sp) + 0.075 * k * wave(ph, 0.28);
    o[EAR] = 0.12 + 0.05 * wave(ph, 0.35) + 0.12 * sp; o[EARF] = 0;
    o[LID] = 0; o[JAW] = 0.25 * sp; o[FLARE] = 0.4 + 0.3 * wave(ph, 0.6); o[BREATH] = 0.5 * wave(ph, 0.35);
    o[TANG] = -0.22 + 0.13 * wave(ph, 0.62); o[TCURL] = 0.62 - 0.25 * sp; o[TWG] = 0.30; o[TLEN] = 1.05 + 0.1 * sp;
    o[MFLOW] = 0.88 + 0.12 * sp; o[MWAVE] = 0.34; o[AIR] = 0;
    legCycle(o, FH, mod(ph - STRIKE.fh, 1), false, D, duty, sp);
    legCycle(o, NH, mod(ph - STRIKE.nh, 1), false, D, duty, sp);
    legCycle(o, FF, mod(ph - STRIKE.ff, 1), true, D, duty, sp + 0.7 * bl);
    legCycle(o, NF, mod(ph - STRIKE.nf, 1), true, D, duty, sp + 0.7 * bl);
  }

  // ---------------------------------------------------------------- standing poses
  const leg = (o, i, x, y, a, p) => { o[i] = x; o[i + 1] = y; o[i + 2] = a; o[i + 3] = p; };
  const win = (t, a, b, e) => ease(clamp((t - a) / e, 0, 1)) * ease(clamp((b - t) / e, 0, 1));

  function idle(o, t) {
    const T = mod(t, 13), br = sin(t * 1.75), sway = sin(t * 0.55);
    const paw = win(T, 3.4, 6.2, 0.35), shake = win(T, 8.4, 9.7, 0.25), look = win(T, 10.4, 12.4, 0.5);
    const sh = shake * sin(T * 27);
    o[BX] = sway * 1.2 - paw * 2; o[BY] = -0.4 - br * 0.5; o[PITCH] = -0.004 + 0.006 * sway + paw * 0.014; o[FLEX] = 0.01; o[LONG] = 0;
    o[NECK] = 0.98 + 0.022 * sin(t * 1.75 - 0.6) + 0.03 * sway - 0.11 * paw + 0.09 * look + sh * 0.035 - shake * 0.16;
    o[ARCH] = 0.86 - 0.12 * look; o[NLEN] = 1; o[HEAD] = 0.98 + 0.03 * sin(t * 0.8) + 0.13 * paw - 0.2 * look + sh * 0.13 + shake * 0.1;
    const flick = win(T, 1.1, 1.5, 0.12) + win(T, 7.0, 7.3, 0.1) * 0.8;
    o[EAR] = -0.04 + 0.05 * sin(t * 0.6) + shake * 0.35 * sin(T * 31) - look * 0.12; o[EARF] = flick * 0.55 * sin(T * 20);
    const bl = mod(t, 3.7); o[LID] = Math.max(0, 1 - Math.abs(bl - 0.09) / 0.09);
    o[JAW] = 0; o[FLARE] = 0.12 + 0.1 * br; o[BREATH] = br * 0.8;
    const sw = win(T, 2.0, 3.6, 0.4) + win(T, 6.6, 8, 0.4);
    o[TANG] = 0.82 + 0.05 * sin(t * 0.9) - sw * 0.22; o[TCURL] = 0.86 + 0.10 * sin(t * 0.9 - 0.8) + sw * 0.32 * sin(T * 5); o[TWG] = 0.05 + sw * 0.10; o[TLEN] = 1;
    o[MFLOW] = 0.02 + shake * 0.42; o[MWAVE] = 0.04 + shake * 0.5; o[AIR] = 0;
    leg(o, FH, -42, 0, 0, 0.02); leg(o, NH, -61, 0, 0, 0.02);
    leg(o, FF, 53, 0, 0, 0.02);
    // pawing: lift, reach, scrape back, twice
    const pp = clamp((T - 3.5) / 1.3, 0, 2), q = mod(pp, 1), up = paw * (q < 0.62 ? sin(PI * q / 0.62) : 0);
    const px = paw * (q < 0.62 ? lerp(-8, 25, ease(q / 0.62)) : lerp(25, -8, ease((q - 0.62) / 0.38)));
    leg(o, NF, 40 + px, -up * 26, paw * (up * 0.7), 0.02);
  }

  function rest(o, t) {
    const br = sin(t * 4.6), slow = sin(t * 0.7);
    o[BX] = -2; o[BY] = 3.4 - br * 0.9; o[PITCH] = 0.035 + br * 0.006; o[FLEX] = 0.05 + br * 0.008; o[LONG] = -1;
    o[NECK] = -0.44 + br * 0.035 + slow * 0.02; o[ARCH] = 0.42; o[NLEN] = 1.04; o[HEAD] = 1.2 + br * 0.03;
    o[EAR] = 0.55 + 0.05 * slow; o[EARF] = 0.10 * win(mod(t, 5), 2, 2.5, 0.15) * sin(t * 22);
    o[LID] = 0.55 + 0.4 * win(mod(t, 4.2), 1, 2.1, 0.3); o[JAW] = 0.25 + 0.2 * br; o[FLARE] = 0.6 + 0.4 * br; o[BREATH] = br * 2.2;
    o[TANG] = 1.05; o[TCURL] = 0.58 + 0.04 * slow; o[TWG] = 0.03; o[TLEN] = 0.98; o[MFLOW] = 0; o[MWAVE] = 0.03; o[AIR] = 0;
    leg(o, FH, -50, -4.2, 0.6, -0.1); leg(o, NH, -66, 0, 0, 0.05);
    leg(o, FF, 62, 0, 0, 0.06); leg(o, NF, 43, 0, 0, 0.06);
  }

  // ---------------------------------------------------------------- jump, keyed on vy
  const JV = [-1000, -520, 0, 520, 960];
  const JK = {};
  JK[BX] = [0, 0, 0, 0, 0]; JK[BY] = [-2, -6, -8, -5, 0]; JK[PITCH] = [-0.27, -0.20, -0.02, 0.13, 0.17];
  JK[FLEX] = [-0.05, 0.03, 0.12, 0.05, -0.02]; JK[LONG] = [4, 0, -3, 0, 2];
  JK[NECK] = [1.08, 0.92, 0.52, 0.56, 0.78]; JK[ARCH] = [0.8, 0.75, 0.62, 0.5, 0.6]; JK[NLEN] = [0.98, 1, 1.06, 1.06, 1.02];
  JK[HEAD] = [0.72, 0.74, 0.66, 0.55, 0.62]; JK[EAR] = [0.1, 0, -0.1, -0.08, 0.1];
  JK[TANG] = [0.42, 0.15, -0.2, -0.55, -0.72]; JK[TCURL] = [0.55, 0.6, 0.6, 0.5, 0.5]; JK[MFLOW] = [0.75, 0.85, 0.95, 1.1, 1.2];
  JK[NF] = [50, 60, 66, 96, 98]; JK[NF + 1] = [-54, -60, -57, -33, -11]; JK[NF + 2] = [1.75, 1.95, 1.55, 0.25, -0.1]; JK[NF + 3] = [-0.2, -0.2, -0.2, -0.1, -0.1];
  JK[FF] = [62, 71, 76, 86, 92]; JK[FF + 1] = [-52, -59, -57, -40, -4]; JK[FF + 2] = [1.55, 1.8, 1.5, 0.6, 0]; JK[FF + 3] = [-0.2, -0.2, -0.2, -0.1, -0.1];
  JK[NH] = [-112, -122, -116, -98, -84]; JK[NH + 1] = [-7, -26, -50, -50, -40]; JK[NH + 2] = [0.95, 1.4, 1.75, 1.5, 1.2]; JK[NH + 3] = [-0.2, -0.3, -0.3, -0.2, -0.2];
  JK[FH] = [-98, -110, -104, -84, -68]; JK[FH + 1] = [-7, -24, -50, -47, -36]; JK[FH + 2] = [0.9, 1.35, 1.75, 1.4, 1.05]; JK[FH + 3] = [-0.2, -0.3, -0.3, -0.2, -0.2];
  const JKEYS = Object.keys(JK).map(Number);
  function jump(o, vy, t) {
    const v = clamp(vy, -1000, 960);
    o[EARF] = 0; o[LID] = 0; o[JAW] = 0.15; o[FLARE] = 0.7; o[BREATH] = 0.3; o[TWG] = 0.18; o[TLEN] = 1.1; o[MWAVE] = 0.25; o[AIR] = 1;
    for (const k of JKEYS) { const V = JK[k]; o[k] = herm(JV, V, v, (V[1] - V[0]) / 480, (V[4] - V[3]) / 440); }
  }

  function stumbleOn(o, st, t) {
    if (st <= 0.001) return;
    const e = ease(Math.min(1, st * 1.3)), j = sin(t * 26) * e;
    o[BY] += 13 * e * (1 - o[AIR] * 0.7); o[BX] += 5 * e; o[PITCH] += 0.19 * e; o[FLEX] += 0.05 * e;
    o[NECK] += -0.62 * e; o[HEAD] += 0.12 * e + j * 0.05; o[ARCH] += -0.25 * e; o[NLEN] += 0.05 * e;
    o[EAR] += 0.75 * e; o[LID] = Math.min(o[LID], 0); o[JAW] += 0.9 * e; o[FLARE] += 0.5 * e;
    o[TANG] += -0.55 * e; o[MWAVE] += 0.2 * e; o[MFLOW] += 0.1 * e;
    // the near foreleg buckles: hoof drags back under the body with the knee pushed forward
    o[NF] += (16 - o[NF]) * 0.8 * e; o[NF + 1] += (-13 - o[NF + 1]) * 0.8 * e; o[NF + 2] += (1.45 - o[NF + 2]) * 0.8 * e;
    o[FF] += 14 * e;
  }

  let bloomNow = 0;
  function target(o, s, dt) {
    const g = s.gait, sp = clamp(s.speed || 0, 0, 1), t = s.t + dt;
    if (g === 'gallop') gallop(o, mod(s.phase + dt * (430 + 470 * sp) / strideOf(sp), 1), sp, bloomNow);
    else if (g === 'jump') jump(o, (s.vy || 0) + dt * 2600, t);
    else if (g === 'rest') rest(o, t);
    else idle(o, t);
    stumbleOn(o, clamp(s.stumble || 0, 0, 1), t);
  }

  // ---------------------------------------------------------------- smoothed state of the main horse
  const T0 = new Float64Array(N), T1 = new Float64Array(N);
  const newState = () => ({ cur: new Float64Array(N), vel: new Float64Array(N), off: new Float64Array(N), offV: new Float64Array(N), t: null, gait: '', phase: 0, stumble: 0, wave: 0, wOff: 0, bloom: 0, rate: 1, landed: false });
  let main = newState();
  const wrap = (a) => a - Math.round(a);

  function step(st, s) {
    bloomNow = st.t === null ? clamp(s.bloom || 0, 0, 1) : st.bloom;
    target(T0, s, 0);
    const bl = clamp(s.bloom || 0, 0, 1), ph = s.phase || 0;
    if (st.t === null) {
      st.cur.set(T0); st.t = s.t; st.gait = s.gait; st.phase = ph; st.stumble = s.stumble || 0; st.bloom = bl;
      st.wave = s.gait === 'gallop' ? ph : mod(s.t * 1.1, 1); st.wOff = 0;
      return;
    }
    const dt = clamp(s.t - st.t, 0, 0.1), again = s.t === st.t;
    const jumpPhase = s.gait === 'gallop' && st.gait === 'gallop' && Math.abs(wrap(ph - st.phase)) > 0.1 + dt * 3;
    const hit = Math.abs((s.stumble || 0) - st.stumble) > 0.2;
    if (s.gait !== st.gait || jumpPhase || hit) {
      st.rate = hit ? 1.7 : 1;                                           // a hit snaps, other changes ease
      target(T1, s, 0.008);
      if (s.gait !== st.gait) st.landed = st.gait === 'jump' && s.gait === 'gallop';
      for (let i = 0; i < N; i++) {
        st.off[i] = st.cur[i] - T0[i];
        st.offV[i] = clamp(st.vel[i], -900, 900) - (T1[i] - T0[i]) / 0.008;
      }
      if (st.gait === 'jump' && s.gait === 'gallop') { st.offV[BY] += 190; st.offV[NECK] -= 2.6; st.offV[PITCH] += 0.5; } // the landing has weight
      if (s.gait === 'gallop') st.wOff = wrap(st.wave - ph);
    }
    for (let i = 0; i < N; i++) {
      const w = st.landed && (i === NH + 1 || i === FH + 1) ? 11 : OMEGA[i] * st.rate, x = st.off[i], v = st.offV[i], e = Math.exp(-w * dt), b = v + w * x;
      st.off[i] = (x + b * dt) * e; st.offV[i] = (v - w * b * dt) * e;
      const val = T0[i] + st.off[i];
      if (dt > 0) st.vel[i] = (val - st.cur[i]) / dt;
      st.cur[i] = val;
    }
    if (!st.cur[AIR] || st.cur[AIR] < 0.5) for (let i = LEG; i < N; i += 4) {   // never through the ground
      const m = -7.5 * Math.abs(sin(st.cur[i + 2])) * (1 - st.cur[AIR]);
      if (st.cur[i + 1] > m) st.cur[i + 1] = m;
    }
    if (s.gait === 'gallop') { st.wOff *= Math.exp(-dt / 0.16); st.wave = mod(ph + st.wOff, 1); }
    else st.wave = mod(st.wave + dt * (s.gait === 'jump' ? 1.6 : 0.9), 1);
    st.bloom += (bl - st.bloom) * (1 - Math.exp(-dt / 0.07));
    st.t = s.t; st.gait = s.gait; st.phase = ph; st.stumble = s.stumble || 0;
    return again;
  }

  // ---------------------------------------------------------------- coats
  const coats = [
    { id: 'red', name: 'Mora red' }, { id: 'blue', name: 'Siljan blue' },
    { id: 'black', name: 'Soot black' }, { id: 'white', name: 'Birch white' }
  ];
  const PAL = {
    red: {
      body: C.red, light: C.redLight, shade: '#A02317', far: '#7F1B13', farDeep: '#661510', hoof: '#2B1A17', farHoof: '#1F1311',
      sock: C.chalk, farSock: '#C2AE97', cuff: C.ochre, farCuff: '#94601F',
      mane: C.chalk, maneL: '#FFFDF6', maneD: '#E3D2AE', acc1: C.ochre, acc1L: '#F3C55F', acc2: C.blue, acc2L: C.blueLight,
      field: C.blue, fieldD: C.blueDeep, trim: C.chalk, gold: C.ochre, goldD: C.ochreDeep, leaf: C.leaf, leafL: C.leafLight,
      petal: C.chalk, petal2: C.ochre, petal3: C.blue, heart: C.ochre, muzzle: '#8F1D14', eye: '#1B1214', eyeRing: C.chalk,
      petalS: '#E9DCC0', petal2L: '#F3C55F', petalB: C.chalk, petalBL: '#FFFDF6', acc1L2: '#F3C55F', acc2L2: '#F3C55F', b1: C.pink, b1L: '#F6C2BE', b2: C.blueLight, b2L: '#BFDCEB', b3: C.ochre, b3L: '#F3C55F'
    },
    blue: {
      body: '#2F6BA3', light: '#5A97C6', shade: '#214E7C', far: '#1A3F66', farDeep: '#132F4F', hoof: '#17181F', farHoof: '#101118',
      sock: C.chalk, farSock: '#A9AFB4', cuff: C.red, farCuff: '#7C2A23',
      mane: C.chalk, maneL: '#FFFDF6', maneD: '#CFDAE0', acc1: C.red, acc1L: C.redLight, acc2: C.ochre, acc2L: '#F3C55F',
      field: C.red, fieldD: C.redDeep, trim: C.chalk, gold: C.ochre, goldD: C.ochreDeep, leaf: C.leaf, leafL: C.leafLight,
      petal: C.chalk, petal2: C.red, petal3: C.ochre, heart: C.ochre, muzzle: '#1D4570', eye: '#10131A', eyeRing: C.chalk,
      petalS: '#E9DCC0', petal2L: C.redLight, petalB: C.chalk, petalBL: '#FFFDF6', acc1L2: '#F3C55F', acc2L2: '#F3C55F', b1: C.pink, b1L: '#F6C2BE', b2: C.ochre, b2L: '#F3C55F', b3: C.red, b3L: C.redLight
    },
    black: {
      body: '#2E272A', light: '#53474A', shade: '#1D1719', far: '#171214', farDeep: '#0F0B0D', hoof: '#6B4A2A', farHoof: '#3F2C1B',
      sock: C.chalk, farSock: '#A3978A', cuff: C.red, farCuff: '#6E1D15',
      mane: C.ochre, maneL: '#F6D27C', maneD: C.ochreDeep, acc1: C.red, acc1L: C.redLight, acc2: C.chalk, acc2L: '#FFFDF6',
      field: C.red, fieldD: C.redDeep, trim: C.chalk, gold: C.ochre, goldD: C.ochreDeep, leaf: C.leaf, leafL: C.leafLight,
      petal: C.chalk, petal2: C.red, petal3: C.ochre, heart: C.ochre, muzzle: '#1A1416', eye: '#0C090A', eyeRing: C.chalk,
      petalS: '#E9DCC0', petal2L: C.redLight, petalB: C.chalk, petalBL: '#FFFDF6', acc1L2: '#F3C55F', acc2L2: '#F3C55F', b1: C.pink, b1L: '#F6C2BE', b2: C.blueLight, b2L: '#BFDCEB', b3: C.red, b3L: C.redLight
    },
    white: {
      body: '#E6DCC9', light: '#FBF7EC', shade: '#BFB4A5', far: '#A0968D', farDeep: '#8D857F', hoof: '#3A302E', farHoof: '#2B2423',
      sock: C.red, farSock: '#7F2A21', cuff: C.blue, farCuff: '#27435F',
      mane: C.blue, maneL: C.blueLight, maneD: C.blueDeep, acc1: C.red, acc1L: C.redLight, acc2: C.ochre, acc2L: '#F3C55F',
      field: C.red, fieldD: C.redDeep, trim: C.ochre, gold: C.ochre, goldD: C.ochreDeep, leaf: C.leaf, leafL: C.leafLight,
      petal: C.red, petal2: C.ochre, petal3: C.blue, heart: C.ochre, muzzle: '#CDB9AC', eye: '#1B1214', eyeRing: '#B9A994',
      petalS: C.redLight, petal2L: '#F3C55F', petalB: C.chalk, petalBL: '#FFFDF6', acc1L2: '#F3C55F', acc2L2: '#F3C55F', b1: C.pink, b1L: '#F6C2BE', b2: C.blueLight, b2L: '#BFDCEB', b3: C.ochre, b3L: '#F3C55F'
    }
  };

  // ---------------------------------------------------------------- rigid parts (joint at 0,0, next joint down +y, front +x)
  const P = (d) => new Path2D(d);
  const FL1 = 39.5, FL2 = 28.5, HL1 = 34, HL2 = 40, HL3 = 34, PAS = 10, ARM = 26;
  const PART = {
    arm: P('M-18,-6 C-20,8 -16,22 -11,31 C-4,37 7,36 10.5,28 C14,18 14,4 11,-6 C7,-18 -14,-18 -18,-6Z'),
    armS: P('M-10,30 C-15.5,24 -18.4,13 -16.8,2 C-15.2,12 -13.4,21 -10,30Z'),
    forearm: P('M-12.5,-7 C-15,5 -9.5,20 -6,33 C-5.4,36 -5.6,38 -5.4,40 C-4.6,45.6 4.4,45.6 5.2,40 C5.8,31 11.8,18 11.5,1 C11,-10 3,-16 -4,-15 C-9,-14 -12,-11 -12.5,-7Z'),
    forearmS: P('M4.4,35 C6.4,26 11.4,15 11.4,1 C11.2,-6 9,-14 4,-20 C7.6,-8 7,14 4.4,35Z'),
    knee: P('M.2,-9.4 C3.6,-9.4 6,-4.6 5.9,-.4 C5.8,4.6 3.6,8.6 .4,8.6 C-2.8,8.6 -5,4.4 -5.2,-.4 C-5.3,-5 -3.2,-9.4 .2,-9.4Z'),
    kneeS: P('M3,-8.2 C5,-6.6 6,-3.6 5.9,-.4 C5.8,3.6 4,7.2 1.8,8.2 C3.6,3.4 4.2,-2 3,-8.2Z'),
    fcannon: P('M-4.9,-1 C-5.2,6 -4.2,13 -4.3,20 C-4.4,24 -5.4,26 -5.1,30 L4.6,30 C4.8,26 3.9,20 3.9,13 C3.9,6 5,3 4.9,-1 C4,-6 -4,-6 -4.9,-1Z'),
    fcannonS: P('M3.9,18 C3.9,6 5.2,2 5,-3 L2.6,-1 C3,6 2.2,12 1.7,18Z'),
    fcuff: P('M-4.9,14.6 L4.5,14 L4.6,18.4 L-5,19Z'),
    fsock: P('M-4.7,18.6 L4.3,18 C4.4,23 5,26 4.9,31 L-5.4,31 C-5.6,27 -4.9,23 -4.7,18.6Z'),
    fet: P('M-4.6,-4.4 C-5.6,-1 -7.6,2.6 -8.2,6.8 C-6,6 -4.2,6 -2.8,6 C0,7.4 4,5.8 5.2,1.6 C5.6,-1.6 4.8,-4 3.6,-5.4Z'),
    pastern: P('M-4.9,-3 C-4.9,3 -5.6,8 -5.8,12 L5.1,12 C5,7 4.7,3 4.9,-3Z'),
    hoof: P('M-7.4,-7.4 C-6.4,-10 1.6,-11 4,-9.4 C5.8,-6.4 7.6,-3.6 8.9,-1.3 C9.3,-.4 8.9,0 8.2,0 L-5.2,0 C-6.6,0 -7.2,-1.8 -7.4,-7.4Z'),
    thigh: P('M-23.5,0 C-25,12 -23,25 -18,36 C-11,46 6,49 11.5,39 C16,30 18,16 17,4 C15,-8 6,-14 -4,-14 C-15,-14 -22.5,-10 -23.5,0Z'),
    thighS: P('M2,45 C9,45 12,39 13.6,34 C16.6,25 17.8,15 17.4,7 C14.6,22 11,34 2,45Z'),
    gaskin: P('M-20,-6 C-18,8 -11.5,20 -8,32 C-7,36 -7,38 -6.6,40 C-5,46 3.6,46 4.8,40 C5.4,32 9,22 11.8,12 C14.2,3 13,-7 7,-12 C-1,-17 -16,-16 -20,-6Z'),
    gaskinS: P('M4,36 C5.6,30 9,22 11.8,12 C13.2,6 13.4,0 12,-4 C10.6,8 6.4,22 4,36Z'),
    hock: P('M-5.4,-15 C-6.8,-11.6 -9.8,-9.4 -9.4,-5 C-9,-.6 -6.8,3 -5.6,7 C-4.2,11.6 1.4,12 3.4,8 C5.8,3 6,-3 4.4,-8 C2,-14 -3,-17 -5.4,-15Z'),
    hcannon: P('M-5.4,-1 C-6.2,6 -4.9,15 -4.8,25 C-4.7,29 -5.5,31 -5.2,36 L4.7,36 C5,31 4.1,25 4.1,17 C4.1,8 5.4,3 5.1,-1 C4,-6.4 -4,-6.4 -5.4,-1Z'),
    hcannonS: P('M4.1,24 C4.1,8 5.6,4 5.6,-4 L3.2,-2 C3.6,8 2.4,16 1.7,24Z'),
    hcuff: P('M-5.3,19.6 L4.7,19 L4.8,23.4 L-5.3,24Z'),
    hsock: P('M-5,23.6 L4.5,23 C4.6,28 5,31 4.9,37 L-5.5,37 C-5.6,33 -5.1,28 -5,23.6Z')
  };

  // Closed smooth curve through points (unit tangents, handles one third of the span).
  function smooth(p, X, Y, m, k) {
    k = k || 0.34;
    p.moveTo(X[0], Y[0]);
    let ax, ay, bx, by;
    const tan = (i) => {
      const a = (i + m - 1) % m, b = (i + 1) % m, dx = X[b] - X[a], dy = Y[b] - Y[a], l = Math.hypot(dx, dy) || 1;
      ax = dx / l; ay = dy / l;
    };
    tan(0); let px = ax, py = ay;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m, h = Math.hypot(X[j] - X[i], Y[j] - Y[i]) * k;
      tan(j); bx = ax; by = ay;
      p.bezierCurveTo(X[i] + px * h, Y[i] + py * h, X[j] - bx * h, Y[j] - by * h, X[j], Y[j]);
      px = bx; py = by;
    }
    p.closePath();
    return p;
  }
  function smoothPath(list, k) {
    const X = [], Y = [];
    for (let i = 0; i < list.length; i += 2) { X.push(list[i]); Y.push(list[i + 1]); }
    return smooth(new Path2D(), X, Y, X.length, k);
  }

  // Head: origin at the poll, nose along +x, forehead up.
  const HEADP = smoothPath([-9, -2, -4, -10.5, 6, -13, 15, -12.8, 25, -10.4, 35, -8.6, 44, -8.8, 51, -7, 54.6, -1.4, 53.4, 4.4, 49.6, 7, 47.4, 10.8, 42, 11.8, 35.5, 9.6, 27, 11, 19, 15.6, 10, 17.8, 1, 15.5, -6, 9]);
  const HEADJ = smoothPath([-9, -2, -4, -10.5, 6, -13, 15, -12.8, 25, -10.4, 35, -8.6, 44, -8.8, 51, -7, 54.6, -1.4, 53.4, 4.4, 48, 6.4, 39, 6, 34.5, 9, 27, 11, 19, 15.6, 10, 17.8, 1, 15.5, -6, 9]);
  const JAWP = smoothPath([28, 4.6, 36, 5, 44, 5.2, 49.5, 6, 48.6, 9.8, 45, 11.8, 39, 11, 30, 10.8]);
  const HSHADE = P('M-6,9 C-2,15 5,18.6 11,17.8 C20,16.2 26,11.4 35,9.6 C39,10 43,12.4 46.4,11.2 C43,9.8 39,7.2 34,7.2 C25,7.6 18,13.2 9,13.6 C3,13.6 -2,11.6 -6,9Z');
  const MOUTH = P('M40,6.2 C44,6.8 48,7.4 52.6,5.2 L52.6,6.4 C48,8.8 43,7.9 40,6.2Z');
  const HLIGHT = P('M12,-12.9 C20,-12 30,-9.6 38,-8.6 C44,-8.8 47,-8.6 50,-7 C45,-7.4 39,-6.8 32,-7.4 C24,-8.6 17,-11 12,-12.9Z');
  const BRID1 = P('M32.6,-10 L38,-9.4 C38.8,-3 37.8,4 35.8,11 L30.2,11.2 C32.4,4 33.4,-3 32.6,-10Z');
  const BRID2 = P('M33.8,-9.9 L36.9,-9.5 C37.5,-3 36.5,4 34.6,11 L31.5,11.2 C33.6,4 34.4,-3 33.8,-9.9Z');
  const EYE1 = P('M12.2,-3.6 C12.4,-9.6 20.8,-11 23.4,-4.8 C22.6,-.2 14.8,1.4 12.2,-3.6Z');
  const EYE2 = P('M12.8,-4.2 C13.2,-9.6 20.4,-10.4 22.4,-5 C21.8,-1 15.2,0 12.8,-4.2Z');
  const EARP = P('M-4.6,2 C-7,-5 -4.4,-13 1.2,-18.5 C5,-13 6.4,-5 4.2,2 C1.6,4 -2.4,4 -4.6,2Z');
  const EARI = P('M-2.2,0 C-3.8,-5 -2,-10.6 1.2,-14.6 C1.6,-9.6 1,-4 .2,.4Z');

  // Torso outline at rest. w: 0 = follows the hindquarters, 1 = follows the forehand. b = breathing push.
  const TORSO = [
    [30, -134, 1, 0], [10, -126.5, 0.72, 0], [-11, -124.5, 0.4, 0], [-31, -128.5, 0.08, 0], [-47, -129.5, 0, 0], [-62, -123, 0, 0], [-71.5, -112, 0, 0], [-72.5, -100, 0, 0],
    [-60, -91, 0, 0], [-36, -86, 0.08, 0.3], [-16, -78.5, 0.35, 1], [6, -72.5, 0.65, 1], [28, -70.5, 1, 0.5], [46, -74.5, 1, 0], [58, -86, 1, 0], [63, -100, 1, 0]
  ];
  const THROAT = [[0.38, 17.5], [0.58, 13.6], [0.8, 11.4], [1.0, 11]];
  const CREST = [[0.93, 11.2], [0.8, 13], [0.6, 15.6], [0.4, 18], [0.2, 20]];
  const NECKLEN = 56;

  // ---------------------------------------------------------------- skeleton solve
  const fr = () => ({ c: 1, s: 0, px: 0, py: 0, x: 0, y: 0, a: 0 });
  const setFr = (f, px, py, x, y, a) => { f.c = cos(a); f.s = sin(a); f.px = px; f.py = py; f.x = x; f.y = y; f.a = a; };
  const ax = (f, x, y) => f.x + (x - f.px) * f.c - (y - f.py) * f.s;
  const ay = (f, x, y) => f.y + (x - f.px) * f.s + (y - f.py) * f.c;
  const newLeg = () => ({ ux: 0, uy: 0, ua: 0, ex: 0, ey: 0, kx: 0, ky: 0, fx: 0, fy: 0, cx: 0, cy: 0, hx: 0, hy: 0, a1: 0, a2: 0, pa: 0, ha: 0, st: 1 });
  const SK = { B: fr(), H: fr(), F: fr(), nx: [], ny: [], na: [], legs: { nf: newLeg(), ff: newLeg(), nh: newLeg(), fh: newLeg() }, hx: 0, hy: 0 };

  // Direction angles: 0 = straight down, + = forward.
  function solveLeg(L, o, i, root, rx, ry, fore) {
    const hx = o[i], hy = o[i + 1], ha = o[i + 2], pl = o[i + 3], ch = cos(ha), sh = sin(ha);
    L.hx = hx; L.hy = hy; L.ha = ha;
    L.cx = hx - 1.6 * ch + 8.6 * sh; L.cy = hy - 1.6 * sh - 8.6 * ch;
    L.pa = 0.5 + pl - 0.84 * ha;
    let fx = L.cx - PAS * sin(L.pa), fy = L.cy - PAS * cos(L.pa);
    L.ux = ax(root, rx, ry); L.uy = ay(root, rx, ry);
    const up = clamp(-hy / 55, 0, 1.2), rel = hx - L.ux;
    let l1, l2;
    if (fore) { L.ux += rel * 0.07; L.ua = -0.395 - root.a * 0.7 + 0.0068 * (rel + 4) + 0.20 * up; L.ex = L.ux + ARM * sin(L.ua); L.ey = L.uy + ARM * cos(L.ua); l1 = FL1; l2 = FL2; }
    else { L.ua = 0.40 - root.a * 0.7 + 0.0085 * (rel + 10) + 0.40 * up; L.ex = L.ux + HL1 * sin(L.ua); L.ey = L.uy + HL1 * cos(L.ua); l1 = HL2; l2 = HL3; }
    let dx = fx - L.ex, dy = fy - L.ey, d = Math.hypot(dx, dy) || 1;
    const mn = Math.abs(l1 - l2) + 4;
    if (d < mn) { const k = mn / d; fx = L.ex + dx * k; fy = L.ey + dy * k; d = mn; dx = fx - L.ex; dy = fy - L.ey; }
    L.st = 1;
    if (d > (l1 + l2) * 0.9995) { L.st = d / ((l1 + l2) * 0.9995); l1 *= L.st; l2 *= L.st; }
    const A = Math.acos(clamp((d * d + l1 * l1 - l2 * l2) / (2 * d * l1), -1, 1)), b = Math.atan2(dy, dx) + (fore ? -A : A);
    L.kx = L.ex + l1 * cos(b); L.ky = L.ey + l1 * sin(b); L.fx = fx; L.fy = fy;
    L.a1 = Math.atan2(L.kx - L.ex, L.ky - L.ey); L.a2 = Math.atan2(fx - L.kx, fy - L.ky);
  }

  function solve(o, tiltBody) {
    const S = SK, p = o[PITCH] + tiltBody, f = o[FLEX];
    setFr(S.B, 0, -100, o[BX], -103 + o[BY], p);
    setFr(S.H, -14, -112, ax(S.B, -14 - o[LONG] * 0.6, -112), ay(S.B, -14 - o[LONG] * 0.6, -112), p - f);
    setFr(S.F, 12, -112, ax(S.B, 12 + o[LONG] * 0.4, -112), ay(S.B, 12 + o[LONG] * 0.4, -112), p + f * 0.8);
    // neck spine
    let x = ax(S.F, 43, -115), y = ay(S.F, 43, -115);
    const M = 10, L = NECKLEN * o[NLEN] / M;
    for (let i = 0; i <= M; i++) {
      const a = o[NECK] + o[ARCH] * (0.5 - i / M);
      S.nx[i] = x; S.ny[i] = y; S.na[i] = a;
      x += cos(a) * L; y -= sin(a) * L;
    }
    solveLeg(S.legs.fh, o, FH, S.H, HX + 5, HY, false); solveLeg(S.legs.nh, o, NH, S.H, HX, HY, false);
    solveLeg(S.legs.ff, o, FF, S.F, SX + 2, SY, true); solveLeg(S.legs.nf, o, NF, S.F, SX, SY, true);
  }
  // point beside the neck spine: u along, w off (+ crest side, - throat side)
  let ox = 0, oy = 0;
  function neckPt(u, w) {
    const i = Math.min(9, Math.floor(u * 10)), f = u * 10 - i, S = SK, a = lerp(S.na[i], S.na[i + 1], f);
    ox = lerp(S.nx[i], S.nx[i + 1], f) - sin(a) * w; oy = lerp(S.ny[i], S.ny[i + 1], f) - cos(a) * w;
    return a;
  }

  const OX = new Float64Array(40), OY = new Float64Array(40);
  function bodyPath(o) {
    let m = 0; const S = SK, br = o[BREATH];
    for (const q of TORSO) {
      const w = q[2], yy = q[1] + q[3] * br;
      OX[m] = ax(S.H, q[0], yy) * (1 - w) + ax(S.F, q[0], yy) * w; OY[m++] = ay(S.H, q[0], yy) * (1 - w) + ay(S.F, q[0], yy) * w;
    }
    for (const q of THROAT) { neckPt(q[0], -q[1]); OX[m] = ox; OY[m++] = oy; }
    for (const q of CREST) { neckPt(q[0], q[1]); OX[m] = ox; OY[m++] = oy; }
    return smooth(new Path2D(), OX, OY, m);
  }

  // ---------------------------------------------------------------- painting
  function part(ctx, path, x, y, dir, color, sy) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-dir); if (sy && sy !== 1) ctx.scale(1, sy);
    ctx.fillStyle = color; ctx.fill(path); ctx.restore();
  }
  function hoofAt(ctx, L, c) { ctx.save(); ctx.translate(L.hx, L.hy); ctx.rotate(L.ha); ctx.fillStyle = c; ctx.fill(PART.hoof); ctx.restore(); }

  function drawLeg(ctx, L, fore, near, pal) {
    const c = near ? pal.body : pal.far, sh = pal.shade, st = L.st, mid = (L.a1 + L.a2) / 2;
    const sock = near ? pal.sock : pal.farSock, cuff = near ? pal.cuff : pal.farCuff;
    hoofAt(ctx, L, near ? pal.hoof : pal.farHoof);
    part(ctx, PART.pastern, L.fx, L.fy, L.pa, sock);
    if (fore) {
      part(ctx, PART.arm, L.ux, L.uy, L.ua, c);
      part(ctx, PART.fcannon, L.kx, L.ky, L.a2, c, st);
      if (near) part(ctx, PART.fcannonS, L.kx, L.ky, L.a2, sh, st);
      part(ctx, PART.fsock, L.kx, L.ky, L.a2, sock, st); part(ctx, PART.fcuff, L.kx, L.ky, L.a2, cuff, st);
      part(ctx, PART.forearm, L.ex, L.ey, L.a1, c, st);
      part(ctx, PART.knee, L.kx, L.ky, mid, c);
      if (near) { part(ctx, PART.armS, L.ux, L.uy, L.ua, sh); part(ctx, PART.forearmS, L.ex, L.ey, L.a1, sh, st); part(ctx, PART.kneeS, L.kx, L.ky, mid, sh); }
    } else {
      part(ctx, PART.thigh, L.ux, L.uy, L.ua, c);
      { // hamstring: skin from the point of the buttock down to the back of the gaskin
        const H0 = SK.H, d = near ? 0 : 5, bx = ax(H0, -71.5 + d, -107), by = ay(H0, -71.5 + d, -107), s1 = sin(L.a1), c1 = cos(L.a1);
        const gx = L.ex - 11 * c1 + 17 * s1, gy = L.ey + 11 * s1 + 17 * c1, qx = (bx + gx) / 2, qy = (by + gy) / 2, vx = qx - L.ux, vy = qy - L.uy, vl = Math.hypot(vx, vy) || 1;
        ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(L.ux, L.uy); ctx.lineTo(bx, by); ctx.quadraticCurveTo(qx + vx / vl * 6, qy + vy / vl * 6, gx, gy); ctx.lineTo(L.ex, L.ey); ctx.fill();
      }
      if (near) part(ctx, PART.thighS, L.ux, L.uy, L.ua, sh);
      part(ctx, PART.hcannon, L.kx, L.ky, L.a2, c, st);
      if (near) part(ctx, PART.hcannonS, L.kx, L.ky, L.a2, sh, st);
      part(ctx, PART.hsock, L.kx, L.ky, L.a2, sock, st); part(ctx, PART.hcuff, L.kx, L.ky, L.a2, cuff, st);
      part(ctx, PART.gaskin, L.ex, L.ey, L.a1, c, st);
      part(ctx, PART.hock, L.kx, L.ky, mid, c);
      if (near) part(ctx, PART.gaskinS, L.ex, L.ey, L.a1, sh, st);
    }
    part(ctx, PART.fet, L.fx, L.fy, (L.a2 + L.pa) / 2, sock);
  }

  // Tapered brush ribbon along a spine. prof(u) = half width 0..1. off shifts sideways (in half widths).
  const RX = new Float64Array(64), RY = new Float64Array(64);
  function ribbon(ctx, X, Y, m, w, prof, off, color) {
    let k = 0;
    for (let side = 1; side >= -1; side -= 2) {
      for (let j = 0; j < m; j++) {
        const i = side > 0 ? j : m - 1 - j, a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1);
        const dx = X[b] - X[a], dy = Y[b] - Y[a], l = Math.hypot(dx, dy) || 1, h = w * prof[i], q = (off * w * prof[i]) + side * h;
        RX[k] = X[i] + dy / l * q; RY[k++] = Y[i] - dx / l * q;
      }
    }
    ctx.fillStyle = color; ctx.beginPath();
    ctx.moveTo((RX[k - 1] + RX[0]) / 2, (RY[k - 1] + RY[0]) / 2);
    for (let i = 0; i < k; i++) { const j = (i + 1) % k; ctx.quadraticCurveTo(RX[i], RY[i], (RX[i] + RX[j]) / 2, (RY[i] + RY[j]) / 2); }
    ctx.fill();
  }

  const LX = new Float64Array(16), LY = new Float64Array(16);
  const TAILP = [0.5, 0.78, 0.96, 1, 0.92, 0.76, 0.54, 0.29, 0.04], MANEP = [0.75, 1, 0.92, 0.7, 0.42, 0.04];
  const TAILPL = TAILP.map((v) => v * 0.3), MANEPL = MANEP.map((v) => v * 0.32);
  const TLOCK = [ // angle offset, length, width, wave lag, colour
    [0.34, 58, 6.4, 0.10, 'maneD'], [-0.2, 60, 6.0, 0.02, 'maneD'], [0.2, 76, 7.6, 0.05, 'mane'], [-0.08, 82, 8.2, 0, 'mane'], [0.07, 88, 7.4, 0.08, 'mane'], [-0.16, 66, 4.6, 0.14, 'acc1'], [0.28, 62, 4.2, 0.18, 'acc2']
  ];

  const hexOf = { ochre: [C.ochre, '#F3C55F'], pink: [C.pink, '#F6C2BE'], blueLight: [C.blueLight, '#BFDCEB'], leafLight: [C.leafLight, '#C9DC94'], chalk: [C.chalk, '#FFFDF6'], redLight: [C.redLight, '#F08A6A'], blue: [C.blue, C.blueLight] };
  const TBLOOM = ['leafLight', 'pink', 'ochre', 'chalk', 'redLight', 'blueLight', 'ochre'];
  function drawTail(ctx, o, pal, bk, wv, bl, t) {
    const S = SK, rx = ax(S.H, -67, -116), ry = ay(S.H, -67, -116), m = 9, tips = drawTail.tips;
    let k = 0;
    for (let i = 0; i < TLOCK.length; i++) {
      const q = TLOCK[i], len = q[1] * o[TLEN] * (1 + 0.24 * bl), amp = o[TWG], spread = q[0] * (1 + 0.55 * bl), curl = bl * (q[0] > 0 ? 1 : -1) * (1.5 + (i % 3) * 0.55);
      let x = rx, y = ry + (i - 3) * 0.7;
      const seg = len / (m - 1);
      for (let j = 0; j < m; j++) {
        const u = j / (m - 1);
        LX[j] = x; LY[j] = y;
        const a = o[TANG] - S.H.a * 0.5 + spread * (0.35 + 0.65 * u) + o[TCURL] * u + curl * u * u * u + amp * (0.3 + 1.1 * u) * sin(TAU * (wv - u * 0.62 - q[3]));
        x -= cos(a) * seg; y += sin(a) * seg;
      }
      const h = hexOf[TBLOOM[i]], w = q[2] * (1 + 0.15 * bl);
      if (bl < 0.99) { ribbon(ctx, LX, LY, m, w, TAILP, 0, pal[q[4]]); if (q[4] !== 'maneD') ribbon(ctx, LX, LY, m, w, TAILPL, 1.5, pal[q[4] + 'L']); }
      if (bl > 0.01) { ribbon(ctx, LX, LY, m, w * Math.min(1, bl * 1.02), TAILP, 0, h[0]); ribbon(ctx, LX, LY, m, w * bl, TAILPL, 1.5, h[1]); }
      if (bl > 0.01) for (const j of [3, 5, 8]) { tips[k++] = LX[j]; tips[k++] = LY[j]; tips[k++] = Math.atan2(LY[j] - LY[j - 1], LX[j] - LX[j - 1]); }
    }
    if (bl > 0.01) for (let i = 0; i < TLOCK.length; i++) for (let j = 0; j < 3; j++) {
      const e = (i * 3 + j) * 3, f = pop(bl, 0.12 + ((i * 5 + j * 3) % 7) * 0.07);
      if (f <= 0) continue;
      if (j === 2) stamp(ctx, bk.fl[[3, 0, 2, 4, 3, 2, 4][i]], tips[e], tips[e + 1], tips[e + 2] + t * 0.6, (i === 1 || i === 3 ? 0.85 : 0.66) * f);
      else if ((i + j) % 2) stamp(ctx, bk.vine, tips[e], tips[e + 1], tips[e + 2], 0.85 * f);
    }
  }
  drawTail.tips = new Float64Array(80);

  const MCOL = ['mane', 'mane', 'acc1', 'mane', 'mane', 'acc2', 'mane', 'mane', 'acc1', 'mane'];
  const MBLOOM = ['ochre', 'pink', 'chalk', 'leafLight', 'redLight', 'blueLight', 'ochre', 'pink', 'leafLight', 'chalk'];
  function drawMane(ctx, o, pal, bk, wv, bl, t) {
    const m = 6, cnt = 10, fl = o[MFLOW], tips = drawTail.tips;
    for (let i = cnt - 1; i >= 0; i--) {
      const u0 = 0.98 - i * 0.092, wc = u0 > 0.8 ? 11.5 : lerp(20.5, 13, (u0 - 0.2) / 0.6);
      const na = neckPt(u0, wc - 2.5), len = (i === 0 ? 27 : 36 - Math.abs(i - 5) * 0.8) * (1 + 0.24 * bl), seg = len / (m - 1), curl = bl * (i % 2 ? 1.5 : -1.7);
      let x = ox, y = oy; const jit = ((i * 7) % 5 - 2) * 0.05;
      for (let j = 0; j < m; j++) {
        const u = j / (m - 1);
        LX[j] = x; LY[j] = y;
        const hang = lerp(0.95, 1.62, Math.min(1, u * 1.6)) + jit, stream = lerp(-0.42 + na * 0.12, 0.22, u) + jit - bl * 0.18;
        const a = lerp(hang, stream, fl) + curl * u * u * u + o[MWAVE] * (0.25 + u) * sin(TAU * (wv - u * 0.5 - i * 0.07));
        x -= cos(a) * seg; y += sin(a) * seg;
      }
      const c = MCOL[i], h = hexOf[MBLOOM[i]], w = (c === 'mane' ? 5 : 4) * (1 + 0.12 * bl);
      if (bl < 0.99) { ribbon(ctx, LX, LY, m, w, MANEP, 0, pal[c]); ribbon(ctx, LX, LY, m, w, MANEPL, 1.4, pal[c + 'L']); }
      if (bl > 0.01) { ribbon(ctx, LX, LY, m, w * Math.min(1, bl * 1.02), MANEP, 0, h[0]); ribbon(ctx, LX, LY, m, w * bl, MANEPL, 1.4, h[1]); }
      tips[i * 3] = LX[m - 1]; tips[i * 3 + 1] = LY[m - 1];
    }
    if (bl > 0.01) for (let i = 0; i < cnt; i += 1) {
      const f = pop(bl, 0.15 + ((i * 3) % 7) * 0.08); if (f <= 0) continue;
      if (i % 2 === 0) stamp(ctx, bk.fl[[4, 2, 3, 0, 4][i / 2]], tips[i * 3], tips[i * 3 + 1], t * 0.7 + i, 0.62 * f);
      else if (i % 4 === 1) { neckPt(0.98 - i * 0.092, 8); stamp(ctx, bk.fl[3], ox, oy, i + 0.1 * sin(t * 3 + i), 0.5 * f); }
    }
  }

  // ---------------------------------------------------------------- baked paint (flowers, saddle, straps), per coat and scale
  // One petal pointing up from the centre, with the lighter edge of a loaded brush.
  function petal(c, a, r0, r1, w, col, lt) {
    c.save(); c.rotate(a);
    const body = () => { c.beginPath(); c.moveTo(0, -r0); c.bezierCurveTo(-w * 0.7, -lerp(r0, r1, 0.2), -w * 1.25, -r1 * 1.03, 0, -r1); c.bezierCurveTo(w * 1.25, -r1 * 0.97, w * 0.7, -lerp(r0, r1, 0.2), 0, -r0); c.fill(); };
    c.fillStyle = col; body();
    if (lt) { c.fillStyle = lt; c.beginPath(); c.moveTo(-w * 0.1, -lerp(r0, r1, 0.25)); c.bezierCurveTo(-w * 0.75, -lerp(r0, r1, 0.45), -w * 0.75, -r1 * 0.98, -w * 0.05, -r1 * 0.93); c.bezierCurveTo(-w * 0.35, -r1 * 0.8, -w * 0.3, -lerp(r0, r1, 0.5), -w * 0.1, -lerp(r0, r1, 0.25)); c.fill(); }
    c.restore();
  }
  const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  function rose(c, r, p) {
    for (let i = 0; i < 8; i++) petal(c, i / 8 * TAU + 0.2, r * 0.2, r * (i % 2 ? 0.95 : 1), r * 0.36, p.petal, p.petalS);
    for (let i = 0; i < 8; i++) petal(c, (i + 0.5) / 8 * TAU + 0.2, r * 0.12, r * 0.64, r * 0.2, p.petal2, p.petal2L);
    dot(c, 0, 0, r * 0.3, p.petal3);
    for (let i = 0; i < 6; i++) dot(c, cos(i / 6 * TAU) * r * 0.19, sin(i / 6 * TAU) * r * 0.19, r * 0.055, p.trim);
    dot(c, 0, 0, r * 0.1, p.heart);
  }
  function daisy(c, r, a, al, b) {
    for (let i = 0; i < 6; i++) petal(c, i / 6 * TAU + 0.35, r * 0.15, r, r * 0.46, a, al);
    dot(c, 0, 0, r * 0.3, b); dot(c, -r * 0.07, -r * 0.08, r * 0.12, C.chalk);
  }
  // Side view kurbits bell: three fat petals and two curling commas
  function bell(c, r, a, al, b, bl) {
    K.comma(c, 0, r * 0.45, r * 1.15, r * 0.5, -PI / 2 - 0.95, -0.55, b, bl);
    K.comma(c, 0, r * 0.45, r * 1.15, r * 0.5, -PI / 2 + 0.95, 0.55, b, bl);
    petal(c, -0.42, -r * 0.55, r * 0.95, r * 0.5, a, al); petal(c, 0.42, -r * 0.55, r * 0.95, r * 0.5, a, al);
    petal(c, 0, -r * 0.55, r * 1.05, r * 0.42, al, C.chalk);
    dot(c, 0, r * 0.45, r * 0.24, b);
  }
  function leaves(c, r, p, list) { for (const q of list) K.comma(c, cos(q[0]) * r * 0.6, sin(q[0]) * r * 0.6, r * q[1], r * 0.5, q[0] - q[2] * 0.45, q[2], q[3] ? p.gold : p.leaf, q[3] ? p.acc1L2 : p.leafL); }

  function sprite(half, k, fn) {
    const l = K.layer(half * 2, half * 2, k); l.ctx.translate(half, half); fn(l.ctx); l.half = half; return l;
  }
  function stamp(ctx, sp, x, y, rot, sc) {
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (sc !== 1) ctx.scale(sc, sc);
    ctx.drawImage(sp.canvas, -sp.half, -sp.half, sp.half * 2, sp.half * 2); ctx.restore();
  }
  // a strap: trim-coloured band with a coloured core and dots, along a quadratic curve
  function strap(c, x0, y0, cx, cy, x1, y1, w, p, core, dots) {
    const line = (lw, col) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1); c.stroke(); };
    c.lineCap = 'butt'; line(w, p.trim); line(w * 0.6, core);
    for (let i = 0; i < dots; i++) { const u = (i + 0.5) / dots, v = 1 - u; dot(c, v * v * x0 + 2 * v * u * cx + u * u * x1, v * v * y0 + 2 * v * u * cy + u * u * y1, w * 0.15, p.trim); }
  }
  const bakes = new Map();
  function bake(id, k) {
    const key = id + k; let b = bakes.get(key);
    if (b) return b;
    if (bakes.size > 10) bakes.clear();
    const p = PAL[id]; b = {};
    // a few dry strokes of the lighter pigment, following the form
    const brush = (c, x, y, l, w, a, k2) => K.comma(c, x, y, l, w, a, k2, K.mix(p.body, p.light, 0.55));
    // forehand: saddle, girth, breast collar. Painted in rest coordinates.
    b.fx = -34; b.fy = -146; b.F = K.layer(106, 84, k);
    { const c = b.F.ctx; c.translate(-b.fx, -b.fy);
      strap(c, 16, -119, 44, -89, 69, -100, 7, p, p.field, 9);
      strap(c, 1, -96, 3, -82, 9, -64, 7.5, p, p.gold, 5);
      const sad = (q) => { c.save(); c.translate(1, -116); c.scale(q, q); c.beginPath(); c.moveTo(-22, -14); c.lineTo(23, -24); c.bezierCurveTo(26, -8, 24, 6, 19, 14); c.bezierCurveTo(14, 21, 8, 17, 1, 28); c.bezierCurveTo(-6, 18, -12, 20, -17, 14); c.bezierCurveTo(-22, 6, -24, -4, -22, -14); c.fill(); c.restore(); };
      c.fillStyle = p.trim; sad(1); c.fillStyle = p.gold; sad(0.88); c.fillStyle = p.field; sad(0.78);
      // a small kurbits tulip on the saddle
      K.comma(c, 1, -103, 15, 6.5, -PI / 2 - 0.75, -0.5, p.leaf, p.leafL); K.comma(c, 1, -103, 15, 6.5, -PI / 2 + 0.75, 0.5, p.leaf, p.leafL);
      c.save(); c.translate(1, -111); bell(c, 7.6, p.petalB, p.petalBL, p.gold, p.acc2L2); c.restore();
      dot(c, 1, -100.5, 1.7, p.trim);
      dot(c, -12.5, -111, 1.3, p.trim); dot(c, 14.5, -111, 1.3, p.trim);
    }
    // hindquarters: croup strap with small drops
    b.hx = -84; b.hy = -140; b.H = K.layer(80, 56, k);
    { const c = b.H.ctx; c.translate(-b.hx, -b.hy);
      brush(c, -26, -109, 20, 3.4, 1.75, -0.5); brush(c, -31.5, -108, 15, 2.6, 1.8, -0.5);
      strap(c, -6, -119, -44, -118, -78, -99, 6.5, p, p.field, 12);
      for (const q of [[-24, -114.6, 0.05], [-68, -103, 0.5]]) { K.comma(c, q[0], q[1], 10, 4.6, PI / 2 + 0.35 + q[2], 0.45, p.gold, p.acc1L2); K.comma(c, q[0] + 1, q[1], 10, 4.6, PI / 2 - 0.35 + q[2], -0.45, p.gold, p.acc1L2); dot(c, q[0] + 0.5, q[1], 2.2, p.trim); }
    }
    // medallions
    b.hip = sprite(34, k, (c) => { leaves(c, 14, p, [[0.72, 1.3, 0.9], [2.0, 1.1, -0.9], [1.36, 1.0, 0.5, 1], [-0.5, 1.0, -0.8], [3.7, 0.9, 0.8]]); rose(c, 14, p); });
    b.sho = sprite(30, k, (c) => { leaves(c, 12, p, [[0.85, 1.35, 0.85], [2.15, 1.35, -0.85], [1.5, 1.05, 0.5, 1], [-1.0, 1.05, 0.8], [-2.2, 1.0, -0.8]]); rose(c, 12, p); });
    // the extra petal crown that opens behind the medallions, and the bloom flowers
    b.crown = sprite(38, k, (c) => {
      for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; K.comma(c, cos(a) * 17, sin(a) * 17, 15, 9, a - 0.35, 0.7, p.leaf, p.leafL); }
      for (let i = 0; i < 8; i++) petal(c, i / 8 * TAU, 8, 27, 9, i % 2 ? p.b1 : p.b2, i % 2 ? p.b1L : p.b2L);
      for (let i = 0; i < 8; i++) petal(c, (i + 0.5) / 8 * TAU, 6, 21, 6.4, p.gold, p.acc1L2);
    });
    b.fl = [
      sprite(20, k, (c) => { leaves(c, 10, p, [[0.4, 1.1, 0.5], [2.6, 1.1, -0.5], [-1.2, 1.0, 0.5]]); rose(c, 10, p); }),
      sprite(20, k, (c) => { leaves(c, 10, p, [[0.7, 1.2, 0.5], [2.5, 1.2, -0.5]]); bell(c, 10, p.b1, p.b1L, p.gold, p.acc2L2); }),
      sprite(20, k, (c) => { leaves(c, 10, p, [[0.2, 1.1, 0.5], [3.0, 1.1, -0.5]]); daisy(c, 10, p.b2, p.b2L, p.gold); }),
      sprite(14, k, (c) => { daisy(c, 11, p.b3, p.b3L, p.field); }),
      sprite(14, k, (c) => { daisy(c, 11, C.chalk, '#FFFDF6', C.ochre); })
    ];
    b.vine = sprite(16, k, (c) => { K.comma(c, -2, 0, 15, 5.4, -0.55, -0.55, p.leaf, p.leafL); K.comma(c, -2, 0, 14, 5, 0.6, 0.6, p.leafL, '#C9DC94'); });
    bakes.set(key, b);
    return b;
  }

  function drawHead(ctx, o, pal, bl) {
    const S = SK, x = S.nx[10], y = S.ny[10], jaw = o[JAW];
    ctx.save(); ctx.translate(x, y); ctx.rotate(o[HEAD]);
    ctx.save(); ctx.translate(1, -9.5); ctx.rotate(-0.25 - o[EAR] * 1.1 - o[EARF]); ctx.fillStyle = pal.body; ctx.fill(EARP); ctx.fillStyle = pal.shade; ctx.fill(EARI); ctx.restore();
    if (jaw > 0.02) { ctx.save(); ctx.translate(26, 6); ctx.rotate(jaw * 0.15); ctx.translate(-26, -6); ctx.fillStyle = pal.shade; ctx.fill(JAWP); ctx.restore(); }
    ctx.fillStyle = pal.body; ctx.fill(jaw > 0.02 ? HEADJ : HEADP);
    ctx.fillStyle = pal.shade; ctx.fill(HSHADE); ctx.fill(MOUTH);
    ctx.fillStyle = pal.light; ctx.fill(HLIGHT);
    // bridle
    ctx.fillStyle = pal.trim; ctx.fill(BRID1); ctx.fillStyle = pal.field; ctx.fill(BRID2);
    ctx.strokeStyle = pal.gold; ctx.lineWidth = 2.3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(34, 1.5); ctx.quadraticCurveTo(19, 7.5, 3.5, -5); ctx.moveTo(3.5, -5); ctx.quadraticCurveTo(8, -9, 10.5, -13); ctx.stroke();
    dot(ctx, 33.8, 6.2, 2.5, pal.gold); dot(ctx, 33.8, 6.2, 1.1, pal.shade);
    dot(ctx, 3.8, -4.6, 3.5, pal.petal); dot(ctx, 3.8, -4.6, 1.7, pal.petal2);
    // eye
    const lid = clamp(o[LID], 0, 1);
    ctx.fillStyle = pal.eyeRing; ctx.fill(EYE1);
    ctx.fillStyle = pal.eye; ctx.fill(EYE2);
    dot(ctx, 16.4, -6.6, 1.35, '#fff'); dot(ctx, 19.6, -3.3, 0.55, '#A89A94');
    if (lid > 0.02) { ctx.fillStyle = pal.shade; ctx.beginPath(); ctx.moveTo(11.6, -3.6); ctx.bezierCurveTo(12, -10.4, 21, -11.8, 24, -4.6); ctx.quadraticCurveTo(18, lerp(-12, 2.6, lid), 11.6, -3.6); ctx.fill(); }
    ctx.strokeStyle = pal.eye; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(11.4, -3.2); ctx.bezierCurveTo(12.4, lerp(-10.4, -1.6, lid), 20.6, lerp(-11.8, -1.2, lid), 23.6, -4.8); ctx.stroke();
    // nostril
    ctx.fillStyle = pal.eye; ctx.beginPath(); ctx.ellipse(49, -2.4, 2.3 + o[FLARE] * 0.5, 1.3 + o[FLARE] * 0.6, 0.75, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // Bloom flowers on the body: frame, x, y, size, sprite, delay, spin
  const BB = [
    ['H', -30, -101, 0.86, 2, 0.25, 0.4], ['T', 3, 33, 0.8, 1, 0.38, 2.6],
    ['F', 23, -88, 0.9, 0, 0.2, 0.5], ['B', -9, -85, 0.8, 1, 0.33, 2.9],
    ['N', 0.30, -5, 0.95, 2, 0.28, 0.2], ['N', 0.62, -3, 0.72, 4, 0.45, 0.8], ['A', 2, 24, 0.62, 3, 0.5, 0]
  ];
  const pop = (bl, d) => { const f = clamp((bl - d) / (1 - d) * 1.15, 0, 1); return f <= 0 ? 0 : f * (1 + 0.45 * sin(f * PI) * (1 - f * 0.4)); };

  function render(ctx, o, pal, bk, wv, bl, tilt, t) {
    solve(o, tilt * (1 - o[AIR]));
    const S = SK, L = S.legs;
    ctx.save();
    if (o[AIR] > 0.001 && tilt) { ctx.translate(0, -95); ctx.rotate(tilt * o[AIR]); ctx.translate(0, 95); }
    drawTail(ctx, o, pal, bk, wv, bl, t);
    drawLeg(ctx, L.fh, false, false, pal); drawLeg(ctx, L.ff, true, false, pal);
    ctx.save(); ctx.translate(S.nx[10], S.ny[10]); ctx.rotate(o[HEAD]); ctx.translate(5.5, -10); ctx.rotate(-0.02 - o[EAR] * 1.1); ctx.fillStyle = pal.far; ctx.fill(EARP); ctx.restore();
    // torso and neck: light rim on the upper left, shade along the lower right
    const bp = bodyPath(o), inv = new Path2D(bp); inv.rect(-260, -320, 520, 420);
    ctx.fillStyle = pal.light; ctx.fill(bp);
    ctx.save(); ctx.clip(bp);
    ctx.save(); ctx.translate(1.2, 2.8); ctx.fillStyle = pal.body; ctx.fill(bp); ctx.restore();
    ctx.save(); ctx.translate(-3, -7.5); ctx.fillStyle = pal.shade; ctx.fill(inv, 'evenodd'); ctx.restore();
    ctx.restore();
    neckPt(0.94, 1.5); dot(ctx, ox, oy, 9.6, pal.body);
    { const a = neckPt(0.16, 1); K.comma(ctx, ox, oy, 33, 4.4, -a + 0.1, -0.22, K.mix(pal.body, pal.light, 0.55)); }
    drawLeg(ctx, L.nh, false, true, pal); drawLeg(ctx, L.nf, true, true, pal);
    ctx.save(); ctx.clip(bp);
    inFrame(ctx, S.H); ctx.drawImage(bk.H.canvas, bk.hx, bk.hy, bk.H.w, bk.H.h); ctx.restore();
    inFrame(ctx, S.F); ctx.drawImage(bk.F.canvas, bk.fx, bk.fy, bk.F.w, bk.F.h); ctx.restore();
    ctx.restore();
    // medallions ride between trunk and limb
    const hx = lerp(ax(S.H, -52, -108), L.nh.ux + 6 * sin(L.nh.ua), 0.4), hy = lerp(ay(S.H, -52, -108), L.nh.uy + 6 * cos(L.nh.ua), 0.4), ha = S.H.a * 0.5 - (L.nh.ua - 0.4) * 0.45;
    const sx = lerp(ax(S.F, 44, -103), L.nf.ux, 0.4), sy = lerp(ay(S.F, 44, -103), L.nf.uy + 4, 0.4), sa = S.F.a * 0.5 - (L.nf.ua + 0.395) * 0.45;
    if (bl > 0.01) {
      const o1 = pop(bl, 0), br = 0.92 + 0.04 * sin(t * 5) * bl;
      stamp(ctx, bk.crown, hx, hy, ha - 0.9 + bl * 0.9, (0.4 + 0.6 * o1) * br); stamp(ctx, bk.crown, sx, sy, sa + 0.9 - bl * 0.9, (0.36 + 0.5 * o1) * br);
      for (const q of BB) {
        const f = pop(bl, q[5]); if (f <= 0) continue;
        let x, y, a;
        if (q[0] === 'N') { a = -neckPt(q[1], q[2]); x = ox; y = oy; }
        else if (q[0] === 'T' || q[0] === 'A') { const G = q[0] === 'T' ? L.nh : L.nf, c = cos(G.ua), s = sin(G.ua); x = G.ux + q[1] * c + q[2] * s; y = G.uy - q[1] * s + q[2] * c; a = -G.ua; }
        else { const fr = S[q[0]]; x = ax(fr, q[1], q[2]); y = ay(fr, q[1], q[2]); a = fr.a; }
        stamp(ctx, bk.fl[q[4]], x, y, a + q[6] + 0.08 * sin(t * 3 + q[1]), q[3] * f);
      }
    }
    stamp(ctx, bk.hip, hx, hy, ha, 1 + 0.12 * bl); stamp(ctx, bk.sho, sx, sy, sa, 1 + 0.12 * bl);
    drawHead(ctx, o, pal, bl);
    // reins: from the bit along the neck to the saddle
    { const c = cos(o[HEAD]), s = sin(o[HEAD]), bx = S.nx[10] + 33.8 * c - 6.2 * s, by = S.ny[10] + 33.8 * s + 6.2 * c, ex = ax(S.F, 20, -124), ey = ay(S.F, 20, -124);
      ctx.strokeStyle = pal.gold; ctx.lineWidth = 1.9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo((bx + ex) / 2 + 2, Math.max(by, ey) + 9, ex, ey); ctx.stroke(); }
    drawMane(ctx, o, pal, bk, wv, bl, t);
    ctx.restore();
  }
  function inFrame(ctx, f) { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.a); ctx.translate(-f.px, -f.py); }

  // ---------------------------------------------------------------- API
  const H = K.Horse = {};
  const scaleOf = (ctx) => { const m = ctx.getTransform(); return Math.min(6, Math.max(1.5, Math.ceil(Math.hypot(m.a, m.b) * 1.5 * 2) / 2)); };
  H.coats = coats;
  H.footfalls = [];
  { // strike phase and hoof offset at half speed. Index 0 is the far fore, the hoof that lands first after a jump.
    const o = new Float64Array(N);
    for (const k of ['ff', 'nf', 'fh', 'nh']) { gallop(o, STRIKE[k], 0.5, 0); H.footfalls.push({ phase: STRIKE[k], dx: Math.round(o[{ fh: FH, nh: NH, ff: FF, nf: NF }[k]]) }); }
  }
  H.reset = () => { main = newState(); };                                // next draw starts settled in its pose
  H.draw = function (ctx, s) {
    const id = PAL[s.coat] ? s.coat : 'red';
    step(main, s);
    ctx.save(); ctx.translate(s.x, s.y);
    render(ctx, main.cur, PAL[id], bake(id, scaleOf(ctx)), main.wave, main.bloom, s.tilt || 0, s.t);
    ctx.restore();
  };

  // soft flat shadow: three stacked washes, baked once per season colour
  const SHC = ['#17331F', '#3B2413', '#0D2036', '#2C3A33'], shadows = [];
  function shadowLayer(i) {
    if (shadows[i]) return shadows[i];
    const l = K.layer(260, 48, 1.5), c = l.ctx;
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, SHC[i] + 'B0'); g.addColorStop(0.55, SHC[i] + '90'); g.addColorStop(0.82, SHC[i] + '38'); g.addColorStop(1, SHC[i] + '00');
    c.translate(130, 24); c.scale(126, 21); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill();
    return (shadows[i] = l);
  }
  H.drawShadow = function (ctx, x, gy, lift, season) {
    const h = clamp((lift || 0) / 260, 0, 1), sc = lerp(0.92, 0.5, ease(h)), al = lerp(0.62, 0.14, h), q = mod(season || 0, 4), i = Math.floor(q), f = q - i;
    ctx.save(); ctx.translate(x + 2, gy + 3); ctx.scale(sc, sc * lerp(0.62, 0.5, h));
    ctx.globalAlpha *= al * (1 - f); if (f < 1) ctx.drawImage(shadowLayer(i).canvas, -130, -24, 260, 48);
    if (f > 0.01) { ctx.globalAlpha *= f / Math.max(1e-3, 1 - f); ctx.drawImage(shadowLayer((i + 1) % 4).canvas, -130, -24, 260, 48); }
    ctx.restore();
  };

  const ports = new Map(), po = new Float64Array(N);
  H.portrait = function (ctx, x, y, size, coatId) {
    const id = PAL[coatId] ? coatId : 'red', m = ctx.getTransform(), k = Math.min(4, Math.max(1, Math.ceil(Math.hypot(m.a, m.b) * 4) / 4)), key = id + '|' + size + '|' + k;
    let l = ports.get(key);
    if (!l) {
      if (ports.size > 24) ports.clear();
      l = K.layer(size, size, k);
      idle(po, 0.6);
      const sc = size / 238; l.ctx.translate(size * 0.5 - 0.5 * sc, size * 0.5 + 95 * sc); l.ctx.scale(sc, sc);
      render(l.ctx, po, PAL[id], bake(id, scaleOf(l.ctx)), 0.2, 0, 0, 0.6);
      ports.set(key, l);
    }
    ctx.drawImage(l.canvas, x - size / 2, y - size / 2, size, size);
  };
  H._dbg = { SK, main: () => main, LEG, N };
})();
