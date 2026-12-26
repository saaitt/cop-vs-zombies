// Touch controls: the left thumb moves, the right thumb can aim, a short tap selects.
// While building, the right side places turrets instead.
window.createTouch = ({ area, isBuilding, onTap, onBuild }) => {
  const RADIUS = 48,
    DEAD_ZONE = 8,
    TAP_TIME = 300,
    out = { dx: 0, dy: 0, angle: 0, fire: false },
    sticks = { move: null, aim: null };

  function drawStick(name) {
    const stick = sticks[name],
      ring = document.getElementById('stick-' + name);
    ring.hidden = !stick;
    if (!stick) return;
    ring.style.left = stick.x + 'px';
    ring.style.top = stick.y + 'px';
    ring.firstElementChild.style.transform = `translate(${stick.dx}px, ${stick.dy}px)`;
  }
  function pull(stick, t) {
    const dx = t.clientX - stick.x,
      dy = t.clientY - stick.y,
      length = Math.hypot(dx, dy),
      scale = length > RADIUS ? RADIUS / length : 1;
    stick.dx = dx * scale;
    stick.dy = dy * scale;
    // The stick follows a thumb that slides past its edge, so turning around is always quick.
    stick.x = t.clientX - stick.dx;
    stick.y = t.clientY - stick.dy;
    stick.far ||= length > DEAD_ZONE;
    return length > DEAD_ZONE;
  }
  function update(name, t) {
    const stick = sticks[name],
      active = pull(stick, t);
    if (name === 'move') {
      const length = Math.hypot(stick.dx, stick.dy) || 1;
      out.dx = active ? stick.dx / length : 0;
      out.dy = active ? stick.dy / length : 0;
    } else {
      out.fire = active;
      if (active) out.angle = Math.atan2(stick.dy, stick.dx);
    }
    drawStick(name);
  }
  function release(name) {
    sticks[name] = null;
    if (name === 'move') out.dx = out.dy = 0;
    else out.fire = false;
    drawStick(name);
  }
  area.addEventListener(
    'touchstart',
    (e) => {
      // Stops the browser from also sending mouse clicks, zooming or scrolling.
      if (e.cancelable) e.preventDefault();
      for (const t of e.changedTouches) {
        const left = t.clientX < window.innerWidth * (isBuilding() ? 0.2 : 0.42),
          name = left ? 'move' : 'aim';
        if (sticks[name]) continue;
        sticks[name] = { id: t.identifier, x: t.clientX, y: t.clientY, dx: 0, dy: 0, at: performance.now() };
        if (!left && isBuilding()) {
          sticks.aim.building = true;
          onBuild(t.clientX, t.clientY, true);
        } else drawStick(name);
      }
    },
    { passive: false },
  );
  area.addEventListener(
    'touchmove',
    (e) => {
      if (e.cancelable) e.preventDefault();
      for (const t of e.changedTouches)
        for (const name in sticks) {
          if (sticks[name]?.id !== t.identifier) continue;
          if (sticks[name].building) onBuild(t.clientX, t.clientY, false);
          else update(name, t);
        }
    },
    { passive: false },
  );
  const lift = (e) => {
    if (e.cancelable) e.preventDefault();
    for (const t of e.changedTouches)
      for (const name in sticks) {
        const stick = sticks[name];
        if (stick?.id !== t.identifier) continue;
        release(name);
        if (e.type === 'touchend' && !stick.building && !stick.far && performance.now() - stick.at < TAP_TIME)
          onTap(t.clientX, t.clientY);
      }
  };
  area.addEventListener('touchend', lift, { passive: false });
  area.addEventListener('touchcancel', lift, { passive: false });
  out.reset = () => ['move', 'aim'].forEach(release);
  return out;
};
