// Serves the game on the local network and runs the co-op rooms.
'use strict';
const http = require('http'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  crypto = require('crypto'),
  zlib = require('zlib'),
  { WebSocketServer } = require('ws'),
  createSim = require('./sim.js');

const PORT = Number(process.env.PORT) || 8080,
  MAX_ROOMS = 50,
  MAX_PLAYERS = createSim.data.MAX_PLAYERS,
  REJOIN_TIME = 60_000,
  STEP = 1 / 60,
  STEPS_PER_SNAPSHOT = 3,
  MAX_EVENTS = 200;

// Only these files are ever served.
const FILES = {
  '/': ['index.html', 'text/html'],
  '/index.html': ['index.html', 'text/html'],
  '/style.css': ['style.css', 'text/css'],
  '/sim.js': ['sim.js', 'text/javascript'],
  '/music.js': ['music.js', 'text/javascript'],
  '/effects.js': ['effects.js', 'text/javascript'],
  '/net.js': ['net.js', 'text/javascript'],
  '/touch.js': ['touch.js', 'text/javascript'],
  '/engine.js': ['engine.js', 'text/javascript'],
  '/scene.js': ['scene.js', 'text/javascript'],
  '/game.js': ['game.js', 'text/javascript'],
};
// Files stay in memory, already compressed, until they change on disk.
const loaded = new Map();
function loadFile(name, done) {
  const file = path.join(__dirname, name);
  fs.stat(file, (statError, stat) => {
    if (statError) return done(statError);
    const known = loaded.get(name);
    if (known && known.changed === stat.mtimeMs && known.size === stat.size) return done(null, known);
    fs.readFile(file, (error, body) => {
      if (error) return done(error);
      const entry = {
        changed: stat.mtimeMs,
        size: stat.size,
        body,
        gzip: zlib.gzipSync(body),
        tag: `W/"${crypto.createHash('sha1').update(body).digest('hex')}"`,
      };
      loaded.set(name, entry);
      done(null, entry);
    });
  });
}
function lanAddress() {
  const found = Object.entries(os.networkInterfaces()).flatMap(([name, list]) =>
    list.filter((a) => a.family === 'IPv4' && !a.internal).map((a) => ({ name, address: a.address })),
  );
  // VPN adapters also show up here, so real network cards come first.
  const card = found.find((a) => /^(en|eth|wl|wi-?fi|ethernet)/i.test(a.name)) || found[0];
  return `http://${card ? card.address : 'localhost'}:${server.address().port}`;
}
const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (pathname === '/api/info') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ coop: true, address: lanAddress() }));
    return;
  }
  if (pathname === '/api/rooms') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(openRooms()));
    return;
  }
  const file = Object.hasOwn(FILES, pathname) && FILES[pathname];
  if (!file || (req.method !== 'GET' && req.method !== 'HEAD')) {
    res.writeHead(404).end('Not found');
    return;
  }
  loadFile(file[0], (error, entry) => {
    if (error) {
      res.writeHead(500).end('Could not read the file');
      return;
    }
    // The browser asks every time, but only downloads a file again after it changed.
    const headers = { 'Cache-Control': 'no-cache', ETag: entry.tag, Vary: 'Accept-Encoding' };
    if (req.headers['if-none-match']?.includes(entry.tag)) {
      res.writeHead(304, headers).end();
      return;
    }
    const zipped = /\bgzip\b(?!\s*;\s*q=0(\.0*)?\s*(,|$))/i.test(req.headers['accept-encoding'] ?? ''),
      body = zipped ? entry.gzip : entry.body;
    if (zipped) headers['Content-Encoding'] = 'gzip';
    headers['Content-Type'] = file[1] + '; charset=utf-8';
    headers['Content-Length'] = body.length;
    res.writeHead(200, headers).end(body);
  });
});

const rooms = new Map();
function newCode() {
  // No letters that are easy to mix up, such as I and O.
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code;
  do code = Array.from({ length: 4 }, () => letters[crypto.randomInt(letters.length)]).join('');
  while (rooms.has(code));
  return code;
}
const cleanName = (name) =>
  String(name ?? '')
    .replace(/[^\p{L}\p{N} _-]/gu, '')
    .trim()
    .slice(0, 12)
    .toUpperCase() || 'COP';
const cleanWeapon = (weapon) => ([0, 1, 2].includes(weapon) ? weapon : 0);
const online = (room) => room.members.filter((m) => m.ws);
// The rooms a new player can join right now.
const openRooms = () =>
  [...rooms.values()]
    .filter((room) => online(room).length && room.members.length < MAX_PLAYERS)
    .map((room) => ({
      code: room.code,
      host: online(room)[0].name,
      players: room.members.length,
      started: Boolean(room.sim),
    }));

function send(ws, message) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
}
function sendRoom(room) {
  // Whoever just came or went also changed the snapshot, even after the run ended.
  room.finalSent = false;
  const host = online(room)[0]?.id;
  for (const m of online(room))
    send(m.ws, {
      t: 'room',
      code: room.code,
      id: m.id,
      token: m.token,
      host,
      started: Boolean(room.sim),
      address: lanAddress(),
      players: room.members.map(({ id, name, ws }) => ({ id, name, online: Boolean(ws) })),
    });
}
function join(room, ws, { name, weapon }) {
  const id = [...Array(MAX_PLAYERS).keys()].find((n) => !room.members.some((m) => m.id === n));
  if (id === undefined) return send(ws, { t: 'error', text: 'THAT ROOM IS FULL' });
  const member = {
    id,
    ws,
    name: cleanName(name),
    weapon: cleanWeapon(weapon),
    token: crypto.randomUUID(),
    goneTimer: null,
  };
  room.members.push(member);
  room.members.sort((a, b) => a.id - b.id);
  ws.seat = { room, member };
  if (room.sim) room.sim.addPlayer(member);
  sendRoom(room);
}
function rejoin(room, ws, token) {
  const member = room.members.find((m) => m.token === token);
  if (!member) return false;
  if (member.ws) {
    // The old connection may not have noticed yet that it is dead.
    member.ws.seat = null;
    member.ws.close();
  }
  clearTimeout(member.goneTimer);
  member.ws = ws;
  ws.seat = { room, member };
  room.sim?.setGone(member.id, false);
  sendRoom(room);
  return true;
}
function leave(room, member) {
  clearTimeout(member.goneTimer);
  room.members = room.members.filter((m) => m !== member);
  room.sim?.removePlayer(member.id);
  if (room.members.length) sendRoom(room);
  else {
    clearInterval(room.loop);
    rooms.delete(room.code);
  }
}
function startRun(room) {
  room.events = [];
  room.sim = createSim({ coop: true, emit: (...event) => room.events.push(event) });
  for (const m of room.members) {
    room.sim.addPlayer(m);
    if (!m.ws) room.sim.setGone(m.id, true);
  }
  room.sim.start();
  sendRoom(room);
  if (room.loop) return;
  let last = performance.now(),
    behind = 0,
    steps = 0;
  room.loop = setInterval(() => {
    const now = performance.now();
    // Never try to catch up on more than a quarter second, for example after the computer slept.
    behind = Math.min(0.25, behind + (now - last) / 1000);
    last = now;
    if (!online(room).length) return;
    // After a stall several snapshots are due at once. Only the newest one is worth sending.
    let due = false;
    while (behind >= STEP) {
      behind -= STEP;
      room.sim.update(STEP);
      if (++steps % STEPS_PER_SNAPSHOT === 0) due = true;
    }
    if (due) broadcast(room);
  }, 1000 / 60);
}
function broadcast(room) {
  // Nothing moves after the end of a run, so one last snapshot is enough.
  const over = room.sim.state().state === 'end';
  if (over && room.finalSent) return;
  let everyone = true;
  const text = JSON.stringify({ t: 's', s: room.sim.snapshot(), ev: room.events.slice(0, MAX_EVENTS) });
  room.events = [];
  for (const { ws } of online(room))
    // A device on a slow connection skips updates instead of falling further behind.
    if (ws.readyState === ws.OPEN && ws.bufferedAmount < 30_000) ws.send(text);
    else everyone = false;
  room.finalSent = over && everyone;
}

function handle(ws, message) {
  const { seat } = ws;
  if (!seat) {
    const room = rooms.get(String(message.code ?? '').toUpperCase());
    if (message.t === 'create') {
      if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'error', text: 'TOO MANY ROOMS ARE OPEN' });
      const created = { code: newCode(), members: [], sim: null, events: [], loop: null };
      rooms.set(created.code, created);
      join(created, ws, message);
    } else if (message.t === 'join') {
      if (!room) send(ws, { t: 'error', text: 'NO ROOM HAS THAT CODE' });
      else join(room, ws, message);
    } else if (message.t === 'rejoin' && !(room && rejoin(room, ws, message.token)))
      send(ws, { t: 'expired' });
    return;
  }
  const { room, member } = seat;
  if (message.t === 'in') room.sim?.setInput(member.id, message);
  else if (message.t === 'do' && Array.isArray(message.c)) room.sim?.command(member.id, ...message.c);
  else if (message.t === 'weapon') member.weapon = cleanWeapon(message.weapon);
  else if (message.t === 'start') {
    const over = !room.sim || room.sim.state().state === 'end';
    if (over && member === online(room)[0]) startRun(room);
  } else if (message.t === 'leave') {
    ws.seat = null;
    leave(room, member);
  }
}
const sockets = new WebSocketServer({
  server,
  maxPayload: 2048,
  // The fastest level already makes snapshots much smaller. Short messages are sent as they are.
  perMessageDeflate: { zlibDeflateOptions: { level: 1 }, clientNoContextTakeover: true, threshold: 1024 },
  // Other websites must not be able to connect through a player's browser.
  verifyClient: ({ origin, req }) => {
    if (!origin) return true;
    try {
      return new URL(origin).host === req.headers.host;
    } catch {
      return false;
    }
  },
});
sockets.on('connection', (ws) => {
  ws.seat = null;
  ws.alive = true;
  ws.on('pong', () => (ws.alive = true));
  ws.on('error', () => {});
  ws.on('message', (data) => {
    let message;
    try {
      message = JSON.parse(data);
    } catch {
      return;
    }
    if (message && typeof message === 'object') handle(ws, message);
  });
  ws.on('close', () => {
    if (!ws.seat) return;
    const { room, member } = ws.seat;
    member.ws = null;
    room.sim?.setGone(member.id, true);
    member.goneTimer = setTimeout(() => leave(room, member), REJOIN_TIME);
    sendRoom(room);
  });
});
// Phones that leave the Wi-Fi do not say goodbye, so check who still answers.
setInterval(() => {
  for (const ws of sockets.clients) {
    if (!ws.alive) ws.terminate();
    else {
      ws.alive = false;
      ws.ping();
    }
  }
}, 5000).unref();

sockets.on('error', () => {});
server.on('error', (error) => {
  console.error(
    error.code === 'EADDRINUSE' ? `Port ${PORT} is in use. Try: PORT=8081 npm start` : error.message,
  );
  process.exit(1);
});
server.listen(PORT, () => {
  console.log('Dead Shift is running.\n');
  console.log(`  On this computer:   http://localhost:${server.address().port}`);
  console.log(`  On the same Wi-Fi:  ${lanAddress()}\n`);
});
