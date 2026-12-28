// Kurbits engine: view, physics, the road ahead, camera and interface.
(function () {
  'use strict';
  const K = window.K, { clamp, lerp, ease } = K;
  const $ = (id) => document.getElementById(id);
  const canvas = $('stage'), ctx = canvas.getContext('2d', { alpha: false });
  const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');

  // ---- tuning -------------------------------------------------------------
  const PX_PER_M = 50, SEASON_M = 400, TURN_M = 60, APPLES_TO_BLOOM = 10, BLOOM_SECS = 7;
  const JUMP_V = -980, G_HOLD = 1700, G_CUT = 4600, G_FALL = 2700, G_DROP = 6200;
  const SIZE = { fence: [96, 80], logs: [124, 60], stone: [84, 54], hay: [128, 122], goose: [62, 64], apple: [34, 34], shoe: [42, 42] };
  const SEASONS = ['Midsummer', 'Autumn', 'Winter', 'Spring'];

  // ---- saved between visits (one browser only) ------------------------------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('kurbits.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('kurbits.' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  let best = store.get('best', 0) || 0, coat = store.get('coat', 'red');

  // ---- view ---------------------------------------------------------------
  const view = { W: 1280, H: 720, groundY: 576, dpr: 1 };
  let quality = 1;
  function resize() {
    const cw = Math.max(1, innerWidth), ch = Math.max(1, innerHeight), aspect = cw / ch;
    view.W = clamp(720 * aspect, 760, 1900);
    view.H = view.W / aspect;
    view.groundY = Math.round(view.H * lerp(0.68, 0.8, clamp((aspect - 0.7) / 0.6, 0, 1)));
    let px = Math.min(devicePixelRatio || 1, 2) * quality;
    if (cw * ch * px * px > 5e6) px = Math.sqrt(5e6 / (cw * ch));
    canvas.width = Math.round(cw * px); canvas.height = Math.round(ch * px);
    view.dpr = canvas.width / view.W;
    document.body.classList.toggle('tall', aspect < 1.05);
    K.World.init(view);
  }

  // ---- state --------------------------------------------------------------
  let state = 'title', t = 0, last = 0, cam = 0, pos = 0, runPos = 0, yearPos = 0, // pos = the horse's place on the road
     runT = 0, speed = 0, drag = 1;
  let things = [], nextX = 0, apples = 0, picked = 0, lives = 3, bloomT = 0, safeT = 0, bloomSpawn = 0, sinceShoe = 0, patternNo = 0;
  let holding = false, buffer = 0, coyote = 0, airT = 0, dropping = false, shake = 0, seasonShown = 0, overT = 0, stopAt = 0, stopLen = 1, stopV = 0;
  const horse = { x: 0, y: 0, lift: 0, vy: 0, phase: 0, gait: 'idle', stumble: 0, bloom: 0, tilt: 0 };
  const pose = {}, env = { cam: 0, season: 0, t: 0, speed: 0, calm: false, streams: [] };
  const camera = { x: 0.66, zoom: 1.3, y: 0 };
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const metres = () => Math.floor((pos - runPos) / PX_PER_M);
  const topSpeed = () => clamp(view.W * 0.7, 560, 900);

  function seasonAt() {
    const m = (pos - yearPos) / PX_PER_M, k = Math.floor(m / SEASON_M), into = m - k * SEASON_M;
    return (k + ease(clamp((into - (SEASON_M - TURN_M)) / TURN_M, 0, 1))) % 4;
  }

  // ---- the road ahead -------------------------------------------------------
  function put(kind, x, extra) {
    const s = SIZE[kind];
    things.push(Object.assign({ kind, wx: x, w: s ? s[0] : 0, h: s ? s[1] : 0, up: 0, seed: (Math.random() * 1e6) | 0, broken: false }, extra));
  }
  function appleArc(cx, top, n, gap) {
    for (let i = 0; i < n; i++) { const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0; put('apple', cx + (u * gap * (n - 1)) / 2, { up: top - u * u * top * 0.42 }); }
  }
  function appleRow(x, n, wave) { for (let i = 0; i < n; i++) put('apple', x + i * 74, { up: 84 + Math.sin(i * 0.9) * wave }); return (n - 1) * 74; }

  // Each returns the length of road it used.
  const road = {
    row(x) { return appleRow(x, 4, 20); },
    leap(x) { appleArc(x + 126, 300, 4, 84); return 252; },
    low(x) { const k = pick(['stone', 'logs', 'fence', 'goose']), w = SIZE[k][0]; put(k, x); if (Math.random() < 0.36) appleArc(x + w / 2, SIZE[k][1] + 150, 3, 88); return w; },
    hay(x) { put('hay', x); if (Math.random() < 0.45) appleArc(x + 64, 310, 3, 80); return 128; },
    stream(x) { const w = rand(150, clamp(speed * 0.42, 170, 270)); put('stream', x, { w, h: 0 }); if (Math.random() < 0.45) appleArc(x + w / 2, 240, 3, 86); return w; },
    wide(x) { put('logs', x); put(pick(['stone', 'fence']), x + 122); if (Math.random() < 0.6) appleArc(x + 110, 285, 4, 76); return 220; },
    pair(x) { const d = speed * 1.22; put(pick(['stone', 'fence']), x); if (Math.random() < 0.4) appleRow(x + d * 0.42, 2, 0); put(pick(['logs', 'goose', 'stone']), x + d); return d + 100; },
    ford(x) { const d = speed * 1.36, w = rand(150, 200); put(pick(['fence', 'stone', 'logs']), x); put('stream', x + d, { w, h: 0 }); if (Math.random() < 0.5) appleArc(x + d + w / 2, 235, 3, 80); return d + w; },
    lucky(x) { const w = SIZE.fence[0]; put('fence', x); put('shoe', x + w / 2, { up: 262 }); return w; }
  };
  function lay() {
    const ahead = cam + view.W + 260;
    while (nextX < ahead) {
      const hard = clamp((patternNo - 3) / 26, 0, 1);
      let name;
      if (patternNo < 5) name = ['row', 'low', 'leap', 'hay', 'stream'][patternNo];
      else if (lives < 3 && sinceShoe > 9) { name = 'lucky'; sinceShoe = 0; }
      else name = pick(hard < 0.3 ? ['row', 'low', 'low', 'hay', 'stream', 'leap'] : ['row', 'low', 'low', 'hay', 'stream', 'stream', 'wide', 'pair', 'pair', 'ford', 'ford', 'leap']);
      sinceShoe++;
      if (name === 'low' && patternNo < 5) { put('stone', nextX); appleArc(nextX + 42, 205, 3, 88); nextX += 84; }
      else nextX += road[name](nextX);
      nextX += Math.max(speed, 430) * lerp(1.5, 0.98, hard) * rand(1, 1.4) + 90;
      patternNo++;
    }
  }

  // ---- actions --------------------------------------------------------------
  function start() {
    K.Sound.boot();
    things = []; K.Fx.clear();
    runPos = pos; runT = 0; speed = 260; drag = 1; apples = 0; picked = 0; lives = 3; bloomT = 0; safeT = 0; patternNo = 0; sinceShoe = 0;
    nextX = pos + view.W * 0.7 + 420; seasonShown = Math.floor(env.season + 0.5) % 4; overT = 0; buffer = 0; holding = false;
    horse.lift = 0; horse.vy = 0; horse.stumble = 0;
    setState('run'); K.Sound.music(true, true); hud(true);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  function press() { if (state !== 'run') return; holding = true; buffer = 0.13; }
  function release() { holding = false; }
  function setState(s) {
    state = s; document.body.dataset.state = s;
    $('menu').inert = s === 'run';
    if (s === 'title') menu('Kurbits', 'A painted horse, one year of Dalarna, and a lot of fences.', 'Start running');
  }
  function menu(head, lede, go) { $('headline').textContent = head; $('lede').textContent = lede; $('go').textContent = go; }
  function pause() {
    if (state !== 'run') return;
    holding = false; setState('pause'); K.Sound.music(false);
    menu('Paused', metres().toLocaleString('en') + ' m so far.', 'Keep running');
  }
  function resume() { K.Sound.boot(); setState('run'); K.Sound.music(true); if (document.activeElement) document.activeElement.blur(); }
  function finish() {
    const m = metres(), isBest = m > best;
    if (isBest) { best = m; store.set('best', best); }
    setState('over');
    things = things.filter((p) => p.kind !== 'apple' && p.kind !== 'shoe');
    const s = SEASONS[Math.floor(seasonAt()) % 4].toLowerCase(), a = picked === 1 ? '1 apple' : picked + ' apples';
    menu(m.toLocaleString('en') + ' m', 'You picked ' + a + ' and stopped in ' + s + '. ' + (isBest ? 'That is your longest run.' : 'Your longest run is ' + best.toLocaleString('en') + ' m.'), 'Run again');
  }
  function stumble(kind) {
    lives--; horse.stumble = 1; drag = 0.5; safeT = 1.1; shake = env.calm ? 0 : 9;
    K.Sound.hit(); hud(true);
    if (lives <= 0) { overT = 0.0001; planStop(); K.Sound.music(false); K.Sound.over(); }
  }
  // Choose a clear bit of road to come to rest on: before the next obstacle if there is room, otherwise past it.
  function planStop() {
    stopV = Math.max(speed * 0.62, 270);
    let d = Math.max(250, stopV * 0.95);
    const next = things.filter((p) => !p.gone && p.kind !== 'apple' && p.kind !== 'shoe' && p.wx + p.w > pos - 40).sort((a, b) => a.wx - b.wx);
    for (const p of next) {
      const before = p.wx - pos - (p.kind === 'goose' ? 260 : 120), after = p.wx + p.w - pos + 150;
      if (d <= before) break;
      if (before >= 230) { d = before; break; }
      d = Math.max(d, after);
    }
    stopLen = d; stopAt = pos + d;
  }
  function startBloom() {
    apples = 0; bloomT = BLOOM_SECS; bloomSpawn = 0; safeT = 0;
    K.Fx.spawn('bloomstart', horse.x, view.groundY - horse.lift - 90, { season: env.season });
    K.Sound.bloom(); banner('In full bloom');
  }

  // ---- one step of the world --------------------------------------------------
  function step(dt) {
    t += dt;
    env.calm = calmQuery.matches;
    const running = state === 'run', ending = overT > 0 && state === 'run';
    let v = 0;
    if (running) {
      runT += dt;
      if (ending) {
        overT += dt;
        const left = stopAt - pos;
        speed = left > 1.5 ? Math.max(24, stopV * Math.sqrt(left / stopLen)) : 0;
        if (overT > 1.5 && horse.lift <= 0 && speed <= 0) finish();
      } else {
        const goal = lerp(430, topSpeed(), 1 - Math.exp(-runT / 80));
        speed += (goal - speed) * Math.min(1, dt * 2.4);
      }
      drag = ending ? 1 : drag + (1 - drag) * Math.min(1, dt * 1.9);
      v = speed * drag * (1 + 0.32 * horse.bloom);
    } else speed = 0;
    const move = v * dt, camWas = cam; pos += move;

    // camera: the horse stands right of centre on the menu and falls back to the left when it runs
    const tall = document.body.classList.contains('tall'), out = state === 'title' || state === 'over';
    const wantX = out ? (tall ? 0.5 : 0.69) : state === 'pause' ? camera.x : bloomT > 0.9 && overT <= 0 ? (tall ? 0.4 : 0.42) : tall ? 0.23 : 0.24, wantZ = out ? 1.28 : state === 'pause' ? camera.zoom : 1;
    const k = 1 - Math.exp(-dt * 2.3);
    camera.x += (wantX - camera.x) * k; camera.zoom += (wantZ - camera.zoom) * k;
    camera.y += ((out && tall ? view.H * 0.085 : state === 'pause' ? camera.y : 0) - camera.y) * k; // lifts the road above the buttons on phones
    horse.x = camera.x * view.W;
    cam = pos - horse.x; // hooves stay planted while the camera pans

    // jump
    if (running) {
      buffer -= dt; coyote = horse.lift <= 0 ? 0.08 : coyote - dt;
      if (buffer > 0 && coyote > 0 && !ending) {
        horse.vy = JUMP_V; buffer = 0; coyote = 0; airT = 0; horse.lift = Math.max(horse.lift, 0.01); K.Sound.jump();
        K.Fx.spawn('dust', horse.x - 60, view.groundY, { season: env.season, big: true });
      }
      if (horse.lift > 0) {
        airT += dt;
        const up = horse.vy < 0, g = dropping ? G_DROP : up ? (holding || airT < 0.07 ? G_HOLD : G_CUT) : G_FALL;
        horse.vy += g * dt; horse.lift -= horse.vy * dt;
        if (horse.lift <= 0) {
          horse.lift = 0; horse.vy = 0; dropping = false; horse.phase = K.Horse.footfalls[0].phase;
          K.Sound.land(); K.Fx.spawn('land', horse.x + 20, view.groundY, { season: env.season });
        }
      }
    }
    horse.stumble = Math.max(0, horse.stumble - dt * 1.5);
    shake = Math.max(0, shake - dt * 26); safeT = Math.max(0, safeT - dt);

    // bloom
    const wasBloom = bloomT > 0;
    if (running && !ending) bloomT = Math.max(0, bloomT - dt);
    if (wasBloom && bloomT <= 0) safeT = 1;
    horse.bloom += ((bloomT > 0 && !ending ? 1 : 0) - horse.bloom) * Math.min(1, dt * 5);
    if (bloomT > 0) {
      bloomSpawn -= dt;
      while (bloomSpawn <= 0) { bloomSpawn += K.Fx.bloomEvery || 0.06; K.Fx.spawn('bloom', horse.x + 100, view.groundY, { season: env.season }); }
    }

    // gait and hooves
    const s01 = clamp((v - 380) / 520, 0, 1);
    if (horse.lift > 0) horse.gait = 'jump';
    else if (running && v > 40) {
      horse.gait = 'gallop';
      const before = horse.phase; horse.phase += move / lerp(300, 460, s01);
      K.Horse.footfalls.forEach((f, i) => {
        const a = before - f.phase, b = horse.phase - f.phase;
        if (Math.floor(b) > Math.floor(a)) {
          K.Sound.hoof(i, Math.round(env.season) % 4 === 2);
          if (i % 2 === 0 || !env.calm) K.Fx.spawn('dust', horse.x + f.dx, view.groundY, { season: env.season });
        }
      });
      horse.phase %= 1;
    } else horse.gait = state === 'over' || ending ? 'rest' : 'idle';

    env.cam = cam; env.t = t; env.speed = v; env.season = seasonAt(); // the year carries on from one run to the next
    K.Fx.update(dt, cam - camWas);
    if (running) { if (!ending) lay(); meet(dt, ending); }

    const now = Math.floor(env.season + 0.5) % 4;
    if (running && !ending && now !== seasonShown) { seasonShown = now; banner(SEASONS[now]); K.Sound.season(); }
    document.body.dataset.season = now;
    K.Sound.mood(now, s01, bloomT > 0);
  }

  // Everything the horse runs into this step.
  function meet(dt, ending) {
    const gy = view.groundY, hx = horse.x;
    for (const p of things) {
      if (p.kind === 'goose' && p.wx - cam < view.W && !ending) { p.wx -= 62 * dt; if (!p.said && p.wx - cam < view.W * 0.8) { p.said = true; K.Sound.honk(); } }
      const x = p.wx - cam;
      if (p.gone) continue;
      if (p.kind === 'apple' || p.kind === 'shoe') {
        const cy = p.up, reach = bloomT > 0 ? 46 : 0;
        if (Math.abs(x - hx - 20) < 104 + reach && cy > horse.lift - 14 - reach && cy < horse.lift + 200 + reach) {
          p.gone = true;
          K.Fx.spawn(p.kind, x, gy - cy, { season: env.season });
          if (p.kind === 'shoe') { lives = Math.min(3, lives + 1); K.Sound.shoe(); }
          else {
            picked++; K.Sound.apple(apples);
            if (bloomT <= 0 && !ending) { apples++; if (apples >= APPLES_TO_BLOOM) startBloom(); }
          }
          hud(true);
        }
      } else if (p.kind === 'stream') {
        if (ending && horse.lift <= 0 && hx + 50 > x && hx - 20 < x + p.w) { horse.vy = -760; horse.lift = 1; airT = 0; holding = true; }
        else if (bloomT <= 0 && safeT <= 0 && !ending && horse.lift <= 0 && hx + 8 > x + 14 && hx - 8 < x + p.w - 14) {
          K.Fx.spawn('splash', hx, gy, { season: env.season }); K.Sound.splash(); stumble('stream');
          if (lives > 0) { horse.vy = -640; horse.lift = 1; airT = 0.2; holding = false; }
        }
      } else if (hx + 62 > x + 10 && hx - 40 < x + p.w - 10 && horse.lift < p.h - 12) {
        if (!ending && (bloomT > 0 || safeT <= 0)) {
          p.gone = true; K.Fx.spawn('smash', x + p.w / 2, gy - p.h / 2, { kind: p.kind, season: env.season }); K.Sound.smash(p.kind);
          if (bloomT <= 0) stumble(p.kind); else shake = env.calm ? 0 : Math.max(shake, 4);
        } else { p.gone = true; K.Fx.spawn('smash', x + p.w / 2, gy - p.h / 2, { kind: p.kind, season: env.season }); K.Sound.smash(p.kind); }
      }
    }
    things = things.filter((p) => !p.gone && p.wx - cam > -420);
  }

  // ---- drawing ----------------------------------------------------------------
  const propEnv = { season: 0, t: 0, calm: false }, item = {};
  function draw(dt) {
    const d = view.dpr, gy = view.groundY;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.save();
    const z = camera.zoom;
    if (z > 1.001) { ctx.translate(horse.x, gy - Math.min(camera.y, (view.H - gy) * (z - 1))); ctx.scale(z, z); ctx.translate(-horse.x, -gy); }
    if (shake > 0.2) ctx.translate(0, Math.sin(t * 74) * shake * 0.7);
    env.streams.length = 0;
    for (const p of things) if (p.kind === 'stream') env.streams.push({ x: p.wx - cam, w: p.w });
    propEnv.season = env.season; propEnv.t = t; propEnv.calm = env.calm;

    K.World.drawBack(ctx, view, env);
    K.World.drawGround(ctx, view, env);
    K.Fx.drawBehind(ctx, view, env);
    K.Horse.drawShadow(ctx, horse.x, gy, horse.lift, env.season);
    for (const p of things) {
      if (p.kind === 'stream') continue;
      const x = p.wx - cam; if (x > view.W + 160 || x < -260) continue;
      item.kind = p.kind; item.x = x; item.y = gy - p.up; item.w = p.w; item.h = p.h; item.seed = p.seed; item.t = t; item.broken = false;
      K.Props.draw(ctx, item, propEnv);
    }
    pose.x = horse.x; pose.y = gy - horse.lift; pose.phase = horse.phase; pose.gait = horse.gait; pose.vy = horse.vy; pose.lift = horse.lift;
    pose.speed = clamp((env.speed - 380) / 520, 0, 1); pose.t = t; pose.bloom = horse.bloom; pose.coat = coat; pose.stumble = horse.stumble;
    pose.tilt = 0;
    K.Horse.draw(ctx, pose);
    K.Fx.drawFront(ctx, view, env);
    K.World.drawFront(ctx, view, env);
    K.Fx.weather(ctx, view, env, dt);
    ctx.restore();
  }

  // ---- interface --------------------------------------------------------------
  const seen = {};
  function put1(id, v) { if (seen[id] !== v) { seen[id] = v; return true; } return false; }
  const SHOE = '<svg viewBox="0 0 32 34"><path d="M7 31C1.600 25 1 17 3.600 11 6 5.400 10.600 2.500 16 2.500S26 5.400 28.400 11C31 17 30.400 25 25 31l-5.200-2.600c3.400-4.600 4.400-9.800 2.800-14.200C21.400 10.800 19 9.200 16 9.200s-5.400 1.600-6.600 5c-1.600 4.400-.6 9.600 2.800 14.200z"/><g class="nail"><circle cx="6.800" cy="14" r="1.300"/><circle cx="7" cy="21" r="1.300"/><circle cx="25.200" cy="14" r="1.300"/><circle cx="25" cy="21" r="1.300"/><circle cx="16" cy="5.800" r="1.300"/></g></svg>';
  $('lives').innerHTML = SHOE.repeat(3);

  // The bloom meter: a painted vine with ten buds that open one by one.
  (function vine() {
    const cols = ['#C62F1D', '#E2A22B', '#2A5F92', '#E98B8E'], P = (i) => [22 + i * 27, 26 + Math.sin(i * 1.25) * 7];
    let stem = 'M4 30', out = '';
    for (let i = 0; i < 10; i++) { const [x, y] = P(i), px = x - 13.500; stem += ` Q${px} ${y + (i % 2 ? 9 : -9)} ${x} ${y}`; }
    for (let i = 0; i < 10; i++) {
      const [x, y] = P(i), c = cols[i % 4], up = i % 2 ? 1 : -1;
      let petals = '';
      for (let a = 0; a < 6; a++) petals += `<path transform="rotate(${a * 60 + i * 13})" d="M0-3C-6.500-5-6-13 0-13S6.500-5 0-3" fill="${c}"/><path transform="rotate(${a * 60 + i * 13})" d="M-1.500-6C-3.600-8-3-11.600-.4-11.800-1.800-10-1.800-8-1.500-6" fill="#F8F1E1" opacity=".75"/>`;
      out += `<path class="frond" d="M${x - 7} ${y} q-7 ${up * 5} -3 ${up * 15} q8 ${up * -3} 7 ${up * -12} z"/>`;
      out += `<g transform="translate(${x} ${y})"><circle class="bud" r="4.600"/><g class="open">${petals}<circle r="3.600" fill="#E2A22B"/><circle r="1.500" fill="#8F1D14"/></g></g>`;
    }
    $('vine').innerHTML = `<svg viewBox="0 0 290 54"><path class="stem" d="${stem}"/>${out}</svg>`;
  })();
  const buds = [...document.querySelectorAll('#vine .open')];

  function hud(force) {
    const m = metres();
    if (put1('m', m) || force) $('dist').textContent = m.toLocaleString('en');
    const open = bloomT > 0 ? Math.ceil((bloomT / BLOOM_SECS) * 10) : apples;
    if (put1('open', open) || force) buds.forEach((b, i) => b.classList.toggle('on', i < open));
    if (put1('lives', lives) || force) [...$('lives').children].forEach((s, i) => s.classList.toggle('lost', i >= lives));
  }
  let bannerTimer = 0;
  function banner(text, ms) {
    const b = $('banner'); b.textContent = text; b.classList.add('on');
    clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('on'), ms || 2300);
  }

  // Short lessons on the first three obstacles, until the player has made one decent run.
  let taught = 0;
  function teach() {
    if (best >= 250 || state !== 'run' || bloomT > 0) return;
    if (runT < 0.2) taught = 0;
    const next = (kind) => things.some((p) => p.kind === kind && p.wx - cam < view.W * 0.92 && p.wx - cam > horse.x);
    if (taught < 1 && next('stone')) { taught = 1; banner('Tap to jump'); }
    else if (taught === 1 && next('hay')) { taught = 2; banner('Hold to jump higher', 2600); }
    else if (taught === 2 && next('stream')) { taught = 3; banner('Leap the stream'); }
  }

  function icons() {
    $('sound').innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9.500h3.500L12.500 5v14l-5-4.500H4z"/>' + (K.Sound.on ? '<path class="line" d="M15.500 9q2.400 3 0 6M18 6.500q4.600 5.500 0 11"/>' : '<path class="line" d="M16 9.500l5 5M21 9.500l-5 5"/>') + '</svg>';
    $('sound').setAttribute('aria-pressed', K.Sound.on);
    $('pause').innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 5h3.600v14H7zM13.400 5H17v14h-3.600z"/></svg>';
  }
  function toggleSound() { K.Sound.toggle(); store.set('sound', K.Sound.on); icons(); }

  function coatPicker() {
    const box = $('coats');
    K.Horse.coats.forEach((c) => {
      const l = document.createElement('label'), i = document.createElement('input'), cv = document.createElement('canvas'), n = document.createElement('span');
      i.type = 'radio'; i.name = 'coat'; i.value = c.id; i.id = 'coat-' + c.id; i.checked = c.id === coat;
      cv.width = cv.height = 192;
      const g = cv.getContext('2d'); g.scale(2, 2); K.Horse.portrait(g, 48, 48, 92, c.id);
      n.textContent = c.name;
      l.append(i, cv, n); box.append(l);
      i.addEventListener('change', () => { coat = c.id; store.set('coat', coat); });
    });
  }

  // ---- input --------------------------------------------------------------------
  const isUI = (el) => el && el.closest && el.closest('button, label, input');
  addEventListener('pointerdown', (e) => { if (e.button > 0 || isUI(e.target)) return; if (state === 'run') { e.preventDefault(); press(); } });
  addEventListener('pointerup', release); addEventListener('pointercancel', release);
  addEventListener('contextmenu', (e) => { if (state === 'run') e.preventDefault(); });
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const jump = e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW';
    if (state === 'run') {
      if (jump) { e.preventDefault(); if (!e.repeat) press(); }
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); if (horse.lift > 0) dropping = true; }
      else if (e.code === 'KeyP' || e.code === 'Escape') pause();
    } else if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); $('go').click(); }
    else if (state === 'pause' && (e.code === 'KeyP' || e.code === 'Escape')) resume();
    if (e.code === 'KeyM' && !e.repeat) toggleSound();
  });
  addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') release(); });
  $('go').addEventListener('click', () => (state === 'pause' ? resume() : start()));
  $('pause').addEventListener('click', pause);
  $('sound').addEventListener('click', toggleSound);
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => document.hidden && pause());
  let rs = 0; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(resize, 120); });

  // ---- loop ----------------------------------------------------------------------
  let slow = 0, frames = 0;
  function advance(dt) {
    if (state !== 'pause') { const n = dt > 0.012 ? 2 : 1; for (let i = 0; i < n; i++) step(dt / n); }
    hud(false); teach();
  }
  function frame(now) {
    const raw = (now - last) / 1000; last = now;
    const dt = clamp(raw, 0, 1 / 24);
    if (K.game.auto) K.game.auto();
    advance(dt); draw(state === 'pause' ? 0 : dt);
    // Drop the resolution once or twice if this device can't keep up.
    if (state === 'run' && raw < 0.25) { frames++; if (raw > 1 / 42) slow++; if (frames >= 150) { if (slow > 75 && quality > 0.55) { quality *= 0.75; resize(); } frames = slow = 0; } }
    requestAnimationFrame(frame);
  }

  K.game = {
    auto: null, view, env, horse, advance, draw, start, press, release, pause, finish,
    get state() { return state; }, get things() { return things; }, get cam() { return cam; }, get speed() { return speed; }, get lives() { return lives; }, get apples() { return apples; }, get metres() { return metres(); }, get bloomT() { return bloomT; },
    set lives(v) { lives = v; hud(true); }, set apples(v) { apples = v; hud(true); },
    skip(m) { pos += m * PX_PER_M; cam = pos - horse.x; things = []; nextX = cam + view.W; }
  };

  if (store.get('sound', true) === false) K.Sound.toggle(false);
  if (!K.Horse.coats.some((c) => c.id === coat)) coat = 'red';
  icons(); resize(); coatPicker(); setState('title'); hud(true);
  if (document.body.classList.contains('tall')) { camera.x = 0.5; camera.y = view.H * 0.085; } else camera.x = 0.69;
  pos = runPos = yearPos = camera.x * view.W; // cam 0: church, maypole and lake, composed as the opening picture
  requestAnimationFrame((n) => { last = n; frame(n); });
})();
