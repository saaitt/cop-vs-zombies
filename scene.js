// Builds the 3D picture out of the current state of the game, once per frame. engine.js draws it.
// look holds the colors and helpers that the flat view in game.js uses as well.
window.createScene = (engine, { data, look }) => {
  const { place, joint, box, tube, ball, bar, flat, puff, glow } = engine,
    { arena, floors, TURRETS, SHELL, BLAST, CLOUD, POTIONS, POWER, REVIVE, SWING_TIME } = data,
    { shade, scatter, enemyLook, enemyScale, uniforms } = look;
  const WALL = 30,
    GUN = 23,
    LAMP = 56,
    SKIN = '#dcba8d',
    clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
    rand = (a, b) => a + Math.random() * (b - a),
    turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from)),
    // Where a point inside a place ends up in the room.
    spotOf = (t, x, y, z) => joint(t, x, y, z).slice(9);

  // Lamps only show along the back wall. Anywhere else they would hang in front of the fight.
  const byWall = ([, y]) => y < arena.y + 40;

  // The room itself. It is built once for each floor.
  const rooms = {};
  function block(x, z, w, d, low, high, color, light = 0, material = 0) {
    box(place(x + w / 2, (low + high) / 2, z + d / 2), 0, 0, 0, w, high - low, d, color, light, material);
  }
  // A pipe or bar between two points, as wide as thick.
  function pipe(from, to, thick, color) {
    const length = Math.hypot(...from.map((v, i) => to[i] - v)),
      upright = from[1] !== to[1],
      t = place(...from.map((v, i) => (v + to[i]) / 2));
    tube(upright ? t : joint(t, 0, 0, 0, Math.PI / 2, from[0] === to[0] ? Math.PI / 2 : 0), 0, 0, 0, thick, length, thick, color);
  }
  function hatch(x, z, w) {
    block(x, z, w, 3, 5, 25, '#1b100c');
    block(x + 3, z + 0.5, w - 6, 3, 8, 22, '#e8692c', 0.9);
    block(x + 6, z + 0.8, w - 12, 3, 9, 16, '#ffc15e', 1);
    for (let i = 0; i < 4; i++) block(x + 4 + (i * (w - 10)) / 3, z + 1.2, 2, 3.4, 6, 24, '#1b100c');
  }
  function buildRoom({ theme, palette, walls, lamps, vents }) {
    const { x, y, w, h } = arena,
      wall = shade(palette.trim, -0.08),
      cap = shade(palette.light, -0.25);
    // Outer walls. The one closest to the camera stays low, or it would hide the fight.
    block(x - 30, y - 30, w + 60, 34, 0, 62, wall, 0, 1);
    block(x - 32, y - 32, w + 64, 37, 62, 66, cap);
    block(x - 30, y + 4, 34, h, 0, 44, wall, 0, 1);
    block(x - 32, y + 4, 37, h + 4, 44, 48, cap);
    block(x + w - 4, y + 4, 34, h, 0, 44, wall, 0, 1);
    block(x + w - 5, y + 4, 37, h + 4, 44, 48, cap);
    block(x - 32, y + h - 6, w + 64, 26, 0, 9, cap, 0, 1);
    for (const [wx, wy, ww, wh] of walls) {
      block(wx, wy, ww, wh, 0, WALL, wall, 0, 1);
      block(wx - 1.5, wy - 1.5, ww + 3, wh + 3, WALL, WALL + 4, cap);
      block(wx - 1, wy - 1, ww + 2, wh + 2, 0, 4, shade(palette.wall, 0.08));
      if (theme === 'boiler') {
        for (let i = 12; i < ww - 24; i += 38) hatch(wx + i, wy + wh - 1, 28);
        for (let i = 24; i < ww; i += 42) tube(place(wx + i, WALL + 9, wy + wh / 2), 0, 0, 0, 18, 12, 18, '#6d4a3a');
      }
      if (theme === 'cells' && ww < 40) {
        // Conduits up the end of each wall.
        pipe([wx + 7, 0, wy + wh + 1], [wx + 7, WALL, wy + wh + 1], 3, palette.light);
        pipe([wx + ww - 7, 0, wy + wh + 1], [wx + ww - 7, WALL, wy + wh + 1], 3, palette.light);
      }
      if (theme === 'drain' && ww > 40) {
        pipe([wx - 3, 26, wy + wh + 2], [wx + ww + 3, 26, wy + wh + 2], 6, palette.light);
        tube(place(wx + ww / 2, WALL + 6, wy + wh / 2), 0, 0, 0, 24, 6, 24, '#5c7a63');
      }
    }
    // Fittings along the back wall.
    const back = y + 4;
    for (let i = 60; i < 900; i += 108) {
      if (theme === 'cells') {
        block(i, back - 1, 56, 2, 0, 46, '#0b0f13');
        for (let n = 0; n <= 7; n++) pipe([i + 3 + n * 7, 0, back + 2], [i + 3 + n * 7, 46, back + 2], 2.2, palette.light);
        block(i - 3, back, 62, 4, 44, 49, palette.trim);
        block(i, back + 0.5, 56, 3, 22, 25, palette.trim);
      } else if (theme === 'drain') {
        tube(place(i + 20, 34, back + 2), 0, 0, 0, 14, 5, 14, palette.light);
        pipe([i + 20, 0, back + 3], [i + 20, 34, back + 3], 7, palette.trim);
      } else hatch(i, back - 1, 46);
    }
    if (theme === 'drain') {
      pipe([x, 34, back + 4], [x + w, 34, back + 4], 9, palette.trim);
      pipe([x, 48, back + 3], [x + w, 48, back + 3], 5, palette.light);
    }
    if (theme === 'boiler') pipe([x, 48, back + 4], [x + w, 48, back + 4], 9, '#8a5a3f');
    // Three pipes that leak steam, see effects.js.
    for (const px of [210, 502, 770]) pipe([px, 0, back + 3], [px, 62, back + 3], 7, '#6f7a78');
    for (const [vx, vy] of vents) {
      const t = place(vx, 0, vy);
      tube(t, 0, 1, 0, 46, 2, 46, '#2a1b15');
      for (let i = -2; i <= 2; i++) box(t, 0, 2.2, i * 7, 40 - Math.abs(i) * 6, 1.6, 3, '#8a6550');
    }
    for (const [lx, ly] of lamps.filter(byWall)) {
      const t = place(lx, LAMP, ly);
      tube(t, 0, 0, 0, 20, 4, 20, '#20282a');
      tube(t, 0, 4, 0, 9, 5, 9, '#39454a');
      box(t, 0, 7, -10, 3, 3, 22, '#20282a');
      ball(t, 0, -2.5, 0, 9, 6, 9, palette.lamp, 0.95);
    }
  }

  // Figures look along their own x. A limb hangs down from its joint, and lift swings it forward.
  function limb(t, x, y, z, lift, length, thick, color, { yaw = 0, end = null, endSize = 0 } = {}) {
    const j = joint(t, x, y, z, lift, yaw);
    box(j, 0, -length / 2, 0, thick, length, thick, color);
    if (end) box(j, 0, -length - endSize / 2, 0, thick * 0.85, endSize, thick * 0.85, end);
    return j;
  }
  function drawShadow(x, z, r, { map, lampPower }) {
    flat(x, z, r * 1.7, r * 1.5, '#000000', 0.62);
    // A longer one points away from the closest lamp.
    let lamp = null,
      far = 260;
    for (const [lx, lz] of map.lamps) {
      const d = Math.hypot(x - lx, z - lz);
      if (d < far) [lamp, far] = [[lx, lz], d];
    }
    if (!lamp || far < 1) return;
    const length = r + far * 0.14,
      ux = (x - lamp[0]) / far,
      uz = (z - lamp[1]) / far;
    flat(x + ux * length * 0.8, z + uz * length * 0.8, length * 1.5, r * 1.1, '#000000', (1 - far / 260) * 0.7 * lampPower, {
      turn: Math.atan2(uz, ux),
    });
  }

  // Which way each zombie looks. They turn towards where they walk, and to the player up close.
  const facings = new Map();
  function facingOf(e, s) {
    const known = facings.get(e.id);
    let near = null,
      close = Infinity;
    for (const p of s.here) {
      const d = p.down ? Infinity : Math.hypot(p.x - e.x, p.y - e.y);
      if (d < close) [near, close] = [p, d];
    }
    const toPlayer = near ? Math.atan2(near.y - e.y, near.x - e.x) : 0;
    if (!known) {
      facings.set(e.id, { x: e.x, y: e.y, angle: toPlayer, seen: s.time });
      return toPlayer;
    }
    const dx = e.x - known.x,
      dy = e.y - known.y;
    let goal = known.goal ?? toPlayer;
    if (close < 80) goal = toPlayer;
    else if (Math.hypot(dx, dy) > 1.5) goal = Math.atan2(dy, dx);
    if (e.shield > 0 && Number.isFinite(e.face)) goal = e.face;
    if (Math.hypot(dx, dy) > 1.5) [known.x, known.y] = [e.x, e.y];
    known.goal = goal;
    known.angle += turnTo(known.angle, goal) * Math.min(1, s.dt * 9);
    known.seen = s.time;
    return known.angle;
  }
  function forgetFacings(time) {
    if (facings.size < 150) return;
    for (const [id, f] of facings) if (time - f.seen > 2) facings.delete(id);
  }

  const ARMS = { normal: 1.45, fast: 1.3, sprinter: 1.1, spitter: 0.7, exploder: 0.8, shielder: 1.35, brute: 0.35, boss: 0.5 };
  // body is the place of the feet. step moves the legs, reach is how far the arms are up.
  function zombie(feet, e, colors, { step, reach, lean, wobble }) {
    const { skin, cloth, pants, hair } = colors,
      { type, id } = e,
      dark = shade(cloth, -0.32),
      side = scatter(id + 0.5) > 0.5 ? 1 : -1,
      stride = Math.sin(step) * 0.62,
      thin = type === 'sprinter' || type === 'fast',
      wide = type === 'brute' || type === 'boss' ? 21 : thin ? 14 : 17,
      shoe = '#1d1a18';
    limb(feet, 0, 15, -4.3, stride, 13, 6.2, pants, { end: shoe, endSize: 2.5 });
    limb(feet, 0, 15, 4.3, -stride, 13, 6.2, shade(pants, -0.15), { end: shoe, endSize: 2.5 });
    const body = joint(feet, 0, 14, 0, -lean, 0, wobble);
    box(body, 0, 8, 0, thin ? 8 : 10, 16, wide, cloth);
    box(body, 0, 1, 0, thin ? 8.5 : 10.5, 3, wide + 0.5, dark);
    // A torn shirt with a wound under it, and dried blood.
    box(body, thin ? 3.8 : 4.8, 8, side * 3.5, 1, 6, 6, '#4a1713');
    for (const y of [6.5, 9]) box(body, thin ? 4.1 : 5.1, y, side * 3.5, 1, 1, 4, '#c9b896');
    box(body, thin ? 3.8 : 4.8, 10, side * -4, 1, 8, 3, '#5e1a15');
    box(body, -4.8, 11, side * 2, 1, 5, 7, dark);

    const head = joint(body, 1.5, 17, 0, -lean * 0.4 + 0.12, 0, (scatter(id + 0.8) - 0.5) * 0.5);
    box(head, 0, 6, 0, 11, 11, 12, skin);
    box(head, 5, 1, 0, 3.4, 3, 9, shade(skin, -0.25));
    box(head, 5.7, 3.2, 0, 1, 2, 7, '#2b0f0d');
    for (const z of [-1.8, 1.2]) box(head, 6, 3.7, z, 0.8, 1, 1.2, '#d8cfae');
    for (const z of [-3, 3]) {
      box(head, 5.4, 7.2, z, 0.8, 4, 4.4, '#2a1512');
      if (!e.dead) box(head, 5.9, 7.2, z, 0.6, 2.4, 2.8, '#ff7a5c', 1);
    }
    const helmet = type === 'brute' || type === 'shielder';
    if (!helmet && type !== 'boss') {
      if (scatter(id + 0.6) > 0.25) {
        box(head, -0.8, 12, 0, 11.5, 2.6, 12.8, hair);
        box(head, -5.2, 7.5, 0, 2.6, 8, 12.8, hair);
      } else box(head, 0, 11.7, side * 2, 5, 1.2, 5, '#7a2a22');
    }

    const span = wide / 2 + 2.6,
      sway = Math.sin(step + 1) * 0.16;
    if (type === 'grabber') {
      const up = e.hold ? 2.1 : 0.7;
      limb(body, 0, 15, -span, up + sway, 24, 5.5, cloth, { yaw: e.hold ? 0.25 : 0, end: skin, endSize: 5 });
      limb(body, 0, 15, span, up - sway, 24, 5.5, dark, { yaw: e.hold ? -0.25 : 0, end: skin, endSize: 5 });
    } else {
      const heavy = type === 'brute' || type === 'boss' ? 7.5 : 5,
        length = heavy > 5 ? 15 : 12;
      limb(body, 0, 15, -span, reach + sway, length, heavy, cloth, { yaw: 0.12, end: skin, endSize: 5 });
      limb(body, 0, 15, span, reach - sway * 1.4 - 0.12, length, heavy, dark, { yaw: -0.12, end: skin, endSize: 5 });
    }

    if (type === 'exploder') {
      ball(body, 2, 6, 0, 21, 17, 23, cloth);
      const pulse = 0.55 + Math.sin(performance.now() / 160) * 0.3,
        light = e.dead ? 0 : pulse + 0.15;
      ball(body, 10, 8, -4, 6, 6, 6, '#ffb35c', light);
      ball(body, 11, 3, 4, 5, 5, 5, '#ffc36b', light);
      ball(body, 4, 13, 7, 5, 5, 5, '#ff9a3c', light);
      ball(body, -6, 10, -4, 7, 7, 7, '#ff9a3c', light);
    }
    if (type === 'spitter') {
      box(head, 6, 2.6, 0, 1.4, 3, 7, '#b7e06a', e.dead ? 0 : 0.9);
      ball(body, 3, 14, 0, 11, 9, 13, shade(cloth, 0.2));
      ball(body, -5, 13, 3, 8, 8, 8, '#93b356', e.dead ? 0 : 0.25);
    }
    if (type === 'brute') {
      for (const z of [-1, 1]) {
        box(body, 0, 15.5, z * 11.5, 13, 6, 8, '#5c6d79');
        box(body, 0, 18.8, z * 11.5, 10, 1.4, 6, '#8296a3');
      }
      box(body, 5.4, 9, 0, 1.6, 10, 15, '#46545e');
      ball(head, 0, 10, 0, 15, 10, 15.5, '#d9a441');
      box(head, 3, 9.6, 0, 15, 1.4, 16, '#a87a28');
    }
    if (type === 'shielder') {
      box(head, -0.5, 9.5, 0, 13, 8, 13.6, '#28323d');
      box(head, 6.6, 7, 0, 1, 4, 11, '#7fa3b8', e.dead ? 0 : 0.15);
      box(body, 5.3, 9, 0, 1.6, 11, 13, '#28323d');
    }
    if (type === 'boss') {
      tube(head, 0, 11.6, 0, 20, 1.6, 20, '#483b34');
      tube(head, 0, 15, 0, 12.5, 7, 12.5, '#6d5040');
      box(body, 5.6, 5, 0, 1.4, 15, 14, '#3d2f28');
      box(body, 0, 2, 0, 11.5, 3, wide + 1.2, '#2b211c');
      box(body, 6.2, 2, 0, 1, 3.4, 4, '#d9a441', 0.1);
    }
    return { body, head };
  }
  function drawEnemy(e, s) {
    const scale = enemyScale(e),
      limp = scatter(e.id + 0.7) > 0.5 && e.type !== 'sprinter',
      hit = s.staggers.get(e.id),
      push = hit && e.type !== 'boss' ? hit.time / s.STAGGER : 0,
      yaw = facingOf(e, s) + (limp ? Math.sin(e.step) * 0.12 : 0),
      shake = e.windup > 0 || e.fuse > 0 ? Math.sin(s.ms / 18) : 0,
      x = e.x + (push ? Math.cos(hit.angle) * 5 * push : 0) + shake,
      z = e.y + (push ? Math.sin(hit.angle) * 5 * push : 0),
      lunging = e.lunge > 0,
      bob = Math.abs(Math.sin(limp ? e.step / 2 : e.step)) * 1.8 + (lunging ? 7 : 0),
      feet = place(x, bob, z, yaw, scale);
    // A shot throws the body away from where it came.
    const thrown = push ? Math.cos(turnTo(yaw, hit.angle)) * 0.45 * push : 0;
    const { body, head } = zombie(feet, e, enemyLook(e), {
      step: e.step,
      reach: lunging ? 1.9 : (ARMS[e.type] ?? 1) + (e.windup > 0 ? 0.5 : 0),
      lean: (e.type === 'sprinter' ? 0.38 : limp ? 0.2 : 0.12) + (lunging ? 0.3 : 0) + thrown,
      wobble: Math.sin(e.step) * (limp ? 0.14 : 0.07),
    });
    drawShadow(e.x, e.y, 13 * scale, s);
    const eyes = spotOf(head, 7, 7, 0);
    glow(...eyes, (e.rage ? 17 : 10) * scale, '#ff5a3c', e.rage ? 0.75 : 0.38);
    if (e.type === 'exploder') glow(...spotOf(body, 8, 7, 0), 24, '#ff9a3c', 0.45 + Math.sin(s.ms / 160) * 0.15);
    if (e.potion) {
      // Hangs at the hip, so you can see what a zombie will spill before you shoot it.
      const { color } = POTIONS[e.potion];
      tube(body, 1, 0, 11.5, 7, 7, 7, color, 0.85);
      tube(body, 1, 5, 11.5, 3, 4, 3, '#c9b896');
      glow(...spotOf(body, 1, 1, 12), 16, color, 0.6);
    }
    if (e.shield > 0) drawShield(e, scale);
  }
  function drawShield(e, scale) {
    const left = e.shield / e.shieldMax,
      t = place(e.x, 0, e.y, e.face ?? 0, scale);
    box(t, 16, 20, 0, 2.5, 34, 27, '#131b21');
    box(t, 16.8, 20, 0, 2.5, 31, 24, left > 0.5 ? '#7d99ab' : '#6b7780');
    box(t, 17.4, 30, 0, 2.6, 5, 17, '#22313b');
    box(t, 17.8, 30, 0, 2.6, 3, 15, '#c3dbe8', 0.12);
    box(t, 17.4, 17, 0, 3, 3, 24, '#4e6371');
    // Cracks show how much it still takes.
    if (left < 0.7) box(joint(t, 18, 24, 5, 0, 0, 0.6), 0, 0, 0, 1.2, 14, 1.4, '#131b21');
    if (left < 0.4) {
      box(joint(t, 18, 11, -5, 0, 0, -0.8), 0, 0, 0, 1.2, 16, 1.4, '#131b21');
      box(joint(t, 18, 20, -4, 0, 0, 1.1), 0, 0, 0, 1.2, 10, 1.4, '#131b21');
    }
  }
  // Falls away from the shot, slides a little, and sinks into the floor in the end.
  function drawCorpse(c, s) {
    const fall = Math.min(1, c.age / 0.42),
      ease = 1 - (1 - fall) ** 2,
      scale = enemyScale(c),
      left = s.CORPSE_TIME - c.age,
      sink = clamp(1 - left / 2, 0, 1) * 16 * scale,
      x = c.x + Math.cos(c.angle) * c.slide * ease,
      z = c.y + Math.sin(c.angle) * c.slide * ease,
      pool = clamp((c.age - 0.3) / 2.5, 0, 1) * Math.min(1, left / 2),
      e = { id: c.id, type: c.type, step: 1, hit: 0, dead: true },
      twist = (scatter(c.id + 0.9) - 0.5) * 0.9,
      ground = place(x, 5.5 * scale * ease - sink, z, c.angle + Math.PI + twist, scale);
    if (pool > 0)
      flat(x + Math.cos(c.angle) * 20 * scale, z + Math.sin(c.angle) * 20 * scale, 20 * scale * pool, 15 * scale * pool, '#4a0f0b', 0.85, {
        lit: true,
        ring: -1,
      });
    zombie(joint(ground, 0, 0, 0, ease * 1.5), e, enemyLook(e), {
      step: scatter(c.id + 0.3) * 6,
      reach: 1.4 + scatter(c.id + 0.4) * 1.6,
      lean: -0.05,
      wobble: 0,
    });
  }

  function drawGun(t, p) {
    const kick = p.flash > 0 ? -3 : 0;
    if (p.weapon === 0) {
      box(t, 9 + kick, 1.5, 0, 15, 4, 3.4, '#5b666c');
      box(t, 3 + kick, -2, 0, 4, 6, 3, '#2b3235');
    } else if (p.weapon === 1) {
      box(t, 9 + kick, 1.5, 0, 20, 5.5, 4.4, '#4a5459');
      box(t, 10 + kick, -4, 0, 4, 9, 3, '#2b3235');
      box(t, 21 + kick, 1.8, 0, 6, 2.6, 2.6, '#9da999');
    } else {
      box(t, 7, 0, 0, 12, 3, 3, '#8a653c');
      box(t, 21, 0, 0, 18, 5.4, 5.4, '#d6b17b');
      box(t, 27, 0, 0, 5, 5.8, 5.8, '#7a2a22');
    }
    if (p.flash <= 0 || p.weapon === 2) return;
    const tip = spotOf(t, (p.weapon ? 25 : 18) + kick, 1.6, 0),
      size = p.weapon ? 0.75 : 1;
    glow(...tip, 30 * size, '#ffb04c', 0.8);
    glow(...tip, 11 * size, '#fff3c8', 1);
    box(joint(t, (p.weapon ? 29 : 23) + kick, 1.6, 0, 0, 0, rand(0, 3)), 0, 0, 0, 9 * size, 3, 3, '#ffe7a0', 1);
  }
  function drawPlayer(p, s) {
    const uniform = uniforms[p.id] || uniforms[0],
      swing = p.moving && !p.down ? Math.sin(p.step) : 0,
      hurt = p.inv > 0 && Math.floor(s.ms / 60) % 2,
      cloth = hurt ? '#ead6a2' : uniform.body,
      pants = '#26363f',
      shoe = '#12181b';
    drawShadow(p.x, p.y, 13, s);
    let feet = place(p.x, Math.abs(swing) * 1.5, p.y, p.angle);
    if (p.down) feet = joint(place(p.x - 14, 6, p.y, 0), 0, 0, 0, 1.5);
    limb(feet, 0, 15, -4.2, swing * 0.7, 12, 6.6, pants, { end: shoe, endSize: 3 });
    limb(feet, 0, 15, 4.2, -swing * 0.7, 12, 6.6, shade(pants, -0.15), { end: shoe, endSize: 3 });
    const body = joint(feet, 0, 14, 0, p.dash > 0 ? -0.35 : -0.05);
    box(body, 0, 8.5, 0, 10, 16, 16, cloth);
    // Vest with pouches, belt and badge.
    box(body, 0, 9.5, 0, 12, 11, 14.6, '#25323a');
    box(body, 0, 14.6, 0, 11, 2, 12, '#3b4c56');
    for (const z of [-4, 4]) box(body, 6.2, 6.5, z, 2.4, 4, 4.4, '#1a242a');
    box(body, 0, 1.6, 0, 11, 3, 16.6, '#161f24');
    box(body, 5.4, 1.6, 0, 1, 3, 3, '#c9a24c');
    box(body, 6.3, 12.2, 4, 0.8, 2.6, 2.6, '#f0cf6f', 0.25);
    box(body, -7, 10, 0, 3, 9, 10, '#1a242a');

    const head = joint(body, 0.5, 17, 0);
    box(head, 0, 5.5, 0, 10.5, 10.5, 11.5, SKIN);
    for (const z of [-2.8, 2.8]) box(head, 5.2, 6, z, 0.6, 2.6, 1.8, '#2a221c');
    box(head, -4.6, 4.5, 0, 2.2, 7, 11.8, '#3a2a1e');
    box(head, 0, 11, 0, 12.5, 3.4, 13.4, uniform.brim);
    box(head, 7.4, 10, 0, 5, 1.4, 11, uniform.brim);
    box(head, -0.4, 14, 0, 12, 3.6, 13, uniform.cap);
    box(head, 6.4, 12.4, 0, 0.8, 3, 3.4, '#f0cf6f', 0.35);

    if (p.down) {
      for (const side of [-1, 1]) limb(body, 0, 15, side * 10.5, 0.6 + side * 0.8, 12, 5, cloth, { end: SKIN, endSize: 4 });
      return;
    }
    // Both hands hold the weapon.
    const bat = p.weapon === 2,
      swung = bat && p.swing > 0 ? 1.1 - (p.swing / SWING_TIME) * 2.2 : bat ? -0.5 : 0,
      hold = joint(body, 0, 11, 0, 0.05, swung);
    for (const side of [-1, 1]) {
      const from = spotOf(body, 1, 14, side * 9.5),
        to = spotOf(hold, bat ? 9 : 12, -1, side * 1.8),
        middle = from.map((v, i) => v + (to[i] - v) * 0.72);
      bar(from, middle, 5, shade(cloth, -0.1), 0);
      bar(middle, to, 4.2, SKIN, 0);
    }
    drawGun(joint(hold, bat ? 6 : 9, 0.5, 0, bat ? 0.25 : 0), p);
  }

  function drawTurret(t, s) {
    const base = TURRETS[t.type],
      body = t.hit > 0 ? '#fff1c8' : t.hostile ? '#8c2f26' : base.color,
      barrel = t.hostile ? '#e0705c' : base.barrel,
      light = t.hostile ? '#ff4a34' : base.light,
      firing = t.flash > 0,
      kick = firing ? -3 : 0,
      still = place(t.x, 0, t.y),
      head = joint(still, 0, 17, 0, 0, t.type < 4 ? t.angle : 0);
    drawShadow(t.x, t.y, 17, s);
    box(still, 0, 3, 0, 28, 6, 28, t.hostile ? '#3a1a17' : '#3a4a45');
    box(still, 0, 6.6, 0, 23, 1.6, 23, t.hostile ? '#6b322c' : '#5a6d66');
    for (const x of [-11.5, 11.5]) for (const z of [-11.5, 11.5]) tube(still, x, 6.6, z, 3, 2, 3, '#8d9c96');
    for (let i = 0; i < t.level; i++) box(still, -10 + i * 5, 3.2, 14, 3.4, 3, 1, '#ffd86b', 0.85);
    if (t.type < 4) {
      tube(still, 0, 10, 0, 13, 7, 13, '#27322e');
      box(head, -1, 4, 0, 19, 11, 17, body);
      box(head, -1, 10, 0, 14, 2, 12, shade(body, 0.22));
      box(head, -9, 4, 0, 5, 8, 12, shade(body, -0.35));
    }
    const across = joint(head, 0, 4, 0, Math.PI / 2);
    if (t.type === 1) {
      tube(across, 0, -(15 + kick), 0, 6.5, 18, 6.5, barrel);
      tube(across, 0, -(23 + kick), 0, 8.5, 4, 8.5, shade(barrel, -0.3));
    } else if (t.type === 2) {
      for (const z of [-3.6, 3.6]) box(head, 15, 5, z, 18, 3, 2.4, '#2c4c4a');
      tube(across, 0, -14, 0, 4, 18, 4, barrel, 0.85);
      ball(head, 23, 4, 0, 6, 6, 6, light, 1);
    } else if (t.type === 3) {
      tube(joint(head, -5, 12, 0, Math.PI / 2, Math.PI / 2), 0, 0, 0, 8, 15, 8, '#b5402a');
      tube(across, 0, -15, 0, 9, 13, 9, '#5c3226');
      tube(across, 0, -21, 0, 11, 4, 11, barrel, firing ? 0.7 : 0.15);
    } else if (t.type === 4) {
      const spin = joint(still, 0, 20, 0, 0, s.time * 1.2);
      tube(still, 0, 10, 0, 15, 8, 15, body);
      box(spin, 0, 0, 0, 25, 4, 5, barrel, 0.25);
      box(spin, 0, 0, 0, 5, 4, 25, barrel, 0.25);
      box(joint(spin, 0, 9, 0, 0.6, 0, 0.6), 0, 0, 0, 9, 9, 9, '#d8f0ff', firing ? 1 : 0.55);
    } else if (t.type === 5) {
      box(still, 0, 11, 0, 20, 8, 20, body);
      const pot = joint(still, 0, 14, 0, 0, t.angle);
      tube(joint(pot, 0, 0, 0, -0.35), 0, 9 + kick, 0, 14, 20, 14, barrel);
      tube(joint(pot, 0, 0, 0, -0.35), 0, 19 + kick, 0, 11, 0.8, 11, '#171d18');
    } else if (t.type === 6) {
      tube(still, 0, 11, 0, 17, 8, 17, body);
      tube(still, 0, 22, 0, 6, 18, 6, '#3a3358');
      for (const [y, w] of [[17, 15], [22, 13], [27, 11]]) tube(still, 0, y, 0, w, 2, w, barrel, firing ? 0.8 : 0.15);
      ball(still, 0, 35, 0, 12, 12, 12, firing ? '#ffffff' : barrel, firing ? 1 : 0.55);
      if (Math.random() < 0.08) bolt([t.x, 35, t.y], [t.x + rand(-16, 16), 12, t.y + rand(-16, 16)], light, 1);
    }
    const [gx, gy, gz] = t.type < 4 ? spotOf(head, 24, 4, 0) : [t.x, 26, t.y];
    glow(gx, gy, gz, firing ? 26 : 13, light, firing ? 0.75 : 0.3);
    if (t.hostile) {
      const on = Math.sin(s.ms / 130) > 0;
      tube(still, -10, 14, -10, 1.6, 26, 1.6, '#25100e');
      ball(still, -10, 28, -10, 6, 6, 6, '#ff5a3c', on ? 1 : 0.2);
      if (on) glow(t.x - 10, 28, t.y - 10, 18, '#ff5a3c', 0.7);
    }
  }
  function drawBot(b, s) {
    const t = place(b.x, 0, b.y, b.angle),
      blink = b.working ? Math.sin(s.ms / 60) > 0 : Math.sin(s.ms / 400) > 0;
    drawShadow(b.x, b.y, 11, s);
    for (const z of [-7, 7]) {
      box(t, 0, 3.5, z, 20, 7, 5, '#2b3235');
      for (let i = 0; i < 3; i++) box(t, -8 + ((i * 7 + b.step * 2) % 18), 7.2, z, 2, 1, 5.2, '#77837c');
    }
    box(t, -1, 10, 0, 15, 8, 12, '#d9b45a');
    box(t, 0, 18, 0, 11, 8, 12, '#e2c273');
    box(t, 5.4, 18, 0, 1, 4.5, 9, '#1b2a2c');
    for (const z of [-2.4, 2.4]) box(t, 6, 18, z, 0.6, 2.4, 2, '#7ff0e0', 1);
    limb(t, 4, 12, 9, 1.2 + (b.working ? Math.sin(s.ms / 40) * 0.25 : 0), 10, 3, '#9da999');
    tube(t, -3, 25, 0, 1.4, 7, 1.4, '#77837c');
    ball(t, -3, 29, 0, 4, 4, 4, '#7ff0e0', blink ? 1 : 0.2);
    if (blink) glow(b.x, 29, b.y, 12, '#7ff0e0', 0.6);
    if (b.working && b.goal) bolt([b.x, 14, b.y], [b.goal.x, 14, b.goal.y], '#9fe8ff', 1.2);
  }

  // A jagged line that changes shape every frame.
  function bolt(from, to, color, thick) {
    const steps = Math.max(2, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / 16));
    let last = from;
    for (let i = 1; i <= steps; i++) {
      const loose = i < steps ? 5 : 0,
        next = from.map((v, n) => v + ((to[n] - v) * i) / steps + rand(-loose, loose));
      bar(last, next, thick, '#ffffff');
      glow(...next, 5 + thick * 5, color, 0.55);
      last = next;
    }
  }
  function drawParticle(p) {
    if (p.points) {
      // Lightning starts at the top of the coil.
      p.points.forEach(([x, z], i) => {
        if (i) bolt([p.points[i - 1][0], i === 1 ? 35 : 20, p.points[i - 1][1]], [x, 20, z], p.color, 1.8);
      });
    } else if (p.beam) {
      const from = [p.x, 21, p.y],
        to = [p.tx, 21, p.ty],
        steps = Math.ceil(Math.hypot(p.tx - p.x, p.ty - p.y) / 14);
      bar(from, to, 4.5, p.color);
      bar(from, to, 2.4, '#ffffff');
      for (let i = 0; i <= steps; i++) glow(...from.map((v, n) => v + ((to[n] - v) * i) / steps), 15, p.color, 0.4);
    } else if (p.ring) {
      const k = clamp(p.life / 0.25, 0, 1),
        r = (p.radius || BLAST.radius) * (1 - k * 0.6);
      flat(p.x, p.y, r, r, p.color, 0.9, { ring: 7, add: true });
      if (p.color !== '#ffbe78') return;
      glow(p.x, 24, p.y, 100 * (1.3 - k * 0.5), '#ff7a2c', k * 0.9);
      glow(p.x, 24, p.y, 46, '#fff0c0', k);
      ball(place(p.x, 18, p.y), 0, 0, 0, r * 0.9, r * 0.8 * k, r * 0.9, '#ffb04c', 1);
    } else {
      // Loose bits fly up first and come down as they fade.
      const height = 12 + Math.sin(clamp(p.life / 0.6, 0, 1) * Math.PI) * 16;
      box(place(p.x, height, p.y, p.life * 9), 0, 0, 0, p.size, p.size, p.size, p.color, 0.75);
    }
  }
  function drawBullet(b) {
    if (b.friendly) {
      const speed = Math.hypot(b.vx, b.vy) || 1,
        dx = b.vx / speed,
        dz = b.vy / speed;
      bar([b.x - dx * 14, GUN + 2, b.y - dz * 14], [b.x + dx * 4, GUN + 2, b.y + dz * 4], 2, b.color);
      glow(b.x, GUN + 2, b.y, 9, b.color, 0.7);
    } else {
      ball(place(b.x, 20, b.y), 0, 0, 0, 11, 11, 11, b.color, 0.9);
      glow(b.x, 20, b.y, 20, b.color, 0.6);
      flat(b.x, b.y, 9, 7, '#000000', 0.5);
    }
  }
  function drawShell(shell) {
    const k = shell.time / SHELL.flight,
      x = shell.x + (shell.tx - shell.x) * k,
      z = shell.y + (shell.ty - shell.y) * k,
      height = 30 * (1 - k) + Math.sin(k * Math.PI) * 120 + 5,
      r = SHELL.radius * (1 - k * 0.4);
    flat(shell.tx, shell.ty, r, r, shell.hostile ? '#ff5a3c' : '#ffd27a', 0.3 + k * 0.6, { ring: 3, add: true });
    flat(x, z, 9, 8, '#000000', 0.5);
    ball(place(x, height, z), 0, 0, 0, 11, 11, 11, '#4b4a3c');
    glow(x, height, z, 13, '#ffe0a0', 0.7);
  }
  function drawCloud(c, s) {
    const { color } = POTIONS[c.potion],
      // Spreads quickly, then thins out during its last second.
      size = CLOUD.radius * Math.min(1, 0.4 + (CLOUD.time - c.time) * 2),
      strength = clamp(c.time, 0, 1);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + s.time * 0.4,
        far = size * 0.68 * Math.sqrt((i + 0.5) / 9),
        r = size * (0.5 + Math.sin(s.time * 2 + i * 2) * 0.05);
      puff(c.x + Math.cos(a) * far, 10 + (i % 3) * 7, c.y + Math.sin(a) * far, r, color, 0.26 * strength);
    }
    // The edge shows exactly how far the cloud reaches.
    flat(c.x, c.y, size, size, color, 0.8 * strength, { ring: 2.5 });
  }
  function drawPickup(p, s) {
    const t = place(p.x, 9 + Math.sin(s.time * 3 + p.x) * 2, p.y, s.time * 2 + p.x);
    flat(p.x, p.y, 9, 8, '#000000', 0.5);
    box(t, 0, 0, 0, 10, 5, 10, '#c98a45', 0.25);
    box(joint(t, 0, 0, 0, 0, Math.PI / 4), 0, 0, 0, 10, 4, 10, '#f2c66e', 0.35);
    tube(t, 0, 0.6, 0, 4, 6, 4, '#fff0ab', 0.7);
    glow(p.x, 10, p.y, 14, '#ffcb5c', 0.35);
  }
  function drawSwitches(s) {
    if (!s.switches) return;
    POWER.spots.forEach((spot, i) => {
      const held = s.switches.held[i],
        color = held ? '#9fe08a' : '#ffcf5c',
        t = place(spot.x, 0, spot.y);
      flat(spot.x, spot.y, POWER.reach, POWER.reach, color, held ? 1 : 0.6 + Math.sin(s.ms / 150) * 0.35, { ring: 4, add: true });
      box(t, 0, 1.5, 0, 22, 3, 22, '#2b362d');
      limb(joint(t, 0, 2, 0), 0, 0, 0, held ? 2.6 : 3.7, 20, 3, '#9da999', { end: color, endSize: 6 });
      glow(spot.x, 20, spot.y, 26, color, 0.5);
    });
  }
  function drawVents(s) {
    s.map.vents.forEach(([x, z], i) => {
      const state = s.ventState(i);
      if (state === 'warn') glow(x, 5, z, 44, '#ff5a2c', 0.5 + Math.sin(s.ms / 70) * 0.2);
      if (state !== 'burst') return;
      for (let n = 0; n < 9; n++) {
        const k = (s.time * 1.8 + n / 9) % 1;
        puff(x + Math.sin(n * 5) * 12 * k, k * 95, z + Math.cos(n * 7) * 8 * k, 14 + k * 28, '#e8ddd0', (1 - k) * 0.5, { lit: true });
      }
    });
  }
  function drawEffects(s) {
    const { debris, smoke, rings } = s.effects.items();
    for (const bit of debris) {
      const wet = bit.kind === 'blood';
      box(
        joint(place(bit.x, bit.z + 1, bit.y, bit.turn), 0, 0, 0, wet ? 0 : bit.turn),
        0, 0, 0,
        bit.kind === 'drip' ? 1.2 : bit.w,
        bit.kind === 'drip' ? 7 : bit.h,
        bit.kind === 'drip' ? 1.2 : bit.w * 0.8,
        bit.color,
        bit.kind === 'spark' ? 1 : bit.kind === 'drip' ? 0.35 : 0,
      );
    }
    // Smoke rises while it lives.
    for (const p of smoke)
      puff(p.x, 14 + (p.max - p.life) * 20, p.y, p.r * 1.2, p.color, p.alpha * Math.sin(Math.min(1, p.life / p.max) * Math.PI * 0.5), {
        lit: true,
      });
    for (const r of rings) flat(r.x, r.y, 2 + r.age * 16, 2 + r.age * 16, '#b5dbe2', (1 - r.age / 0.7) * 0.6, { ring: 1.2 });
    s.effects.eachDust(s.beamAt, (x, z, size, alpha, i) => glow(x, 8 + ((i * 7) % 34), z, size * 2.2, '#fff1d0', alpha * 1.4));
  }
  function drawEmbers(s) {
    for (let i = 0; i < 26; i++) {
      const t = (s.ms / (3500 + scatter(i) * 3000) + scatter(i + 30)) % 1,
        x = arena.x + 20 + scatter(i + 60) * (arena.w - 40) + Math.sin(s.ms / 600 + i) * 10,
        z = arena.y + 20 + scatter(i + 90) * (arena.h - 40);
      glow(x, t * 90, z, 4, '#ffa14d', Math.sin(t * Math.PI));
    }
  }
  function drawLamps(s) {
    for (const [x, z] of s.map.lamps.filter(byWall)) {
      glow(x, LAMP - 3, z, 34, s.map.palette.lamp, 0.55 * s.lampPower);
      glow(x, LAMP - 3, z, 12, '#ffffff', 0.8 * s.lampPower);
    }
  }
  // What you are about to build, and how far it reaches.
  function drawPlan({ hovered, range, tile, color }) {
    if (hovered) flat(hovered.x, hovered.y, range, range, '#ffd86b', 0.55, { ring: 2 });
    if (!tile) return;
    box(place(tile.x, 1, tile.y), 0, 0, 0, 31, 1.6, 31, color, 0.7);
    for (const x of [-14, 14]) for (const z of [-14, 14]) box(place(tile.x + x, 9, tile.y + z), 0, 0, 0, 2, 17, 2, color, 0.7);
    flat(tile.x, tile.y, range, range, color, 0.55, { ring: 2 });
  }

  // s holds the state of the game, and what game.js already worked out for this frame.
  return function draw(s) {
    const { theme } = s.map;
    engine.clear();
    engine.showStill((rooms[theme] ??= engine.keep(() => buildRoom(s.map))));
    for (const c of s.corpses) drawCorpse(c, s);
    for (const p of s.pickups) drawPickup(p, s);
    for (const t of s.towers) drawTurret(t, s);
    for (const e of s.standing) drawEnemy(e, s);
    for (const b of s.bots) if (b.inside) drawBot(b, s);
    for (const p of s.here) drawPlayer(p, s);
    for (const c of s.clouds) drawCloud(c, s);
    for (const shell of s.shells) drawShell(shell);
    for (const b of s.bullets) drawBullet(b);
    for (const p of s.particles) drawParticle(p);
    if (s.players.length > 1)
      for (const p of s.here) {
        if (!p.down) continue;
        flat(p.x, p.y, REVIVE.reach, REVIVE.reach, '#ff5a3c', 0.5 + Math.sin(s.ms / 180) * 0.2, { ring: 4 });
        const done = (p.revive / REVIVE.time) * REVIVE.reach;
        if (done > 1) flat(p.x, p.y, done, done, '#9fe08a', 0.35, { ring: -1 });
      }
    drawEffects(s);
    drawVents(s);
    drawSwitches(s);
    drawLamps(s);
    if (theme === 'boiler') drawEmbers(s);
    if (s.plan) drawPlan(s.plan);
    forgetFacings(s.time);
    engine.render(s.time, s.map.water);
  };
};
