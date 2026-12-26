// The rules of the game, without any drawing, sound or input. The browser runs this for solo play,
// and server.js runs the same code for co-op. Results reach the screen in two ways: the state itself,
// and events for things that only matter for a moment, such as sounds and sparks.
(() => {
  'use strict';
  const W = 960,
    H = 600,
    arena = { x: 24, y: 70, w: 912, h: 478 };
  const weapons = [
    { name: 'PISTOL', rate: 0.37, damage: 16, speed: 560, color: '#f7d58d', mag: 12, reload: 0.95 },
    { name: 'UZI', rate: 0.105, damage: 6, speed: 610, color: '#f6c477', mag: 30, reload: 1.3 },
    { name: 'BAT', rate: 0.48, damage: 42, speed: 0, color: '#e8d2a0', mag: 0, reload: 0 },
  ];
  // Each floor has its own layout. walls and water are [x, y, width, height]; vents are [x, y].
  // Gaps between walls must stay wider than 60 so the boss can fit through.
  const floors = [
    {
      name: 'THE HOLDING CELLS',
      boss: 'THE WARDEN',
      theme: 'cells',
      walls: [
        [216, 70, 24, 124],
        [468, 70, 24, 110],
        [720, 70, 24, 124],
        [216, 424, 24, 124],
        [468, 438, 24, 110],
        [720, 424, 24, 124],
        [288, 296, 96, 28],
        [576, 296, 96, 28],
      ],
      water: [],
      vents: [],
      lamps: [
        [200, 200],
        [480, 410],
        [770, 190],
      ],
      palette: {
        tiles: ['#4b5864', '#46525d', '#424d58'],
        grout: '#2b333b',
        edge: '#586673',
        wall: '#232b33',
        trim: '#5d6f7d',
        light: '#8ea3b3',
        stain: '#1c2a1eaa',
        dark: '#060a14d6',
        lamp: '#a9c8ff',
      },
    },
    {
      name: 'THE DRAINAGE',
      boss: 'THE BLOATER',
      theme: 'drain',
      walls: [
        [176, 160, 48, 48],
        [176, 410, 48, 48],
        [736, 160, 48, 48],
        [736, 410, 48, 48],
        [320, 164, 24, 96],
        [320, 358, 24, 96],
        [616, 164, 24, 96],
        [616, 358, 24, 96],
      ],
      water: [
        [440, 83, 80, 456],
        [29, 284, 902, 54],
      ],
      vents: [],
      lamps: [
        [170, 390],
        [480, 190],
        [800, 400],
      ],
      palette: {
        tiles: ['#465c49', '#415643', '#3c503f'],
        grout: '#26352a',
        edge: '#526b54',
        wall: '#1d2c23',
        trim: '#4d6b55',
        light: '#86ab86',
        stain: '#16261aaa',
        dark: '#040f0ad6',
        lamp: '#a6f08c',
      },
    },
    {
      name: 'THE BOILER ROOM',
      boss: 'THE UNDERTAKER',
      theme: 'boiler',
      walls: [
        [250, 170, 130, 56],
        [580, 170, 130, 56],
        [250, 392, 130, 56],
        [580, 392, 130, 56],
        [110, 270, 56, 80],
        [794, 270, 56, 80],
      ],
      water: [],
      vents: [
        [480, 200],
        [480, 420],
        [315, 310],
        [645, 310],
      ],
      lamps: [
        [191, 95],
        [515, 95],
        [839, 95],
        [480, 430],
      ],
      palette: {
        tiles: ['#614a3e', '#5a4439', '#533e34'],
        grout: '#33241e',
        edge: '#70574a',
        wall: '#2b1c17',
        trim: '#7d5340',
        light: '#b9805c',
        stain: '#1f1a12aa',
        dark: '#120704d2',
        lamp: '#ff9550',
      },
    },
  ];
  const enemyTypes = {
    normal: { hp: 44, speed: 58, damage: 11, r: 14, scrap: 5, color: '#778c66' },
    fast: { hp: 30, speed: 86, damage: 9, r: 11, scrap: 4, color: '#9aa979' },
    sprinter: { hp: 18, speed: 122, damage: 7, r: 10, scrap: 4, color: '#a8735f' },
    spitter: { hp: 36, speed: 52, damage: 9, r: 13, scrap: 7, color: '#7d6b94' },
    exploder: { hp: 38, speed: 76, damage: 24, r: 15, scrap: 6, color: '#b0673f' },
    brute: { hp: 120, speed: 50, damage: 24, r: 18, scrap: 12, color: '#6d7f8c' },
    boss: { hp: 700, speed: 50, damage: 22, r: 28, scrap: 90, color: '#9c745a' },
    grabber: { hp: 70, speed: 64, damage: 6, r: 15, scrap: 12, color: '#3f8f8a' },
    shielder: { hp: 50, speed: 48, damage: 13, r: 15, scrap: 10, color: '#4f5f7a' },
  };
  const perks = [
    { id: 'pierce', name: 'PIERCING ROUNDS', text: ['Your bullets pass', 'through 1 more zombie'], max: 3 },
    { id: 'rate', name: 'QUICK HANDS', text: ['Attack and reload', '15% faster'], max: 3 },
    { id: 'power', name: 'HEAVY HITTER', text: ['+20% damage', 'with every weapon'], max: 3 },
    { id: 'leech', name: 'BLOOD PAY', text: ['Heal 1 health', 'for every 2 kills'], max: 3 },
    { id: 'health', name: 'THICK SKIN', text: ['+25 max health', 'and heal 25 now'], max: 3 },
    { id: 'scrap', name: 'SCAVENGER', text: ['+25% scrap, collected', 'from further away'], max: 3 },
    { id: 'speed', name: 'FAST BOOTS', text: ['Move 10% faster', ''], max: 3 },
    { id: 'dash', name: 'LIGHT FEET', text: ['Dash recharges', '25% faster'], max: 3 },
    { id: 'engineer', name: 'ENGINEER', text: ['+20% turret damage', 'and turret health'], max: 3 },
    // Bonuses never run out. They fill the cards once real perks are maxed.
    {
      id: 'ration',
      name: 'FIELD RATIONS',
      text: ['Heal 60 health', 'right now'],
      max: Infinity,
      bonus: true,
    },
    { id: 'cache', name: 'SCRAP CACHE', text: ['Get 200 scrap', 'right now'], max: Infinity, bonus: true },
    {
      id: 'overhaul',
      name: 'OVERHAUL',
      text: ['Fully repair', 'all your turrets'],
      max: Infinity,
      bonus: true,
    },
  ];
  // Turret types by number key. The first entry is empty so that key 1 is index 1.
  const TURRETS = [
    null,
    {
      name: 'CANNON',
      unlock: 1,
      cost: 50,
      hp: 150,
      range: 220,
      rate: 0.6,
      damage: 20,
      color: '#a78354',
      barrel: '#d3ba83',
      light: '#ffc46b',
    },
    {
      name: 'LASER',
      unlock: 3,
      cost: 85,
      hp: 120,
      range: 260,
      rate: 1.15,
      damage: 32,
      color: '#478d88',
      barrel: '#9ce4d9',
      light: '#6fe8e0',
    },
    {
      name: 'FLAMER',
      unlock: 5,
      cost: 65,
      hp: 260,
      range: 105,
      rate: 0.12,
      damage: 5,
      color: '#9c4a2f',
      barrel: '#f08a3c',
      light: '#ff8a3c',
    },
    {
      name: 'FROST',
      unlock: 6,
      cost: 55,
      hp: 170,
      range: 130,
      rate: 0.9,
      damage: 4,
      color: '#4a6f9c',
      barrel: '#bfe3ff',
      light: '#8cc8ff',
    },
    {
      name: 'MORTAR',
      unlock: 7,
      cost: 115,
      hp: 130,
      range: 380,
      minRange: 80,
      rate: 2.6,
      damage: 50,
      color: '#5f6b4a',
      barrel: '#b8c48a',
      light: '#e0d080',
    },
    {
      name: 'TESLA',
      unlock: 8,
      cost: 130,
      hp: 130,
      range: 170,
      rate: 1.2,
      damage: 26,
      color: '#5a4f8c',
      barrel: '#c9b8ff',
      light: '#b49cff',
    },
  ];
  const TURRET_TILE = 32,
    TURRET_MAX_LEVEL = 5,
    SHELL = { flight: 0.75, radius: 62 },
    // Tesla lightning jumps this many times, one more at levels 2 and 4. Each jump is weaker by falloff.
    CHAIN = { jumps: 3, reach: 95, falloff: 0.8 };
  // Hired bots only come in between rounds, so they never fight for the player.
  // Seconds between waves, and to build on a new floor before its first wave. Players can skip both.
  const BREAK_TIME = 12,
    SETUP_TIME = 25;
  const BOT = { unlock: 4, cost: 90, max: 3, r: 10, speed: 150, healRate: 60, reach: 30, visit: 10 };
  // New tools arrive one round at a time, so there is only ever one new thing to learn.
  // unlock counts the rounds played before the tool becomes available.
  const GUN_UPGRADE = { name: 'GUN UPGRADE', unlock: 2 },
    TOOLS = [
      ...TURRETS.slice(1).map((t, i) => ({ key: String(i + 1), name: t.name, unlock: t.unlock })),
      { key: String(TURRETS.length), name: 'REPAIR BOT', unlock: BOT.unlock },
      { key: 'E', ...GUN_UPGRADE },
    ];
  // From floor 4 on, each floor gets random mutations, and deeper floors get more of them.
  const MUTATIONS = [
    { id: 'frenzy', name: 'FRENZY' },
    { id: 'thick', name: 'THICK HIDE' },
    { id: 'swarm', name: 'SWARM' },
    { id: 'dark', name: 'DEAD LAMPS' },
    { id: 'volatile', name: 'VOLATILE' },
    { id: 'siege', name: 'SIEGE' },
  ];
  const DASH = { speed: 620, time: 0.16, cooldown: 1.6 },
    LUNGE = { range: 150, windup: 0.45, speed: 330, time: 0.35 },
    BLAST = { radius: 78, trigger: 46, fuse: 0.6 };
  const RAGE_COUNT = 5,
    STREAK_TIME = 3,
    STREAK_STEP = 5,
    STREAK_TIERS = 4;
  // Some zombies carry a flask that spills a cloud where they die. unlock counts rounds, as for tools.
  // hurt and heal apply to players on every tick. Only fire also harms zombies.
  const POTIONS = {
      poison: { unlock: 2, color: '#8fe04a', hurt: 5 },
      healing: { unlock: 3, color: '#ff8ac4', heal: 4 },
      frost: { unlock: 5, color: '#7fc8ff', slow: true },
      fire: { unlock: 6, color: '#ff8a2c', hurt: 4, burn: 12 },
    },
    POTION_NAMES = Object.keys(POTIONS),
    POTION_CARRIERS = ['normal', 'fast', 'sprinter'],
    POTION_CHANCE = 0.12,
    CLOUD = { radius: 58, time: 5, tick: 0.5, max: 10 };
  // A shielder's shield stops bullets from the front until it breaks. It turns slowly, so you can get
  // around it. strength is a share of the body's health, arc is half the covered angle.
  const SHIELD = { strength: 1.4, arc: 1.1, turn: 1.5 };
  // Co-op: what every player after the first adds, as a share of the solo numbers.
  // Turrets grow too, or a crew would be better off without them.
  const CREW = { zombies: 0.6, health: 0.4, bossHealth: 0.9, turretHealth: 0.4, turretDamage: 0.4 },
    // Captured turrets hit players with only this share of their damage.
    CAPTURED_DAMAGE = 0.25;
  const VENT = { cycle: 6, warn: 1, burst: 1, radius: 44 };

  const SWING_TIME = 0.16,
    DRAW_TIME = 0.35,
    PERK_LOCK = 0.6,
    PERK_LIMIT = 15,
    MAX_PLAYERS = 4,
    REVIVE = { reach: 42, time: 3 },
    // Co-op only. A grabber pins one player until a teammate hits it.
    GRAB = { time: 7, rest: 3 },
    // Co-op only. Two players must stand on both switches at once to end a blackout early.
    POWER = {
      spots: [
        { x: 62, y: 310 },
        { x: 898, y: 310 },
      ],
      reach: 36,
      time: 1.5,
      blackout: 25,
      reward: 40,
    };
  const rand = (a, b) => a + Math.random() * (b - a),
    clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
    dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
    round = (n) => Math.round(n * 10) / 10,
    pad = (n) => String(n).padStart(2, '0');

  // emit(type, ...args) receives the events. coop turns on the rules for playing together.
  function createSim({ emit = () => {}, coop = false } = {}) {
    let state = 'title',
      players = [],
      // The player being handled right now: the one acting, or the one an enemy is after.
      player = null,
      team = { scrap: 0 },
      enemies = [],
      bullets = [],
      pickups = [],
      towers = [],
      bots = [],
      shells = [],
      clouds = [],
      cloudTick = 0,
      decals = [],
      mutations = [],
      floor = 1,
      wave = 1,
      kills = 0,
      timer = 0,
      clock = 0,
      nextId = 1,
      phase = 'wave',
      phaseTimer = 0,
      spawnQueue = 0,
      spawnTimer = 0,
      waveTimer = 0,
      surgeTimer = 0,
      raged = false,
      blackoutIn = Infinity,
      blackoutTime = 0,
      perkOpenedAt = 0,
      // While the switches are in use: which ones are held, and for how long both have been.
      power = null;

    // Players
    function addPlayer({ id, name = '', weapon = 0 }) {
      const p = { id, name, startWeapon: weapon, gone: false };
      resetPlayer(p);
      players.push(p);
      return p;
    }
    function resetPlayer(p) {
      Object.assign(p, {
        hp: 100,
        max: 100,
        weapon: p.startWeapon,
        weaponLevels: [1, 1, 1],
        ammo: weapons.map((w) => w.mag),
        reload: 0,
        fire: 0,
        inv: 0,
        angle: 0,
        step: 0,
        dash: 0,
        dashCooldown: 0,
        dashAngle: 0,
        flash: 0,
        swing: 0,
        moving: false,
        chill: 0,
        streak: 0,
        streakTimer: 0,
        nearDeathCooldown: 0,
        down: false,
        held: false,
        revive: 0,
        choices: [],
        perks: Object.fromEntries(perks.map((perk) => [perk.id, 0])),
        input: { dx: 0, dy: 0, angle: 0, fire: false },
      });
      placeAtStart(p);
    }
    function placeAtStart(p) {
      const offset = players.length > 1 ? (players.indexOf(p) - (players.length - 1) / 2) * 34 : 0;
      p.x = W / 2 + offset;
      p.y = 310;
      keepInBounds(p, 12);
    }
    function removePlayer(id) {
      players = players.filter((p) => p.id !== id);
      afterRosterChange();
    }
    // A player who lost the connection stays in the game, but nothing can touch them until they return.
    function setGone(id, gone) {
      const p = players.find((other) => other.id === id);
      if (!p) return;
      p.gone = gone;
      p.choices = [];
      p.input = { dx: 0, dy: 0, angle: p.angle, fire: false };
      if (!gone) p.inv = 2;
      afterRosterChange();
    }
    function afterRosterChange() {
      const here = players.filter((p) => !p.gone);
      if (!here.length) return;
      for (const t of towers) resizeTurret(t);
      if (state === 'playing' && here.every((p) => p.down)) end();
      if (state === 'perk') finishPerks();
    }
    const crowd = () => Math.max(1, players.filter((p) => !p.gone).length),
      standing = () => players.filter((p) => !p.gone && !p.down),
      playerDistance = (o) => Math.min(Infinity, ...standing().map((p) => dist(o, p))),
      teamPerk = (id) => Math.max(0, ...players.map((p) => p.perks[id]));
    function nearestPlayer(o) {
      let best = null;
      for (const p of standing()) if (!best || dist(o, p) < dist(o, best)) best = p;
      return best;
    }
    function heal(p, n) {
      p.hp = Math.min(p.max, p.hp + n);
    }
    function healAll(n) {
      for (const p of standing()) heal(p, n);
    }
    // safety: seconds without further damage. Clouds give none, or they would shield you from bites.
    function hurtPlayer(p, n, safety = 0.65) {
      if (state !== 'playing' || p.inv > 0 || p.down || p.gone) return;
      p.hp -= n;
      p.inv = safety;
      emit('shake', 7, p.id);
      particlesAt(p.x, p.y, '#db7259', 10);
      play('hurt', p);
      if (p.hp <= 0) knockDown(p);
      else if (p.hp < p.max * 0.25 && p.nearDeathCooldown <= 0) {
        // A close call gives a moment of safety. Solo play also slows time.
        p.nearDeathCooldown = 15;
        p.inv = 1;
        if (!coop) emit('slow', 0.7);
        play('nearDeath', p);
      }
    }
    function knockDown(p) {
      p.hp = 0;
      p.down = true;
      p.revive = 0;
      p.streak = 0;
      p.dash = 0;
      if (!standing().length) return end();
      announce(p.name + ' IS DOWN  /  STAND CLOSE TO REVIVE', 3);
      play('nearDeath');
    }
    function revive(p, share) {
      p.down = false;
      p.revive = 0;
      p.hp = Math.ceil(p.max * share);
      p.inv = 2;
    }
    function updateRevives(dt) {
      for (const p of players) {
        if (!p.down || p.gone) continue;
        const helped = standing().some((other) => dist(other, p) < REVIVE.reach);
        p.revive = clamp(p.revive + (helped ? dt : -dt), 0, REVIVE.time);
        if (p.revive < REVIVE.time) continue;
        revive(p, 0.4);
        play('perk');
        particlesAt(p.x, p.y, '#9fe08a', 16);
        announce(p.name + ' IS BACK UP', 2);
      }
    }
    function end() {
      state = 'end';
      emit('end');
    }
    function start() {
      enemies = [];
      bullets = [];
      pickups = [];
      towers = [];
      bots = [];
      shells = [];
      clouds = [];
      decals = [];
      mutations = [];
      team = { scrap: 120 };
      floor = 1;
      wave = 1;
      kills = 0;
      timer = 0;
      blackoutTime = 0;
      power = null;
      fields.small = fields.boss = fields.turrets = null;
      for (const p of players) resetPlayer(p);
      state = 'playing';
      emit('floor', 0);
      beginWave();
    }

    // Events. Those with a player only concern that player's screen.
    function play(name, p) {
      emit('sound', name, p?.id);
    }
    function announce(text, time = 2.5, key) {
      emit('message', text, time, key);
    }
    function tell(text, time) {
      emit('message', text, time, undefined, player.id);
    }
    function showHint(id) {
      emit('hint', id);
    }
    function particlesAt(x, y, color, n = 6) {
      emit('burst', round(x), round(y), color, n);
    }

    function addToStreak(p) {
      const before = streakTier(p);
      p.streak++;
      p.streakTimer = STREAK_TIME;
      if (streakTier(p) > before) play('streak', p);
    }
    function updateStreak(p, dt) {
      // Breaks between waves do not cost the player their streak.
      if (!p.streak || (phase !== 'wave' && phase !== 'bossfight')) return;
      p.streakTimer -= dt;
      if (p.streakTimer > 0) return;
      if (streakTier(p) > 0) play('streakLost', p);
      p.streak = 0;
    }

    // Everyone gets their own three cards. The game goes on when all have picked.
    function openPerks() {
      for (const p of players) {
        p.choices = [];
        if (p.gone) continue;
        let available = perks.filter((perk) => !perk.bonus && p.perks[perk.id] < perk.max);
        if (available.length < 3) available = [...available, ...perks.filter((perk) => perk.bonus)];
        while (p.choices.length < 3 && available.length)
          p.choices.push(available.splice(Math.floor(rand(0, available.length)), 1)[0].id);
        p.input.fire = false;
      }
      // The lock stops a player who is still clicking to shoot from picking a card by accident.
      perkOpenedAt = clock;
      state = 'perk';
      emit('perks');
    }
    function choosePerk(p, i) {
      const perk = perks.find((other) => other.id === p.choices[i]);
      if (state !== 'perk' || !perk || clock - perkOpenedAt < PERK_LOCK) return;
      p.perks[perk.id]++;
      p.choices = [];
      if (perk.id === 'health') {
        p.max += 25;
        if (!p.down) heal(p, 25);
      }
      if (perk.id === 'engineer') for (const t of towers) resizeTurret(t);
      if (perk.id === 'ration' && !p.down) heal(p, 60);
      if (perk.id === 'cache') team.scrap += 200;
      if (perk.id === 'overhaul') for (const t of towers) if (!t.hostile) t.hp = t.max;
      play('perk', p);
      emit('message', perk.name, 1.5, undefined, p.id);
      finishPerks();
    }
    function finishPerks() {
      if (players.every((p) => p.gone || !p.choices.length)) state = 'playing';
    }
    function perkTimeLeft() {
      return coop ? Math.max(0, PERK_LIMIT - (clock - perkOpenedAt)) : Infinity;
    }
    function moveInput() {
      return player.input;
    }

    // The three maps repeat forever while the floor number keeps growing.
    function currentMap() {
      return floors[(floor - 1) % floors.length];
    }
    function mutated(id) {
      return mutations.some((m) => m.id === id);
    }
    function maxAlive() {
      return Math.min(65, 42 + waveStrength()) + (crowd() - 1) * 10;
    }
    function unlocked(tool) {
      return waveStrength() >= tool.unlock;
    }
    function beginWave() {
      const n = waveStrength();
      phase = 'wave';
      // Starts small and catches up later, so the first floors leave room to learn.
      spawnQueue = Math.round(
        Math.min(165, 15 + n * 6 + n * n * 0.15) * (mutated('swarm') ? 1.4 : 1) * (1 + (crowd() - 1) * CREW.zombies),
      );
      spawnTimer = 0.8;
      waveTimer = floor === 1 ? Infinity : Math.min(105, 60 + n * 3);
      raged = false;
      surgeTimer = n >= 3 ? rand(8, 11) : Infinity;
      blackoutIn = n >= 4 ? rand(7, 14) : Infinity;
      const tool = TOOLS.find((t) => t.unlock === n);
      if (tool) announce(tool.name, 5, tool.key);
      else announce('FLOOR ' + pad(floor) + '  /  WAVE ' + pad(wave));
      if (n === 0) ['move', 'shoot', 'dash'].forEach((id) => showHint(id));
      if (n === TURRETS[1].unlock) showHint('build');
      if (n === GUN_UPGRADE.unlock) showHint('gun');
      if (n === BOT.unlock) showHint('bot');
    }
    function enterNextFloor() {
      floor++;
      wave = 1;
      bullets = [];
      decals = [];
      for (const p of pickups) team.scrap += p.value;
      pickups = [];
      shells = [];
      clouds = [];
      blackoutTime = 0;
      power = null;
      const pool = [...MUTATIONS],
        count = Math.min(3, Math.floor((floor - 1) / 3));
      mutations = Array.from({ length: count }, () => pool.splice(Math.floor(rand(0, pool.length)), 1)[0]);
      // Everyone starts the new floor together, and fallen teammates are back on their feet.
      for (const p of players) {
        if (p.down) revive(p, 0.5);
        placeAtStart(p);
      }
      const kept = moveTurrets();
      fields.small = fields.boss = fields.turrets = null;
      for (const b of bots) b.inside = false;
      emit('floor', (floor - 1) % floors.length);
      phase = 'setup';
      phaseTimer = SETUP_TIME;
      announce('FLOOR ' + pad(floor) + (kept ? '  /  TURRETS REPAIRED, FULL PRICE IF SOLD NOW' : '  /  BUILD TIME'), 4);
    }
    // Your turrets come along to the next floor with their levels, fully repaired.
    // Those that would stand in a wall of the new layout move to the closest free tile.
    function moveTurrets() {
      const mine = towers.filter((t) => !t.hostile),
        displaced = [];
      towers = [];
      for (const t of mine) {
        t.hp = t.max;
        if (turretFits(t)) towers.push(t);
        else displaced.push(t);
      }
      for (const t of displaced) {
        let best = null;
        for (let x = arena.x; x < arena.x + arena.w; x += TURRET_TILE)
          for (let y = arena.y; y < arena.y + arena.h; y += TURRET_TILE) {
            const tile = turretTile(x, y);
            if (turretFits(tile) && (!best || dist(t, tile) < dist(t, best))) best = tile;
          }
        if (best) towers.push(Object.assign(t, best));
        else team.scrap += t.spent;
      }
      return towers.length;
    }
    function updateWave(dt) {
      if (api.hold) return;
      if (phase === 'wave') {
        waveTimer -= dt;
        spawnTimer -= dt;
        surgeTimer -= dt;
        if (spawnQueue > 0 && spawnTimer <= 0 && enemies.length < maxAlive()) {
          spawnPack(Math.floor(rand(3, 5.5) + waveStrength() / 5));
          spawnTimer = Math.max(0.8, rand(2.3, 3.2) - waveStrength() * 0.16);
        }
        if (spawnQueue > 0 && surgeTimer <= 0) {
          surgeTimer = rand(11, 14);
          announce('THEY ARE COMING FROM EVERYWHERE', 2);
          play('siren');
          emit('shake', 5);
          for (let i = 0; i < 3; i++) spawnPack(Math.min(8, 2 + floor));
        }
        if (spawnQueue === 0 && enemies.length === 0) {
          if (wave < 3) {
            phase = 'break';
            phaseTimer = BREAK_TIME;
            healAll(15);
            play('clear');
            announce('WAVE CLEAR  /  +15 HEALTH', 3);
            openPerks();
          } else startBoss();
        } else if (spawnQueue === 0 && waveTimer <= 0) {
          if (wave < 3) {
            phase = 'break';
            phaseTimer = 0;
            announce('TOO SLOW  /  THEY KEEP COMING', 3);
            openPerks();
          } else startBoss();
        } else if (spawnQueue === 0) enrageLast();
      } else if (phase === 'break') {
        phaseTimer -= dt;
        if (phaseTimer <= 0) {
          wave++;
          beginWave();
        }
      } else if (phase === 'setup') {
        phaseTimer -= dt;
        if (phaseTimer <= 0) beginWave();
      } else if (phase === 'boss') {
        phaseTimer -= dt;
        if (phaseTimer <= 0) {
          spawnEnemy('boss', pickSpawnSide(), rand(0.3, 0.7));
          play('boss');
          phase = 'bossfight';
          spawnTimer = 7;
        }
      } else if (phase === 'bossfight') {
        const bossAlive = enemies.some((e) => e.type === 'boss');
        spawnTimer -= dt;
        if (bossAlive && spawnTimer <= 0) {
          spawnTimer = 8;
          if (enemies.length < 14 + waveStrength()) {
            spawnQueue = 3 + Math.floor(floor / 2);
            spawnPack(spawnQueue);
          }
        }
        if (!bossAlive && enemies.length) enrageLast();
        if (enemies.length) return;
        phase = 'transition';
        phaseTimer = 3;
        healAll(40);
        team.scrap += 50;
        play('clear');
        announce('FLOOR CLEAR  /  +40 HEALTH +50 SCRAP', 4);
        openPerks();
      } else if (phase === 'transition') {
        phaseTimer -= dt;
        if (phaseTimer <= 0) enterNextFloor();
      }
    }
    function startBoss() {
      phase = 'boss';
      phaseTimer = bots.length && !enemies.length ? BOT.visit : 3;
      raged = false;
      announce('WARNING  /  ' + currentMap().boss, 3);
      play('siren');
    }
    // The last few go berserk, so the end of a wave is a sprint instead of a cleanup.
    function enrageLast() {
      if (enemies.length > RAGE_COUNT) return;
      for (const e of enemies) if (e.type !== 'boss') e.rage = true;
      if (raged) return;
      raged = true;
      play('rage');
      announce('THE LAST ONES ARE ENRAGED', 1.8);
    }
    function updateBlackout(dt) {
      if (blackoutTime > 0) {
        blackoutTime -= dt;
        if (power) updatePower(dt);
        if (blackoutTime <= 0) {
          power = null;
          play('powerUp');
        }
        return;
      }
      if (phase !== 'wave') return;
      blackoutIn -= dt;
      if (blackoutIn <= 0) {
        blackoutIn = Infinity;
        blackoutTime = 8;
        play('powerDown');
        if (coop && standing().length > 1) {
          blackoutTime = POWER.blackout;
          power = { held: [false, false], progress: 0 };
          announce('BLACKOUT  /  HOLD BOTH SWITCHES', 4);
          showHint('power');
        } else announce('BLACKOUT', 2);
      }
    }
    function streakTier(p) {
      return Math.min(STREAK_TIERS, Math.floor(p.streak / STREAK_STEP));
    }
    // Map geometry
    function touchesBox([bx, by, bw, bh], x, y, r) {
      return Math.hypot(x - clamp(x, bx, bx + bw), y - clamp(y, by, by + bh)) < r;
    }
    function hitsWall(x, y, r) {
      return currentMap().walls.some((box) => touchesBox(box, x, y, r));
    }
    function inWater(o) {
      return currentMap().water.some((box) => touchesBox(box, o.x, o.y, 1));
    }
    function keepInRoom(o) {
      o.x = clamp(o.x, arena.x + 12, arena.x + arena.w - 12);
      o.y = clamp(o.y, arena.y + 12, arena.y + arena.h - 12);
    }
    // Moves a circle out of any wall it overlaps, and keeps it inside the room.
    function keepInBounds(o, r) {
      // Room first: a circle shoved past the edge could otherwise be pulled back into a wall.
      keepInRoom(o);
      for (const [bx, by, bw, bh] of currentMap().walls) {
        const nx = clamp(o.x, bx, bx + bw),
          ny = clamp(o.y, by, by + bh),
          d = Math.hypot(o.x - nx, o.y - ny);
        if (d >= r) continue;
        if (d > 0) {
          o.x = nx + ((o.x - nx) / d) * r;
          o.y = ny + ((o.y - ny) / d) * r;
          continue;
        }
        // Some walls touch the edge of the room, so only leave through sides that are inside it.
        const inside = (gap, room) => (room > r + 12 ? gap : Infinity),
          left = inside(o.x - bx, bx - arena.x),
          right = inside(bx + bw - o.x, arena.x + arena.w - bx - bw),
          top = inside(o.y - by, by - arena.y),
          bottom = inside(by + bh - o.y, arena.y + arena.h - by - bh),
          nearest = Math.min(left, right, top, bottom);
        if (nearest === left) o.x = bx - r;
        else if (nearest === right) o.x = bx + bw + r;
        else if (nearest === top) o.y = by - r;
        else o.y = by + bh + r;
      }
      keepInRoom(o);
    }
    // Distance along a direction to the first wall, or Infinity.
    function rayToWall(x, y, dx, dy, pad = 0) {
      let first = Infinity;
      for (const [bx, by, bw, bh] of currentMap().walls) {
        let near = 0,
          far = Infinity;
        for (const [origin, direction, low, high] of [
          [x, dx, bx - pad, bx + bw + pad],
          [y, dy, by - pad, by + bh + pad],
        ]) {
          if (Math.abs(direction) < 1e-9) {
            if (origin < low || origin > high) far = -1;
            continue;
          }
          const a = (low - origin) / direction,
            b = (high - origin) / direction;
          near = Math.max(near, Math.min(a, b));
          far = Math.min(far, Math.max(a, b));
        }
        if (near <= far) first = Math.min(first, near);
      }
      return first;
    }
    function pathClear(a, b, pad = 0) {
      const d = dist(a, b);
      return d < 1 || rayToWall(a.x, a.y, (b.x - a.x) / d, (b.y - a.y) / d, pad) >= d;
    }
    // Pathfinding: a grid holding every cell's walking distance to the player. Zombies step downhill.
    const CELL = 24,
      COLS = 38,
      ROWS = 19,
      fields = { small: null, boss: null, turrets: null, timer: 0 };
    const cellCenter = (c, r) => ({ x: arena.x + CELL * (c + 0.5), y: arena.y + CELL * (r + 0.5) });
    function cellOf(o) {
      return {
        c: clamp(Math.floor((o.x - arena.x) / CELL), 0, COLS - 1),
        r: clamp(Math.floor((o.y - arena.y) / CELL), 0, ROWS - 1),
      };
    }
    // Walls never move, so each map is checked only once for every body size.
    const openCells = new Map();
    function findOpenCells(radius) {
      const key = currentMap().theme + radius;
      let open = openCells.get(key);
      if (open) return open;
      open = [];
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          const p = cellCenter(c, r);
          open.push(!hitsWall(p.x, p.y, radius));
        }
      openCells.set(key, open);
      return open;
    }
    function buildField(radius, goals) {
      const cost = new Float32Array(COLS * ROWS).fill(Infinity),
        open = findOpenCells(radius),
        queue = [];
      for (const goal of goals) {
        const { c, r } = cellOf(goal);
        for (let y = Math.max(0, r - 1); y <= Math.min(ROWS - 1, r + 1); y++)
          for (let x = Math.max(0, c - 1); x <= Math.min(COLS - 1, c + 1); x++) {
            const p = cellCenter(x, y),
              start = dist(p, goal) / CELL;
            if (!open[y * COLS + x] || start >= cost[y * COLS + x] || !pathClear(p, goal)) continue;
            cost[y * COLS + x] = start;
            queue.push([x, y]);
          }
      }
      for (let head = 0; head < queue.length; head++) {
        const [x, y] = queue[head];
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx,
              ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || !open[ny * COLS + nx]) continue;
            // No squeezing diagonally past a corner.
            if (dx && dy && (!open[y * COLS + nx] || !open[ny * COLS + x])) continue;
            const next = cost[y * COLS + x] + (dx && dy ? 1.42 : 1);
            if (next < cost[ny * COLS + nx] - 0.01) {
              cost[ny * COLS + nx] = next;
              queue.push([nx, ny]);
            }
          }
      }
      return cost;
    }
    function updateFields(dt) {
      fields.timer -= dt;
      if (fields.timer > 0 && fields.small) return;
      fields.timer = 0.2;
      fields.small = buildField(13, standing());
      fields.boss = enemies.some((e) => e.type === 'boss') ? buildField(24, standing()) : null;
      const mine = towers.filter((t) => !t.hostile);
      fields.turrets = mine.length && enemies.some((e) => e.type === 'brute') ? buildField(17, mine) : null;
    }
    function wallRadius(e) {
      return e.type === 'boss' ? 24 : e.r - 1;
    }
    function pathAngle(
      e,
      goal = player,
      field = goal !== player ? fields.turrets : e.type === 'boss' ? fields.boss : fields.small,
    ) {
      const direct = Math.atan2(goal.y - e.y, goal.x - e.x);
      if (pathClear(e, goal, wallRadius(e) - 1)) return direct;
      if (!field) return direct;
      const toWay = () => Math.atan2(e.way.y - e.y, e.way.x - e.x);
      // Finish the step it started. Choosing again every frame made zombies dither between two equal routes.
      if (e.way?.goal === goal && clock < e.way.until && dist(e, e.way) > 4 && pathClear(e, e.way))
        return toWay();
      const { c, r } = cellOf(e);
      let best = Infinity,
        target = null;
      for (let y = Math.max(0, r - 1); y <= Math.min(ROWS - 1, r + 1); y++)
        for (let x = Math.max(0, c - 1); x <= Math.min(COLS - 1, c + 1); x++) {
          if (x === c && y === r) continue;
          const p = cellCenter(x, y),
            total = field[y * COLS + x] + dist(e, p) / CELL;
          if (total < best && pathClear(e, p)) {
            best = total;
            target = p;
          }
        }
      if (!target) return direct;
      e.way = { ...target, goal, until: clock + 1 };
      return toWay();
    }
    function ventState(i) {
      const t = (timer + i * 1.5) % VENT.cycle;
      if (t > VENT.cycle - VENT.burst) return 'burst';
      return t > VENT.cycle - VENT.burst - VENT.warn ? 'warn' : 'idle';
    }
    function updateVents(dt) {
      currentMap().vents.forEach(([x, y], i) => {
        if (ventState(i) !== 'burst') return;
        const vent = { x, y };
        play('steam');
        if (Math.random() < dt * 60)
          emit('particle', {
            x: x + rand(-14, 14),
            y: y + rand(-10, 10),
            vx: rand(-60, 60),
            vy: rand(-150, -40),
            life: rand(0.3, 0.7),
            color: '#e8ddd0',
            size: rand(4, 9),
          });
        for (const p of standing()) if (dist(vent, p) < VENT.radius) hurtPlayer(p, 10);
        for (const e of enemies)
          if (!e.dead && e.scald <= 0 && dist(vent, e) < VENT.radius + e.r / 2) {
            e.scald = 0.3;
            damage(e, 14, rand(0, 6));
          }
      });
    }
    function skipBreak() {
      if (phase !== 'wave' && phase !== 'bossfight') phaseTimer = 0;
    }
    function startReload() {
      const w = weapons[player.weapon];
      if (!w.mag || player.reload > 0 || player.ammo[player.weapon] === w.mag) return;
      player.reload = reloadTime();
      play('reload', player);
    }
    function reloadTime(p = player) {
      return weapons[p.weapon].reload * Math.pow(0.85, p.perks.rate);
    }
    function updateReload(dt) {
      if (player.reload <= 0) return;
      player.reload -= dt;
      if (player.reload <= 0) {
        player.ammo[player.weapon] = weapons[player.weapon].mag;
        play('loaded', player);
      }
    }
    function dash() {
      if (player.dashCooldown > 0 || player.held) return;
      const { dx, dy } = moveInput();
      player.dashAngle = dx || dy ? Math.atan2(dy, dx) : player.angle;
      player.dash = DASH.time;
      player.dashCooldown = dashCooldown();
      player.inv = Math.max(player.inv, DASH.time + 0.1);
      particlesAt(player.x, player.y, '#9ec4cf', 8);
      play('dash');
    }
    function dashCooldown(p = player) {
      return DASH.cooldown * Math.pow(0.75, p.perks.dash);
    }
    function movePlayer(dt) {
      if (player.held) {
        player.dash = 0;
        player.moving = false;
        return;
      }
      player.dash -= dt;
      player.dashCooldown -= dt;
      const { dx, dy } = moveInput(),
        len = Math.hypot(dx, dy) || 1,
        speed =
          145 * (1 + player.perks.speed * 0.1) * (inWater(player) ? 0.65 : 1) * (player.chill > 0 ? 0.6 : 1);
      let vx = (dx / len) * speed,
        vy = (dy / len) * speed;
      if (player.dash > 0) {
        vx = Math.cos(player.dashAngle) * DASH.speed;
        vy = Math.sin(player.dashAngle) * DASH.speed;
      }
      // Small steps keep a fast dash from passing through a wall.
      const steps = Math.ceil((Math.hypot(vx, vy) * dt) / 8);
      for (let i = 0; i < steps; i++) {
        player.x += (vx * dt) / steps;
        player.y += (vy * dt) / steps;
        keepInBounds(player, 12);
      }
      player.moving = Boolean(dx || dy);
      if (player.moving) player.step += dt * 11;
    }
    function waveStrength() {
      return (floor - 1) * 3 + wave - 1;
    }
    function enemyStats(type) {
      let n = waveStrength(),
        boss = type === 'boss',
        base = enemyTypes[type];
      // Health grows faster and faster, so no build stays strong enough forever.
      const speedLimit = Math.min(138, base.speed * 1.7),
        speed = Math.min(speedLimit, base.speed + n * (boss ? 1.5 : 2.6));
      return {
        hp: Math.round(
          base.hp *
            (1 + n * (boss ? 0.18 : 0.1) + n * n * (boss ? 0.012 : 0.006)) *
            (mutated('thick') ? 1.35 : 1) *
            (1 + (crowd() - 1) * (boss ? CREW.bossHealth : CREW.health)),
        ),
        speed: Math.min(142, speed * (mutated('frenzy') ? 1.2 : 1)),
        // Early hits are softer, and reach full strength on floor 3.
        damage: Math.round(base.damage * Math.min(4, 1 + n * 0.09) * Math.min(1, 0.7 + n * 0.06)),
      };
    }
    function makeEnemy(type, x, y) {
      const stats = enemyStats(type),
        shield = type === 'shielder' ? Math.round(stats.hp * SHIELD.strength) : 0;
      return {
        id: nextId++,
        x,
        y,
        type,
        hp: stats.hp,
        max: stats.hp,
        speed: stats.speed,
        damage: stats.damage,
        r: enemyTypes[type].r,
        hit: 0,
        attack: 0,
        spawn: 0,
        special: rand(1, 2.5),
        windup: 0,
        lunge: 0,
        lungeAngle: 0,
        fuse: 0,
        rage: false,
        scald: 0,
        chill: 0,
        potion: pickPotion(type),
        shield,
        shieldMax: shield,
        face: null,
        step: rand(0, 6),
      };
    }
    function pickPotion(type) {
      if (!POTION_CARRIERS.includes(type) || Math.random() >= POTION_CHANCE) return null;
      const known = POTION_NAMES.filter((name) => unlocked(POTIONS[name]));
      return known.length ? known[Math.floor(rand(0, known.length))] : null;
    }
    function spillPotion(e) {
      clouds.push({ x: e.x, y: e.y, potion: e.potion, time: CLOUD.time });
      if (clouds.length > CLOUD.max) clouds.shift();
      play('steam');
      particlesAt(e.x, e.y, POTIONS[e.potion].color, 14);
    }
    function updateClouds(dt) {
      for (const c of clouds) c.time -= dt;
      clouds = clouds.filter((c) => c.time > 0);
      cloudTick -= dt;
      const tick = cloudTick <= 0;
      if (tick) cloudTick = CLOUD.tick;
      // Two clouds of the same kind on one spot count once. Walls keep the gas out.
      const touching = (o) =>
        new Set(
          clouds.filter((c) => dist(c, o) < CLOUD.radius && pathClear(c, o)).map((c) => POTIONS[c.potion]),
        );
      for (const p of standing())
        for (const { hurt, heal: healing, slow } of touching(p)) {
          if (slow) p.chill = Math.max(p.chill, 0.2);
          if (tick && healing) heal(p, healing);
          if (tick && hurt) hurtPlayer(p, hurt, 0);
          if (state !== 'playing') return;
        }
      for (const e of enemies) {
        if (e.dead) continue;
        for (const { burn, slow } of touching(e)) {
          if (slow) e.chill = Math.max(e.chill, 0.2);
          if (tick && burn) damage(e, burn + waveStrength() * 2, 0, { push: 0 });
          if (state !== 'playing') return;
        }
      }
    }
    // New threats join one wave at a time, so each is met on its own first.
    function pickEnemyType() {
      const n = waveStrength(),
        odds = {
          // The more turrets you own, the more turret breakers show up.
          brute: n >= 3 ? Math.min(0.25, 0.05 + towers.length * 0.012) + (mutated('siege') ? 0.12 : 0) : 0,
          exploder: (n >= 4 ? 0.12 : 0) + (mutated('volatile') ? 0.15 : 0),
          grabber: coop && n >= 4 && crowd() > 1 ? 0.07 : 0,
          spitter: n >= 5 ? 0.11 : 0,
          shielder: n >= 6 ? 0.1 : 0,
          sprinter: n >= 2 ? Math.min(0.28, 0.12 + n * 0.015) : 0,
          fast: n >= 1 ? Math.min(0.3, 0.2 + floor * 0.04) : 0,
        };
      let roll = Math.random();
      for (const type in odds) {
        roll -= odds[type];
        if (roll < 0) return type;
      }
      return 'normal';
    }
    // Sides: 0 left, 1 right, 2 top, 3 bottom. along runs from 0 to 1.
    function sidePoint(side, along) {
      const x = arena.x + 16 + along * (arena.w - 32),
        y = arena.y + 16 + along * (arena.h - 32);
      if (side === 0) return { x: arena.x + 14, y };
      if (side === 1) return { x: arena.x + arena.w - 14, y };
      return side === 2 ? { x, y: arena.y + 14 } : { x, y: arena.y + arena.h - 14 };
    }
    function pickSpawnSide() {
      const sides = [0, 1, 2, 3].filter((side) => playerDistance(sidePoint(side, 0.5)) > 230);
      // A spread-out team can be near every side at once.
      return sides.length ? sides[Math.floor(rand(0, sides.length))] : Math.floor(rand(0, 4));
    }
    function spawnPack(size) {
      const side = pickSpawnSide(),
        along = rand(0.1, 0.9);
      for (let i = 0; i < size && spawnQueue > 0; i++) {
        spawnEnemy(pickEnemyType(), side, clamp(along + rand(-0.09, 0.09), 0, 1));
        spawnQueue--;
      }
    }
    function spawnEnemy(type, side, along) {
      let spot = sidePoint(side, along);
      // Slide along the wall until the spot is free and not on top of the player.
      for (
        let i = 0;
        i < 20 && (hitsWall(spot.x, spot.y, enemyTypes[type].r) || playerDistance(spot) < 170);
        i++
      )
        spot = sidePoint(side, Math.random());
      const e = makeEnemy(type, spot.x, spot.y);
      enemies.push(e);
      showHint(type);
      if (e.potion) showHint(e.potion);
    }
    function upgradeCost(p = player) {
      const n = p.weaponLevels[p.weapon] - 1;
      return 45 + n * 25 + n * n * 5;
    }
    function lockedTool(tool) {
      if (unlocked(tool)) return false;
      const map = Math.floor(tool.unlock / 3) + 1;
      tell('UNLOCKS ON FLOOR ' + pad(map) + '  /  WAVE ' + pad((tool.unlock % 3) + 1), 1.5);
      return true;
    }
    function upgradeWeapon() {
      if (lockedTool(GUN_UPGRADE)) return;
      const cost = upgradeCost();
      if (team.scrap < cost) {
        tell('NOT ENOUGH SCRAP', 1.5);
        return;
      }
      team.scrap -= cost;
      player.weaponLevels[player.weapon]++;
      play('perk', player);
      tell(weapons[player.weapon].name + ' UPGRADED TO LV ' + player.weaponLevels[player.weapon], 1.7);
    }
    function fire() {
      const weapon = player.weapon;
      let w = weapons[weapon],
        shotDamage = Math.round(
          w.damage *
            (1 + (player.weaponLevels[weapon] - 1) * 0.25) *
            (1 + player.perks.power * 0.2) *
            (1 + streakTier(player) * 0.1),
        );
      if (w.mag && player.reload > 0) return;
      if (w.mag && player.ammo[weapon] <= 0) {
        play('empty', player);
        startReload();
        return;
      }
      player.fire = w.rate * Math.pow(0.85, player.perks.rate);
      play(w.name.toLowerCase());
      let a = player.angle;
      if (weapon === 2) {
        player.swing = SWING_TIME;
        let hit = false;
        for (const e of enemies) {
          let d = dist(player, e),
            ang = Math.atan2(e.y - player.y, e.x - player.x),
            diff = Math.atan2(Math.sin(ang - a), Math.cos(ang - a));
          if (d < 68 + e.r && Math.abs(diff) < 0.85 && pathClear(player, e)) {
            damage(e, shotDamage, a, { by: player });
            hit = true;
          }
        }
        for (const t of towers) {
          const off = Math.atan2(t.y - player.y, t.x - player.x) - a;
          if (t.hostile && dist(player, t) < 84 && Math.cos(off) > 0.65 && pathClear(player, t)) {
            hurtTurret(t, shotDamage);
            hit = true;
          }
        }
        particlesAt(player.x + Math.cos(a) * 39, player.y + Math.sin(a) * 39, '#e7d0a1', hit ? 8 : 3);
        return;
      }
      player.flash = 0.06;
      a += rand(weapon === 1 ? -0.1 : -0.025, weapon === 1 ? 0.1 : 0.025);
      bullets.push({
        id: nextId++,
        owner: player,
        // From the body, not the muzzle, or a zombie on top of the player could never be hit.
        x: player.x,
        y: player.y,
        vx: Math.cos(a) * w.speed,
        vy: Math.sin(a) * w.speed,
        damage: shotDamage,
        life: 1.2,
        color: w.color,
        friendly: true,
        pierce: player.perks.pierce,
        struck: [],
      });
      particlesAt(player.x + Math.cos(a) * 20, player.y + Math.sin(a) * 20, '#ffc374', 4);
      emit('shake', 1.5, player.id);
      if (--player.ammo[weapon] === 0) startReload();
    }
    // byTurret kills pay less and do not feed the streak, so hiding behind turrets is never the best plan.
    function damage(e, n, a, { byTurret = false, push = 4, by = null } = {}) {
      if (e.dead) return;
      // Bosses barely flinch, otherwise rapid fire pins them in place.
      const knockback = e.type === 'boss' ? Math.min(push, 0.5) : push;
      if (e.hold && by && by !== e.hold) {
        announce(by.name + ' FREED ' + e.hold.name, 2);
        play('perk');
        letGo(e);
      }
      e.hp -= n;
      e.hit = 0.12;
      e.x += Math.cos(a) * knockback;
      e.y += Math.sin(a) * knockback;
      const spot = [round(e.x), round(e.y), Math.round(a * 100) / 100];
      if (e.hp > 0) {
        emit('blood', e.id, ...spot, push);
        play('hit');
        return;
      }
      e.dead = true;
      kills++;
      showHint('scrap');
      if (by) addToStreak(by);
      if (kills % 2 === 0) for (const p of standing()) heal(p, p.perks.leech);
      play('kill');
      pickups.push({
        x: e.x,
        y: e.y,
        value: Math.round(
          enemyTypes[e.type].scrap *
            (1 + teamPerk('scrap') * 0.25) *
            (byTurret ? 0.7 : by ? 1 + streakTier(by) * 0.25 : 1),
        ),
        life: 20,
      });
      const decal = { x: e.x, y: e.y, r: rand(8, 18) };
      decals.push(decal);
      if (decals.length > 45) decals.shift();
      emit('kill', e.id, ...spot, e.type);
      emit('shake', e.type === 'boss' ? 12 : 2);
      if (e.type === 'boss') emit('freeze', 0.18);
      if (e.potion) spillPotion(e);
      if (e.type === 'exploder') explode(e, by);
    }
    function explode(e, by = null) {
      play('explode');
      emit('shake', 9);
      emit('freeze', 0.05);
      particlesAt(e.x, e.y, '#f0944d', 26);
      emit('particle', { x: e.x, y: e.y, vx: 0, vy: 0, life: 0.25, color: '#ffbe78', ring: true });
      for (const other of enemies)
        if (!other.dead && dist(e, other) < BLAST.radius + other.r && pathClear(e, other))
          damage(other, e.damage * 3, Math.atan2(other.y - e.y, other.x - e.x), { by });
      for (const t of towers)
        if (dist(e, t) < BLAST.radius + 10 && pathClear(e, t)) hurtTurret(t, e.damage * 2);
      for (const p of standing()) if (dist(e, p) < BLAST.radius && pathClear(e, p)) hurtPlayer(p, e.damage);
    }
    function chase(e, a, speed, dt) {
      e.x += Math.cos(a) * speed * dt;
      e.y += Math.sin(a) * speed * dt;
    }
    function enemySpeed(e) {
      const speed = e.rage ? Math.min(e.speed * 1.6, 140) : e.speed;
      return speed * (inWater(e) ? 0.65 : 1) * (e.chill > 0 ? (e.type === 'boss' ? 0.8 : 0.5) : 1);
    }
    // Heads for the player, walking around walls when needed.
    function hunt(e, d, dt) {
      if (d > e.r + 12) chase(e, pathAngle(e), enemySpeed(e), dt);
    }
    function moveRunner(e, a, d, dt) {
      if (e.lunge > 0) {
        e.lunge -= dt;
        chase(e, e.lungeAngle, LUNGE.speed, dt);
        return;
      }
      if (e.windup > 0) {
        e.windup -= dt;
        if (e.windup <= 0) {
          e.lunge = LUNGE.time;
          e.lungeAngle = a;
          play('lunge');
        }
        return;
      }
      if (d < LUNGE.range && e.special <= 0 && pathClear(e, player, 6)) {
        e.windup = LUNGE.windup;
        e.special = rand(2.5, 4);
        return;
      }
      hunt(e, d, dt);
    }
    function moveSpitter(e, a, d, dt) {
      const sees = pathClear(e, player, 5);
      if (e.rage || d > 240 || !sees) hunt(e, d, dt);
      else if (d < 160) chase(e, a + Math.PI, enemySpeed(e), dt);
      if (sees && d < 340 && e.special <= 0) {
        e.special = rand(2, 3);
        play('spit');
        shootAcid(e, a, 210);
      }
    }
    function moveExploder(e, a, d, dt) {
      if (e.fuse > 0) {
        e.fuse -= dt;
        if (e.fuse <= 0) {
          e.dead = true;
          explode(e);
        }
        return;
      }
      if (d < BLAST.trigger && pathClear(e, player)) {
        e.fuse = BLAST.fuse;
        play('fuse');
        return;
      }
      hunt(e, d, dt);
    }
    function moveGrabber(e, d, dt) {
      if (e.hold) {
        e.holdTime -= dt;
        // With nobody left to help, holding on would only be unfair.
        const over = e.holdTime <= 0 || e.hold.down || e.hold.gone || standing().length < 2;
        if (over || dist(e, e.hold) > 70) letGo(e);
        return;
      }
      const free = !player.held && player.inv <= 0 && player.dash <= 0;
      if (d < e.r + 16 && e.special <= 0 && free && standing().length > 1) {
        e.hold = player;
        e.holdTime = GRAB.time;
        player.held = true;
        play('capture');
        announce(player.name + ' IS GRABBED  /  SHOOT IT OFF', 2.5);
      } else hunt(e, d, dt);
    }
    function letGo(e) {
      e.hold = null;
      e.special = GRAB.rest;
    }
    function updatePower(dt) {
      const awake = standing();
      // One player alone cannot reach both, so the lights then come back on their own.
      if (awake.length < 2) blackoutTime = Math.min(blackoutTime, 8);
      power.held = POWER.spots.map((spot) => awake.some((p) => dist(p, spot) < POWER.reach));
      power.progress = clamp(power.progress + (power.held.every(Boolean) ? dt : -dt), 0, POWER.time);
      if (power.progress < POWER.time) return;
      power = null;
      blackoutTime = Math.min(blackoutTime, 0.5);
      team.scrap += POWER.reward;
      announce('POWER RESTORED  /  +' + POWER.reward + ' SCRAP', 3);
      play('clear');
    }
    // Each map's boss has its own attack: a charge, a ring of acid, or raising the dead.
    function moveBoss(e, a, d, dt) {
      const theme = currentMap().theme;
      if (e.lunge > 0) {
        e.lunge -= dt;
        chase(e, e.lungeAngle, 430, dt);
        return;
      }
      if (e.windup > 0) {
        e.windup -= dt;
        if (e.windup > 0) return;
        if (theme === 'cells') {
          e.lunge = 0.65;
          e.lungeAngle = a;
          play('lunge');
        } else if (theme === 'drain') {
          play('spit');
          const count = Math.min(24, 11 + floor);
          for (let i = 0; i < count; i++) shootAcid(e, a + (i / count) * Math.PI * 2, 170);
        } else {
          play('rage');
          for (let i = 0; i < Math.min(8, 2 + floor / 3); i++) {
            const grave = decals.length ? decals[Math.floor(rand(0, decals.length))] : e;
            if (playerDistance(grave) < 90) continue;
            enemies.push(makeEnemy('normal', grave.x + rand(-10, 10), grave.y + rand(-10, 10)));
            particlesAt(grave.x, grave.y, '#b7e06a', 14);
          }
        }
        return;
      }
      if (e.special <= 0 && d < 430 && (theme !== 'cells' || pathClear(e, player, 12))) {
        e.windup = 0.75;
        e.special = theme === 'boiler' ? 6.5 : 4.5;
        play('boss');
        return;
      }
      hunt(e, d, dt);
    }
    function shootAcid(e, a, speed) {
      bullets.push({
        id: nextId++,
        x: e.x,
        y: e.y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        damage: e.damage,
        life: 2.4,
        color: '#b7e06a',
        edge: '#4e6b2c',
        friendly: false,
      });
    }
    // The turret an enemy goes for, if any. Brutes want turrets; others only attack what is close.
    function turretTarget(e) {
      if (e.type === 'spitter' || e.hold || e.lunge > 0 || e.windup > 0 || e.fuse > 0) return null;
      const brute = e.type === 'brute';
      let target = null,
        reach = brute ? Infinity : Math.min(105, dist(e, player));
      for (const t of towers) {
        if (t.hostile || dist(e, t) >= reach) continue;
        if (!brute && !pathClear(e, t)) continue;
        reach = dist(e, t);
        target = t;
      }
      return target;
    }
    function besiege(e, t, dt) {
      if (dist(e, t) > e.r + 17) {
        chase(e, pathAngle(e, t), enemySpeed(e), dt);
        return;
      }
      if (e.type === 'exploder') {
        e.fuse = BLAST.fuse;
        play('fuse');
      } else if (e.attack <= 0) {
        e.attack = 0.9;
        hurtTurret(t, e.damage);
      }
    }
    function turnShield(e, a, dt) {
      if (e.face === null) e.face = a;
      const gap = Math.atan2(Math.sin(a - e.face), Math.cos(a - e.face));
      e.face += clamp(gap, -SHIELD.turn * dt, SHIELD.turn * dt);
    }
    // Only bullets are stopped. The bat, lasers, fire and explosions get past the shield.
    function shieldStops(e, b) {
      return e.shield > 0 && e.face !== null && Math.cos(Math.atan2(-b.vy, -b.vx) - e.face) > Math.cos(SHIELD.arc);
    }
    function hitShield(e, b) {
      e.shield -= b.damage;
      const broken = e.shield <= 0;
      play(broken ? 'explode' : 'clank');
      particlesAt(b.x, b.y, broken ? '#9fc4dc' : '#e8f0f4', broken ? 18 : 3);
    }
    function moveEnemy(e, a, d, dt) {
      const turret = turretTarget(e);
      if (e.shield > 0) turnShield(e, turret ? Math.atan2(turret.y - e.y, turret.x - e.x) : a, dt);
      if (turret) besiege(e, turret, dt);
      else if (e.type === 'boss') moveBoss(e, a, d, dt);
      else if (e.type === 'fast') moveRunner(e, a, d, dt);
      else if (e.type === 'spitter') moveSpitter(e, a, d, dt);
      else if (e.type === 'exploder') moveExploder(e, a, d, dt);
      else if (e.type === 'grabber') moveGrabber(e, d, dt);
      else hunt(e, d, dt);
    }
    function separateEnemies() {
      for (let i = 0; i < enemies.length; i++)
        for (let j = i + 1; j < enemies.length; j++) {
          const a = enemies[i],
            b = enemies[j];
          if (a.dead || b.dead) continue;
          const d = dist(a, b),
            overlap = a.r + b.r - d;
          if (overlap <= 0) continue;
          const angle = d > 0 ? Math.atan2(b.y - a.y, b.x - a.x) : rand(0, Math.PI * 2);
          // Bosses shove others aside instead of being shoved.
          const shareA = a.type === 'boss' ? 0 : b.type === 'boss' ? 1 : 0.5;
          a.x -= Math.cos(angle) * overlap * shareA;
          a.y -= Math.sin(angle) * overlap * shareA;
          b.x += Math.cos(angle) * overlap * (1 - shareA);
          b.y += Math.sin(angle) * overlap * (1 - shareA);
        }
      for (const e of enemies) keepInBounds(e, wallRadius(e));
    }
    function updateBullets(dt) {
      for (const b of bullets) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
        if (b.x < arena.x || b.x > arena.x + arena.w || b.y < arena.y || b.y > arena.y + arena.h) b.life = 0;
        if (b.life > 0 && hitsWall(b.x, b.y, 2)) {
          b.life = 0;
          if (b.friendly)
            emit('chip', round(b.x), round(b.y), Math.round(Math.atan2(b.vy, b.vx) * 100) / 100);
          else particlesAt(b.x, b.y, '#b7e06a', 3);
        }
        if (b.life <= 0) continue;
        if (!b.friendly) {
          const victim = standing().find((p) => dist(b, p) < 15 && p.inv <= 0);
          if (victim) {
            b.life = 0;
            hurtPlayer(victim, b.damage);
            continue;
          }
          // Your turrets soak up shots, so they also work as cover.
          const shield = towers.find((t) => !t.hostile && dist(b, t) < 17);
          if (shield) {
            b.life = 0;
            hurtTurret(shield, b.damage);
          }
          continue;
        }
        const captured = towers.find((t) => t.hostile && dist(b, t) < 18);
        if (captured) {
          b.life = 0;
          hurtTurret(captured, b.damage);
          continue;
        }
        for (const e of enemies) {
          if (e.dead || b.struck.includes(e) || dist(b, e) >= e.r + 3) continue;
          if (shieldStops(e, b)) {
            // Even piercing rounds stop here, so a shield also covers those behind it.
            hitShield(e, b);
            b.life = 0;
            break;
          }
          damage(e, b.damage, Math.atan2(b.vy, b.vx), { byTurret: b.byTurret, by: b.owner });
          b.struck.push(e);
          if (b.pierce-- <= 0) {
            b.life = 0;
            break;
          }
        }
      }
      bullets = bullets.filter((b) => b.life > 0);
    }
    function turretPrice(type) {
      const owned = towers.filter((t) => !t.hostile).length;
      return Math.round((TURRETS[type].cost * (1 + owned * 0.05)) / 5) * 5;
    }
    function turretTile(x, y) {
      const snap = (value, start) => start + (Math.floor((value - start) / TURRET_TILE) + 0.5) * TURRET_TILE;
      return { x: snap(x, arena.x), y: snap(y, arena.y) };
    }
    function canBuildAt(tile) {
      return playerDistance(tile) >= 24 && turretFits(tile);
    }
    // Ignores players: a turret that is already built stays put when someone stands on it.
    function turretFits({ x, y }) {
      return (
        x > arena.x + 14 &&
        x < arena.x + arena.w - 14 &&
        y > arena.y + 14 &&
        y < arena.y + arena.h - 14 &&
        !hitsWall(x, y, 13) &&
        !towers.some((t) => t.x === x && t.y === y)
      );
    }
    function resizeTurret(t) {
      const max = Math.round(
        TURRETS[t.type].hp *
          (1 + (t.level - 1) * 0.5) *
          (1 + teamPerk('engineer') * 0.2) *
          (1 + (crowd() - 1) * CREW.turretHealth),
      );
      // Rounding must not leave a full turret a hair below its maximum, or it would ask for repairs.
      t.hp = t.hp >= t.max ? max : t.hp * (max / t.max);
      t.max = max;
    }
    function makeTurret(type, x, y) {
      const hp = TURRETS[type].hp,
        t = {
          x,
          y,
          type,
          level: 1,
          hp,
          max: hp,
          hostile: false,
          spent: 0,
          fire: 0,
          flash: 0,
          hit: 0,
          angle: -Math.PI / 2,
        };
      resizeTurret(t);
      return t;
    }
    function tryBuild(type, x, y, quiet) {
      if (!TURRETS[type] || lockedTool(TURRETS[type])) return;
      const tile = turretTile(x, y),
        price = turretPrice(type);
      if (!canBuildAt(tile)) {
        if (!quiet) tell('CAN’T BUILD THERE', 1.2);
        return;
      }
      if (team.scrap < price) {
        if (!quiet) tell('NOT ENOUGH SCRAP', 1.2);
        return;
      }
      team.scrap -= price;
      const t = makeTurret(type, tile.x, tile.y);
      t.spent = price;
      towers.push(t);
      play('build');
      particlesAt(tile.x, tile.y, '#f1bc72', 6);
    }
    function turretAt(x, y) {
      return towers.find((t) => !t.hostile && Math.abs(t.x - x) < 17 && Math.abs(t.y - y) < 17);
    }
    function repairCost(t) {
      return Math.ceil((1 - t.hp / t.max) * t.spent * 0.4);
    }
    function turretUpgradeCost(t) {
      return Math.round((TURRETS[t.type].cost * 0.8 * t.level) / 5) * 5;
    }
    function sellValue(t) {
      // Build time on a new floor is for rearranging, so moving a turret costs nothing then.
      if (phase === 'setup') return t.spent;
      return Math.floor(t.spent * 0.7 * (t.hp / t.max));
    }
    // One key does the useful thing: repair a damaged turret, otherwise upgrade it.
    function improveTurret(x, y) {
      const t = turretAt(x, y);
      if (!t) {
        tell('POINT AT A TURRET FIRST', 1.2);
        return;
      }
      const repair = t.hp < t.max;
      if (!repair && t.level >= TURRET_MAX_LEVEL) {
        tell('TURRET IS MAX LEVEL', 1.2);
        return;
      }
      const cost = repair ? repairCost(t) : turretUpgradeCost(t);
      if (team.scrap < cost) {
        tell('NOT ENOUGH SCRAP', 1.2);
        return;
      }
      team.scrap -= cost;
      if (repair) t.hp = t.max;
      else {
        t.level++;
        t.spent += cost;
        resizeTurret(t);
      }
      play(repair ? 'build' : 'perk');
      particlesAt(t.x, t.y, repair ? '#9fe08a' : '#ffe08a', 10);
    }
    function sellTurret(x, y) {
      const t = turretAt(x, y);
      if (!t) return;
      team.scrap += sellValue(t);
      towers = towers.filter((other) => other !== t);
      play('pickup');
      particlesAt(t.x, t.y, '#f2c65c', 10);
    }
    // Hired bots come in when a round is cleared. They repair turrets with the player's scrap,
    // fetch loose scrap, and leave when the next round starts.
    function botPrice() {
      return BOT.cost * (bots.length + 1);
    }
    function botsWelcome() {
      return (phase === 'break' || phase === 'boss') && enemies.length === 0;
    }
    function hireBot() {
      if (lockedTool(BOT)) return;
      if (bots.length >= BOT.max) {
        tell('ONLY ' + BOT.max + ' BOTS FOR HIRE', 1.2);
        return;
      }
      const price = botPrice();
      if (team.scrap < price) {
        tell('NOT ENOUGH SCRAP', 1.2);
        return;
      }
      team.scrap -= price;
      bots.push({ id: nextId++, x: 0, y: 0, r: BOT.r, inside: false, step: 0, angle: 0, think: 0, owed: 0 });
      play('build');
      tell('REPAIR BOT HIRED  /  COMES BETWEEN ROUNDS', 2);
    }
    function enterRoom(b) {
      let door;
      do door = sidePoint(Math.floor(rand(0, 4)), rand(0.1, 0.9));
      while (hitsWall(door.x, door.y, b.r));
      Object.assign(b, door, { door, inside: true, goal: null, field: null, think: 0, owed: 0 });
    }
    // A turret needs work once it is clearly damaged; a bot that has started finishes the job.
    function needsRepair(b, t) {
      return !t.hostile && t.hp < t.max * (t === b.goal ? 1 : 0.9);
    }
    function pickBotGoal(b) {
      if (!botsWelcome()) return b.door;
      // Two bots never share a job.
      const free = (goal) => !bots.some((other) => other !== b && other.goal === goal);
      let goal = null,
        best = Infinity;
      if (team.scrap >= 1)
        for (const t of towers) {
          if (!needsRepair(b, t) || !free(t)) continue;
          // Badly damaged and close comes first. Sticking to the current job avoids running back and forth.
          const score = t.hp / t.max + dist(b, t) / 900 - (t === b.goal ? 0.3 : 0);
          if (score >= best) continue;
          best = score;
          goal = t;
        }
      if (goal) return goal;
      for (const p of pickups) {
        if (p.life <= 0 || !free(p) || hitsWall(p.x, p.y, 1)) continue;
        const score = dist(b, p) - (p === b.goal ? 40 : 0);
        if (score >= best) continue;
        best = score;
        goal = p;
      }
      return goal;
    }
    function moveBot(b, goal, dt) {
      b.angle = goal === player ? pathAngle(b) : pathAngle(b, goal, b.field);
      chase(b, b.angle, BOT.speed, dt);
      b.step += dt * 12;
      keepInBounds(b, b.r - 1);
    }
    function repairWithBot(b, t, dt) {
      const healed = Math.min(BOT.healRate * dt, t.max - t.hp);
      // Same price per health as repairing by hand. Fractions add up until a whole scrap is due.
      b.owed += (healed / t.max) * t.spent * 0.4;
      const due = Math.floor(b.owed);
      if (due > team.scrap) {
        b.owed = 0;
        b.think = 0;
        return;
      }
      team.scrap -= due;
      b.owed -= due;
      t.hp += healed;
      b.working = true;
      b.angle = Math.atan2(t.y - b.y, t.x - b.x);
      if (Math.random() < dt * 14) particlesAt(t.x, t.y, '#9fe8ff', 1);
      play('weld');
    }
    function updateBots(dt) {
      for (const b of bots) {
        if (!b.inside) {
          if (botsWelcome()) enterRoom(b);
          else continue;
        }
        b.think -= dt;
        b.working = false;
        const isTurret = towers.includes(b.goal);
        if (
          b.think <= 0 ||
          (isTurret ? !needsRepair(b, b.goal) : b.goal !== b.door && !pickups.includes(b.goal))
        ) {
          b.think = 0.35;
          b.goal = pickBotGoal(b);
          b.field = b.goal && !pathClear(b, b.goal, b.r - 2) ? buildField(b.r, [b.goal]) : null;
        }
        if (!b.goal) {
          player = nearestPlayer(b);
          if (dist(b, player) > 60) moveBot(b, player, dt);
        } else if (towers.includes(b.goal) && dist(b, b.goal) <= BOT.reach) repairWithBot(b, b.goal, dt);
        else moveBot(b, b.goal, dt);
        if (b.goal === b.door && dist(b, b.door) < 8) {
          b.inside = false;
          continue;
        }
        for (const p of pickups) if (p.life > 0 && dist(p, b) < 18) collect(p);
      }
    }
    // At zero health a turret changes sides instead of breaking.
    function hurtTurret(t, n) {
      t.hp -= n;
      // Blink with a gap, so a turret under constant attack does not stay solid white.
      if (t.hit < -0.25) t.hit = 0.08;
      play('clank');
      particlesAt(t.x, t.y, '#c9c2a8', 2);
      if (t.hp > 0) {
        if (!t.hostile && t.hp < t.max * 0.6) showHint('fix');
        return;
      }
      t.hostile = !t.hostile;
      if (t.hostile) showHint('captured');
      t.hp = t.max * (t.hostile ? 0.6 : 0.5);
      t.fire = 1.2;
      particlesAt(t.x, t.y, t.hostile ? '#ff5a3c' : '#9fe08a', 18);
      play(t.hostile ? 'capture' : 'perk');
      announce(TURRETS[t.type].name + (t.hostile ? ' CAPTURED  /  SHOOT IT BACK' : ' RECLAIMED'), 2);
    }
    function turretStats(t) {
      const base = TURRETS[t.type];
      return {
        damage:
          base.damage *
          (1 + (t.level - 1) * 0.4) *
          (1 + teamPerk('engineer') * 0.2) *
          // Captured turrets do not profit from the size of the crew they shoot at.
          (t.hostile ? 1 : 1 + (crowd() - 1) * CREW.turretDamage),
        range: base.range * (1 + (t.level - 1) * 0.06),
      };
    }
    // Everything a turret may shoot at: zombies and captured turrets, or you and your turrets.
    function turretFoes(t) {
      if (t.hostile) return [...standing(), ...towers.filter((other) => !other.hostile)];
      return [...enemies.filter((e) => !e.dead), ...towers.filter((other) => other.hostile)];
    }
    function strike(t, foe, n, options) {
      const a = Math.atan2(foe.y - t.y, foe.x - t.x);
      if (players.includes(foe)) hurtPlayer(foe, Math.max(3, Math.round(n * CAPTURED_DAMAGE)));
      else if (enemies.includes(foe)) damage(foe, n, a, { byTurret: true, ...options });
      else hurtTurret(foe, n * 0.6);
    }
    // Hits the target, then keeps jumping to the closest foe that was not hit yet.
    function chainLightning(t, target, power) {
      const foes = turretFoes(t),
        points = [[round(t.x), round(t.y - 12)]],
        struck = new Set();
      let from = t,
        left = CHAIN.jumps + Math.floor(t.level / 2);
      while (target) {
        const spot = { x: target.x, y: target.y };
        points.push([round(spot.x), round(spot.y)]);
        struck.add(target);
        strike(from, target, power, { push: 1 });
        if (state !== 'playing' || left-- <= 0) break;
        power *= CHAIN.falloff;
        from = spot;
        target = null;
        for (const foe of foes) {
          if (foe.dead || foe.down || struck.has(foe) || dist(from, foe) > CHAIN.reach) continue;
          if (target && dist(from, foe) >= dist(from, target)) continue;
          if (pathClear(from, foe)) target = foe;
        }
      }
      const color = t.hostile ? '#ff5a4c' : '#b49cff';
      emit('particle', { x: t.x, y: t.y, points, life: 0.18, color });
    }
    function updateTurrets(dt) {
      // A copy, because a turret can change sides in the middle of the loop.
      for (const t of [...towers]) {
        t.fire -= dt;
        t.flash -= dt;
        t.hit -= dt;
        const base = TURRETS[t.type],
          { damage: power, range } = turretStats(t),
          mortar = t.type === 5,
          foes = turretFoes(t).filter((foe) => dist(t, foe) < range);
        let target = null,
          nearest = Infinity;
        for (const foe of foes) {
          const d = dist(t, foe);
          if (d >= nearest || d < (base.minRange || 0) || (!mortar && !pathClear(t, foe))) continue;
          nearest = d;
          target = foe;
          // A captured turret always prefers players.
          if (players.includes(foe)) break;
        }
        if (!target) continue;
        t.angle = Math.atan2(target.y - t.y, target.x - t.x);
        if (t.fire > 0) continue;
        t.fire = base.rate;
        t.flash = 0.08;
        if (t.type === 1) {
          play('cannon');
          const speed = t.hostile ? 260 : 430;
          bullets.push({
            id: nextId++,
            x: t.x,
            y: t.y,
            vx: Math.cos(t.angle) * speed,
            vy: Math.sin(t.angle) * speed,
            damage: t.hostile ? Math.max(3, Math.round(power * CAPTURED_DAMAGE)) : power,
            life: 1,
            color: t.hostile ? '#ff6a4c' : '#f7bd78',
            edge: '#5c1f18',
            friendly: !t.hostile,
            byTurret: true,
            pierce: 0,
            struck: [],
          });
        } else if (t.type === 2) {
          play('laser');
          const dx = Math.cos(t.angle),
            dy = Math.sin(t.angle),
            reach = Math.min(range, rayToWall(t.x, t.y, dx, dy));
          // The beam goes through everything on its line.
          for (const foe of foes) {
            const along = (foe.x - t.x) * dx + (foe.y - t.y) * dy,
              aside = Math.abs((foe.x - t.x) * dy - (foe.y - t.y) * dx);
            if (along > 0 && along < reach + 8 && aside < (foe.r || 12) + 3) strike(t, foe, power);
          }
          emit('particle', {
            x: t.x,
            y: t.y,
            tx: t.x + dx * reach,
            ty: t.y + dy * reach,
            life: 0.13,
            color: t.hostile ? '#ff5a4c' : '#80e4df',
            beam: true,
          });
        } else if (t.type === 3) {
          play('flame');
          for (const foe of foes) {
            const off = Math.atan2(foe.y - t.y, foe.x - t.x) - t.angle;
            if (Math.cos(off) > 0.88 && pathClear(t, foe)) strike(t, foe, power, { push: 0 });
          }
          for (let i = 0; i < 3; i++) {
            const a = t.angle + rand(-0.35, 0.35),
              speed = rand(180, 330);
            emit('particle', {
              x: t.x + Math.cos(t.angle) * 18,
              y: t.y + Math.sin(t.angle) * 18,
              vx: Math.cos(a) * speed,
              vy: Math.sin(a) * speed,
              life: rand(0.2, 0.4),
              color: ['#ffd27a', '#ff9a3c', '#e8592c'][i],
              size: rand(4, 8),
            });
          }
        } else if (t.type === 4) {
          play('frost');
          for (const foe of foes) {
            if (!pathClear(t, foe)) continue;
            strike(t, foe, power, { push: 0 });
            foe.chill = 1.3;
          }
          emit('particle', {
            x: t.x,
            y: t.y,
            vx: 0,
            vy: 0,
            life: 0.25,
            color: '#a8d8ff',
            ring: true,
            radius: range,
          });
        } else if (t.type === 6) {
          play('tesla');
          chainLightning(t, target, power);
        } else {
          play('mortar');
          shells.push({
            x: t.x,
            y: t.y,
            tx: target.x,
            ty: target.y,
            time: 0,
            damage: power,
            hostile: t.hostile,
          });
        }
        if (state !== 'playing') return;
      }
      if (shells.length) updateShells(dt);
    }
    function updateShells(dt) {
      for (const shell of shells) {
        shell.time += dt;
        if (shell.time < SHELL.flight) continue;
        const spot = { x: shell.tx, y: shell.ty, hostile: shell.hostile };
        play('explode');
        emit('shake', 4);
        particlesAt(spot.x, spot.y, '#f0944d', 14);
        emit('particle', {
          x: spot.x,
          y: spot.y,
          vx: 0,
          vy: 0,
          life: 0.25,
          color: '#ffbe78',
          ring: true,
          radius: SHELL.radius,
        });
        for (const foe of turretFoes(spot))
          if (dist(spot, foe) < SHELL.radius + (foe.r || 0) / 2) strike(spot, foe, shell.damage);
      }
      shells = shells.filter((shell) => shell.time < SHELL.flight);
    }
    function collect(p) {
      play('pickup');
      team.scrap += p.value;
      p.life = 0;
      particlesAt(p.x, p.y, '#f2c65c', 4);
    }

    function updatePlayer(p, dt) {
      player = p;
      p.fire -= dt;
      p.flash -= dt;
      p.swing -= dt;
      p.inv -= dt;
      p.chill -= dt;
      p.nearDeathCooldown -= dt;
      updateStreak(p, dt);
      updateReload(dt);
      movePlayer(dt);
      p.angle = p.input.angle;
      if (p.input.fire && p.fire <= 0 && !p.held) fire();
    }
    function update(dt) {
      clock += dt;
      if (state === 'perk' && perkTimeLeft() <= 0)
        for (const p of players) if (p.choices.length) choosePerk(p, 0);
      if (state !== 'playing' || !standing().length) return;
      timer += dt;
      for (const p of players) p.held = enemies.some((e) => !e.dead && e.hold === p);
      for (const p of standing()) updatePlayer(p, dt);
      updateRevives(dt);
      updateWave(dt);
      if (state !== 'playing') return;
      updateBlackout(dt);
      updateFields(dt);
      updateVents(dt);
      if (state !== 'playing') return;
      if (clouds.length) updateClouds(dt);
      if (state !== 'playing') return;
      for (const e of enemies) {
        if (e.dead) continue;
        e.hit -= dt;
        e.attack -= dt;
        e.spawn -= dt;
        e.special -= dt;
        e.scald -= dt;
        e.chill -= dt;
        const from = { x: e.x, y: e.y };
        player = nearestPlayer(e);
        moveEnemy(e, Math.atan2(player.y - e.y, player.x - e.x), dist(player, e), dt);
        e.step += dist(from, e) * 0.2;
        if (state !== 'playing') return;
        if (e.dead) continue;
        if (e.type !== 'exploder' && dist(player, e) < e.r + 15 && e.attack <= 0) {
          e.attack = e.type === 'boss' ? 1.1 : 0.9;
          hurtPlayer(player, e.damage);
          if (state !== 'playing') return;
        }
        if (e.type === 'boss' && e.spawn <= 0) {
          e.spawn = 8;
          for (let i = 0; i < 2; i++)
            enemies.push(makeEnemy('fast', e.x + rand(-30, 30), e.y + rand(-30, 30)));
        }
      }
      separateEnemies();
      updateTurrets(dt);
      if (state !== 'playing') return;
      updateBullets(dt);
      if (state !== 'playing') return;
      enemies = enemies.filter((e) => !e.dead);
      for (const p of pickups) {
        p.life -= dt;
        if (p.life > 0 && standing().some((who) => dist(p, who) < 25 + who.perks.scrap * 25)) collect(p);
      }
      updateBots(dt);
      pickups = pickups.filter((p) => p.life > 0);
    }

    // Input. Commands can come over the network, so nothing in them is trusted.
    function setInput(id, input) {
      const p = players.find((other) => other.id === id);
      if (!p || p.gone) return;
      const number = (n) => (Number.isFinite(n) ? n : 0);
      p.input = {
        dx: clamp(number(input.dx), -1, 1),
        dy: clamp(number(input.dy), -1, 1),
        angle: number(input.angle),
        fire: input.fire === true,
      };
    }
    function command(id, name, ...args) {
      const p = players.find((other) => other.id === id);
      if (!p || p.gone) return;
      player = p;
      if (name === 'perk') return choosePerk(p, args[0]);
      if (state !== 'playing') return;
      const [a, b, c, quiet] = args;
      if (name === 'skip') skipBreak();
      else if (name === 'build' && Number.isInteger(a) && Number.isFinite(b) && Number.isFinite(c))
        tryBuild(a, b, c, quiet === true);
      else if (name === 'improve' && Number.isFinite(a) && Number.isFinite(b)) improveTurret(a, b);
      else if (name === 'sell' && Number.isFinite(a) && Number.isFinite(b)) sellTurret(a, b);
      else if (name === 'hire') hireBot();
      // A fallen player can still help with turrets, but not fight.
      else if (p.down) return;
      else if (name === 'dash') dash();
      else if (name === 'reload') startReload();
      else if (name === 'upgrade') upgradeWeapon();
      else if (name === 'swap') {
        p.weapon = (p.weapon + 1) % weapons.length;
        p.reload = 0;
        // Drawing a weapon takes a moment, so swapping is not a free escape from reloading.
        p.fire = Math.max(p.fire, DRAW_TIME);
        tell(weapons[p.weapon].name + ' EQUIPPED', 1);
      }
    }

    // Snapshots: what other devices need to draw the game. Long lists are packed to keep them small.
    const ENEMY_NAMES = Object.keys(enemyTypes);
    const finite = (n) => (n === Infinity ? null : round(n)),
      infinite = (n) => (n === null ? Infinity : n);
    function snapshot() {
      return {
        time: Math.round(clock * 1000),
        state,
        floor,
        wave,
        kills,
        phase,
        scrap: team.scrap,
        timer: round(timer),
        phaseTimer: round(phaseTimer),
        waveTimer: finite(waveTimer),
        blackoutIn: finite(blackoutIn),
        blackoutTime: round(blackoutTime),
        perkTime: finite(perkTimeLeft()),
        mutations: mutations.map((m) => m.id),
        power: power && { held: power.held, progress: round(power.progress) },
        players: players.map(({ input, startWeapon, ...p }) => {
          for (const key in p) if (typeof p[key] === 'number') p[key] = Math.round(p[key] * 100) / 100;
          return p;
        }),
        enemies: enemies.map((e) => [
          e.id,
          ENEMY_NAMES.indexOf(e.type),
          round(e.x),
          round(e.y),
          Math.ceil(e.hp),
          e.max,
          round(e.step),
          (e.hit > 0 ? 1 : 0) +
            (e.windup > 0 ? 2 : 0) +
            (e.fuse > 0 ? 4 : 0) +
            (e.lunge > 0 ? 8 : 0) +
            (e.chill > 0 ? 16 : 0) +
            (e.rage ? 32 : 0) +
            (e.hold ? 64 : 0),
          POTION_NAMES.indexOf(e.potion) + 1,
          ...(e.shield > 0 ? [Math.round(e.shield), e.shieldMax, Math.round((e.face || 0) * 100) / 100] : []),
        ]),
        bullets: bullets.map((b) => [
          b.id,
          round(b.x),
          round(b.y),
          Math.round(b.vx),
          Math.round(b.vy),
          b.color,
          b.friendly ? 0 : b.edge,
        ]),
        towers: towers.map((t) => [
          t.x,
          t.y,
          t.type,
          t.level,
          round(t.hp),
          t.max,
          t.hostile ? 1 : 0,
          t.spent,
          t.flash > 0 ? 1 : 0,
          t.hit > 0 ? 1 : 0,
          Math.round(t.angle * 100) / 100,
        ]),
        pickups: pickups.map((p) => [round(p.x), round(p.y)]),
        shells: shells.map((s) => [
          s.x,
          s.y,
          round(s.tx),
          round(s.ty),
          Math.round(s.time * 100) / 100,
          s.hostile ? 1 : 0,
        ]),
        clouds: clouds.map((c) => [round(c.x), round(c.y), POTION_NAMES.indexOf(c.potion), round(c.time)]),
        bots: bots.map((b) => [
          b.id,
          round(b.x),
          round(b.y),
          b.inside ? 1 : 0,
          b.working && b.goal ? [round(b.goal.x), round(b.goal.y)] : 0,
          round(b.angle),
          round(b.step),
        ]),
      };
    }
    // The reverse of snapshot(). A device in a co-op game loads these instead of calling update().
    function load(s) {
      ({ state, floor, wave, kills, phase, timer, phaseTimer, blackoutTime, players, power } = s);
      clock = s.time / 1000;
      team = { scrap: s.scrap };
      waveTimer = infinite(s.waveTimer);
      blackoutIn = infinite(s.blackoutIn);
      perkOpenedAt = s.perkTime === null ? clock : clock - PERK_LIMIT + s.perkTime;
      mutations = MUTATIONS.filter((m) => s.mutations.includes(m.id));
      enemies = s.enemies.map(([id, type, x, y, hp, max, step, flags, potion, shield = 0, shieldMax = 0, face = 0]) => ({
        id,
        type: ENEMY_NAMES[type],
        x,
        y,
        hp,
        max,
        step,
        r: enemyTypes[ENEMY_NAMES[type]].r,
        hit: flags & 1,
        windup: flags & 2,
        fuse: flags & 4,
        lunge: flags & 8,
        chill: flags & 16,
        rage: Boolean(flags & 32),
        hold: Boolean(flags & 64),
        potion: POTION_NAMES[potion - 1] || null,
        shield,
        shieldMax,
        face,
      }));
      bullets = s.bullets.map(([id, x, y, vx, vy, color, edge]) => ({
        id,
        x,
        y,
        vx,
        vy,
        color,
        edge,
        friendly: !edge,
      }));
      towers = s.towers.map(([x, y, type, level, hp, max, hostile, spent, flash, hit, angle]) => ({
        x,
        y,
        type,
        level,
        hp,
        max,
        hostile: Boolean(hostile),
        spent,
        flash,
        hit,
        angle,
      }));
      pickups = s.pickups.map(([x, y]) => ({ x, y }));
      shells = s.shells.map(([x, y, tx, ty, time, hostile]) => ({
        x,
        y,
        tx,
        ty,
        time,
        hostile: Boolean(hostile),
      }));
      clouds = s.clouds.map(([x, y, potion, time]) => ({ x, y, potion: POTION_NAMES[potion], time }));
      bots = s.bots.map(([id, x, y, inside, goal, angle, step]) => ({
        id,
        x,
        y,
        inside: Boolean(inside),
        working: Boolean(goal),
        goal: goal ? { x: goal[0], y: goal[1] } : null,
        angle,
        step,
      }));
    }
    // Moves one player without waiting for the server, so walking feels instant.
    function predict(p, input, dt) {
      player = p;
      p.input = input;
      movePlayer(dt);
    }

    const api = {
      // While true, no zombies arrive. Solo play uses it to teach the controls first.
      hold: false,
      addPlayer,
      removePlayer,
      setGone,
      start,
      update,
      setInput,
      command,
      snapshot,
      load,
      predict,
      state: () => ({
        state,
        players,
        team,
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
        perkTime: perkTimeLeft(),
      }),
      currentMap,
      mutated,
      maxAlive,
      unlocked,
      inWater,
      rayToWall,
      pathClear,
      ventState,
      streakTier,
      upgradeCost,
      dashCooldown,
      reloadTime,
      turretPrice,
      turretTile,
      canBuildAt,
      turretAt,
      turretStats,
      repairCost,
      turretUpgradeCost,
      sellValue,
      botPrice,
    };
    return api;
  }

  createSim.data = {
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
    DASH,
    SWING_TIME,
    STREAK_TIME,
    MAX_PLAYERS,
    REVIVE,
    POWER,
  };
  if (typeof module === 'undefined') window.createSim = createSim;
  else module.exports = createSim;
})();
