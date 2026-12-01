// Keyboard and mouse input. Held keys give a movement vector; one-shot presses
// (gather, attack, eat, craft) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. The mouse aims the
// player: clicking gathers or attacks toward the click.
export const ACTION_GATHER = 1;
export const ACTION_ATTACK = 2;
export const ACTION_EAT = 4;
export const ACTION_BANDAGE = 8;
export const ACTION_CAMPFIRE = 16;
export const ACTION_TORCH = 32;
export const ACTION_MEAL = 64;
export const ACTION_BEACON = 128;
export const ACTION_LIGHT = 256;
export const ACTION_CONFIRM = 512;
export const ACTION_PAUSE = 1024;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  let mouse = { x: 0, y: 0, down: false };

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (event.code === 'KeyE') { if (!event.repeat) actions |= ACTION_GATHER; }
    else if (event.code === 'Space') { if (!event.repeat) actions |= ACTION_ATTACK; }
    else if (event.code === 'KeyQ') { if (!event.repeat) actions |= ACTION_EAT; }
    else if (event.code === 'Digit3') { if (!event.repeat) actions |= ACTION_BANDAGE; }
    else if (event.code === 'Digit1') { if (!event.repeat) actions |= ACTION_CAMPFIRE; }
    else if (event.code === 'Digit2') { if (!event.repeat) actions |= ACTION_TORCH; }
    else if (event.code === 'Digit4') { if (!event.repeat) actions |= ACTION_MEAL; }
    else if (event.code === 'Digit5') { if (!event.repeat) actions |= ACTION_BEACON; }
    else if (event.code === 'KeyF') { if (!event.repeat) actions |= ACTION_LIGHT; }
    else if (event.code === 'Enter') { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (event.code === 'KeyP' || event.code === 'Escape') { if (!event.repeat) actions |= ACTION_PAUSE; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  window.addEventListener('blur', () => {
    up = false; down = false; left = false; right = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top, down: true };
    actions |= ACTION_ATTACK;
  });
  canvas.addEventListener('pointerup', () => { mouse.down = false; });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  });

  return {
    /** Normalized movement vector from held keys. */
    move() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      return { x, y };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    mouse() {
      return mouse;
    },
  };
}
