// Everything you hear is synthesised here: a small polska for fiddle, hooves, and the knocks and rustles of the road.
(function () {
  'use strict';
  const K = window.K;
  let ac = null, master, music, fx, noiseBuf, on = true, playing = false;
  let step = 0, nextAt = 0, timer = 0, tempo = 0.205, season = 0, bloom = false;

  // An original tune in D dorian, 3/4. [midi, eighths]
  const TUNE = [
    [74, 2], [77, 1], [76, 1], [74, 1], [72, 1], [69, 2], [74, 2], [74, 2],
    [72, 1], [74, 1], [76, 2], [72, 2], [69, 4], [67, 1], [65, 1],
    [74, 2], [77, 1], [76, 1], [74, 1], [72, 1], [69, 2], [72, 2], [67, 2],
    [65, 1], [67, 1], [69, 1], [67, 1], [65, 1], [64, 1], [62, 6],
    [81, 2], [79, 1], [77, 1], [76, 1], [77, 1], [79, 2], [76, 2], [72, 2],
    [77, 2], [76, 1], [74, 1], [72, 1], [74, 1], [76, 2], [72, 2], [69, 2],
    [74, 1], [76, 1], [77, 2], [74, 2], [72, 1], [74, 1], [76, 2], [72, 2],
    [69, 1], [72, 1], [71, 1], [69, 1], [67, 1], [64, 1], [62, 2], [69, 2], [74, 2]
  ];
  const CHORDS = [
    [50, 57, 62], [50, 57, 65], [48, 55, 64], [45, 57, 60], [50, 57, 62], [48, 55, 60], [53, 57, 60], [50, 57, 62],
    [50, 57, 65], [48, 55, 64], [50, 57, 62], [45, 52, 60], [50, 57, 65], [48, 55, 64], [45, 52, 60], [50, 57, 62]
  ];
  const notes = []; // index by eighth
  TUNE.reduce((at, [m, d]) => { notes[at] = [m, d]; return at + d; }, 0);
  const LEN = CHORDS.length * 6;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function boot() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ac = new AC(); } catch (e) { return; }
    master = ac.createGain(); master.gain.value = on ? 0.9 : 0;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ac.destination);
    music = ac.createGain(); music.gain.value = 0; music.connect(master);
    fx = ac.createGain(); fx.gain.value = 0.85; fx.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0), r = K.rng(5);
    for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
    ac.resume && ac.resume().catch(() => {});
  }

  function env(g, at, a, peak, hold, rel) {
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + a);
    g.gain.setValueAtTime(peak, at + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, at + a + hold + rel);
  }
  function tone(type, f, at, a, peak, hold, rel, out, f2) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, at);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, at + a + hold + rel);
    env(g, at, a, peak, hold, rel);
    o.connect(g); g.connect(out || fx); o.start(at); o.stop(at + a + hold + rel + 0.03);
  }
  function noise(at, dur, type, f, q, peak, f2) {
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; b.type = type; b.frequency.setValueAtTime(f, at); b.Q.value = q;
    if (f2) b.frequency.exponentialRampToValueAtTime(f2, at + dur);
    env(g, at, 0.004, peak, 0, dur);
    s.connect(b); b.connect(g); g.connect(fx);
    s.start(at, Math.random() * 0.7); s.stop(at + dur + 0.05);
  }

  // Bowed string: two detuned saws through a body resonance. Winter swaps in a small bell, spring a wooden flute.
  function lead(m, at, dur) {
    const f = hz(m);
    if (season === 2) {
      tone('sine', f * 2, at, 0.004, 0.11, 0, dur + 0.7, music);
      tone('sine', f * 5.4, at, 0.002, 0.025, 0, 0.25, music);
    } else if (season === 3) {
      tone('triangle', f, at, 0.035, 0.17, dur * 0.7, 0.12, music);
      tone('sine', f * 2, at, 0.05, 0.03, dur * 0.6, 0.1, music);
    } else {
      const lp = ac.createBiquadFilter(), g = ac.createGain();
      lp.type = 'lowpass'; lp.frequency.value = season === 1 ? 1500 : 2100; lp.Q.value = 1.6;
      env(g, at, 0.03, 0.085, dur * 0.72, 0.13);
      [-5, 6].forEach((c) => {
        const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = c;
        o.connect(lp); o.start(at); o.stop(at + dur + 0.3);
      });
      lp.connect(g); g.connect(music);
    }
    if (bloom) tone('triangle', hz(m + (m % 12 === 4 || m % 12 === 9 || m % 12 === 11 ? 3 : 4)), at, 0.03, 0.07, dur * 0.6, 0.15, music);
  }

  function tick() {
    if (!ac || !playing) return;
    if (nextAt < ac.currentTime - 0.3) nextAt = ac.currentTime + 0.05;
    while (nextAt < ac.currentTime + 0.18) {
      const i = step % LEN, n = notes[i], beat = i % 6, ch = CHORDS[(i / 6) | 0];
      if (n) lead(n[0], nextAt, n[1] * tempo);
      if (beat === 0) tone('triangle', hz(ch[0]), nextAt, 0.006, 0.2, 0.02, 0.42, music);
      if (beat === 2 || beat === 4) ch.slice(1).forEach((m, k) => tone('triangle', hz(m), nextAt + k * 0.012, 0.004, beat === 4 ? 0.085 : 0.05, 0, 0.24, music));
      nextAt += tempo; step++;
    }
  }

  K.Sound = {
    get on() { return on; },
    boot,
    toggle(v) {
      on = v === undefined ? !on : v;
      if (on) boot();
      if (ac) master.gain.setTargetAtTime(on ? 0.9 : 0, ac.currentTime, 0.03);
      return on;
    },
    music(v, restart) {
      playing = v; if (!ac) return;
      if (restart) step = 0;
      music.gain.setTargetAtTime(v ? 0.75 : 0, ac.currentTime, v ? 0.12 : 0.25);
      clearInterval(timer);
      if (v) { nextAt = ac.currentTime + 0.08; timer = setInterval(tick, 50); }
    },
    mood(s, speed01, isBloom) { season = s; bloom = isBloom; tempo = K.lerp(0.212, 0.168, speed01) * (isBloom ? 0.9 : 1); },
    hoof(i, winter) {
      if (!ac || !on) return;
      const at = ac.currentTime, f = [170, 150, 205, 185][i % 4];
      if (winter) noise(at, 0.07, 'lowpass', 620, 0.7, 0.2);
      else { tone('sine', f, at, 0.002, 0.2, 0, 0.07, fx, f * 0.5); noise(at, 0.035, 'bandpass', 900 + i * 90, 1.4, 0.14); }
    },
    jump() { if (ac) noise(ac.currentTime, 0.24, 'bandpass', 420, 1.1, 0.16, 1500); },
    land() { if (ac) { tone('sine', 120, ac.currentTime, 0.002, 0.34, 0, 0.13, fx, 52); noise(ac.currentTime, 0.09, 'lowpass', 900, 0.6, 0.2); } },
    apple(n) {
      if (!ac) return;
      const s = [62, 64, 65, 67, 69, 71, 72, 74, 76, 77], at = ac.currentTime;
      noise(at, 0.05, 'highpass', 2600, 0.7, 0.13);
      tone('triangle', hz(s[n % 10] + 12), at, 0.003, 0.2, 0.02, 0.2);
    },
    shoe() { if (ac) [81, 86, 90].forEach((m, i) => tone('sine', hz(m), ac.currentTime + i * 0.07, 0.003, 0.16, 0, 0.6)); },
    smash(kind) {
      if (!ac) return;
      const at = ac.currentTime;
      if (kind === 'goose') return K.Sound.honk();
      if (kind === 'hay') return noise(at, 0.32, 'highpass', 1800, 0.5, 0.3);
      if (kind === 'stone') { noise(at, 0.2, 'lowpass', 500, 0.8, 0.5); tone('sine', 90, at, 0.002, 0.4, 0, 0.18, fx, 45); return; }
      [0, 0.03, 0.075].forEach((d, i) => { tone('square', [310, 420, 260][i], at + d, 0.001, 0.09, 0, 0.05, fx, 160); noise(at + d, 0.07, 'bandpass', 1300 - i * 250, 2.2, 0.32); });
    },
    honk() {
      if (!ac) return;
      [0, 0.17].forEach((d, i) => { tone('sawtooth', i ? 340 : 390, ac.currentTime + d, 0.012, 0.09, 0.06, 0.07, fx, 270); tone('square', i ? 345 : 398, ac.currentTime + d, 0.012, 0.04, 0.06, 0.06, fx, 275); });
    },
    splash() { if (ac) { noise(ac.currentTime, 0.4, 'bandpass', 700, 0.7, 0.45, 2400); noise(ac.currentTime + 0.05, 0.3, 'highpass', 3000, 0.5, 0.14); } },
    hit() { if (ac) { tone('sine', 150, ac.currentTime, 0.002, 0.4, 0, 0.2, fx, 48); noise(ac.currentTime + 0.12, 0.28, 'bandpass', 520, 1.5, 0.22, 300); } },
    bloom() { if (ac) [62, 69, 74, 77, 81, 86].forEach((m, i) => tone('triangle', hz(m), ac.currentTime + i * 0.055, 0.006, 0.17, 0.06, 0.55)); },
    season() { if (ac) [74, 69, 81].forEach((m, i) => tone('sine', hz(m), ac.currentTime + i * 0.16, 0.004, 0.13, 0, 1.1)); },
    over() { if (ac) [69, 65, 62].forEach((m, i) => tone('triangle', hz(m), ac.currentTime + 0.15 + i * 0.26, 0.02, 0.18, 0.12, 0.5)); }
  };
})();
