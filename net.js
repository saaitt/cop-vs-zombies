// The connection to a co-op room. The server runs the game and sends about 20 snapshots a second.
// They are shown slightly in the past, so movement between two of them can be drawn smoothly. How far
// in the past depends on the Wi-Fi: phones often receive several snapshots at once, after a pause.
window.createNet = ({ onRoom, onEvent, onError, onStatus, onExpired }) => {
  const MIN_DELAY = 100,
    MAX_DELAY = 250,
    // Time between two snapshots, plus a little spare.
    SPACING = 60,
    // The connection is judged by its last 3 seconds of snapshots.
    JUDGED = 60,
    INPUT_GAP = 33,
    // Phones let their Wi-Fi nap when they send nothing, which holds back the snapshots too.
    KEEP_AWAKE = 100,
    SEAT = 'dead-shift-seat';
  let ws = null,
    snapshots = [],
    // How far this device's clock was ahead of each recent snapshot on arrival.
    gaps = [],
    // The moment of the game on screen, and when it was last moved forward.
    shown = null,
    shownAt = 0,
    me = null,
    lastInput = '',
    lastInputAt = 0,
    leaving = false,
    retries = 0;

  function readSeat() {
    try {
      return JSON.parse(sessionStorage.getItem(SEAT));
    } catch {
      return null;
    }
  }
  function saveSeat(seat) {
    try {
      if (seat) sessionStorage.setItem(SEAT, JSON.stringify(seat));
      else sessionStorage.removeItem(SEAT);
    } catch {
      // Without storage, only rejoining after a page reload is lost.
    }
  }
  function send(message) {
    if (ws?.readyState === 1) ws.send(JSON.stringify(message));
  }
  function open(first) {
    leaving = false;
    ws?.close();
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
    ws = socket;
    socket.onopen = () => send(first);
    socket.onmessage = ({ data }) => {
      if (socket === ws) receive(JSON.parse(data));
    };
    socket.onclose = () => {
      if (socket !== ws || leaving) return;
      const seat = readSeat();
      snapshots = [];
      if (!seat) return onError('COULD NOT REACH THE SERVER');
      if (++retries > 30) {
        saveSeat(null);
        onExpired();
        return;
      }
      onStatus('CONNECTION LOST  /  TRYING AGAIN');
      setTimeout(() => {
        if (socket === ws && !leaving) open({ t: 'rejoin', ...seat });
      }, 1500);
    };
  }
  function close() {
    leaving = true;
    ws?.close();
  }
  function receive(message) {
    if (message.t === 'room') {
      retries = 0;
      me = message.id;
      saveSeat({ code: message.code, token: message.token });
      onStatus('');
      onRoom(message);
    } else if (message.t === 's') {
      const gap = performance.now() - message.s.time;
      // A new run restarts the server's clock.
      const previous = snapshots.at(-1);
      if (previous && message.s.time < previous.time) {
        snapshots = [];
        gaps = [];
        shown = null;
      }
      // After a long break, such as a paused room, the old gaps mean nothing.
      if (gap - Math.min(...gaps) > 1000) gaps = [];
      gaps.push(gap);
      if (gaps.length > JUDGED) gaps.shift();
      snapshots.push(message.s);
      if (snapshots.length > 20) snapshots.shift();
      for (const event of message.ev) onEvent(...event);
    } else if (message.t === 'error') {
      close();
      onError(message.text);
    } else if (message.t === 'expired') {
      close();
      saveSeat(null);
      onExpired();
    }
  }

  // Blends the listed positions of matching ids. Lists hold packed arrays, see snapshot() in sim.js.
  function blend(from, to, k, fields) {
    const before = new Map(from.map((o) => [o[0], o]));
    return to.map((o) => {
      const old = before.get(o[0]);
      if (!old) return o;
      const mixed = [...o];
      for (const f of fields) mixed[f] = old[f] + (o[f] - old[f]) * k;
      return mixed;
    });
  }
  // Moves the shown moment along with real time. When the delay has to change, the game runs a bit
  // slower or faster for a while, because a jump would be visible.
  function playback() {
    const now = performance.now(),
      fastest = Math.min(...gaps),
      delay = Math.max(MIN_DELAY, Math.min(MAX_DELAY, SPACING + Math.max(...gaps) - fastest)),
      wanted = now - fastest - delay,
      passed = now - shownAt;
    shownAt = now;
    if (shown === null || Math.abs(wanted - shown) > 1000) return (shown = wanted);
    const correction = (wanted - shown - passed) * Math.min(1, passed / 400);
    return (shown += passed + Math.max(-passed / 2, Math.min(passed / 2, correction)));
  }
  function sample() {
    const latest = snapshots.at(-1);
    if (!latest) return null;
    const time = playback();
    while (snapshots.length > 2 && snapshots[1].time <= time) snapshots.shift();
    const [a, b = a] = snapshots,
      k = b === a ? 1 : Math.max(0, Math.min(1, (time - a.time) / (b.time - a.time || 1)));
    const sameFloor = a.floor === b.floor;
    return {
      ...b,
      // Your own numbers are always the newest ones.
      players: b.players.map((p) => {
        if (p.id === me) return { ...(latest.players.find((other) => other.id === me) || p) };
        const old = sameFloor && a.players.find((other) => other.id === p.id);
        if (!old) return { ...p };
        return {
          ...p,
          x: old.x + (p.x - old.x) * k,
          y: old.y + (p.y - old.y) * k,
          step: old.step + (p.step - old.step) * k,
        };
      }),
      state: latest.state,
      scrap: latest.scrap,
      enemies: blend(a.enemies, b.enemies, k, [2, 3, 6]),
      bullets: blend(a.bullets, b.bullets, k, [1, 2]),
      bots: sameFloor ? blend(a.bots, b.bots, k, [1, 2, 6]) : b.bots,
    };
  }
  return {
    create: (player) => open({ t: 'create', ...player }),
    join: (code, player) => open({ t: 'join', code, ...player }),
    // Returns true when this tab has a seat to go back to.
    resume() {
      const seat = readSeat();
      if (seat) open({ t: 'rejoin', ...seat });
      return Boolean(seat);
    },
    start: () => send({ t: 'start' }),
    setWeapon: (weapon) => send({ t: 'weapon', weapon }),
    command: (...c) => send({ t: 'do', c }),
    input({ dx, dy, angle, fire }) {
      const text = JSON.stringify({ t: 'in', dx, dy, angle: Math.round(angle * 100) / 100, fire }),
        now = performance.now();
      if (text === lastInput && now - lastInputAt < KEEP_AWAKE) return;
      // Pressing or letting go is sent at once. Pure aiming can wait for the next slot.
      const urgent = lastInput.replace(/"angle":[^,]+/, '') !== text.replace(/"angle":[^,]+/, '');
      if (now - lastInputAt < (urgent ? 8 : INPUT_GAP)) return;
      lastInput = text;
      lastInputAt = now;
      if (ws?.readyState === 1) ws.send(text);
    },
    leave() {
      send({ t: 'leave' });
      close();
      saveSeat(null);
      snapshots = [];
    },
    sample,
  };
};
