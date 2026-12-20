// input-controls.js — keyboard + mouse flight controls.
// W/S throttle, arrows or A/D + Up/Down steer, mouse offset steers too,
// Space or mouse-hold drops water, P pause, H help, M mute, R restart.

export function createInput(canvas, hooks) {
  const keys = new Set();
  const input = {
    pitch: 0, roll: 0, throttleDelta: 0, drop: false,
    mouseX: 0, mouseY: 0, mouseActive: false, mouseDown: false,
  };

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === 'p' || k === 'escape') hooks.togglePause();
    if (k === 'h') hooks.toggleHelp();
    if (k === 'm') hooks.toggleMute();
    if (k === 'r') hooks.restart();
    if (k === 'enter') hooks.confirm();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 2 - 1;
    input.mouseY = ((e.clientY - r.top) / r.height) * 2 - 1;
    input.mouseActive = true;
  });
  canvas.addEventListener('pointerdown', () => { input.mouseDown = true; hooks.userGesture(); });
  window.addEventListener('pointerup', () => { input.mouseDown = false; });
  window.addEventListener('keydown', () => hooks.userGesture(), { once: true });

  // Fold the raw devices into one flight input each frame.
  input.sample = function sample() {
    let pitch = 0, roll = 0, throttleDelta = 0;
    if (keys.has('arrowup')) pitch += 1;
    if (keys.has('arrowdown')) pitch -= 1;
    if (keys.has('arrowleft') || keys.has('a')) roll -= 1;
    if (keys.has('arrowright') || keys.has('d')) roll += 1;
    if (keys.has('w') || keys.has('shift')) throttleDelta += 1;
    if (keys.has('s') || keys.has('control')) throttleDelta -= 1;
    if (pitch === 0 && roll === 0 && input.mouseActive) {
      // Mouse steers like a stick: right banks right, up (mouse high) climbs.
      roll = Math.max(-1, Math.min(1, input.mouseX * 1.5));
      pitch = Math.max(-1, Math.min(1, -input.mouseY * 1.35));
      if (Math.abs(roll) < 0.07) roll = 0;
      if (Math.abs(pitch) < 0.07) pitch = 0;
    }
    input.pitch = pitch;
    input.roll = roll;
    input.throttleDelta = throttleDelta;
    input.drop = keys.has(' ') || input.mouseDown;
    return input;
  };
  return input;
}
