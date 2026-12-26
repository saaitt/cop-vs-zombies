// A small WebGL renderer: blocks, cylinders and balls, soft sprites, one floor and a tilted camera.
// It knows nothing about the game. scene.js decides what to draw with it.
// In 3D, x goes right, y goes up, and z is the y of the rules. One unit is one unit of the room.
window.createEngine = (canvas, { W, H }) => {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  // Both programs take their light from the picture of the light on the floor that game.js draws.
  // dark says how much of the room is hidden there, tint is the color of the lamps.
  const LIGHT = `
    uniform sampler2D dark;
    uniform sampler2D tint;
    vec3 lit(vec3 color, vec2 spot) {
      vec2 uv = clamp(spot / vec2(${W}.0, ${H}.0), 0.001, 0.999);
      vec4 d = texture(dark, uv);
      vec3 c = color * (1.0 - d.a) * 1.2 + d.rgb * 0.5 + texture(tint, uv).rgb * (color * 1.3 + 0.1);
      // Very bright spots level off instead of turning plain white.
      vec3 over = max(c - 0.6, 0.0);
      return min(c, 0.6) + over / (1.0 + over * 2.2);
    }
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }`;
  const HEAD = `#version 300 es
    precision highp float;
    uniform mat4 view;`;

  const solidProgram = program(
    `${HEAD}
    in vec3 corner;
    in vec3 normal;
    in vec3 ax; in vec3 ay; in vec3 az; in vec3 at;
    in vec4 color;
    in float material;
    out vec3 spot; out vec3 side; out vec3 inside; out vec4 paint;
    flat out float kind; flat out vec3 facing;
    void main() {
      vec3 size = vec3(length(ax), length(ay), length(az));
      spot = ax * corner.x + ay * corner.y + az * corner.z + at;
      vec3 n = normal / max(size * size, 1e-6);
      side = normalize(ax * n.x + ay * n.y + az * n.z);
      inside = corner * size;
      facing = normal;
      paint = color;
      kind = material;
      gl_Position = view * vec4(spot, 1.0);
    }`,
    `${HEAD}
    in vec3 spot; in vec3 side; in vec3 inside; in vec4 paint;
    flat in float kind; flat in vec3 facing;
    out vec4 result;
    ${LIGHT}
    void main() {
      vec3 n = normalize(side), color = paint.rgb;
      vec2 face = abs(facing.y) > 0.5 ? inside.xz : abs(facing.x) > 0.5 ? inside.zy : inside.xy;
      if (kind > 0.5) {
        // Masonry. The top of a wall is plain worn stone.
        if (abs(n.y) < 0.5) {
          vec2 b = vec2(abs(n.x) > 0.5 ? spot.z : spot.x, spot.y) / vec2(15.0, 7.0);
          b.x += mod(floor(b.y), 2.0) * 0.5;
          vec2 seam = smoothstep(vec2(0.0), vec2(0.09, 0.18), fract(b));
          color *= (0.8 + 0.4 * hash(floor(b))) * mix(0.42, 1.0, min(seam.x, seam.y));
        } else color *= 0.85 + 0.25 * hash(floor(spot.xz / 2.0));
        color *= 0.9 + 0.2 * hash(floor(spot.xz + spot.y * 1.7));
      } else color *= 0.93 + 0.14 * hash(floor(face / 1.6) + facing.xz * 7.0);
      // Lit from above, a little more from the side you look from, and dark close to the floor.
      float shape = 0.66 + 0.4 * max(n.y, 0.0) + 0.16 * n.z - 0.1 * n.x;
      shape *= mix(0.6, 1.0, smoothstep(0.0, 16.0, spot.y));
      // Looking for light just outside the surface makes the side towards a lamp the bright one.
      vec3 shown = lit(color, spot.xz + n.xz * 9.0) * shape;
      result = vec4(mix(shown, paint.rgb, min(paint.a, 1.0)), 1.0);
    }`,
  );
  const floorProgram = program(
    `${HEAD}
    in vec3 corner;
    out vec2 spot;
    void main() {
      spot = corner.xz;
      gl_Position = view * vec4(corner, 1.0);
    }`,
    `${HEAD}
    in vec2 spot;
    out vec4 result;
    uniform sampler2D art;
    uniform sampler2D marks;
    uniform vec4 water[2];
    uniform float time;
    ${LIGHT}
    void main() {
      vec2 room = vec2(${W}.0, ${H}.0), at = spot;
      bool wet = false;
      for (int i = 0; i < 2; i++) {
        vec4 w = water[i];
        if (spot.x > w.x && spot.y > w.y && spot.x < w.x + w.z && spot.y < w.y + w.w) wet = true;
      }
      float wave = 0.0;
      if (wet) {
        wave = sin(spot.x * 0.13 + time * 1.7) + sin(spot.y * 0.19 - time * 1.3) + sin((spot.x + spot.y) * 0.08 + time);
        at += vec2(wave, sin(spot.x * 0.1 + time)) * 1.6;
      }
      vec3 color = texture(art, at / room).rgb;
      vec4 mark = texture(marks, spot / room);
      color = color * (1.0 - mark.a * (wet ? 0.4 : 1.0)) + mark.rgb * (wet ? 0.4 : 1.0);
      if (wet) color += smoothstep(1.9, 2.8, wave) * vec3(0.25, 0.4, 0.34);
      result = vec4(lit(color, spot), 1.0);
    }`,
  );
  // Sprites either lie flat on the floor or face the camera.
  const spriteProgram = program(
    `${HEAD}
    uniform vec3 right;
    uniform vec3 up;
    in vec2 corner;
    in vec3 at;
    in vec3 size;
    in vec4 color;
    in vec4 kind;
    out vec2 place; out vec4 paint; out vec2 spot; out float width;
    flat out vec4 mode;
    void main() {
      float c = cos(size.z), s = sin(size.z);
      vec2 p = corner * size.xy;
      p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
      vec3 world = at + (kind.x > 0.5 ? vec3(p.x, 0.0, p.y) : right * p.x + up * p.y);
      place = corner;
      paint = color;
      mode = kind;
      width = kind.w / max(size.x, 1.0);
      spot = at.xz;
      gl_Position = view * vec4(world, 1.0);
    }`,
    `${HEAD}
    in vec2 place; in vec4 paint; in vec2 spot; in float width;
    flat in vec4 mode;
    out vec4 result;
    ${LIGHT}
    void main() {
      float d = length(place), a;
      if (mode.w > 0.0) a = smoothstep(1.0, 1.0 - width * 0.4, d) * smoothstep(1.0 - width * 1.4, 1.0 - width, d);
      else if (mode.w < 0.0) a = smoothstep(1.0, 0.86, d);
      else a = pow(max(0.0, 1.0 - d), 1.4);
      a *= paint.a;
      if (a < 0.004) discard;
      vec3 color = mode.z > 0.5 ? lit(paint.rgb, spot) : paint.rgb;
      // A light only adds, anything else also covers what is behind it.
      result = vec4(color * a, mode.y > 0.5 ? 0.0 : a);
    }`,
  );

  function program(vertex, fragment) {
    const p = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost())
        throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p, shader);
    }
    gl.linkProgram(p);
    const found = {};
    return {
      use: () => gl.useProgram(p),
      attribute: (name) => gl.getAttribLocation(p, name),
      uniform: (name) => (found[name] ??= gl.getUniformLocation(p, name)),
    };
  }

  // Shapes, all one unit wide and centered on zero.
  function boxShape() {
    const points = [];
    for (const axis of [0, 1, 2])
      for (const sign of [-1, 1]) {
        const corner = (u, v) => {
          const p = [0, 0, 0];
          p[axis] = sign / 2;
          p[(axis + 1) % 3] = (u * sign) / 2;
          p[(axis + 2) % 3] = v / 2;
          return p;
        };
        const n = [0, 0, 0];
        n[axis] = sign;
        for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) points.push(...corner(u, v), ...n);
      }
    return points;
  }
  function turnedShape(profile, steps) {
    // profile: [radius, height, normal outwards, normal up] from bottom to top.
    const points = [],
      put = ([r, y, out, up], a) => points.push(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a) * out, up, Math.sin(a) * out);
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2,
        b = ((i + 1) / steps) * Math.PI * 2;
      for (let n = 0; n + 1 < profile.length; n += 1) {
        const low = profile[n],
          high = profile[n + 1];
        for (const [end, angle] of [[low, a], [high, a], [high, b], [low, a], [high, b], [low, b]]) put(end, angle);
      }
    }
    return points;
  }
  const arc = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 6 - 0.5) * Math.PI;
    return [Math.cos(a) / 2, Math.sin(a) / 2, Math.cos(a), Math.sin(a)];
  });
  const SHAPES = {
    box: boxShape(),
    tube: turnedShape([[0.5, -0.5, 1, 0], [0.5, 0.5, 1, 0], [0.5, 0.5, 0, 1], [0, 0.5, 0, 1]], 12),
    ball: turnedShape(arc, 10),
  };
  const NAMES = Object.keys(SHAPES),
    SOLID_SIZE = 17,
    SPRITE_SIZE = 14;

  function makeBuffer(data, usage = gl.STATIC_DRAW) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    if (data) gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    return buffer;
  }
  function pointTo(shader, list, stride, divisor) {
    let offset = 0;
    for (const [name, size] of list) {
      const place = shader.attribute(name);
      if (place >= 0) {
        gl.enableVertexAttribArray(place);
        gl.vertexAttribPointer(place, size, gl.FLOAT, false, stride * 4, offset * 4);
        gl.vertexAttribDivisor(place, divisor);
      }
      offset += size;
    }
  }
  const shapeBuffers = Object.fromEntries(
    NAMES.map((name) => [name, { buffer: makeBuffer(new Float32Array(SHAPES[name])), count: SHAPES[name].length / 6 }]),
  );

  // A growing list of things that are drawn together in one go.
  function makeBatch(stride, connect) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffer = makeBuffer(null);
    connect(buffer);
    gl.bindVertexArray(null);
    let data = new Float32Array(stride * 256),
      space = 0;
    return {
      count: 0,
      // Returns where to write the next one.
      next() {
        if ((this.count + 1) * stride > data.length) {
          const bigger = new Float32Array(data.length * 2);
          bigger.set(data);
          data = bigger;
        }
        return this.count++ * stride;
      },
      get data() {
        return data;
      },
      upload() {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        if (space < data.length) {
          gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
          space = data.length;
        }
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, this.count * stride);
      },
      draw(points) {
        if (!this.count) return;
        gl.bindVertexArray(vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, points, this.count);
      },
    };
  }
  const makeSolids = () =>
    Object.fromEntries(
      NAMES.map((name) => [
        name,
        makeBatch(SOLID_SIZE, (buffer) => {
          gl.bindBuffer(gl.ARRAY_BUFFER, shapeBuffers[name].buffer);
          pointTo(solidProgram, [['corner', 3], ['normal', 3]], 6, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          pointTo(
            solidProgram,
            [['ax', 3], ['ay', 3], ['az', 3], ['at', 3], ['color', 4], ['material', 1]],
            SOLID_SIZE,
            1,
          );
        }),
      ]),
    );
  const square = makeBuffer(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]));
  const makeSprites = () =>
    makeBatch(SPRITE_SIZE, (buffer) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, square);
      pointTo(spriteProgram, [['corner', 2]], 2, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      pointTo(spriteProgram, [['at', 3], ['size', 3], ['color', 4], ['kind', 4]], SPRITE_SIZE, 1);
    });
  const moving = makeSolids(),
    flats = makeSprites(),
    puffs = makeSprites();
  let solids = moving,
    still = null;

  const floorShape = gl.createVertexArray();
  gl.bindVertexArray(floorShape);
  makeBuffer(new Float32Array([0, 0, 0, W, 0, 0, W, 0, H, 0, 0, 0, W, 0, H, 0, 0, H]));
  pointTo(floorProgram, [['corner', 3]], 3, 0);
  gl.bindVertexArray(null);

  // Pictures
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  function makePicture(unit, detailed) {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, detailed ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (detailed && sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return (source) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      if (detailed) gl.generateMipmap(gl.TEXTURE_2D);
    };
  }
  const UNITS = { dark: 0, tint: 1, art: 2, marks: 3 },
    setDark = makePicture(UNITS.dark, false),
    setTint = makePicture(UNITS.tint, false),
    setArt = makePicture(UNITS.art, true),
    setMarks = makePicture(UNITS.marks, false);

  const colors = {};
  function rgb(hex) {
    return (colors[hex] ??= [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));
  }

  // Places are three directions and a position: [forward, up, right, position], three numbers each.
  // A figure looks along its own x.
  function place(x, height, z, angle = 0, scale = 1) {
    const c = Math.cos(angle) * scale,
      s = Math.sin(angle) * scale;
    return [c, 0, s, 0, scale, 0, -s, 0, c, x, height, z];
  }
  // A joint: moves inside the given place, then turns. lift raises the front, roll leans to a side.
  function joint(t, x, y, z, lift = 0, yaw = 0, roll = 0) {
    let a = [t[0], t[1], t[2]],
      b = [t[3], t[4], t[5]],
      c = [t[6], t[7], t[8]];
    const at = [0, 1, 2].map((i) => a[i] * x + b[i] * y + c[i] * z + t[9 + i]),
      mix = (p, q, angle) => {
        const k = Math.cos(angle),
          s = Math.sin(angle);
        return [p.map((v, i) => v * k + q[i] * s), q.map((v, i) => v * k - p[i] * s)];
      };
    if (yaw) [a, c] = mix(a, c, yaw);
    if (lift) [a, b] = mix(a, b, lift);
    if (roll) [b, c] = mix(b, c, roll);
    return [...a, ...b, ...c, ...at];
  }
  // light: 0 needs light to be seen, 1 shines by itself.
  function solid(shape, t, x, y, z, w, h, d, color, light = 0, material = 0) {
    const batch = solids[shape],
      i = batch.next(),
      o = batch.data,
      [r, g, b] = rgb(color);
    for (let n = 0; n < 3; n++) {
      o[i + n] = t[n] * w;
      o[i + 3 + n] = t[3 + n] * h;
      o[i + 6 + n] = t[6 + n] * d;
      o[i + 9 + n] = t[n] * x + t[3 + n] * y + t[6 + n] * z + t[9 + n];
    }
    o[i + 12] = r;
    o[i + 13] = g;
    o[i + 14] = b;
    o[i + 15] = light;
    o[i + 16] = material;
  }
  const box = (...args) => solid('box', ...args),
    tube = (...args) => solid('tube', ...args),
    ball = (...args) => solid('ball', ...args);
  // A straight bar between two points [x, height, z].
  function bar(from, to, thick, color, light = 1) {
    const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]],
      length = Math.hypot(...d);
    if (length < 0.01) return;
    const a = d.map((v) => v / length),
      flat = Math.hypot(a[0], a[2]) || 1e-4,
      c = [-a[2] / flat, 0, a[0] / flat],
      b = [c[1] * a[2] - c[2] * a[1], c[2] * a[0] - c[0] * a[2], c[0] * a[1] - c[1] * a[0]];
    box([...a, ...b, ...c, ...from], length / 2, 0, 0, length, thick, thick, color, light);
  }
  function sprite(batch, lying, x, y, z, w, h, color, alpha, { add = false, lit = false, turn = 0, ring = 0 } = {}) {
    const i = batch.next(),
      [r, g, b] = rgb(color);
    batch.data.set([x, y, z, w, h, turn, r, g, b, alpha, lying ? 1 : 0, add ? 1 : 0, lit ? 1 : 0, ring], i);
  }
  // On the floor. ring is the thickness of a circle, and -1 fills it.
  const flat = (x, z, w, h, color, alpha, options) => sprite(flats, true, x, 0.4, z, w, h, color, alpha, options),
    puff = (x, y, z, r, color, alpha, options) => sprite(puffs, false, x, y, z, r, r, color, alpha, options),
    glow = (x, y, z, r, color, alpha) => sprite(puffs, false, x, y, z, r, r, color, alpha, { add: true });

  // Camera
  const PITCH = (57 * Math.PI) / 180,
    SPREAD = Math.tan((15 * Math.PI) / 180),
    NEAR = 80,
    FAR = 3000,
    right = [1, 0, 0],
    up = [0, Math.cos(PITCH), -Math.sin(PITCH)],
    ahead = [0, -Math.sin(PITCH), -Math.cos(PITCH)],
    eye = [0, 0, 0],
    view = new Float32Array(16);
  // The part of the canvas that shows the room, in pixels from the bottom left.
  let frame = { x: 0, y: 0, w: 1, h: 1 },
    aspect = 1;
  // How far the camera has to be to show this many units from left to right.
  const distanceFor = (width) => width / (2 * SPREAD * aspect);
  function aim(x, z, distance) {
    eye[0] = x;
    eye[1] = Math.sin(PITCH) * distance;
    eye[2] = z + Math.cos(PITCH) * distance;
    const wide = 1 / (SPREAD * aspect),
      tall = 1 / SPREAD,
      near = (FAR + NEAR) / (FAR - NEAR),
      shift = (2 * FAR * NEAR) / (FAR - NEAR),
      dot = (v) => v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2];
    for (let i = 0; i < 3; i++) {
      view[i * 4] = right[i] * wide;
      view[i * 4 + 1] = up[i] * tall;
      view[i * 4 + 2] = ahead[i] * near;
      view[i * 4 + 3] = ahead[i];
    }
    view[12] = -dot(right) * wide;
    view[13] = -dot(up) * tall;
    view[14] = -dot(ahead) * near - shift;
    view[15] = -dot(ahead);
  }
  // Where a point shows: x and y from 0 to 1, starting at the top left, and pixels per unit there.
  function project(x, height, z) {
    const at = (i) => view[i] * x + view[4 + i] * height + view[8 + i] * z + view[12 + i],
      depth = at(3);
    return { x: (at(0) / depth + 1) / 2, y: (1 - at(1) / depth) / 2, scale: 1 / (depth * 2 * SPREAD * aspect) };
  }
  // The point at that height which shows at x, y (from 0 to 1).
  function pick(x, y, height) {
    const a = (x * 2 - 1) * SPREAD * aspect,
      b = (1 - y * 2) * SPREAD,
      ray = [0, 1, 2].map((i) => ahead[i] + right[i] * a + up[i] * b),
      far = (height - eye[1]) / Math.min(ray[1], -1e-3);
    return { x: eye[0] + ray[0] * far, y: eye[2] + ray[2] * far };
  }

  function useProgram(shader) {
    shader.use();
    gl.uniformMatrix4fv(shader.uniform('view'), false, view);
    for (const name of ['dark', 'tint']) gl.uniform1i(shader.uniform(name), UNITS[name]);
  }
  const drawSolids = (set) => NAMES.forEach((name) => set[name].draw(shapeBuffers[name].count));
  function render(time, water) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.02, 0.028, 0.026, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.viewport(frame.x, frame.y, frame.w, frame.h);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    useProgram(solidProgram);
    for (const name of NAMES) moving[name].upload();
    if (still) drawSolids(still);
    drawSolids(moving);
    useProgram(floorProgram);
    gl.uniform1i(floorProgram.uniform('art'), UNITS.art);
    gl.uniform1i(floorProgram.uniform('marks'), UNITS.marks);
    gl.uniform1f(floorProgram.uniform('time'), time);
    gl.uniform4fv(floorProgram.uniform('water'), [0, 1].flatMap((i) => water[i] || [0, 0, 0, 0]));
    gl.bindVertexArray(floorShape);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    // Everything see-through comes last and never hides what is drawn after it.
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    useProgram(spriteProgram);
    gl.uniform3fv(spriteProgram.uniform('right'), right);
    gl.uniform3fv(spriteProgram.uniform('up'), up);
    for (const batch of [flats, puffs]) {
      batch.upload();
      batch.draw(6);
    }
    gl.depthMask(true);
    gl.bindVertexArray(null);
  }

  return {
    place,
    joint,
    box,
    tube,
    ball,
    bar,
    flat,
    puff,
    glow,
    aim,
    distanceFor,
    project,
    pick,
    render,
    setDark,
    setTint,
    setArt,
    setMarks,
    // How many units fit from top to bottom at this distance, measured along the floor.
    depthAt: (distance) => (2 * SPREAD * distance) / Math.sin(PITCH),
    setFrame(x, y, w, h) {
      frame = { x, y, w, h };
      aspect = w / h;
    },
    clear() {
      for (const name of NAMES) moving[name].count = 0;
      flats.count = puffs.count = 0;
    },
    // Whatever build() draws is kept, and shown in every frame while it is chosen with showStill().
    keep(build) {
      solids = makeSolids();
      build();
      const kept = solids;
      for (const name of NAMES) kept[name].upload();
      solids = moving;
      return kept;
    },
    showStill: (kept) => (still = kept),
  };
};
