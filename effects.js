// Blood, debris, smoke, drips and dust. All of it is only for show and never changes the rules.
// Whatever lands on the floor is painted onto one picture, so a messy room costs nothing extra to draw.
window.createEffects = ({ W, H, arena, hitsWall }) => {
  const MARK_SCALE = 1.5,
    GRAVITY = 520,
    BLOOD = ['#5e1511', '#74201a', '#471010'],
    // How much there is of everything, for each level of detail.
    LIMITS = [
      { share: 0.35, debris: 70, smoke: 14, dust: 0 },
      { share: 0.7, debris: 180, smoke: 40, dust: 0 },
      { share: 1, debris: 320, smoke: 80, dust: 70 },
    ];
  let limits = LIMITS[2],
    debris = [],
    smoke = [],
    rings = [],
    fadeTimer = 0,
    dripTimer = 0,
    steamTimer = 0,
    time = 0,
    // Whether the marks changed since the 3D view last copied them.
    changed = true;
  const rand = (a, b) => a + Math.random() * (b - a),
    pick = (list) => list[Math.floor(Math.random() * list.length)],
    some = (n) => Math.max(1, Math.round(n * limits.share));

  const marks = document.createElement('canvas');
  marks.width = W * MARK_SCALE;
  marks.height = H * MARK_SCALE;
  const floor = marks.getContext('2d');
  floor.scale(MARK_SCALE, MARK_SCALE);

  const softSprites = {};
  function soft(color) {
    if (softSprites[color]) return softSprites[color];
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 64;
    const g = sprite.getContext('2d'),
      fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, color);
    fade.addColorStop(0.5, color + '80');
    fade.addColorStop(1, color + '00');
    g.fillStyle = fade;
    g.fillRect(0, 0, 64, 64);
    return (softSprites[color] = sprite);
  }
  function blob(x, y, r, color, alpha, squash = 0.65) {
    changed = true;
    floor.globalAlpha = alpha;
    floor.fillStyle = color;
    floor.beginPath();
    floor.ellipse(x, y, r, r * squash, 0, 0, 7);
    floor.fill();
    floor.globalAlpha = 1;
  }
  function throwBit(bit) {
    if (debris.length < limits.debris) debris.push({ z: 14, turn: rand(0, 6), spin: rand(-14, 14), ...bit });
  }
  function puff(x, y, r, color, alpha, life, vx = rand(-8, 8), vy = rand(-22, -8)) {
    if (smoke.length < limits.smoke) smoke.push({ x, y, r, color, alpha, life, max: life, vx, vy });
  }
  function bleed(x, y, angle, n, speed, spread) {
    for (let i = 0; i < some(n); i++) {
      const a = angle + rand(-spread, spread),
        v = rand(0.25, 1) * speed,
        size = rand(1.5, 3.5);
      throwBit({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        vz: rand(10, 110),
        w: size,
        h: size,
        color: pick(BLOOD),
        kind: 'blood',
      });
    }
  }

  function land(bit) {
    if (bit.kind === 'blood') blob(bit.x, bit.y, bit.w * rand(0.8, 1.8), bit.color, 0.75);
    else if (bit.kind === 'drip') rings.push({ x: bit.x, y: bit.y, age: 0 });
    else if (bit.kind !== 'spark') {
      changed = true;
      floor.save();
      floor.translate(bit.x, bit.y);
      floor.rotate(bit.turn);
      floor.fillStyle = '#00000066';
      floor.fillRect(-bit.w / 2 + 0.7, -bit.h / 2 + 0.9, bit.w, bit.h);
      floor.fillStyle = bit.color;
      floor.fillRect(-bit.w / 2, -bit.h / 2, bit.w, bit.h);
      floor.restore();
    }
  }
  function updateDebris(dt) {
    debris = debris.filter((bit) => {
      const x = bit.x + bit.vx * dt,
        y = bit.y + bit.vy * dt;
      if (hitsWall(x, y)) {
        // Blood sticks to the wall. Hard things bounce off.
        if (bit.kind === 'blood') {
          blob(x, y, bit.w * 1.2, bit.color, 0.8, 1.3);
          return false;
        }
        bit.vx *= -0.35;
        bit.vy *= -0.35;
      } else {
        bit.x = x;
        bit.y = y;
      }
      bit.vz -= GRAVITY * dt;
      bit.z += bit.vz * dt;
      bit.turn += bit.spin * dt;
      if (bit.z > 0) return true;
      if (bit.kind || Math.abs(bit.vz) < 50) {
        land(bit);
        return false;
      }
      bit.z = 0;
      bit.vz *= -0.42;
      bit.vx *= 0.55;
      bit.vy *= 0.55;
      bit.spin *= 0.6;
      return true;
    });
  }

  return {
    setDetail: (level) => (limits = LIMITS[level]),
    clear() {
      debris = [];
      smoke = [];
      rings = [];
      floor.clearRect(0, 0, W, H);
      changed = true;
    },
    hurt: (x, y, angle, big) => bleed(x, y, angle, big ? 7 : 4, 190, 0.55),
    kill(x, y, angle) {
      bleed(x, y, angle, 14, 260, 0.8);
      // One wet splash away from the shot.
      for (let i = 0; i < 6; i++) {
        const far = i * rand(3, 7);
        blob(
          x + Math.cos(angle) * far + rand(-5, 5),
          y + 9 + Math.sin(angle) * far * 0.8 + rand(-4, 4),
          rand(4, 10) - i * 0.8,
          pick(BLOOD),
          0.6,
        );
      }
    },
    gibs(x, y) {
      for (let i = 0; i < some(16); i++) {
        const a = rand(0, 7),
          v = rand(60, 260),
          size = rand(3, 7);
        throwBit({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          vz: rand(80, 230),
          w: size,
          h: size * 0.7,
          color: pick(['#74201a', '#8d9a72', '#5e1511', '#8a5a3a']),
        });
      }
    },
    chip(x, y, angle) {
      blob(x, y, 2.2, '#07090a', 0.85, 1);
      for (let i = 0; i < some(4); i++) {
        const a = angle + Math.PI + rand(-0.9, 0.9),
          v = rand(30, 130);
        throwBit({
          x: x - Math.cos(angle) * 6,
          y: y - Math.sin(angle) * 6,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          vz: rand(20, 120),
          w: rand(1, 3),
          h: rand(1, 2.5),
          color: pick(['#8b908c', '#6a706d', '#a5a79c']),
        });
      }
      puff(x, y, 7, '#9a9d98', 0.3, 0.5);
    },
    casing(x, y, angle) {
      const a = angle + Math.PI / 2 + rand(-0.4, 0.4),
        v = rand(50, 95);
      throwBit({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        vz: rand(70, 130),
        w: 3.4,
        h: 1.5,
        color: '#d9a84a',
      });
    },
    blast(x, y, radius) {
      changed = true;
      floor.globalAlpha = 0.8;
      floor.drawImage(soft('#060504'), x - radius * 0.7, y - radius * 0.5, radius * 1.4, radius);
      floor.globalAlpha = 1;
      for (let i = 0; i < some(12); i++)
        puff(
          x + rand(-0.4, 0.4) * radius,
          y + rand(-0.3, 0.3) * radius,
          rand(14, 28),
          i % 3 ? '#3b3833' : '#6d675e',
          0.55,
          rand(0.8, 2),
          rand(-26, 26),
          rand(-46, -8),
        );
      for (let i = 0; i < some(14); i++) {
        const a = rand(0, 7),
          v = rand(80, 330);
        throwBit({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          vz: rand(60, 220),
          w: 2.5,
          h: 2,
          color: pick(['#ffd27a', '#ff9447', '#fff0c0']),
          kind: 'spark',
        });
      }
    },
    // theme decides how the empty room behaves. isFree tells whether a drop can land somewhere.
    update(dt, theme) {
      time += dt;
      updateDebris(dt);
      for (const s of smoke) {
        s.life -= dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.r += dt * 13;
      }
      smoke = smoke.filter((s) => s.life > 0);
      for (const r of rings) r.age += dt;
      rings = rings.filter((r) => r.age < 0.7);
      // Old marks slowly dry up, so long floors do not end up all red.
      fadeTimer += dt;
      if (fadeTimer > 4) {
        fadeTimer = 0;
        changed = true;
        floor.globalCompositeOperation = 'destination-out';
        floor.globalAlpha = 0.05;
        floor.fillRect(0, 0, W, H);
        floor.globalCompositeOperation = 'source-over';
        floor.globalAlpha = 1;
      }
      dripTimer -= dt;
      if (theme !== 'boiler' && dripTimer <= 0) {
        dripTimer = rand(0.2, theme === 'drain' ? 0.6 : 1.8);
        const x = rand(arena.x + 20, arena.x + arena.w - 20),
          y = rand(arena.y + 40, arena.y + arena.h - 20);
        if (!hitsWall(x, y))
          throwBit({
            x,
            y,
            z: 150,
            vx: 0,
            vy: 0,
            vz: -40,
            w: 1.2,
            h: 6,
            turn: 0,
            spin: 0,
            color: '#a9d3dc',
            kind: 'drip',
          });
      }
      steamTimer -= dt;
      if (steamTimer <= 0) {
        steamTimer = theme === 'boiler' ? 0.16 : 0.35;
        // Three leaking pipes in the back wall.
        const x = [210, 502, 770][Math.floor(rand(0, 3))];
        puff(x + rand(-4, 4), arena.y + 14, 9, '#b9c4c4', 0.2, rand(1.2, 2.4), rand(-6, 6), rand(6, 26));
      }
    },
    // For the 3D view, which draws all of this in its own way.
    items: () => ({ debris, smoke, rings }),
    marks,
    takeChange() {
      const was = changed;
      changed = false;
      return was;
    },
    drawFloor: (ctx) => ctx.drawImage(marks, 0, 0, W, H),
    drawDebris(ctx) {
      ctx.strokeStyle = '#b5dbe2';
      ctx.lineWidth = 1;
      for (const r of rings) {
        ctx.globalAlpha = (1 - r.age / 0.7) * 0.6;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, 2 + r.age * 16, 1 + r.age * 8, 0, 0, 7);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (const bit of debris) {
        ctx.save();
        ctx.translate(bit.x, bit.y - bit.z);
        ctx.rotate(bit.turn);
        ctx.fillStyle = bit.color;
        ctx.fillRect(-bit.w / 2, -bit.h / 2, bit.w, bit.h);
        ctx.restore();
      }
    },
    drawSmoke(ctx) {
      for (const s of smoke) {
        ctx.globalAlpha = s.alpha * Math.sin(Math.min(1, s.life / s.max) * Math.PI * 0.5);
        ctx.drawImage(soft(s.color), s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
      }
      ctx.globalAlpha = 1;
    },
    // Dust only shows where a flashlight shines. inBeam returns how brightly, from 0 to 1.
    drawDust(ctx, inBeam) {
      ctx.fillStyle = '#fff1d0';
      this.eachDust(inBeam, (x, y, size, alpha) => {
        ctx.globalAlpha = alpha;
        ctx.fillRect(x, y, size, size);
      });
      ctx.globalAlpha = 1;
    },
    eachDust(inBeam, draw) {
      for (let i = 0; i < limits.dust; i++) {
        const x = arena.x + ((i * 137.5 + time * (5 + (i % 5) * 2)) % arena.w),
          y = arena.y + ((i * 71.3 + time * (3 + (i % 7))) % arena.h) + Math.sin(time * 0.8 + i) * 6,
          light = inBeam(x, y);
        if (light <= 0) continue;
        draw(x, y, 0.8 + (i % 3) * 0.5, light * (0.35 + 0.3 * Math.sin(time * 2 + i * 3)), i);
      }
    },
  };
};
