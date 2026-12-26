(() => {
  'use strict';
  // Drawing, sound and input. The rules are in sim.js. Solo play runs them right here; in co-op the
  // server runs them, and this file only shows the snapshots that net.js receives.
  const $ = (id) => document.getElementById(id),
    canvas = $('game'),
    ctx = canvas.getContext('2d'),
    overlay = $('overlay');
  const {
    W,
    H,
    arena,
    weapons,
    floors,
    enemyTypes,
    perks,
    TURRETS,
    TURRET_TILE,
    TURRET_MAX_LEVEL,
    SHELL,
    BOT,
    GUN_UPGRADE,
    BLAST,
    POTIONS,
    CLOUD,
    SWING_TIME,
    STREAK_TIME,
    REVIVE,
    POWER,
  } = createSim.data;
  const TOUCH = matchMedia('(pointer: coarse)').matches || /[?&]touch\b/.test(location.search);
  // Phones show only the room itself. The bars above and below it become real buttons.
  const VIEW = TOUCH ? { y: 62, h: 493, text: 1.25 } : { y: 0, h: H, text: 1 };
  const PHONE_ZOOM = 1.55,
    // How far the gun finds targets, and how far off (in radians) your own aim may be and still hit.
    AUTO_AIM = { range: 330, batRange: 60, assist: 0.25 };
  // Uniform, cap brim and cap top for each player.
  const UNIFORMS = [
    { body: '#4f7f92', brim: '#2c4c59', cap: '#6b9aa7', name: '#9fd0e0' },
    { body: '#a35d4a', brim: '#5c2d22', cap: '#c98570', name: '#f0a893' },
    { body: '#6f8f4a', brim: '#3b4f24', cap: '#96b56c', name: '#c0e094' },
    { body: '#8a6aa8', brim: '#483360', cap: '#ad8fc9', name: '#d4b8ee' },
  ];
  let sim = createSim(),
    // The server connection, while in a co-op room.
    net = null,
    inRoom = false,
    myId = 0,
    // Where this device thinks its own player is, ahead of what the server last said.
    ahead = null,
    touch = null;
  // A copy of the current state of the rules, refreshed every frame by sync().
  let state = 'title',
    player = null,
    players = [],
    scrap = 0,
    enemies = [],
    bullets = [],
    pickups = [],
    towers = [],
    bots = [],
    shells = [],
    clouds = [],
    mutations = [],
    floor = 1,
    wave = 1,
    kills = 0,
    timer = 0,
    phase = 'wave',
    phaseTimer = 0,
    waveTimer = 0,
    blackoutIn = Infinity,
    blackoutTime = 0,
    power = null,
    perkTime = Infinity,
    weapon = 0,
    weaponLevels = [1, 1, 1],
    perkChoices = [];
  let keys = {},
    // screenX and screenY are on the canvas, x and y are the spot in the room below that.
    mouse = { x: 650, y: 300, screenX: 650, screenY: 300, down: false },
    particles = [],
    corpses = [],
    build = 0,
    menu = false,
    message = '',
    messageTime = 0,
    last = 0,
    frameTime = 0,
    shake = 0,
    freezeTime = 0,
    slowTime = 0,
    growlTimer = 3,
    heartTimer = 0,
    best = loadBest(),
    hint = null,
    hintQueue = [],
    seenHints = loadHints();
  // The bot comes after the last turret in the build bar.
  const BOT_KEY = TURRETS.length;
  const loadout = document.querySelector('.loadout');
  // Each hint is shown once ever, and goes away as soon as the player does what it says.
  const HINT_TIME = 12,
    HINTS = {
      move: { text: 'MOVE WITH  W A S D', done: () => player.moving },
      shoot: {
        text: 'AIM WITH THE MOUSE  ·  HOLD CLICK TO SHOOT',
        done: () => mouse.down || touch?.fire || (TOUCH && hint.time > 3),
      },
      dash: { text: 'PRESS SPACE TO DASH OUT OF TROUBLE', done: () => player.dash > 0 },
      scrap: { text: 'WALK OVER SCRAP TO PICK IT UP  ·  YOU BUY THINGS WITH IT' },
      build: { text: 'PRESS 1, THEN CLICK OR DRAG TO BUILD TURRETS', done: () => towers.length > 0 },
      gun: { text: 'PRESS E TO MAKE YOUR GUN STRONGER', done: () => weaponLevels.some((level) => level > 1) },
      bot: { text: 'PRESS ' + BOT_KEY + ' TO HIRE A BOT  ·  IT FIXES TURRETS BETWEEN ROUNDS', done: () => bots.length > 0 },
      fix: { text: 'POINT AT A DAMAGED TURRET AND PRESS F TO FIX IT' },
      captured: { text: 'A RED TURRET WORKS FOR THE DEAD  ·  SHOOT IT TO TAKE IT BACK' },
      brute: { text: 'BIG ONES WITH YELLOW HELMETS BREAK YOUR TURRETS' },
      exploder: { text: 'GLOWING ONES EXPLODE  ·  SHOOT THEM FROM FAR AWAY' },
      spitter: { text: 'PURPLE ONES SPIT ACID  ·  KEEP MOVING' },
      poison: { text: 'GREEN FLASKS SPILL POISON GAS  ·  STAY OUT OF IT' },
      healing: { text: 'PINK FLASKS HEAL YOU  ·  STAND IN THE CLOUD' },
      frost: { text: 'BLUE FLASKS SLOW EVERYONE IN THE CLOUD' },
      fire: { text: 'ORANGE FLASKS BURN YOU AND THE DEAD' },
      shielder: { text: 'SHIELDS STOP BULLETS  ·  GET BEHIND THEM OR USE THE BAT' },
      grabber: { text: 'TEAL ONES GRAB YOU  ·  ONLY A TEAMMATE CAN SHOOT YOU FREE' },
      power: { text: 'TWO PLAYERS: STAND ON THE LEFT AND RIGHT SWITCH TOGETHER' },
    };
  // What to say instead on a phone.
  const TOUCH_HINTS = {
    move: 'DRAG YOUR LEFT THUMB TO MOVE',
    shoot: 'YOUR GUN AIMS AND SHOOTS BY ITSELF',
    dash: 'TAP DASH TO GET OUT OF TROUBLE',
    build: 'TAP BUILD, THEN TAP THE FLOOR TO PLACE TURRETS',
    gun: 'TAP GUN + TO MAKE YOUR GUN STRONGER',
    bot: 'BUILD MENU: HIRE A BOT  ·  IT FIXES TURRETS',
    fix: 'STAND NEXT TO A DAMAGED TURRET AND TAP FIX',
  };
  const CONTROLS = [
      ['W A S D', 'MOVE'],
      ['MOUSE', 'AIM AND SHOOT'],
      ['SPACE', 'DASH'],
      ['Q', 'CHANGE WEAPON'],
      ['R', 'RELOAD EARLY'],
      ['E', 'UPGRADE THIS WEAPON'],
      ['1 - ' + (BOT_KEY - 1), 'BUILD TURRETS, CLICK OR DRAG'],
      ['F', 'FIX OR LEVEL UP THE TURRET YOU POINT AT'],
      ['X', 'SELL THE TURRET YOU POINT AT'],
      [String(BOT_KEY), 'HIRE A REPAIR BOT'],
      ['ENTER', 'START THE NEXT ROUND NOW'],
      ['V', '3D OR FLAT VIEW'],
      ['M', 'SOUND ON OR OFF'],
    ],
    TOUCH_CONTROLS = [
      ['LEFT THUMB', 'MOVE'],
      ['RIGHT THUMB', 'AIM YOURSELF, IF YOU WANT TO'],
      ['DASH', 'GET OUT OF TROUBLE'],
      ['WEAPON NAME', 'CHANGE WEAPON'],
      ['GUN +', 'UPGRADE THIS WEAPON'],
      ['BUILD', 'TURRETS AND REPAIR BOTS'],
      ['STAND BY A TURRET', 'FIX OR LEVEL IT UP. TAP IT TO SELL'],
    ];
  const PERK_CARD = { w: 250, h: 190, gap: 25, y: 215 };
  const rand = (a, b) => a + Math.random() * (b - a),
    clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
    dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const pad = (n) => String(n).padStart(2, '0'),
    touchesBox = ([bx, by, bw, bh], x, y, r) =>
      Math.hypot(x - clamp(x, bx, bx + bw), y - clamp(y, by, by + bh)) < r;
  // Wet patches on each floor. They reflect the light around them.
  const wetSpots = floors.map(({ walls, water }, index) =>
    Array.from({ length: [6, 9, 4][index] }, (_, i) => ({
      ...floorSpot(i + index * 200),
      r: 18 + scatter(i + 100 + index * 200) * 18,
    })).filter((p) => ![...walls, ...water].some((box) => touchesBox(box, p.x, p.y, p.r))),
  );
  const puddles = () => wetSpots[(floor - 1) % floors.length];

  // Detail goes from 2 (everything) down to 0. It drops by itself on a slow device, see watchSpeed().
  // Phones start at 1. Add ?detail=0 to the address to choose it yourself.
  const SHARPEST = [1, 1.35, 2],
    chosenDetail = new URLSearchParams(location.search).get('detail');
  let detail = chosenDetail === null ? (TOUCH ? 1 : 2) : clamp(Number(chosenDetail) || 0, 0, 2),
    // Canvas pixels for each unit of the room, without and with the camera zoom.
    sharpness = 1,
    pixel = 1;
  const effects = window.createEffects({
    W,
    H,
    arena,
    hitsWall: (x, y) =>
      sim.currentMap().walls.some(([bx, by, bw, bh]) => x > bx && x < bx + bw && y > by && y < by + bh),
  });
  effects.setDetail(detail);
  // The 3D view draws the room on a canvas below this one, which then only shows bars and texts.
  // Without WebGL 2, or when the graphics card gives up, the flat view takes over.
  const world = $('world'),
    ROOM_VIEW = { y: 62, h: 493 };
  let engine = null,
    scene = null,
    // Whether the room shows in 3D right now.
    solid = false;
  function setUp3d() {
    try {
      engine = window.createEngine(world, { W, H });
    } catch (error) {
      console.warn('No 3D view:', error);
      engine = null;
    }
    if (!engine) return;
    scene = window.createScene(engine, {
      data: createSim.data,
      look: { shade, scatter, enemyLook, enemyScale, uniforms: UNIFORMS },
    });
    world.addEventListener('webglcontextlost', () => {
      engine = null;
      show3d(false);
    });
    let wanted = !/[?&]flat\b/.test(location.search);
    try {
      wanted &&= localStorage.getItem('dead-shift-flat') !== '1';
    } catch {
      // Without storage the game simply starts in 3D.
    }
    show3d(wanted);
  }
  function show3d(on) {
    solid = on && Boolean(engine);
    world.hidden = !solid;
    shownArt = null;
    Object.assign(camera, { x: W / 2, y: VIEW.y + VIEW.h / 2, zoom: 1, left: 0, top: VIEW.y });
    fitCanvas();
  }
  function toggle3d() {
    if (!engine) return showMessage('NO 3D ON THIS DEVICE', 1.5);
    show3d(!solid);
    showMessage(solid ? '3D VIEW' : 'FLAT VIEW', 1);
    try {
      localStorage.setItem('dead-shift-flat', solid ? '0' : '1');
    } catch {
      // The choice then lasts until the page closes.
    }
  }
  // Draws at the resolution of the screen, so nothing gets stretched and blurry.
  function fitCanvas() {
    const wanted = (canvas.clientWidth * (window.devicePixelRatio || 1)) / W;
    sharpness = clamp(wanted, 1, SHARPEST[detail]);
    const width = Math.round(W * sharpness),
      height = Math.round(VIEW.h * sharpness);
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    if (!solid) return;
    if (world.width !== width || world.height !== height) Object.assign(world, { width, height });
    const below = VIEW.y + VIEW.h - ROOM_VIEW.y - ROOM_VIEW.h;
    engine.setFrame(0, Math.round(below * sharpness), width, Math.round(ROOM_VIEW.h * sharpness));
  }
  let watchedTime = 0,
    watchedFrames = 0,
    slowSpells = 0;
  // Two spells of 1.5 seconds in a row below 50 frames a second mean the device cannot keep up.
  function watchSpeed(ms) {
    // One very long frame, for example after switching tabs, says nothing about the device.
    if (state !== 'playing' || !detail || chosenDetail !== null || ms > 250) return;
    watchedTime += ms;
    watchedFrames++;
    if (watchedTime < 1500) return;
    slowSpells = watchedTime / watchedFrames > 20 ? slowSpells + 1 : 0;
    watchedTime = watchedFrames = 0;
    if (slowSpells < 2) return;
    slowSpells = 0;
    detail--;
    effects.setDetail(detail);
    fitCanvas();
  }

  // Sound: everything is synthesized, so there are no audio files to load.
  let audio = null,
    master = null,
    noiseBuffer = null,
    muffler = null,
    music = null,
    muted = false;
  const lastPlayed = {};
  function startAudio() {
    if (audio) {
      audio.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    audio = new AudioCtx();
    master = audio.createGain();
    master.gain.value = muted ? 0 : 0.5;
    // Everything passes a filter (muffles sound at low health) and a compressor (stops loud pile-ups).
    muffler = audio.createBiquadFilter();
    muffler.type = 'lowpass';
    muffler.frequency.value = 18000;
    master.connect(muffler);
    const compressor = audio.createDynamicsCompressor();
    muffler.connect(compressor);
    compressor.connect(audio.destination);
    noiseBuffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const musicVolume = audio.createGain();
    musicVolume.gain.value = 0.6;
    musicVolume.connect(master);
    music = createMusic(audio, musicVolume, noiseBuffer);
  }
  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    showMessage(muted ? 'SOUND OFF' : 'SOUND ON', 1);
  }
  function envelope(volume, duration, delay) {
    const gain = audio.createGain(),
      t = audio.currentTime + delay;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    gain.connect(master);
    return { gain, t };
  }
  function tone(type, from, to, duration, volume, delay = 0) {
    const { gain, t } = envelope(volume, duration, delay),
      osc = audio.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + duration);
    osc.connect(gain);
    osc.start(t);
    osc.stop(t + duration);
  }
  function noise(cutoff, duration, volume) {
    const { gain, t } = envelope(volume, duration, 0),
      source = audio.createBufferSource(),
      filter = audio.createBiquadFilter();
    source.buffer = noiseBuffer;
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    source.connect(filter);
    filter.connect(gain);
    source.start(t, Math.random() * 0.5);
    source.stop(t + duration);
  }
  const sounds = {
    pistol() {
      noise(2600, 0.14, 0.5);
      tone('square', 220, 60, 0.09, 0.18);
    },
    uzi() {
      noise(3400, 0.07, 0.3);
      tone('square', 300, 90, 0.05, 0.1);
    },
    bat() {
      noise(900, 0.13, 0.35);
    },
    hit() {
      noise(700, 0.06, 0.25);
    },
    kill() {
      tone('sawtooth', 150, 45, 0.22, 0.2);
      noise(500, 0.15, 0.3);
    },
    hurt() {
      tone('sawtooth', 240, 70, 0.25, 0.35);
    },
    pickup() {
      tone('triangle', 700, 1200, 0.09, 0.2);
    },
    dash() {
      noise(1800, 0.18, 0.3);
    },
    cannon() {
      noise(1200, 0.12, 0.25);
    },
    laser() {
      tone('sawtooth', 1300, 300, 0.12, 0.1);
    },
    spit() {
      tone('sine', 420, 140, 0.18, 0.25);
    },
    lunge() {
      tone('sawtooth', 110, 260, 0.25, 0.2);
    },
    fuse() {
      tone('square', 600, 900, 0.1, 0.12);
      tone('square', 700, 1100, 0.1, 0.12, 0.2);
      tone('square', 800, 1300, 0.1, 0.12, 0.4);
    },
    explode() {
      noise(500, 0.5, 0.9);
      tone('sine', 120, 30, 0.4, 0.6);
    },
    growl() {
      tone('sawtooth', rand(65, 95), rand(40, 55), rand(0.5, 0.9), 0.12);
    },
    heart() {
      tone('sine', 70, 40, 0.12, 0.7);
      tone('sine', 62, 36, 0.14, 0.5, 0.18);
    },
    clear() {
      tone('triangle', 440, 440, 0.12, 0.25);
      tone('triangle', 660, 660, 0.2, 0.25, 0.12);
    },
    perk() {
      tone('triangle', 520, 1040, 0.2, 0.25);
    },
    boss() {
      tone('sawtooth', 90, 38, 1.2, 0.4);
    },
    build() {
      tone('square', 180, 260, 0.09, 0.2);
    },
    empty() {
      tone('square', 900, 500, 0.03, 0.12);
    },
    reload() {
      noise(3000, 0.05, 0.3);
      tone('square', 320, 200, 0.05, 0.12);
    },
    loaded() {
      noise(4200, 0.04, 0.35);
      tone('square', 420, 640, 0.06, 0.14);
    },
    siren() {
      for (let i = 0; i < 2; i++) {
        tone('sawtooth', 380, 820, 0.4, 0.16, i * 0.8);
        tone('sawtooth', 820, 380, 0.4, 0.16, i * 0.8 + 0.4);
      }
    },
    rage() {
      tone('sawtooth', 180, 420, 0.5, 0.3);
      tone('sawtooth', 190, 380, 0.6, 0.25, 0.08);
    },
    powerDown() {
      tone('sawtooth', 320, 30, 1.1, 0.35);
    },
    powerUp() {
      tone('triangle', 80, 440, 0.4, 0.25);
    },
    steam() {
      noise(5000, 0.8, 0.22);
    },
    streak() {
      const base = 440 * (1 + sim.streakTier(player) * 0.25);
      tone('triangle', base, base, 0.08, 0.25);
      tone('triangle', base * 1.5, base * 1.5, 0.14, 0.25, 0.07);
    },
    streakLost() {
      tone('triangle', 420, 160, 0.25, 0.18);
    },
    capture() {
      tone('square', 660, 110, 0.5, 0.3);
      tone('sawtooth', 330, 60, 0.7, 0.3, 0.1);
    },
    flame() {
      noise(900, 0.16, 0.12);
    },
    frost() {
      tone('sine', 1500, 2300, 0.18, 0.06);
    },
    tesla() {
      noise(5200, 0.12, 0.25);
      tone('sawtooth', 1700, 140, 0.14, 0.1);
      tone('square', 90, 60, 0.12, 0.12);
    },
    mortar() {
      noise(500, 0.2, 0.4);
      tone('sine', 180, 60, 0.2, 0.3);
    },
    weld() {
      if (Math.random() < 0.25) noise(6000, 0.04, 0.07);
    },
    clank() {
      noise(2200, 0.05, 0.2);
      tone('square', 240, 130, 0.05, 0.1);
    },
    nearDeath() {
      tone('sine', 1400, 900, 0.9, 0.2);
      tone('sine', 60, 30, 0.6, 0.8);
    },
  };

  function play(name) {
    if (!audio || muted || !sounds[name]) return;
    // Many hits can land in one frame; a short gap keeps them from stacking into clipping.
    if (audio.currentTime - (lastPlayed[name] ?? -1) < 0.04) return;
    lastPlayed[name] = audio.currentTime;
    sounds[name]();
  }

  function showMessage(text, time) {
    message = text;
    messageTime = time;
  }
  // Short-lived things the rules report. Events with a player id are only for that player.
  const mine = (to) => to === undefined || to === null || to === myId;
  const EVENTS = {
    sound: (name, to) => mine(to) && play(name),
    // Announcements of a new tool come with the key that uses it.
    message(text, time, key, to) {
      if (!mine(to)) return;
      if (key) text = TOUCH ? 'NEW  /  ' + text : 'NEW  /  PRESS ' + key + ' FOR ' + text;
      showMessage(text, time);
    },
    shake: (amount, to) => mine(to) && (shake = Math.max(shake, amount)),
    freeze: (time) => (freezeTime = Math.max(freezeTime, time)),
    slow: (time) => (slowTime = time),
    hint: (id) => showHint(id),
    particle(p) {
      particles.push(p);
      // Frost turrets also send out a ring, but only explosions are orange.
      if (p.ring && p.color === '#ffbe78') effects.blast(p.x, p.y, p.radius || BLAST.radius);
    },
    burst: (x, y, color, n) => burst(x, y, color, n),
    blood(id, x, y, angle, push) {
      const big = push > 3;
      effects.hurt(x, y, angle, big);
      if (big) staggers.set(id, { angle, time: STAGGER });
    },
    kill(id, x, y, angle, type) {
      if (type === 'exploder') {
        effects.gibs(x, y);
        gone.set(id, 0.5);
        return;
      }
      effects.kill(x, y, angle);
      const room = sim.rayToWall(x, y, Math.cos(angle), Math.sin(angle)) - 12;
      corpses.push({ id, x, y, type, angle, age: 0, slide: clamp(room, 0, type === 'boss' ? 8 : 20) });
      if (corpses.length > MAX_CORPSES[detail]) corpses.shift();
      gone.set(id, 0.5);
    },
    chip: (x, y, angle) => effects.chip(x, y, angle),
    floor() {
      particles = [];
      clearFight();
      music?.start();
    },
    perks() {
      build = 0;
      mouse.down = false;
      touch?.reset();
    },
  };
  // Bodies stay on the floor for a while. gone holds enemies that already fell: in co-op the picture
  // runs a moment behind the events, and would show them standing for a few more frames.
  const CORPSE_TIME = 16,
    MAX_CORPSES = [8, 18, 32],
    STAGGER = 0.22,
    staggers = new Map(),
    gone = new Map(),
    shownAmmo = new Map();
  function clearFight() {
    corpses = [];
    staggers.clear();
    gone.clear();
    shownAmmo.clear();
    effects.clear();
  }
  function updateFight(dt) {
    for (const c of corpses) c.age += dt;
    corpses = corpses.filter((c) => c.age < CORPSE_TIME);
    for (const [id, s] of staggers) if ((s.time -= dt) <= 0) staggers.delete(id);
    for (const [id, time] of gone) time > dt ? gone.set(id, time - dt) : gone.delete(id);
    for (const p of players) {
      const ammo = p.ammo[p.weapon],
        key = p.weapon + ':' + ammo,
        before = shownAmmo.get(p.id);
      if (before === key) continue;
      shownAmmo.set(p.id, key);
      if (p.weapon < 2 && before === p.weapon + ':' + (ammo + 1))
        effects.casing(p.x + Math.cos(p.angle) * 10, p.y + Math.sin(p.angle) * 10, p.angle);
    }
    effects.update(dt, sim.currentMap().theme);
  }
  function handleEvent(type, ...args) {
    if (Object.hasOwn(EVENTS, type)) EVENTS[type](...args);
  }
  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++)
      particles.push({
        x,
        y,
        vx: rand(-110, 110),
        vy: rand(-110, 110),
        life: rand(0.2, 0.6),
        color,
        size: rand(2, 5),
      });
  }
  function updateParticles(dt) {
    for (const p of particles) {
      p.life -= dt;
      if (p.beam) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
    }
    particles = particles.filter((p) => p.life > 0).slice(-450);
  }
  function loadBest() {
    try {
      return JSON.parse(localStorage.getItem('dead-shift-best'));
    } catch {
      return null;
    }
  }
  // Returns true when this run went deeper than any run before it.
  function saveBest() {
    const depth = (run) => run.floor * 1e6 + run.wave * 1e5 + Math.min(run.kills, 99999),
      run = { floor, wave, kills };
    if (best && depth(run) <= depth(best)) return false;
    best = run;
    try {
      localStorage.setItem('dead-shift-best', JSON.stringify(run));
    } catch {
      // Storage can be blocked. The record then lasts until the page closes.
    }
    return true;
  }
  function bestText() {
    return best ? `BEST RUN: FLOOR ${pad(best.floor)}, WAVE ${pad(best.wave)}, ${best.kills} KILLS` : '';
  }
  function loadHints() {
    try {
      return new Set(JSON.parse(localStorage.getItem('dead-shift-hints')) || []);
    } catch {
      return new Set();
    }
  }
  function showHint(id) {
    if (HINTS[id] && !seenHints.has(id) && hint?.id !== id && !hintQueue.includes(id)) hintQueue.push(id);
  }
  function updateHints(dt) {
    if (!hint) {
      if (hintQueue.length) hint = { id: hintQueue.shift(), time: 0, done: false };
      return;
    }
    const { done } = HINTS[hint.id];
    hint.time += dt;
    hint.done ||= Boolean(done?.());
    // Stay readable for a moment even when the player is quick.
    if (hint.time < (hint.done ? 1.2 : done ? HINT_TIME : 6)) return;
    seenHints.add(hint.id);
    hint = null;
    try {
      localStorage.setItem('dead-shift-hints', JSON.stringify([...seenHints]));
    } catch {
      // Storage can be blocked. Hints then show again after a page reload.
    }
  }
  // The very first zombies wait until a new player has found the basic controls.
  function learningBasics() {
    return ['move', 'shoot'].some((id) => hint?.id === id || hintQueue.includes(id));
  }
  function lampPower() {
    if (sim.mutated('dark')) return 0.12;
    if (blackoutTime > 0) return blackoutTime < 0.5 ? 1 - blackoutTime * 2 : 0;
    return blackoutIn < 1.2 && phase === 'wave' ? 0.55 + Math.sin(last / 70) * 0.4 : 1;
  }
  // 0 is calm, 1 is panic. Drives the music.
  function danger() {
    if (state === 'perk' || player.down) return 0.12;
    let close = 0;
    for (const e of enemies) close += clamp(1 - dist(e, player) / 330, 0, 1);
    let level = 0.16 + close / 7 + (enemies.length / sim.maxAlive()) * 0.4;
    if (phase === 'boss' || phase === 'bossfight') level += 0.3;
    if (blackoutTime > 0) level += 0.15;
    if (player.hp < player.max * 0.3) level += 0.2;
    return clamp(level, 0, 1);
  }
  function updateSound(dt) {
    if (!audio || !player) return;
    const muffled = state === 'perk' || (state === 'playing' && player.hp < player.max * 0.3);
    muffler.frequency.setTargetAtTime(muffled ? 1100 : 18000, audio.currentTime, 0.15);
    if (state === 'playing' || state === 'perk') music.update(danger(), dt);
  }

  // Fills every tile the cursor crossed, so even a fast drag leaves no gaps.
  function buildAlong(from, to) {
    const steps = Math.ceil(dist(from, to) / (TURRET_TILE / 4)),
      done = new Set();
    for (let i = 1; i <= steps; i++) {
      const tile = sim.turretTile(
          from.x + ((to.x - from.x) * i) / steps,
          from.y + ((to.y - from.y) * i) / steps,
        ),
        key = tile.x + ',' + tile.y;
      if (done.has(key) || !sim.canBuildAt(tile)) continue;
      done.add(key);
      send('build', build, tile.x, tile.y, true);
    }
  }
  const turretAtCursor = () => sim.turretAt(mouse.x, mouse.y);
  function perkCard(i) {
    const { w, h, gap, y } = PERK_CARD,
      total = perkChoices.length * w + (perkChoices.length - 1) * gap;
    return { x: (W - total) / 2 + i * (w + gap), y, w, h };
  }
  function perkAt(x, y) {
    return perkChoices.findIndex((p, i) => {
      const c = perkCard(i);
      return x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h;
    });
  }

  function updateAmbience(dt) {
    growlTimer -= dt;
    if (growlTimer <= 0) {
      growlTimer = rand(2.5, 6);
      if (enemies.length) play('growl');
    }
    heartTimer -= dt;
    if (player.hp < player.max * 0.3 && heartTimer <= 0) {
      heartTimer = 0.4 + (player.hp / player.max) * 1.6;
      play('heart');
    }
  }

  // Snaps to whole canvas pixels, which keeps edges sharp without making movement jump.
  const snap = (n) => Math.round(n * pixel) / pixel;
  function rect(x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(snap(x), snap(y), w, h);
  }
  // Lighter for k above 0, darker below.
  const shades = {};
  function shade(color, k) {
    const key = color + k.toFixed(2);
    if (shades[key]) return shades[key];
    const to = k > 0 ? 255 : 0,
      part = (i) => {
        const v = parseInt(color.slice(i, i + 2), 16);
        return Math.round(v + (to - v) * Math.abs(k))
          .toString(16)
          .padStart(2, '0');
      };
    return (shades[key] = '#' + part(1) + part(3) + part(5));
  }
  function text(s, x, y, size, color = '#e7e5d1', align = 'left') {
    ctx.fillStyle = color;
    ctx.font = `bold ${size}px monospace`;
    ctx.textAlign = align;
    ctx.fillText(s, x, y);
    ctx.textAlign = 'left';
  }
  // Each floor's static art is drawn once and reused, since it never changes during play.
  const floorArt = {};
  function newCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  // Repeatable pseudo-random number in 0..1, so a floor looks the same every time.
  function scatter(n) {
    const v = Math.sin(n * 127.1) * 43758.5453;
    return v - Math.floor(v);
  }
  function floorSpot(n) {
    return {
      x: arena.x + 40 + scatter(n) * (arena.w - 80),
      y: arena.y + 50 + scatter(n + 50) * (arena.h - 100),
    };
  }
  const ART_SCALE = 2;
  function buildFloorArt(index) {
    const art = newCanvas(W * ART_SCALE, H * ART_SCALE),
      g = art.getContext('2d'),
      { theme, palette } = floors[index];
    const box = (x, y, w, h, c) => {
      g.fillStyle = c;
      g.fillRect(Math.round(x), Math.round(y), w, h);
    };
    const oval = (x, y, rx, ry, c) => {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, 7);
      g.fill();
    };
    g.scale(ART_SCALE, ART_SCALE);
    box(0, 0, W, H, '#0b0e0d');
    g.save();
    g.beginPath();
    g.rect(arena.x, arena.y - 8, arena.w, arena.h + 8);
    g.clip();
    box(arena.x, arena.y, arena.w, arena.h, palette.grout);
    for (let y = arena.y; y < arena.y + arena.h; y += 32)
      for (let x = arena.x; x < arena.x + arena.w; x += 32) {
        const v = (x * 7 + y * 13) % 11;
        box(x, y, 31, 31, palette.tiles[v < 3 ? 0 : v < 6 ? 1 : 2]);
        box(x, y, 31, 1, palette.edge);
        if (v === 2) box(x + 5, y + 22, 9, 2, palette.grout);
        if (v === 4) {
          box(x + 20, y + 7, 2, 6, palette.grout);
          box(x + 22, y + 12, 5, 2, palette.grout);
        }
      }
    // Years of dirt: soft stains, specks and cracks.
    const speck = (n, w, h, c) => {
      g.fillStyle = c;
      g.fillRect(arena.x + scatter(n) * arena.w, arena.y + scatter(n + 0.37) * arena.h, w, h);
    };
    for (let i = 0; i < 80; i++) {
      const r = 25 + scatter(i + 900) * 70;
      g.globalAlpha = 0.1 + scatter(i + 950) * 0.2;
      g.drawImage(
        glowSprite(i % 4 ? '#05070a' : '#6b5a44'),
        arena.x + scatter(i + 700) * arena.w - r,
        arena.y + scatter(i + 800) * arena.h - r,
        r * 2,
        r * 1.5,
      );
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 7000; i++) {
      const size = 0.5 + scatter(i + 0.2) * 1.2;
      speck(i + 0.1, size, size, i % 3 ? '#00000030' : '#ffffff14');
    }
    g.lineWidth = 0.8;
    for (let i = 0; i < 22; i++) {
      let { x, y } = floorSpot(i + 1200),
        a = scatter(i + 1300) * 7;
      g.strokeStyle = '#05070899';
      g.beginPath();
      g.moveTo(x, y);
      for (let n = 0; n < 7; n++) {
        a += (scatter(i * 11 + n) - 0.5) * 1.5;
        x += Math.cos(a) * 8;
        y += Math.sin(a) * 6;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    if (theme !== 'drain')
      for (const { x, y, r } of wetSpots[index]) {
        oval(x, y, r, r * 0.55, theme === 'boiler' ? '#0f0a08a0' : '#0a121890');
        oval(x + r * 0.5, y + r * 0.3, r * 0.6, r * 0.3, theme === 'boiler' ? '#0f0a08a0' : '#0a121890');
        oval(x - r * 0.3, y - r * 0.2, r * 0.35, r * 0.06, '#ffffff1c');
      }
    if (theme === 'cells')
      for (let i = 0; i < 9; i++) {
        const { x, y } = floorSpot(i + 1);
        for (let n = 0; n < 5; n++) box(x + n * 6, y, 2, 14, '#59656f');
        box(x - 2, y + 9, 32, 2, '#59656f');
      }
    if (theme === 'drain')
      for (const { x, y, r } of wetSpots[index]) {
        oval(x, y, r, r * 0.55, '#24463d');
        oval(x, y, r * 0.86, r * 0.44, '#2f5b4d');
        oval(x - r * 0.25, y - r * 0.15, r * 0.3, r * 0.07, '#6fa088');
      }
    if (theme === 'boiler')
      for (let i = 0; i < 10; i++) {
        let { x, y } = floorSpot(i + 90);
        for (let n = 0; n < 7; n++) {
          box(x, y, 7, 3, '#7c3320');
          box(x + 1, y + 1, 5, 1, '#f08a3c');
          x += 6;
          y += scatter(i * 9 + n) > 0.5 ? 3 : -3;
        }
      }
    for (const [x, y, w, h] of floors[index].water) {
      box(x, y, w, h, '#1c3f38');
      for (let i = 0; i < (w * h) / 900; i++)
        box(
          x + scatter(i + x) * (w - 22),
          y + scatter(i + y + 70) * (h - 3),
          8 + scatter(i) * 12,
          2,
          i % 3 ? '#2c5e50' : '#4d8872',
        );
    }
    for (const [x, y] of floors[index].vents) {
      oval(x, y, 23, 17, '#1b100c');
      for (let i = -2; i <= 2; i++) box(x - 17, y + i * 6 - 1, 34, 3, '#8a6550');
    }
    // Corners collect darkness, which makes the walls look tall.
    g.shadowColor = '#000000';
    g.shadowBlur = 34 * ART_SCALE;
    for (const [x, y, w, h] of floors[index].walls) box(x, y, w, h, '#000000');
    g.shadowBlur = 50 * ART_SCALE;
    g.strokeStyle = '#000000';
    g.lineWidth = 14;
    g.strokeRect(arena.x - 7, arena.y - 1, arena.w + 14, arena.h + 6);
    g.shadowBlur = 0;
    for (const [x, y, w, h] of floors[index].walls) {
      box(x + 5, y + 7, w, h, '#00000070');
      box(x - 1, y - 1, w + 2, h + 2, '#0a0e0c');
      box(x, y, w, h, palette.trim);
      box(x + 3, y + 3, w - 6, h - 15, palette.wall);
      box(x, y, w, 2, palette.light);
      box(x, y + h - 11, w, 11, '#0f1413');
      // Worn stone on top, lit from the upper left.
      for (let i = 0; i < (w * h) / 22; i++) {
        g.fillStyle = i % 2 ? '#ffffff0f' : '#0000002e';
        g.fillRect(
          x + 3 + scatter(i + x + y) * (w - 9),
          y + 3 + scatter(i + x - y + 40) * (h - 19),
          1 + scatter(i) * 3,
          1,
        );
      }
      box(x, y, 2, h - 11, palette.light + '66');
      box(x + w - 2, y + 2, 2, h - 13, '#00000066');
      if (theme === 'cells') for (let i = 3; i < w - 2; i += 7) box(x + i, y + h - 11, 2, 11, palette.light);
      if (theme === 'drain') for (let i = 0; i < w; i += 12) box(x + i, y + h - 9, 10, 4, palette.trim);
      if (theme === 'boiler') {
        for (let i = 10; i < w - 20; i += 24) {
          box(x + i, y + h - 9, 14, 7, '#e8692c');
          box(x + i + 2, y + h - 6, 10, 3, '#ffc15e');
        }
        for (let i = 6; i < w; i += 14) box(x + i, y + 6, 3, 3, palette.light);
      }
    }
    // Back wall and its fittings stay inside the strip the player cannot reach.
    box(arena.x, arena.y - 8, arena.w, 20, palette.wall);
    box(arena.x, arena.y + 11, arena.w, 2, palette.trim);
    for (let x = 60; x < 920; x += 108) {
      if (theme === 'cells') {
        box(x, 63, 52, 17, '#0d1115');
        for (let i = 0; i < 8; i++) box(x + 2 + i * 7, 63, 2, 17, palette.light);
      } else if (theme === 'drain') {
        box(x - 40, 67, 108, 7, palette.trim);
        box(x - 40, 68, 108, 2, palette.light);
        box(x + 10, 64, 8, 13, palette.light);
      } else {
        box(x, 63, 46, 17, '#1b100c');
        box(x + 4, 66, 38, 12, '#e8692c');
        box(x + 8, 71, 30, 7, '#ffc15e');
        for (let i = 0; i < 5; i++) box(x + 7 + i * 8, 65, 3, 14, '#1b100c');
      }
    }
    box(arena.x, arena.y, 5, arena.h, palette.wall);
    box(arena.x + arena.w - 5, arena.y, 5, arena.h, palette.wall);
    box(arena.x, arena.y + arena.h - 8, arena.w, 8, palette.wall);
    box(arena.x, arena.y + arena.h - 9, arena.w, 1, palette.trim);
    for (let x = 105; x < 900; x += 250) {
      box(x, arena.y + arena.h - 19, 45, 9, '#12171a');
      for (let i = 0; i < 5; i++) box(x + 2 + i * 9, arena.y + arena.h - 18, 4, 7, palette.trim);
    }
    g.restore();
    return art;
  }
  const currentArt = () =>
    (floorArt[sim.currentMap().theme] ??= buildFloorArt((floor - 1) % floors.length));
  function drawFloor() {
    ctx.drawImage(currentArt(), 0, 0, W, H);
    effects.drawFloor(ctx);
    if (sim.currentMap().theme === 'drain') drawRipples();
  }
  function drawRipples() {
    ctx.strokeStyle = '#a5d6bc';
    ctx.lineWidth = 1;
    puddles().forEach((p, i) => {
      const t = (last / 1800 + i * 0.37) % 1;
      ctx.globalAlpha = (1 - t) * 0.6;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r * 0.7 * t, p.r * 0.36 * t, 0, 0, 7);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }
  function drawEmbers() {
    for (let i = 0; i < 22; i++) {
      const t = (last / (3500 + scatter(i) * 3000) + scatter(i + 30)) % 1;
      const x = arena.x + 20 + scatter(i + 60) * (arena.w - 40) + Math.sin(last / 600 + i) * 10;
      ctx.globalAlpha = Math.sin(t * Math.PI) * 0.8;
      rect(x, arena.y + arena.h - 15 - t * (arena.h - 40), 2, 2, '#ffa14d');
    }
    ctx.globalAlpha = 1;
  }

  // Characters are lists of [x, y, width, height, color] blocks. Drawing every block enlarged
  // first gives the whole figure one dark outline.
  function drawParts(parts) {
    for (const [x, y, w, h] of parts) rect(x - 1, y - 1, w + 2, h + 2, '#0a0e0c');
    for (const [x, y, w, h, c] of parts) rect(x, y, w, h, c);
  }
  function drawShadow(x, y, r) {
    ctx.fillStyle = '#00000066';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.45, 0, 0, 7);
    ctx.fill();
    // A longer one points away from the closest lamp.
    if (!detail) return;
    let lamp = null,
      far = 260;
    for (const [lx, ly] of sim.currentMap().lamps) {
      const d = Math.hypot(x - lx, y - ly);
      if (d < far) [lamp, far] = [[lx, ly], d];
    }
    if (!lamp) return;
    const length = 6 + far * 0.13;
    ctx.save();
    ctx.translate(x, y - 2);
    ctx.rotate(Math.atan2(y - lamp[1], x - lamp[0]));
    ctx.globalAlpha *= (1 - far / 260) * 0.8 * lampPower();
    ctx.beginPath();
    ctx.ellipse(length / 2 + 2, 0, r * 0.6 + length / 2, r * 0.6, 0, 0, 7);
    ctx.fill();
    ctx.restore();
  }
  function enemyScale(e) {
    return e.type === 'boss' ? 1.8 : e.type === 'brute' ? 1.3 : e.type === 'sprinter' ? 0.85 : 1;
  }
  // Runs draw() inside the enemy's current walking pose, so body and glowing eyes stay aligned.
  function posed(e, draw) {
    const limp = scatter(e.id + 0.7) > 0.5 && e.type !== 'sprinter',
      hit = staggers.get(e.id),
      scale = enemyScale(e);
    ctx.save();
    ctx.translate(snap(e.x), snap(e.y));
    if (hit && e.type !== 'boss') {
      // Knocked back by a shot, then finding its feet again.
      const k = hit.time / STAGGER;
      ctx.translate(Math.cos(hit.angle) * 5 * k, Math.sin(hit.angle) * 4 * k);
      ctx.rotate((Math.cos(hit.angle) * 0.38 * k) / scale);
    }
    ctx.scale(scale, scale);
    if (e.windup > 0 || e.fuse > 0) ctx.translate(Math.sin(last / 18), 0);
    ctx.rotate(Math.sin(e.step) * (limp ? 0.13 : 0.08) + (limp ? 0.07 : 0));
    ctx.translate(0, -Math.abs(Math.sin(limp ? e.step / 2 : e.step)) * (limp ? 2.4 : 1.5));
    draw();
    ctx.restore();
  }
  function lookOffset(e) {
    return player ? Math.round(clamp((player.x - e.x) / 60, -1, 1) * 2) : 0;
  }
  const SKINS = ['#a8b689', '#98a68c', '#b5ae8a', '#8c9f96'],
    PANTS = ['#303d30', '#2f3543', '#40362c', '#33303a'],
    HAIR = ['#2a211b', '#4a3a2a', '#1c1f22', '#6b675c'];
  const REACHING = ['normal', 'fast', 'sprinter', 'spitter', 'exploder'];
  // Every zombie looks a little different, always the same for the same id.
  function enemyLook(e) {
    const pick = (list, n) => list[Math.floor(scatter(e.id + n) * list.length)];
    let skin = pick(SKINS, 0.1),
      cloth = shade(enemyTypes[e.type].color, scatter(e.id + 0.2) * 0.3 - 0.2);
    if (e.hit > 0) [skin, cloth] = ['#e8dcc0', shade(cloth, 0.45)];
    else if ((e.windup > 0 || e.fuse > 0) && Math.floor(timer * 14) % 2) cloth = '#ffe2a0';
    else if (e.chill > 0) [skin, cloth] = ['#a9c9dc', '#8fb8d8'];
    return { skin, cloth, pants: pick(PANTS, 0.3), hair: pick(HAIR, 0.4) };
  }
  function enemyParts(e, { skin, cloth, pants, hair }, reaching) {
    const stride = Math.round(Math.sin(e.step) * 3),
      look = lookOffset(e),
      dark = shade(cloth, -0.32),
      side = scatter(e.id + 0.5) > 0.5 ? 1 : -1;
    const parts = [
      [-8, 9, 6, 6 + Math.min(0, stride), pants],
      [2, 9, 6, 6 - Math.max(0, stride), shade(pants, -0.2)],
      [-10, -8, 20, 18, cloth],
    ];
    if (!reaching)
      parts.push(
        // Arms reach out while a runner is in the air.
        [-13, (e.lunge > 0 ? -9 : -3) + stride, 5, 13, cloth],
        [8, (e.lunge > 0 ? -9 : -3) - stride, 5, 13, dark],
        [-13, (e.lunge > 0 ? -11 : 9) + stride, 5, 3, skin],
        [8, (e.lunge > 0 ? -11 : 9) - stride, 5, 3, skin],
      );
    parts.push(
      [-10, -8, 3, 18, shade(cloth, 0.16)],
      [6, -8, 4, 18, dark],
      [-7, 6, 13, 4, dark],
      // A torn shirt with a wound under it, and dried blood.
      [side * 3 - 3, 0, 6, 5, '#4a1713'],
      [side * 3 - 2, 1, 4, 1, '#c9b896'],
      [side * 3 - 2, 3, 3, 1, '#c9b896'],
      [side * -4 - 1, -1, 3, 7, '#5e1a15'],
      [-8, -14, 16, 13, skin],
      [5, -14, 3, 13, shade(skin, -0.25)],
      [-8, -4, 16, 3, shade(skin, -0.22)],
    );
    if (scatter(e.id + 0.6) > 0.25) parts.push([-8, -15, 16, 4, hair], [side > 0 ? 5 : -8, -13, 3, 6, hair]);
    else parts.push([side * 3 - 2, -14, 5, 3, '#7a2a22']);
    parts.push(
      [-7 + look, -10, 5, 4, '#2a1512'],
      [2 + look, -10, 5, 4, '#2a1512'],
      [-4 + look, -5, 7, 3, '#2b0f0d'],
      [-3 + look, -5, 1, 1, '#d8cfae'],
      [0 + look, -5, 1, 1, '#d8cfae'],
    );
    if (e.type === 'exploder')
      parts.push([-12, -3, 24, 12, cloth], [-12, 5, 24, 4, dark], [-9, -1, 5, 3, shade(cloth, 0.3)]);
    // Long arms, raised around whoever it holds.
    if (e.type === 'grabber') {
      const lift = e.hold ? -12 : 0;
      parts.push([-18, -6 + lift, 6, 20, cloth], [12, -6 + lift, 6, 20, dark]);
      parts.push(
        [-19, (e.hold ? -14 : 12) + lift / 3, 8, 5, skin],
        [11, (e.hold ? -14 : 12) + lift / 3, 8, 5, skin],
      );
    }
    if (e.type === 'brute')
      parts.push(
        [-13, -10, 26, 8, '#46545e'],
        [-13, -10, 26, 2, '#6d808d'],
        [-9, -16, 18, 5, '#d9a441'],
        [-9, -16, 18, 2, '#f0c56a'],
        [-11, -12, 22, 2, '#a87a28'],
      );
    if (e.type === 'shielder')
      parts.push([-9, -17, 18, 6, '#28323d'], [-9, -17, 18, 2, '#4d5f70'], [-9, -11, 18, 2, '#7fa3b8']);
    if (e.type === 'boss')
      parts.push(
        [-10, -16, 20, 4, '#483b34'],
        [-6, -20, 12, 4, '#6d5040'],
        [-12, -9, 7, 6, '#5b4a40'],
        [5, -9, 7, 6, '#4a3b33'],
        [-10, 5, 20, 3, '#2b211c'],
        [-2, 5, 4, 3, '#d9a441'],
      );
    return parts;
  }
  function drawShield(e) {
    const left = e.shield / e.shieldMax;
    ctx.save();
    ctx.translate(snap(e.x + Math.cos(e.face) * 15), snap(e.y + Math.sin(e.face) * 12));
    ctx.rotate(e.face);
    drawParts([
      [-3, -15, 7, 30, '#131b21'],
      [-2, -14, 5, 28, left > 0.5 ? '#7d99ab' : '#6b7780'],
      [1, -14, 2, 28, '#c3dbe8'],
      [-2, -5, 5, 10, '#2c3f4c'],
    ]);
    // Cracks show how much it still takes.
    if (left < 0.7) drawParts([[-2, -11, 5, 1.5, '#131b21'], [0, -11, 1.5, 5, '#131b21']]);
    if (left < 0.4) drawParts([[-2, 8, 5, 1.5, '#131b21'], [-1, 6, 1.5, 6, '#131b21']]);
    ctx.restore();
  }
  function drawEnemy(e) {
    const s = enemyScale(e),
      colors = enemyLook(e),
      reaching = REACHING.includes(e.type) && player && !(e.lunge > 0),
      angle = reaching ? Math.atan2(player.y - e.y, player.x - e.x) : 0,
      arms = () => {
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(side * 9, -3);
          ctx.rotate(angle - side * 0.1 + Math.sin(e.step + side) * 0.16);
          drawParts([
            [-2, -2.5, 10, 5, side < 0 ? colors.cloth : shade(colors.cloth, -0.25)],
            [8, -2, 5, 4, colors.skin],
            [13, -2, 2, 1.5, colors.skin],
            [13, 0.5, 2, 1.5, colors.skin],
          ]);
          ctx.restore();
        }
      };
    drawShadow(e.x, e.y + 14 * s, 13 * s);
    const shieldBehind = Math.sin(e.face) < 0;
    if (e.shield > 0 && shieldBehind) drawShield(e);
    posed(e, () => {
      const behind = Math.sin(angle) < 0;
      if (reaching && behind) arms();
      drawParts(enemyParts(e, colors, reaching));
      if (reaching && !behind) arms();
    });
    if (e.shield > 0 && !shieldBehind) drawShield(e);
  }
  // Falls away from the shot, slides a little, then bleeds out.
  function drawCorpse(c) {
    const fall = Math.min(1, c.age / 0.38),
      ease = 1 - (1 - fall) ** 2,
      x = c.x + Math.cos(c.angle) * c.slide * ease,
      y = c.y + Math.sin(c.angle) * c.slide * ease,
      s = enemyScale(c),
      e = { id: c.id, type: c.type, x, y, step: 1, hit: 0 },
      side = Math.cos(c.angle) < 0 ? -1 : 1,
      pool = clamp((c.age - 0.3) / 2.5, 0, 1);
    ctx.save();
    ctx.globalAlpha = Math.min(1, (CORPSE_TIME - c.age) / 2);
    ctx.fillStyle = '#3f0d0ab0';
    ctx.beginPath();
    ctx.ellipse(x + side * 6 * s, y + 9 * s, 17 * s * pool, 9 * s * pool, 0, 0, 7);
    ctx.fill();
    ctx.translate(snap(x), snap(y + 7 * ease * s));
    ctx.rotate(side * ease * (1.35 + scatter(c.id + 0.9) * 0.4));
    ctx.scale(s, s);
    drawParts(enemyParts(e, enemyLook(e), false));
    ctx.restore();
  }
  // The parts of an enemy that shine through the dark.
  function drawEnemyGlow(e) {
    const look = lookOffset(e);
    posed(e, () => {
      const size = e.rage ? 14 : 8,
        strength = e.rage ? 0.75 : 0.32;
      glow(-5 + look, -7, size, '#ff5a3c', strength);
      glow(5 + look, -7, size, '#ff5a3c', strength);
      rect(-7 + look, -9, 4, 3, '#ff7a5c');
      rect(3 + look, -9, 4, 3, '#ff7a5c');
      if (e.type === 'spitter') rect(-4, -5, 8, 4, '#b7e06a');
      if (e.type === 'exploder') {
        const pulse = 0.7 + Math.sin(last / 160) * 0.3;
        glow(0, 2, 17, '#ff9a3c', 0.5 * pulse);
        rect(-7, -1, 5, 5, '#ffc36b');
        rect(3, 2, 4, 4, '#ffc36b');
      }
    });
  }
  // Hangs at the hip, so you can see what a zombie will spill before you shoot it.
  function drawFlask(e) {
    const { color } = POTIONS[e.potion];
    posed(e, () => {
      glow(9, 7, 13, color, 0.55);
      rect(7, 0, 4, 3, '#c9b896');
      rect(5, 3, 8, 9, '#10181a');
      rect(6, 4, 6, 7, color);
      rect(7, 5, 1, 3, '#ffffff');
    });
  }
  function drawCloud(c) {
    const { color } = POTIONS[c.potion],
      // Spreads quickly, then thins out during its last second.
      size = CLOUD.radius * Math.min(1, 0.4 + (CLOUD.time - c.time) * 2),
      strength = clamp(c.time, 0, 1);
    ctx.save();
    ctx.globalAlpha = 0.5 * strength;
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + last / 2600,
        r = size * (0.62 + Math.sin(last / 500 + i * 2) * 0.06);
      ctx.drawImage(
        glowSprite(color),
        c.x + Math.cos(a) * size * 0.4 - r,
        c.y + Math.sin(a) * size * 0.4 - r,
        r * 2,
        r * 2,
      );
    }
    // The edge shows exactly how far the cloud reaches.
    ctx.globalAlpha = 0.45 * strength;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(c.x, c.y, size, 0, 7);
    ctx.stroke();
    ctx.restore();
  }
  function drawHealthBar(e) {
    const boss = e.type === 'boss';
    if (e.shield > 0) {
      rect(e.x - 15, e.y - 32, 30, 5, '#0a0e0c');
      rect(e.x - 14, e.y - 31, 28 * (e.shield / e.shieldMax), 3, '#8fc7e6');
    }
    if (e.hp >= e.max && !boss) return;
    const width = boss ? 64 : 28,
      x = e.x - width / 2,
      y = e.y - (boss ? 48 : 25);
    rect(x - 1, y - 1, width + 2, 6, '#0a0e0c');
    rect(x, y, width * Math.max(0, e.hp / e.max), 4, boss ? '#e57c58' : '#bdc884');
  }
  function drawWeapon(p, uniform) {
    const swing = p.weapon === 2 && p.swing > 0 ? 1.1 - (p.swing / SWING_TIME) * 2.2 : 0,
      kick = p.flash > 0 ? -4 : 0,
      sleeve = shade(uniform.body, -0.12),
      skin = '#d7ad82';
    ctx.save();
    ctx.rotate(p.angle + swing);
    // Both arms hold the weapon.
    drawParts([
      [-2 + kick / 2, -7, 9, 4, sleeve],
      [-2 + kick / 2, 3, 9, 4, sleeve],
      [6 + kick / 2, -5, 4, 4, skin],
      [6 + kick / 2, 1, 4, 4, skin],
    ]);
    if (p.weapon === 0)
      drawParts([
        [6 + kick, -3, 15, 5, '#4a5358'],
        [6 + kick, -3, 15, 1.5, '#74818a'],
        [18 + kick, -2, 4, 3, '#9da999'],
      ]);
    else if (p.weapon === 1)
      drawParts([
        [4 + kick, -4, 20, 7, '#3b4347'],
        [4 + kick, -4, 20, 2, '#5e6a70'],
        [11 + kick, 3, 4, 7, '#2b3235'],
        [22 + kick, -2, 6, 3, '#9da999'],
      ]);
    else
      drawParts([
        [6, -2, 10, 4, '#8a653c'],
        [16, -4, 17, 7, '#d6b17b'],
        [16, -4, 17, 2, '#ecd0a0'],
        [27, -3, 5, 4, '#7a2a22'],
      ]);
    ctx.restore();
  }
  function drawPlayer(p) {
    const uniform = UNIFORMS[p.id] || UNIFORMS[0];
    const swing = p.moving ? Math.sin(p.step) : 0,
      stride = Math.round(swing * 4),
      look = Math.round(Math.cos(p.angle) * 2),
      hurt = p.inv > 0 && Math.floor(last / 60) % 2,
      body = hurt ? '#ead6a2' : uniform.body;
    drawShadow(p.x, p.y + 15, 13);
    ctx.save();
    ctx.translate(snap(p.x), snap(p.y - Math.abs(swing) * 1.5));
    if (p.down) {
      ctx.rotate(Math.PI / 2);
      ctx.globalAlpha = 0.75;
    }
    const aimingUp = Math.sin(p.angle) < 0;
    if (aimingUp && !p.down) drawWeapon(p, uniform);
    drawParts([
      [-7, 11, 6, 6 + Math.min(0, stride), '#1f2f38'],
      [1, 11, 6, 6 - Math.max(0, stride), '#17242b'],
      [-9, -7, 18, 18, body],
      [-9, -7, 3, 18, shade(body, 0.18)],
      [6, -7, 3, 18, shade(body, -0.3)],
      // Vest with pouches, belt and badge.
      [-6, -3, 12, 10, '#25323a'],
      [-6, -3, 12, 2, '#3b4c56'],
      [-5, 3, 4, 3, '#1a242a'],
      [1, 3, 4, 3, '#1a242a'],
      [-9, 7, 18, 3, '#1b272d'],
      [-1, 7, 3, 3, '#c9a24c'],
      [3, -2, 2, 2, '#f0cf6f'],
      ...(p.down
        ? [
            [-12, -4, 4, 11, '#d7ad82'],
            [8, -4, 4, 11, '#d7ad82'],
          ]
        : []),
      [-7, -12, 14, 11, '#dcba8d'],
      [4, -12, 3, 11, '#b8946b'],
      [-7, -3, 14, 2, '#b8946b'],
      [-9, -14, 18, 5, uniform.brim],
      [-6, -18, 12, 4, uniform.cap],
      [-6, -18, 12, 1.5, shade(uniform.cap, 0.3)],
      [-2 + look, -14, 4, 4, '#f0cf6f'],
      [-4 + look, -8, 2, 3, '#2a221c'],
      [3 + look, -8, 2, 3, '#2a221c'],
    ]);
    if (!aimingUp && !p.down) drawWeapon(p, uniform);
    ctx.restore();
  }
  // Names, health and the revive ring of a team. Solo play needs none of this.
  function drawPlayerStatus(p) {
    if (players.length < 2) return;
    const { name } = UNIFORMS[p.id] || UNIFORMS[0];
    if (p !== player || p.down)
      text(p.name, p.x, p.y - 32, 10 * VIEW.text, p.down ? '#ff7a5c' : name, 'center');
    if (p !== player && !p.down) {
      rect(p.x - 15, p.y - 28, 30, 5, '#0a0e0c');
      rect(p.x - 14, p.y - 27, 28 * clamp(p.hp / p.max, 0, 1), 3, '#8fd18a');
    }
    if (p.held)
      text(p === player ? 'GRABBED' : 'SHOOT IT OFF', p.x, p.y + 38, 11 * VIEW.text, '#6ff0e4', 'center');
    // The 3D view draws the rings on the floor itself.
    if (!p.down || solid) return;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ff5a3c';
    ctx.globalAlpha = 0.45 + Math.sin(last / 180) * 0.2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, REVIVE.reach, 0, 7);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (p.revive <= 0) return;
    ctx.strokeStyle = '#9fe08a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, REVIVE.reach, -Math.PI / 2, -Math.PI / 2 + (p.revive / REVIVE.time) * Math.PI * 2);
    ctx.stroke();
  }
  // The two power switches, shown only during a co-op blackout.
  function drawSwitches() {
    if (!power) return;
    POWER.spots.forEach((spot, i) => {
      const held = power.held[i],
        color = held ? '#9fe08a' : '#ffcf5c';
      if (!solid) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.globalAlpha = held ? 1 : 0.6 + Math.sin(last / 150) * 0.35;
        ctx.beginPath();
        ctx.arc(spot.x, spot.y, POWER.reach, 0, 7);
        ctx.stroke();
        ctx.globalAlpha = 1;
        rect(spot.x - 9, spot.y - 13, 18, 26, '#0a0e0c');
        rect(spot.x - 7, spot.y - 11, 14, 22, '#39463a');
        rect(spot.x - 3, spot.y + (held ? -9 : 1), 6, 8, color);
      }
      pinned(spot, 0, () => {
        text(held ? 'HOLD' : 'SWITCH', spot.x, spot.y - 44, 11 * VIEW.text, color, 'center');
        if (power.progress <= 0) return;
        rect(spot.x - 20, spot.y + 42, 40, 6, '#0a0e0c');
        rect(spot.x - 19, spot.y + 43, 38 * clamp(power.progress / POWER.time, 0, 1), 4, '#9fe08a');
      });
    });
  }
  function drawTeam() {
    if (players.length < 2) return;
    players.forEach((p, i) => {
      const y = VIEW.y + (TOUCH ? 72 : 90) + i * 20;
      ctx.globalAlpha = p.gone ? 0.4 : 0.9;
      text(p.name, 40, y, 10 * VIEW.text, (UNIFORMS[p.id] || UNIFORMS[0]).name);
      rect(140, y - 8, 60, 7, '#0a0e0c');
      rect(141, y - 7, 58 * clamp(p.hp / p.max, 0, 1), 5, '#8fd18a');
      if (p.down || p.gone) text(p.gone ? 'OFFLINE' : 'DOWN', 206, y, 10, '#ff7a5c');
      ctx.globalAlpha = 1;
    });
  }
  function drawTurret(t) {
    const base = TURRETS[t.type],
      kick = t.flash > 0 ? -4 : 0,
      body = t.hit > 0 ? '#fff1c8' : t.hostile ? '#8c2f26' : base.color,
      barrel = t.hostile ? '#e0705c' : base.barrel;
    drawShadow(t.x, t.y + 12, 17);
    ctx.save();
    ctx.translate(t.x, t.y);
    drawParts([
      [-14, -14, 28, 28, t.hostile ? '#3a1a17' : '#2c3a36'],
      [-10, -10, 20, 20, body],
      [-14, -14, 28, 2, t.hostile ? '#6b322c' : '#4d5f59'],
      [-14, 10, 28, 4, t.hostile ? '#25100e' : '#1c2623'],
      [-10, -10, 20, 3, shade(body, 0.25)],
      [-10, 6, 20, 4, shade(body, -0.3)],
      ...[-13, 11].flatMap((x) => [-11, 8].map((y) => [x, y, 2, 2, '#7d8c86'])),
    ]);
    if (t.type === 4) {
      drawParts([
        [-3, -12, 6, 24, barrel],
        [-12, -3, 24, 6, barrel],
      ]);
    } else if (t.type === 5) {
      drawParts([
        [-8, -8 + kick / 2, 16, 14, barrel],
        [-5, -5 + kick / 2, 10, 8, '#171d18'],
      ]);
    } else if (t.type === 6) {
      drawParts([
        [-3, -16, 6, 20, '#3a3358'],
        [-8, -6, 16, 3, barrel],
        [-6, -11, 12, 3, barrel],
        [-5, -20, 10, 7, t.flash > 0 ? '#ffffff' : barrel],
      ]);
    } else {
      ctx.rotate(t.angle);
      if (t.type === 3)
        drawParts([
          [kick / 2, -6, 14, 12, '#5c3226'],
          [12 + kick / 2, -4, 9, 8, barrel],
        ]);
      else drawParts([[kick, t.type === 2 ? -3 : -4, 21, t.type === 2 ? 6 : 8, barrel]]);
    }
    ctx.restore();
    if (t.type < 3) rect(t.x - 4, t.y - 4, 8, 8, '#34423a');
    for (let i = 0; i < t.level; i++) rect(t.x - 12 + i * 5, t.y + 10, 4, 3, '#ffd86b');
  }
  function drawBot(b) {
    const body = '#d9b45a',
      look = Math.round(Math.cos(b.angle) * 3),
      tread = Math.floor(b.step) % 2,
      arm = b.working ? Math.round(Math.sin(last / 40) * 2) : 0,
      side = Math.cos(b.angle) < 0 ? -1 : 1;
    drawShadow(b.x, b.y + 10, 12);
    ctx.save();
    ctx.translate(snap(b.x), snap(b.y));
    drawParts([
      [-10, 5, 20, 6, '#2b3235'],
      [-8 + tread * 2, 7, 3, 2, '#77837c'],
      [2 + tread * 2, 7, 3, 2, '#77837c'],
      [side > 0 ? 8 : -14, -2 + arm, 6, 4, '#9da999'],
      [-8, -7, 16, 12, body],
      [-5, -5, 10, 5, '#1b2a2c'],
      [-1, -13, 2, 6, '#77837c'],
    ]);
    ctx.restore();
    rect(b.x - 2 + look, b.y - 4, 4, 3, '#7ff0e0');
  }
  // Drawn above the darkness, so you can always find your bots.
  function drawBotStatus(b) {
    const blink = b.working ? Math.sin(last / 60) > 0 : Math.sin(last / 400) > 0;
    rect(b.x - 2, b.y - 16, 4, 4, blink ? '#7ff0e0' : '#2f6b66');
    if (b.working && b.goal) {
      ctx.globalAlpha = 0.4 + Math.random() * 0.4;
      ctx.strokeStyle = '#9fe8ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo((b.x + b.goal.x) / 2 + rand(-4, 4), (b.y + b.goal.y) / 2 + rand(-4, 4));
      ctx.lineTo(b.goal.x, b.goal.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  function drawTurretStatus(t) {
    if (t.hostile) {
      const blink = Math.sin(last / 130) > 0 ? '#ff5a3c' : '#a32c1e';
      rect(t.x - 2, t.y - 32, 4, 8, blink);
      rect(t.x - 2, t.y - 22, 4, 3, blink);
    }
    if (t.hp >= t.max && !t.hostile) return;
    rect(t.x - 15, t.y - 19, 30, 5, '#0a0e0c');
    rect(t.x - 14, t.y - 18, 28 * clamp(t.hp / t.max, 0, 1), 3, t.hostile ? '#ff5a3c' : '#8fd18a');
  }
  function drawShell(shell) {
    const k = shell.time / SHELL.flight,
      x = shell.x + (shell.tx - shell.x) * k,
      y = shell.y + (shell.ty - shell.y) * k;
    ctx.strokeStyle = shell.hostile ? '#ff5a3c' : '#ffd27a';
    ctx.globalAlpha = 0.25 + k * 0.5;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(
      shell.tx,
      shell.ty,
      SHELL.radius * (1 - k * 0.4),
      SHELL.radius * 0.6 * (1 - k * 0.4),
      0,
      0,
      7,
    );
    ctx.stroke();
    ctx.globalAlpha = 1;
    rect(x - 4, y - 4 - Math.sin(k * Math.PI) * 90, 8, 8, '#ffe0a0');
  }
  function drawRange(x, y, r, color) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // The turret under the cursor, or else the tile where a new one would go.
  function buildPlan() {
    const hovered = turretAtCursor();
    if (hovered) return { hovered, range: sim.turretStats(hovered).range, color: '#ffd86b' };
    if (!build) return {};
    const tile = sim.turretTile(mouse.x, mouse.y),
      color = sim.canBuildAt(tile) && scrap >= sim.turretPrice(build) ? '#9fe08a' : '#ff5a3c';
    return { tile, range: TURRETS[build].range, color };
  }
  function drawBuildHelp() {
    if (state !== 'playing') return;
    const { hovered, tile, range, color } = buildPlan();
    if (hovered && !solid) drawRange(hovered.x, hovered.y, range, color);
    // Phones get buttons for this instead.
    if (hovered && !TOUCH) {
      const damaged = hovered.hp < hovered.max,
        action = damaged
          ? 'F  REPAIR ' + sim.repairCost(hovered)
          : hovered.level >= TURRET_MAX_LEVEL
            ? 'MAX LEVEL'
            : 'F  UPGRADE ' + sim.turretUpgradeCost(hovered),
        at = solid ? onScreen(hovered, 12) : hovered,
        x = clamp(at.x, 110, W - 110),
        y = at.y > 140 ? at.y - 66 : at.y + 26;
      rect(x - 85, y, 170, 36, '#141b16ee');
      text(TURRETS[hovered.type].name + ' LV ' + hovered.level, x, y + 14, 11, '#f0ebd6', 'center');
      text(action + '   X  SELL ' + sim.sellValue(hovered), x, y + 28, 10, '#f5c27e', 'center');
    }
    if (!build) return;
    if (tile && !solid) {
      ctx.globalAlpha = 0.4;
      rect(tile.x - 16, tile.y - 16, 32, 32, color);
      ctx.globalAlpha = 1;
      drawRange(tile.x, tile.y, range, color);
    }
    if (!TOUCH)
      text('HOLD AND DRAG TO BUILD  ·  RIGHT CLICK OR ESC TO STOP', W / 2, 541, 12, '#f3d09a', 'center');
  }

  // Lighting: a dark sheet covers the room, every light rubs a hole in it, then adds its own color.
  const LIGHT_SCALE = 0.5,
    CONE_RANGE = 430,
    glowSprites = {};
  let lightLayer = null,
    // The color that all lights add to the room.
    colorLayer = null,
    // One light with its shadows, and all of those together.
    beamLayer = null,
    beamSum = null,
    flashSum = null,
    coneSprite = null,
    vignette = null,
    redEdge = null;
  function glowSprite(color) {
    if (glowSprites[color]) return glowSprites[color];
    const sprite = newCanvas(128, 128),
      g = sprite.getContext('2d'),
      fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, color);
    fade.addColorStop(0.45, color + '8c');
    fade.addColorStop(1, color + '00');
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
    return (glowSprites[color] = sprite);
  }
  function glow(x, y, r, color, alpha) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }
  function buildLightSprites() {
    [lightLayer, colorLayer, beamLayer, beamSum, flashSum] = Array.from({ length: 5 }, () => {
      const layer = newCanvas(W * LIGHT_SCALE, H * LIGHT_SCALE);
      layer.getContext('2d').scale(LIGHT_SCALE, LIGHT_SCALE);
      return layer;
    });
    // Stacked wedges, each a little wider, give the flashlight beam soft sides.
    coneSprite = newCanvas(CONE_RANGE, CONE_RANGE);
    let g = coneSprite.getContext('2d');
    const beam = g.createRadialGradient(0, CONE_RANGE / 2, 0, 0, CONE_RANGE / 2, CONE_RANGE);
    beam.addColorStop(0, '#fff3d6');
    beam.addColorStop(0.5, '#fff3d6b0');
    beam.addColorStop(1, '#fff3d600');
    g.fillStyle = beam;
    g.globalAlpha = 0.17;
    for (let i = 0; i < 12; i++) {
      const half = 0.2 + i * 0.022;
      g.beginPath();
      g.moveTo(0, CONE_RANGE / 2);
      g.arc(0, CONE_RANGE / 2, CONE_RANGE, -half, half);
      g.fill();
    }
    redEdge = newCanvas(W, H);
    g = redEdge.getContext('2d');
    const red = g.createRadialGradient(W / 2, H / 2, 230, W / 2, H / 2, 560);
    red.addColorStop(0, '#c0201000');
    red.addColorStop(1, '#c02010ff');
    g.fillStyle = red;
    g.fillRect(0, 0, W, H);
    vignette = newCanvas(W, H);
    g = vignette.getContext('2d');
    const edge = g.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 580);
    edge.addColorStop(0, '#00000000');
    edge.addColorStop(1, '#000000b0');
    g.fillStyle = edge;
    g.fillRect(0, 0, W, H);
  }
  // power: how much darkness the light removes. tint: how strongly it colors the scene.
  function collectLights() {
    const lights = [],
      add = (x, y, r, color, power, tint) => lights.push({ x, y, r, color, power, tint });
    const { lamps, palette } = sim.currentMap();
    const lit = lampPower();
    lamps.forEach(([x, y], i) => {
      let flicker = lit * 0.92 + Math.sin(last / 90 + i * 5) * 0.03 + Math.sin(last / 730 + i * 2) * 0.05;
      // One lamp on every floor has a bad cable. It dims slowly enough not to be a strobe.
      if (i === floor % lamps.length && Math.sin(last / 1900) + Math.sin(last / 830) > 1)
        flicker *= 0.6 + Math.sin(last / 170) * 0.35;
      add(x, y, 185, palette.lamp, 0.8 * flicker, 0.17 * flicker);
    });
    for (const p of players) {
      add(p.x, p.y, p.down ? 70 : 105, p.down ? '#ff8a70' : '#ffe9c4', 0.75, 0.04);
      if (p.flash > 0 && !p.down) {
        // The Uzi fires so fast that a full-strength flash would strobe the screen.
        const strength = p.weapon === 1 ? 0.4 : 1;
        add(
          p.x + Math.cos(p.angle) * 26,
          p.y + Math.sin(p.angle) * 26,
          detail ? 75 : 120,
          '#ffc46b',
          0.6 * strength,
          0.32 * strength,
        );
      }
    }
    sim.currentMap().vents.forEach(([x, y], i) => {
      if (sim.ventState(i) === 'warn') add(x, y, 62, '#ff5a2c', 0.8, 0.5);
      if (sim.ventState(i) === 'burst') add(x, y, 85, '#ffe0c0', 0.8, 0.3);
    });
    // Many turrets share the glow, or a big group firing together would flash the whole screen.
    const share = Math.min(1, 4 / towers.length);
    for (const t of towers) {
      const firing = t.flash > 0,
        tint = t.hostile ? 0.4 : (firing ? 0.28 : 0.12) * share;
      add(t.x, t.y, firing ? 58 + 42 * share : 58, t.hostile ? '#ff4a34' : TURRETS[t.type].light, 0.55, tint);
    }
    for (const b of bots)
      if (b.inside) add(b.x, b.y, b.working ? 60 : 42, '#7ff0e0', 0.55, b.working ? 0.25 : 0.1);
    if (power) for (const spot of POWER.spots) add(spot.x, spot.y, 80, '#ffcf5c', 0.8, 0.25);
    for (const shell of shells) add(shell.tx, shell.ty, 50, shell.hostile ? '#ff4a34' : '#ffd27a', 0.5, 0.2);
    for (const p of pickups) add(p.x, p.y, 28, '#ffcb5c', 0.6, 0.35);
    for (const b of bullets)
      if (b.friendly) add(b.x, b.y, 24, b.color, 0.4, 0.3);
      else add(b.x, b.y, 42, b.color, 0.65, 0.4);
    for (const p of particles) {
      if (p.ring) add(p.x, p.y, detail ? 120 : 210, '#ff9447', p.life / 0.25, (0.6 * p.life) / 0.25);
      if (p.points) for (const [x, y] of p.points.slice(1)) add(x, y, 55, p.color, 0.5, 0.25);
      if (p.beam) {
        add(p.tx, p.ty, 75, p.color, 0.7, 0.4);
        add((p.x + p.tx) / 2, (p.y + p.ty) / 2, 90, p.color, 0.4, 0.2);
      }
    }
    for (const e of enemies) {
      if (e.windup > 0 || e.fuse > 0) add(e.x, e.y, 58, '#ffc46b', 0.8, 0.35);
      else if (e.hit > 0) add(e.x, e.y, 40, '#fff0cc', 0.6, 0.12);
      else if (e.type === 'boss') add(e.x, e.y, 75, '#ff7a4d', 0.5, 0.1);
    }
    return lights;
  }
  // Everything the light reaches from one spot. It stops at walls, so zombies can hide behind them.
  function clipToSight(g, x, y, range, from, to, steps) {
    g.beginPath();
    g.moveTo(x, y);
    for (let i = 0; i <= steps; i++) {
      const a = from + ((to - from) * i) / steps,
        dx = Math.cos(a),
        dy = Math.sin(a),
        reach = Math.min(range, sim.rayToWall(x, y, dx, dy) + 14);
      g.lineTo(x + dx * reach, y + dy * reach);
    }
    g.clip();
  }
  // Rubs out the light behind each body. Two sizes on top of each other give a soft edge.
  function cutShadows(g, x, y, range, casters, self) {
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000000';
    for (const o of casters) {
      if (o.of === self) continue;
      const dx = o.x - x,
        dy = o.y - y,
        d = Math.hypot(dx, dy);
      if (d < o.r + 8 || d > range) continue;
      const ux = dx / d,
        uy = dy / d,
        near = d + o.r * 0.5,
        far = Math.min(range * 1.05, near + 70 + d * 0.9);
      for (const [size, alpha] of [
        [0.95, 0.3],
        [0.6, 0.45],
      ]) {
        const a = o.r * size,
          b = (a * far) / d;
        g.globalAlpha = alpha;
        g.beginPath();
        g.moveTo(x + ux * near - uy * a, y + uy * near + ux * a);
        g.lineTo(x + ux * far - uy * b, y + uy * far + ux * b);
        g.lineTo(x + ux * far + uy * b, y + uy * far - ux * b);
        g.lineTo(x + ux * near + uy * a, y + uy * near - ux * a);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  // Draws one light with its shadows on its own layer, then adds it to sum.
  function castLight(sum, x, y, range, from, to, steps, casters, self, draw) {
    const g = beamLayer.getContext('2d');
    g.clearRect(0, 0, W, H);
    g.save();
    clipToSight(g, x, y, range, from, to, steps);
    draw(g);
    if (detail) cutShadows(g, x, y, range, casters, self);
    g.restore();
    const s = sum.getContext('2d');
    s.globalCompositeOperation = 'lighter';
    s.drawImage(beamLayer, 0, 0, W, H);
  }
  function castBeams(awake, casters) {
    beamSum.getContext('2d').clearRect(0, 0, W, H);
    for (const p of awake)
      castLight(beamSum, p.x, p.y, CONE_RANGE, p.angle - 0.5, p.angle + 0.5, 60, casters, p, (g) => {
        g.translate(p.x, p.y);
        g.rotate(p.angle);
        g.drawImage(coneSprite, 0, -CONE_RANGE / 2);
        g.rotate(-p.angle);
        g.translate(-p.x, -p.y);
      });
  }
  // Gunshots and explosions throw long shadows for a moment. Returns whether there were any.
  function castFlashes(awake, casters) {
    if (!detail) return false;
    const flashes = particles
      .filter((p) => p.ring && p.color === '#ffbe78')
      .slice(-2)
      .map((p) => ({
        x: p.x,
        y: p.y,
        r: 330,
        color: '#ff9447',
        power: clamp(p.life / 0.25, 0, 1),
        self: null,
      }));
    for (const p of awake)
      if (p.flash > 0 && p.weapon < 2)
        flashes.push({
          x: p.x + Math.cos(p.angle) * 22,
          y: p.y + Math.sin(p.angle) * 22,
          r: 210,
          color: '#ffc46b',
          power: p.weapon === 1 ? 0.3 : 0.7,
          self: p,
        });
    if (!flashes.length) return false;
    flashSum.getContext('2d').clearRect(0, 0, W, H);
    for (const f of flashes)
      castLight(flashSum, f.x, f.y, f.r, 0, Math.PI * 2, 90, casters, f.self, (g) => {
        g.globalAlpha = f.power;
        g.drawImage(glowSprite(f.color), f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
        g.globalAlpha = 1;
      });
    return true;
  }
  // Fills lightLayer with the darkness of the room and colorLayer with the color of its lights.
  function lightRoom() {
    if (!lightLayer) buildLightSprites();
    const lights = collectLights(),
      awake = players.filter((p) => !p.down && !p.gone),
      casters = [
        ...enemies.filter((e) => !gone.has(e.id)).map((e) => ({ x: e.x, y: e.y + 4, r: e.r, of: e })),
        ...towers.map((t) => ({ x: t.x, y: t.y, r: 14, of: t })),
        ...awake.map((p) => ({ x: p.x, y: p.y + 4, r: 11, of: p })),
        ...bots.filter((b) => b.inside).map((b) => ({ x: b.x, y: b.y, r: 9, of: b })),
      ],
      g = lightLayer.getContext('2d');
    castBeams(awake, casters);
    const flashed = castFlashes(awake, casters);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, W, H);
    g.fillStyle = sim.currentMap().palette.dark;
    g.fillRect(0, 0, W, H);
    // In a blackout the room goes almost fully black.
    g.globalAlpha = (1 - lampPower()) * 0.6;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out';
    for (const l of lights) {
      g.globalAlpha = clamp(l.power, 0, 1);
      g.drawImage(glowSprite('#ffffff'), l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
    }
    g.globalAlpha = 0.95;
    g.drawImage(beamSum, 0, 0, W, H);
    if (flashed) g.drawImage(flashSum, 0, 0, W, H);
    // Everything is added up on these small layers first. Painting each light straight onto the
    // full-size canvas is what made phones slow.
    const c = colorLayer.getContext('2d');
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.clearRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      c.globalAlpha = clamp(l.tint, 0, 1);
      c.drawImage(glowSprite(l.color), l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
    }
    c.globalAlpha = 0.13;
    c.drawImage(beamSum, 0, 0, W, H);
    c.globalAlpha = 0.4;
    if (flashed) c.drawImage(flashSum, 0, 0, W, H);
    // The dark edges of the room dim both the room and the colored light.
    g.globalCompositeOperation = 'source-over';
    c.globalCompositeOperation = 'destination-out';
    g.globalAlpha = c.globalAlpha = 1;
    g.drawImage(vignette, 0, 0, W, H);
    c.drawImage(vignette, 0, 0, W, H);
    return lights;
  }
  // How brightly the flashlights shine on a spot, from 0 to 1.
  function beamAt(x, y) {
    let light = 0;
    for (const p of players) {
      if (p.down || p.gone) continue;
      const d = Math.hypot(x - p.x, y - p.y),
        off = angleGap(Math.atan2(y - p.y, x - p.x), p.angle);
      if (d > 20 && d < CONE_RANGE && off < 0.4 && sim.pathClear(p, { x, y }))
        light = Math.max(light, (1 - d / CONE_RANGE) * (1 - off / 0.4));
    }
    return light;
  }
  function drawLighting() {
    const lights = lightRoom();
    ctx.drawImage(lightLayer, 0, 0, W, H);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(colorLayer, 0, 0, W, H);
    ctx.restore();
    if (detail) drawReflections(lights);
    effects.drawDust(ctx, beamAt);
  }
  // Lights smear out over wet spots.
  function drawReflections(lights) {
    for (const w of puddles()) {
      const near = lights.filter((l) => l.r > 40 && Math.hypot(l.x - w.x, l.y - w.y) < l.r + w.r);
      if (!near.length) continue;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(w.x, w.y, w.r, w.r * 0.55, 0, 0, 7);
      ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      for (const l of near) {
        const k = 1 - Math.hypot(l.x - w.x, l.y - w.y) / (l.r + w.r),
          x = w.x + clamp((l.x - w.x) * 0.25, -w.r * 0.6, w.r * 0.6) + Math.sin(last / 500 + w.x) * 1.5;
        ctx.globalAlpha = clamp(k * (0.25 + l.tint), 0, 0.6);
        ctx.drawImage(glowSprite(l.color), x - 7, w.y - w.r * 0.8, 14, w.r * 1.6);
      }
      ctx.restore();
    }
  }
  // A jagged line that changes shape every frame.
  function drawLightning({ points, color }) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1],
        [bx, by] = points[i],
        steps = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 16));
      for (let n = 1; n < steps; n++)
        ctx.lineTo(ax + ((bx - ax) * n) / steps + rand(-6, 6), ay + ((by - ay) * n) / steps + rand(-6, 6));
      ctx.lineTo(bx, by);
    }
    for (const [width, stroke] of [
      [7, color + '55'],
      [3, color],
      [1, '#ffffff'],
    ]) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }
  function drawParticle(p) {
    if (p.points) drawLightning(p);
    else if (p.beam) {
      for (const [width, color] of [
        [8, p.color + '55'],
        [3, p.color],
        [1, '#ffffff'],
      ]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.tx, p.ty);
        ctx.stroke();
      }
    } else if (p.ring) {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (p.radius || BLAST.radius) * (1 - (p.life / 0.25) * 0.6), 0, 7);
      ctx.stroke();
    } else rect(p.x, p.y, p.size, p.size, p.color);
  }
  function drawReload() {
    if (!player.down && player.reload > 0 && weapons[weapon].mag) {
      const done = 1 - player.reload / sim.reloadTime(player);
      rect(player.x - 17, player.y - 31, 34, 6, '#0a0e0c');
      rect(player.x - 16, player.y - 30, 32 * clamp(done, 0, 1), 4, '#f5c27e');
    }
  }
  function drawDanger() {
    if (player.down) return;
    const low = player.hp < player.max * 0.3,
      // Longer protection comes from a revive, not from a hit.
      hurt = player.inv > 1 ? 0 : clamp((player.inv - 0.4) * 2, 0, 0.5);
    ctx.globalAlpha = Math.max(hurt, low ? 0.42 + Math.sin(last / 170) * 0.16 : 0);
    if (ctx.globalAlpha > 0) ctx.drawImage(redEdge, 0, 0);
    ctx.globalAlpha = 1;
  }
  function drawStreak() {
    const { streak, streakTimer } = player;
    if (streak < 2) return;
    const tier = sim.streakTier(player),
      color = ['#d4d7c3', '#f2c66e', '#f5a04c', '#ef7440', '#ff4d38'][tier],
      // Phones have the scrap counter and menu button in this corner.
      y = TOUCH ? 155 : 92;
    text(streak + ' KILL STREAK', 915, y, 14, color, 'right');
    if (tier) text('SCRAP +' + tier * 25 + '%  DAMAGE +' + tier * 10 + '%', 915, y + 30, 10, color, 'right');
    rect(795, y + 7, 120, 5, '#0a0e0c');
    const width = 120 * clamp(streakTimer / STREAK_TIME, 0, 1);
    rect(915 - width, y + 7, width, 5, color);
  }
  // Phones zoom in on the player, and back out to show the whole room while building.
  const camera = { x: W / 2, y: VIEW.y + VIEW.h / 2, zoom: 1, left: 0, top: VIEW.y };
  function updateCamera(dt) {
    if (solid) return updateCamera3d(dt);
    if (!TOUCH || !player) return;
    const ease = Math.min(1, dt * 7);
    camera.x += (player.x - camera.x) * ease;
    camera.y += (player.y - camera.y) * ease;
    camera.zoom += ((buildOpen ? 1 : PHONE_ZOOM) - camera.zoom) * ease;
    const w = W / camera.zoom,
      h = VIEW.h / camera.zoom;
    camera.left = clamp(camera.x - w / 2, 0, W - w);
    camera.top = clamp(camera.y - h / 2, VIEW.y, VIEW.y + VIEW.h - h);
  }
  // The 3D camera drifts along with the player, but never far past the walls.
  const ROOM_ZOOM = 1.12;
  function updateCamera3d(dt) {
    const building = TOUCH && buildOpen,
      ease = Math.min(1, dt * 5),
      goal = building ? 0.92 : player ? (TOUCH ? PHONE_ZOOM : ROOM_ZOOM) : 1;
    camera.zoom += (goal - camera.zoom) * ease;
    const width = W / camera.zoom,
      distance = engine.distanceFor(width),
      depth = engine.depthAt(distance),
      middle = arena.y + arena.h / 2,
      spareX = Math.max(0, arena.w / 2 + 40 - width * 0.46),
      spareY = Math.max(0, arena.h / 2 + 45 - depth * 0.43),
      x = clamp(player?.x ?? W / 2, W / 2 - spareX, W / 2 + spareX),
      y = clamp(player?.y ?? middle, middle - spareY, middle + spareY);
    camera.x += (x - camera.x) * ease;
    camera.y += (y - camera.y) * ease;
    const shaken = () => (shake > 0 ? rand(-shake, shake) : 0);
    engine.aim(camera.x + shaken(), camera.y + shaken(), distance);
    // The camera moved, so the cursor now points somewhere else.
    if (!TOUCH) Object.assign(mouse, floorAt(mouse.screenX, mouse.screenY));
  }
  // The spot on the floor below a point of the canvas. Aiming works at chest height instead, or shots
  // would go past what you point at.
  function floorAt(x, y) {
    return engine.pick(x / W, (y - ROOM_VIEW.y) / ROOM_VIEW.h, build || TOUCH ? 0 : 14);
  }
  // Where something in the room shows on the canvas.
  function onScreen(o, height = 0) {
    if (!solid)
      return {
        x: (o.x - camera.left) * camera.zoom,
        y: (o.y - camera.top) * camera.zoom + VIEW.y,
        scale: camera.zoom,
      };
    const { x, y, scale } = engine.project(o.x, height, o.y);
    return { x: x * W, y: ROOM_VIEW.y + y * ROOM_VIEW.h, scale: scale * W };
  }
  // Runs draw(), which uses the coordinates of the room, so that it ends up where o shows in 3D.
  function pinned(o, height, draw) {
    if (!solid) return draw();
    const { x, y, scale } = onScreen(o, height);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.translate(-o.x, -o.y);
    draw();
    ctx.restore();
  }
  // Arrows along the edge point at what the zoomed view leaves out.
  function drawArrows() {
    const point = (o, size, color) => {
      const { x, y } = onScreen(o),
        { y: top, h } = ROOM_VIEW;
      if (x > -10 && x < W + 10 && y > top - 10 && y < top + h + 10) return;
      ctx.save();
      ctx.translate(clamp(x, 16, W - 16), clamp(y, top + 16, top + h - 16));
      ctx.rotate(Math.atan2(o.y - player.y, o.x - player.x));
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(size, 0);
      ctx.lineTo(-size * 0.7, -size * 0.8);
      ctx.lineTo(-size * 0.7, size * 0.8);
      ctx.fill();
      ctx.restore();
    };
    for (const e of enemies) point(e, e.type === 'boss' ? 16 : 9, '#ff5a3c');
    for (const t of towers) if (t.hostile) point(t, 11, '#ff5a3c');
    for (const p of players) if (p !== player && !p.gone) point(p, p.down ? 16 : 10, UNIFORMS[p.id].name);
    if (power) for (const spot of POWER.spots) point(spot, 16, '#ffcf5c');
  }
  let shownArt = null,
    marksAge = 0;
  function drawRoom3d() {
    lightRoom();
    engine.setDark(lightLayer);
    engine.setTint(colorLayer);
    const art = currentArt();
    if (shownArt !== art) engine.setArt((shownArt = art));
    // Copying the marks is slow on phones, so new blood may show a few frames late there.
    if (++marksAge > [12, 6, 2][detail] && effects.takeChange()) {
      marksAge = 0;
      engine.setMarks(effects.marks);
    }
    const here = players.filter((p) => !p.gone),
      standing = enemies.filter((e) => !gone.has(e.id));
    scene({
      map: sim.currentMap(),
      ms: last,
      time: last / 1000,
      dt: frameTime,
      lampPower: lampPower(),
      players,
      here,
      standing,
      corpses,
      pickups,
      towers,
      bots,
      shells,
      clouds,
      bullets,
      particles,
      switches: power,
      effects,
      staggers,
      STAGGER,
      CORPSE_TIME,
      beamAt,
      ventState: sim.ventState,
      plan: player && state === 'playing' ? buildPlan() : null,
    });
    for (const e of standing) pinned(e, 10 * enemyScale(e), () => drawHealthBar(e));
    for (const t of towers) if (!t.hostile || t.hp < t.max) pinned(t, 26, () => drawTurretStatus(t));
    drawSwitches();
    for (const p of here) pinned(p, 14, () => drawPlayerStatus(p));
    if (!player) return;
    pinned(player, 14, drawReload);
    drawBuildHelp();
  }
  function render() {
    ctx.setTransform(sharpness, 0, 0, sharpness, 0, -VIEW.y * sharpness);
    ctx.clearRect(0, 0, W, H);
    pixel = sharpness * camera.zoom;
    if (solid) drawRoom3d();
    else drawRoomFlat();
    if (player) drawScreen();
  }
  function drawRoomFlat() {
    ctx.save();
    if (shake > 0) ctx.translate(rand(-shake, shake), rand(-shake, shake));
    ctx.translate(0, VIEW.y);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.left, -camera.top);
    drawFloor();
    for (const c of corpses) drawCorpse(c);
    for (const p of pickups) {
      rect(p.x - 6, p.y - 6, 12, 12, '#0a0e0c');
      rect(p.x - 5, p.y - 5, 10, 10, '#b67e3e');
      rect(p.x - 3, p.y - 3, 6, 6, '#f2c66e');
      rect(p.x - 1, p.y - 4, 2, 8, '#fff0ab');
    }
    for (const t of towers) drawTurret(t);
    // Lower on screen means closer to the viewer, so draw from top to bottom.
    const here = players.filter((p) => !p.gone),
      standing = enemies.filter((e) => !gone.has(e.id)),
      figures = [...standing, ...bots.filter((b) => b.inside), ...here];
    figures.sort((a, b) => a.y - b.y);
    for (const f of figures) here.includes(f) ? drawPlayer(f) : bots.includes(f) ? drawBot(f) : drawEnemy(f);
    effects.drawDebris(ctx);
    effects.drawSmoke(ctx);
    drawLighting();
    for (const c of clouds) drawCloud(c);
    for (const e of standing) drawEnemyGlow(e);
    for (const e of standing) if (e.potion) drawFlask(e);
    for (const e of standing) drawHealthBar(e);
    for (const t of towers) drawTurretStatus(t);
    for (const b of bots) if (b.inside) drawBotStatus(b);
    for (const shell of shells) drawShell(shell);
    if (sim.currentMap().theme === 'boiler') drawEmbers();
    for (const b of bullets) {
      if (b.friendly) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(Math.atan2(b.vy, b.vx));
        rect(-9, -1, 9, 2, b.color + '88');
        rect(-3, -2, 7, 4, b.color);
        ctx.restore();
      } else {
        rect(b.x - 6, b.y - 6, 12, 12, b.edge);
        rect(b.x - 4, b.y - 4, 8, 8, b.color);
      }
    }
    for (const p of particles) drawParticle(p);
    drawSwitches();
    for (const p of here) drawPlayerStatus(p);
    if (player) drawReload();
    if (player) drawBuildHelp();
    ctx.restore();
  }
  // Everything that stays in place while the room moves.
  function drawScreen() {
    drawDanger();
    if (TOUCH || solid) drawArrows();
    if (!TOUCH) drawBars();
    drawStreak();
    drawTeam();
    if (messageTime > 0) {
      ctx.globalAlpha = Math.min(1, messageTime * 2);
      const width = Math.max(420, message.length * 9 * VIEW.text + 24);
      rect(W / 2 - width / 2, 95, width, 38, '#1c2721');
      text(message, W / 2, 119, 14 * VIEW.text, '#f0cb8b', 'center');
      ctx.globalAlpha = 1;
    }
    if (hint && state === 'playing' && !player.down) drawHint();
    if (state === 'playing' && player.down)
      text('YOU ARE DOWN  ·  A TEAMMATE CAN REVIVE YOU', W / 2, 444, 16, '#ff9a80', 'center');
    if (state === 'perk') drawPerks();
    if (state === 'paused' || menu) drawMenu();
  }
  function drawMenu() {
    rect(0, 0, W, H, '#101712bb');
    text(inRoom ? 'MENU' : 'PAUSED', W / 2, 130, 30, '#f1e9d1', 'center');
    const back = TOUCH ? 'TAP TO GO BACK' : 'PRESS ESC TO GO BACK';
    text(
      (inRoom ? 'THE GAME KEEPS RUNNING  ·  ' : '') + back,
      W / 2,
      158,
      12 * VIEW.text,
      '#b7c0ad',
      'center',
    );
    (TOUCH ? TOUCH_CONTROLS : CONTROLS).forEach(([key, use], i) => {
      text(key, 400, 205 + i * 25 * VIEW.text, 13 * VIEW.text, '#f5c27e', 'right');
      text(use, 425, 205 + i * 25 * VIEW.text, 13 * VIEW.text, '#dddcc4');
    });
  }
  // The bars above and below the room. On phones, updateTouchBar() shows the same things as buttons.
  function drawBars() {
    rect(0, 0, W, 62, '#1b241e');
    rect(0, 60, W, 2, '#59634e');
    text('✚', 22, 28, 18, '#e48b71');
    text('HEALTH', 45, 20, 10, '#9ea897');
    rect(45, 28, 125, 9, '#354136');
    rect(45, 28, 125 * Math.max(0, player.hp / player.max), 9, '#d77b65');
    text(Math.max(0, Math.ceil(player.hp)) + ' / ' + player.max, 178, 37, 11, '#dddcc4');
    let dashReady = 1 - clamp(player.dashCooldown / sim.dashCooldown(player), 0, 1);
    rect(45, 44, 125, 5, '#354136');
    rect(45, 44, 125 * dashReady, 5, dashReady === 1 ? '#8fc9d6' : '#557680');
    text('DASH', 178, 51, 9, dashReady === 1 ? '#8fc9d6' : '#7d8a80');
    text('FLOOR ' + pad(floor), 300, 22, 11, '#e3a65e');
    if (mutations.length) text(mutations.map((m) => m.name).join(' + '), 300, 53, 9, '#ff7a5c');
    text(sim.currentMap().name, 300, 40, 13, '#e8e4d1');
    text(
      phase === 'bossfight'
        ? 'BOSS FIGHT'
        : phase === 'break' || phase === 'boss' || phase === 'setup'
          ? (phase === 'boss' ? 'BOSS IN ' : phase === 'setup' ? 'BUILD TIME ' : 'NEXT WAVE IN ') +
            Math.ceil(phaseTimer)
          : phase === 'transition'
            ? 'NEXT FLOOR IN ' + Math.ceil(phaseTimer)
            : 'WAVE ' + pad(wave) + ' / 03',
      610,
      34,
      12,
      '#d4d7c3',
      'center',
    );
    if (phase !== 'wave' && phase !== 'bossfight')
      text('ENTER TO START NOW', 610, 50, 9, '#e3a65e', 'center');
    if (phase === 'wave' && waveTimer < Infinity) {
      const left = Math.max(0, Math.ceil(waveTimer));
      text(
        (wave < 3 ? 'NEXT WAVE IN ' : 'BOSS IN ') + left,
        610,
        50,
        10,
        left <= 10 ? '#ff6a4c' : '#e3a65e',
        'center',
      );
    }
    text('◆ ' + scrap, 915, 35, 16, '#efc477', 'right');
    text('SCRAP', 915, 19, 9, '#9da694', 'right');
    rect(0, 555, W, 45, '#1b241e');
    rect(0, 555, W, 2, '#59634e');
    text('[ Q ]', 22, 582, 12, '#e9a963');
    text(weapons[weapon].name + ' LV ' + weaponLevels[weapon], 75, 582, 12, '#f0ebd6');
    if (weapons[weapon].mag) {
      const ammo = player.ammo[weapon];
      text(
        player.reload > 0 ? 'RELOADING' : ammo + ' / ' + weapons[weapon].mag,
        178,
        582,
        12,
        player.reload > 0 || ammo <= weapons[weapon].mag / 4 ? '#ff7a5c' : '#f5c27e',
      );
    }
    // Tools appear in the bar once they are unlocked.
    if (sim.unlocked(GUN_UPGRADE)) text('E UPGRADE / ' + sim.upgradeCost(player), 290, 582, 10, '#e9a963');
    for (let type = 1; type < TURRETS.length; type++) {
      if (!sim.unlocked(TURRETS[type])) continue;
      const x = 392 + (type - 1) * 68,
        price = sim.turretPrice(type);
      if (build === type) rect(x - 4, 566, 66, 24, '#39463a');
      text(type + ' ' + TURRETS[type].name, x, 577, 10, build === type ? '#f5c27e' : '#b8c2ac');
      text('◆ ' + price, x + 12, 588, 9, scrap >= price ? '#efc477' : '#7d6a5c');
    }
    if (sim.unlocked(BOT)) drawBotOffer();
    text('KILLS ' + kills, 920, 582, 11, '#96a18e', 'right');
  }
  function drawBotOffer() {
    const botsFull = bots.length >= BOT.max;
    text(BOT_KEY + ' BOT ' + bots.length + '/' + BOT.max, 800, 577, 10, '#b8c2ac');
    text(
      botsFull ? 'MAX' : '◆ ' + sim.botPrice(),
      812,
      588,
      9,
      !botsFull && scrap >= sim.botPrice() ? '#efc477' : '#7d6a5c',
    );
  }
  function drawHint() {
    // Stays clear of the phone buttons along the bottom.
    const y = TOUCH ? 420 : 476;
    const s = (TOUCH && TOUCH_HINTS[hint.id]) || HINTS[hint.id].text,
      width = s.length * 9 * VIEW.text + 36;
    rect(W / 2 - width / 2 - 2, y, width + 4, 38, hint.done ? '#9fe08a' : '#e99951');
    rect(W / 2 - width / 2, y + 2, width, 34, '#141b16');
    text(s, W / 2, y + 24, 14 * VIEW.text, hint.done ? '#9fe08a' : '#f0ebd6', 'center');
  }
  function drawPerks() {
    rect(0, 0, W, H, '#101712cc');
    text('CHOOSE A PERK', W / 2, 165, 30, '#f1e9d1', 'center');
    if (!perkChoices.length) {
      text('WAITING FOR THE OTHERS', W / 2, 300, 16, '#b7c0ad', 'center');
      return;
    }
    const how = TOUCH ? 'TAP A CARD' : 'CLICK A CARD OR PRESS 1, 2 OR 3',
      left = perkTime < Infinity ? '  ·  ' + Math.ceil(perkTime) + ' SECONDS LEFT' : '';
    text(how + left, W / 2, 190, 12 * VIEW.text, '#b7c0ad', 'center');
    const hovered = TOUCH ? -1 : perkAt(mouse.screenX, mouse.screenY);
    perkChoices.forEach((perk, i) => {
      const c = perkCard(i),
        center = c.x + c.w / 2;
      rect(c.x - 2, c.y - 2, c.w + 4, c.h + 4, i === hovered ? '#e99951' : '#596353');
      rect(c.x, c.y, c.w, c.h, i === hovered ? '#2d382e' : '#1f2a22');
      text(String(i + 1), center, c.y + 38, 22, '#e99951', 'center');
      text(perk.name, center, c.y + 75, 17 * VIEW.text, '#f0ebd6', 'center');
      perk.text.forEach((line, n) =>
        text(line, center, c.y + 107 + n * 18, 12 * VIEW.text, '#b8c2ac', 'center'),
      );
      text(
        perk.bonus ? 'BONUS' : 'LEVEL ' + (player.perks[perk.id] + 1) + ' / ' + perk.max,
        center,
        c.y + 168,
        10,
        '#85917e',
        'center',
      );
    });
  }
  function sync() {
    let status;
    ({
      state: status,
      players,
      team: { scrap },
      enemies,
      bullets,
      pickups,
      towers,
      bots,
      shells,
      clouds,
      mutations,
      floor,
      wave,
      kills,
      timer,
      phase,
      phaseTimer,
      waveTimer,
      blackoutIn,
      blackoutTime,
      power,
      perkTime,
    } = sim.state());
    player = players.find((p) => p.id === myId) || null;
    if (!player) return;
    ({ weapon, weaponLevels } = player);
    perkChoices = player.choices.map((id) => perks.find((perk) => perk.id === id));
    // A paused game stays paused, whatever the rules say.
    if (state === 'paused' && status === 'playing') return;
    if (status !== state) enterState(status);
  }
  function enterState(next) {
    // Someone who joins a running game missed the start of this floor.
    if (inRoom && state === 'title') music?.start();
    state = next;
    if (next === 'end') showEnd();
    else overlay.classList.add('hidden');
  }
  // Sends an action to the rules, wherever they run.
  function send(...command) {
    if (net) net.command(...command);
    else sim.command(myId, ...command);
  }
  // On phones the gun finds its own target. Dragging the right thumb picks the direction instead, and
  // only the last bit is corrected.
  const angleGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  function phoneAim() {
    const { dx, dy, fire, angle } = touch,
      reach = weapons[weapon].speed ? AUTO_AIM.range : AUTO_AIM.batRange,
      angleTo = (o) => Math.atan2(o.y - player.y, o.x - player.x),
      targets = [...enemies, ...towers.filter((t) => t.hostile)].filter(
        (o) => !o.dead && dist(o, player) < reach + (o.r || 0) && sim.pathClear(player, o),
      );
    let target = null,
      lowest = fire ? AUTO_AIM.assist : Infinity;
    for (const o of targets) {
      const score = fire ? angleGap(angleTo(o), angle) : dist(o, player);
      if (score < lowest) [target, lowest] = [o, score];
    }
    if (target) return { fire: true, angle: angleTo(target) };
    return { fire, angle: fire ? angle : dx || dy ? Math.atan2(dy, dx) : player.angle };
  }
  function readInput() {
    const typing = menu || state !== 'playing',
      key = (a, b) => (keys[a] || keys[b] ? 1 : 0);
    if (touch) {
      if (typing || !player) return { dx: 0, dy: 0, angle: touch.angle, fire: false };
      return { dx: touch.dx, dy: touch.dy, ...phoneAim() };
    }
    return {
      dx: typing ? 0 : key('d', 'arrowright') - key('a', 'arrowleft'),
      dy: typing ? 0 : key('s', 'arrowdown') - key('w', 'arrowup'),
      angle: player ? Math.atan2(mouse.y - player.y, mouse.x - player.x) : 0,
      fire: mouse.down && !build && !typing,
    };
  }
  function updateSolo(dt) {
    let speed = 1;
    if (state === 'playing' && freezeTime > 0) {
      freezeTime -= dt;
      speed = 0;
    } else if (state === 'playing' && slowTime > 0) {
      slowTime -= dt;
      speed = 0.35;
    }
    if (state !== 'playing' && state !== 'perk') return;
    sim.hold = learningBasics();
    sim.setInput(myId, readInput());
    sim.update(dt * speed);
  }
  function updateCoop(dt) {
    const snapshot = net.sample();
    if (!snapshot) return;
    sim.load(snapshot);
    const me = snapshot.players.find((p) => p.id === myId);
    if (!me) return;
    const input = readInput();
    net.input(input);
    if (snapshot.state !== 'playing' || me.down) {
      ahead = null;
      return;
    }
    // Walk right away instead of waiting for the server, and quietly drift towards its answer.
    const { x, y } = me;
    ahead ??= { x, y, dash: 0, dashCooldown: 0, dashAngle: 0, step: me.step };
    const cooldown = me.dashCooldown;
    Object.assign(me, ahead, { angle: input.angle });
    sim.predict(me, input, dt);
    const off = Math.hypot(x - me.x, y - me.y),
      pull = off > 90 ? 1 : !me.moving ? Math.min(1, dt * 6) : off > 24 ? Math.min(1, dt * 4) : 0;
    me.x += (x - me.x) * pull;
    me.y += (y - me.y) * pull;
    for (const key in ahead) ahead[key] = me[key];
    me.dashCooldown = cooldown;
  }
  function dash() {
    if (net && ahead && !player.held && player.dashCooldown <= 0 && ahead.dash <= 0) {
      const { dx, dy } = readInput();
      ahead.dash = createSim.data.DASH.time;
      ahead.dashAngle = dx || dy ? Math.atan2(dy, dx) : player.angle;
    }
    send('dash');
  }
  function loop(t) {
    const dt = (frameTime = Math.min((t - last) / 1000 || 0, 0.05));
    watchSpeed(t - last);
    last = t;
    shake = Math.max(0, shake - dt * 20);
    if (net) updateCoop(dt);
    else updateSolo(dt);
    if (state !== 'title' || inRoom) sync();
    if (state === 'playing' && player) {
      messageTime -= dt;
      updateHints(dt);
      if (!player.down) updateAmbience(dt);
      updateParticles(dt);
      updateFight(dt);
    }
    updateSound(dt);
    updateCamera(dt);
    render();
    if (TOUCH) updateTouchBar();
    $('menu-leave').hidden = !(menu && inRoom);
    requestAnimationFrame(loop);
  }

  // Starting, joining and ending
  const chosenWeapon = () => Number(document.querySelector('.loadout input:checked')?.value) || 0;
  function clearScreen() {
    particles = [];
    clearFight();
    hint = null;
    hintQueue = [];
    build = 0;
    buildOpen = false;
    shake = freezeTime = slowTime = messageTime = 0;
    menu = false;
    ahead = null;
    mouse.down = false;
    keys = {};
    touch?.reset();
  }
  function goFullscreen() {
    if (!TOUCH) return;
    // Not every phone allows this. The game also works without it.
    document.documentElement
      .requestFullscreen?.()
      .then(() => window.screen.orientation?.lock?.('landscape'))
      .catch(() => {});
  }
  function startSolo() {
    startAudio();
    goFullscreen();
    clearScreen();
    myId = 0;
    sim = createSim({ emit: handleEvent });
    sim.addPlayer({ id: 0, weapon: chosenWeapon() });
    sim.start();
    state = 'title';
    sync();
  }
  function showScreen(name) {
    for (const id of ['title', 'lobby', 'end']) $('screen-' + id).hidden = id !== name;
    const place = {
      title: $('start'),
      lobby: $(inRoom ? 'lobby-start' : 'lobby-actions'),
      end: $('restart'),
    }[name];
    place.before(loadout);
    overlay.classList.remove('hidden');
  }
  function showEnd() {
    music?.stop();
    build = 0;
    menu = false;
    mouse.down = false;
    touch?.reset();
    const record = !inRoom && saveBest();
    $('end-label').textContent = record ? 'NEW RECORD' : 'END OF THE LINE';
    $('end-result').textContent = `You made it to floor ${pad(floor)}, wave ${pad(wave)}.`;
    $('end-kills').textContent = `${kills} hostiles eliminated.`;
    $('end-best').textContent = inRoom ? '' : bestText();
    $('leave').hidden = !inRoom;
    showScreen('end');
  }
  const lobby = { host: false };
  function showRoom(room) {
    inRoom = true;
    myId = room.id;
    lobby.host = room.host === room.id;
    $('lobby-join').hidden = $('lobby-actions').hidden = true;
    $('lobby-room').hidden = false;
    $('lobby-code').textContent = room.code;
    $('lobby-address').textContent = room.address;
    $('lobby-players').replaceChildren(
      ...room.players.map((p) => {
        const row = document.createElement('li');
        row.textContent = p.name + (p.id === room.id ? ' (YOU)' : p.online ? '' : ' (OFFLINE)');
        row.style.color = UNIFORMS[p.id].name;
        return row;
      }),
    );
    const hostName = room.players.find((p) => p.id === room.host)?.name;
    $('lobby-start').hidden = !lobby.host;
    $('lobby-wait').textContent = lobby.host ? '' : `WAITING FOR ${hostName} TO START`;
    $('restart').hidden = !lobby.host;
    $('end-wait').textContent = lobby.host ? '' : `WAITING FOR ${hostName} TO START AGAIN`;
    if (state === 'title') showScreen('lobby');
  }
  function lobbyError(text) {
    $('lobby-error').textContent = text;
    if (state !== 'title') showMessage(text, 3);
  }
  function backToTitle(text = '') {
    net = null;
    inRoom = false;
    player = null;
    players = [];
    sim = createSim();
    state = 'title';
    clearScreen();
    music?.stop();
    $('restart').hidden = false;
    $('end-wait').textContent = '';
    $('lobby-join').hidden = $('lobby-actions').hidden = false;
    $('lobby-room').hidden = true;
    $('lobby-error').textContent = text;
    showScreen(text ? 'lobby' : 'title');
  }
  function connect() {
    if (net) return net;
    const connection = createNet({
      onRoom: showRoom,
      onEvent: (type, ...args) => {
        // Time cannot stop for one player only.
        if (type !== 'freeze' && type !== 'slow') handleEvent(type, ...args);
      },
      onError(text) {
        if (!inRoom) net = null;
        lobbyError(text);
      },
      onStatus: lobbyError,
      onExpired: () => backToTitle('THAT GAME IS OVER'),
    });
    sim = createSim({ coop: true });
    return (net = connection);
  }
  const me = () => ({ name: $('player-name').value, weapon: chosenWeapon() });
  function enterRoom(go) {
    startAudio();
    goFullscreen();
    clearScreen();
    $('lobby-error').textContent = '';
    try {
      localStorage.setItem('dead-shift-name', $('player-name').value);
    } catch {
      // Without storage the name has to be typed again next time.
    }
    go(connect());
  }
  function leaveRoom() {
    net?.leave();
    backToTitle();
  }
  function playAgain() {
    if (!inRoom) startSolo();
    else if (lobby.host) net.start();
  }
  // The rooms open right now, so nobody has to type a code.
  let shownRooms = '';
  function showRooms(list) {
    const text = JSON.stringify(list);
    if (text === shownRooms) return;
    shownRooms = text;
    $('lobby-rooms').replaceChildren(
      ...list.map(({ code, host, players: count, started }) => {
        const button = document.createElement('button');
        button.className = 'quiet';
        button.textContent = `${host}  /  ${code}  /  ${count} OF ${createSim.data.MAX_PLAYERS}${started ? '  /  PLAYING' : ''}`;
        button.onclick = () => {
          // A second tap must not join twice. The next refresh brings the list back if joining failed.
          showRooms([]);
          enterRoom((connection) => connection.join(code, me()));
        };
        return button;
      }),
    );
    if (!list.length) $('lobby-rooms').textContent = 'NONE YET. CREATE ONE, OR WAIT HERE.';
  }
  const choosingRoom = () => !inRoom && !$('screen-lobby').hidden;
  async function refreshRooms() {
    if (!choosingRoom()) return;
    try {
      const list = await (await fetch('/api/rooms')).json();
      if (choosingRoom()) showRooms(list);
    } catch {
      showRooms([]);
    }
  }
  function openLobby() {
    showScreen('lobby');
    refreshRooms();
  }
  setInterval(refreshRooms, 2000);

  $('start').onclick = startSolo;
  $('restart').onclick = playAgain;
  $('leave').onclick = $('lobby-leave').onclick = $('menu-leave').onclick = leaveRoom;
  $('together').onclick = openLobby;
  $('lobby-back').onclick = () => showScreen('title');
  $('lobby-create').onclick = () => enterRoom((connection) => connection.create(me()));
  $('lobby-enter').onclick = () =>
    enterRoom((connection) => connection.join($('room-code').value.trim(), me()));
  $('lobby-start').onclick = () => net.start();
  loadout.addEventListener('change', () => inRoom && net.setWeapon(chosenWeapon()));

  function toRoom(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) * W) / r.width,
      y: ((clientY - r.top) * VIEW.h) / r.height + VIEW.y,
    };
  }
  // The same spot on the floor, wherever the camera is.
  function toFloor(clientX, clientY) {
    const { x, y } = toRoom(clientX, clientY);
    if (solid) return floorAt(x, y);
    return { x: camera.left + x / camera.zoom, y: camera.top + (y - VIEW.y) / camera.zoom };
  }
  function coords(e) {
    const { x, y } = toRoom(e.clientX, e.clientY);
    Object.assign(mouse, { screenX: x, screenY: y }, toFloor(e.clientX, e.clientY));
  }
  canvas.addEventListener('mousemove', (e) => {
    const from = { x: mouse.x, y: mouse.y };
    coords(e);
    if (build && mouse.down && state === 'playing') buildAlong(from, mouse);
  });
  function pickTurret(type) {
    mouse.down = false;
    // The rules answer with when a locked turret becomes available.
    if (!sim.unlocked(TURRETS[type])) send('build', type, 0, 0);
    else build = build === type ? 0 : type;
  }
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    build = 0;
  });
  canvas.addEventListener('mousedown', (e) => {
    coords(e);
    if (e.button === 0 && state === 'perk') {
      send('perk', perkAt(mouse.screenX, mouse.screenY));
      return;
    }
    if (e.button === 0 && state === 'playing') {
      mouse.down = true;
      if (build) send('build', build, mouse.x, mouse.y);
    }
  });
  // Browsers only allow sound after a tap or click, which a reloaded page has not had yet.
  window.addEventListener('pointerup', () => {
    if (audio || !inRoom) return;
    startAudio();
    music?.start();
  });
  // Leaving the page or swiping back ends fullscreen, and only a lifted finger may ask for it again.
  // This runs after the tap that closes the menu, so that tap already counts.
  window.addEventListener('touchend', () => {
    if ((state === 'playing' || state === 'perk') && !menu && !document.fullscreenElement) goFullscreen();
  });
  window.addEventListener('mouseup', () => (mouse.down = false));
  window.addEventListener('blur', () => {
    mouse.down = false;
    keys = {};
    touch?.reset();
    if (state === 'playing' && !inRoom) state = 'paused';
  });
  function toggleMenu() {
    if (inRoom) menu = !menu;
    else if (state === 'playing') state = 'paused';
    else if (state === 'paused') state = 'playing';
  }
  window.addEventListener('keydown', (e) => {
    // Typing a name or room code is not playing.
    if (e.target.matches?.('input:not([type=radio])')) {
      if (e.key === 'Enter') $(e.target.id === 'room-code' ? 'lobby-enter' : 'lobby-create').click();
      return;
    }
    let k = e.key.toLowerCase();
    if (
      state !== 'title' &&
      state !== 'end' &&
      ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)
    )
      e.preventDefault();
    if (e.repeat) return;
    keys[k] = true;
    if (k === 'm') toggleMute();
    if (k === 'v') toggle3d();
    if (k === 'enter') {
      if (state === 'end') {
        e.preventDefault();
        playAgain();
      } else if (state === 'playing') send('skip');
    }
    if (k === ' ' && state === 'playing') dash();
    if (state === 'perk' && k.length === 1 && '123'.includes(k)) {
      send('perk', Number(k) - 1);
      return;
    }
    if (state === 'playing') {
      const actions = { q: ['swap'], r: ['reload'], e: ['upgrade'], [BOT_KEY]: ['hire'] };
      if (actions[k]) send(...actions[k]);
      if (k === 'q') build = 0;
      if (k === 'f') send('improve', mouse.x, mouse.y);
      if (k === 'x') send('sell', mouse.x, mouse.y);
      if (k.length === 1 && k >= '1' && k < String(BOT_KEY)) pickTurret(Number(k));
    }
    if (k === 'escape') {
      if (build) build = 0;
      else toggleMenu();
    }
  });
  window.addEventListener('keyup', (e) => (keys[e.key.toLowerCase()] = false));

  // Phone buttons
  let buildOpen = false,
    lastBuilt = 1;
  // The turret you tapped, or else the closest one you stand next to.
  function chosenTurret() {
    const tapped = turretAtCursor();
    if (tapped) return { turret: tapped, tapped: true };
    const near = towers.filter((t) => !t.hostile && dist(t, player) < 55);
    // Damaged ones come first.
    near.sort((a, b) => (a.hp >= a.max) - (b.hp >= b.max) || dist(a, player) - dist(b, player));
    return near.length ? { turret: near[0], tapped: false } : null;
  }
  function setText(id, value) {
    const element = $(id);
    if (element.textContent !== value) element.textContent = value;
  }
  function updateTouchBar() {
    const playing = Boolean(player) && (state === 'playing' || state === 'paused');
    $('touch-bar').hidden = !playing || state === 'paused' || menu;
    if (!playing) return;
    const waiting = phase !== 'wave' && phase !== 'bossfight',
      left = phase === 'wave' && waveTimer < Infinity ? '  ' + Math.max(0, Math.ceil(waveTimer)) + 's' : '',
      choice = buildOpen ? null : chosenTurret();
    setText('t-health', Math.max(0, Math.ceil(player.hp)) + ' / ' + player.max);
    $('t-health').style.setProperty('--full', clamp(player.hp / player.max, 0, 1) * 100 + '%');
    setText(
      't-floor',
      'FLOOR ' + floor + '  ·  ' + (phase === 'bossfight' ? 'BOSS' : 'WAVE ' + wave + '/3') + left,
    );
    setText('t-scrap', '◆ ' + scrap);
    setText('t-skip', 'START NOW  ' + Math.max(0, Math.ceil(phaseTimer)));
    $('t-skip').hidden = !waiting;
    const { mag, name } = weapons[weapon];
    setText('t-swap', name + (mag ? ' ' + (player.reload > 0 ? '…' : player.ammo[weapon]) : ''));
    setText('t-gun', 'GUN + ◆' + sim.upgradeCost(player));
    $('t-gun').hidden = !sim.unlocked(GUN_UPGRADE);
    $('t-dash').classList.toggle('waiting', player.dashCooldown > 0);
    $('t-build').hidden = !sim.unlocked(TURRETS[1]);
    setText('t-build', buildOpen ? 'DONE' : 'BUILD');
    $('t-tools').hidden = !buildOpen;
    if (buildOpen)
      for (const button of $('t-tools').children) {
        const type = Number(button.dataset.tool),
          tool = type === BOT_KEY ? BOT : TURRETS[type],
          full = type === BOT_KEY && bots.length >= BOT.max,
          price = type === BOT_KEY ? sim.botPrice() : sim.turretPrice(type),
          label = (type === BOT_KEY ? 'BOT' : tool.name) + '\n' + (full ? 'MAX' : '◆' + price);
        button.hidden = !sim.unlocked(tool);
        if (button.textContent !== label) button.textContent = label;
        button.classList.toggle('chosen', build === type);
        button.classList.toggle('poor', full || scrap < price);
      }
    $('t-turret').hidden = !choice;
    if (!choice) return;
    const selected = choice.turret;
    $('t-sell').hidden = !choice.tapped;
    const fix =
      selected.hp < selected.max
        ? 'FIX ◆' + sim.repairCost(selected)
        : selected.level >= TURRET_MAX_LEVEL
          ? 'MAX LEVEL'
          : 'LEVEL UP ◆' + sim.turretUpgradeCost(selected);
    setText('t-fix', fix);
    setText('t-sell', 'SELL ◆' + sim.sellValue(selected));
  }
  function setUpTouch() {
    document.body.classList.add('touch');
    mouse.x = mouse.y = -99;
    let from = null;
    touch = createTouch({
      area: $('touch-area'),
      isBuilding: () => Boolean(build) && state === 'playing',
      onTap(x, y) {
        const { x: cardX, y: cardY } = toRoom(x, y);
        if (state === 'perk') send('perk', perkAt(cardX, cardY));
        else if (state === 'paused' || menu) toggleMenu();
        else {
          // A fingertip is bigger than a turret, so the closest one counts.
          const spot = toFloor(x, y),
            [closest] = towers
              .filter((t) => !t.hostile && dist(t, spot) < 34)
              .sort((a, b) => dist(a, spot) - dist(b, spot));
          Object.assign(mouse, { x: closest?.x ?? -99, y: closest?.y ?? -99 });
        }
      },
      onBuild(x, y, first) {
        const spot = toFloor(x, y);
        if (first) send('build', build, spot.x, spot.y);
        else buildAlong(from, spot);
        from = spot;
        Object.assign(mouse, spot);
      },
    });
    const press = (id, action) =>
      $(id).addEventListener(
        'touchstart',
        (e) => {
          if (e.cancelable) e.preventDefault();
          action(e);
        },
        { passive: false },
      );
    press('t-dash', dash);
    press('t-swap', () => send('swap'));
    press('t-gun', () => send('upgrade'));
    press('t-skip', () => send('skip'));
    press('t-menu', toggleMenu);
    press('t-fix', () => {
      const turret = chosenTurret()?.turret;
      if (turret) send('improve', turret.x, turret.y);
    });
    press('t-sell', () => send('sell', mouse.x, mouse.y));
    press('t-build', () => {
      buildOpen = !buildOpen;
      // Start with the last used turret, so the first tap on the floor already builds.
      build = buildOpen ? lastBuilt : 0;
      mouse.x = mouse.y = -99;
    });
    press('t-tools', (e) => {
      const type = Number(e.target.dataset.tool);
      if (type === BOT_KEY) send('hire');
      else if (type && type !== build) {
        pickTurret(type);
        if (build) lastBuilt = build;
      }
    });
  }
  if (TOUCH) setUpTouch();
  setUp3d();
  fitCanvas();
  window.addEventListener('resize', fitCanvas);

  if (best) $('best').textContent = bestText();
  try {
    $('player-name').value = localStorage.getItem('dead-shift-name') || '';
  } catch {
    // The name field simply starts empty.
  }
  // Co-op only works when the page comes from server.js.
  fetch('/api/info')
    .then((response) => response.json())
    .then(({ coop }) => {
      if (!coop) return;
      $('together').hidden = false;
      const code = new URL(location.href).searchParams.get('room');
      if (connect().resume()) return;
      net = null;
      sim = createSim();
      if (!code) return;
      $('room-code').value = code;
      openLobby();
    })
    .catch(() => {});
  requestAnimationFrame(loop);
})();
