// Keyboard and mouse, read as two fighters' intentions. Held keys steer and
// block; attack keys fire once per press. Mouse clicks start the game and let
// a click on a fighter throw that fighter's jab.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

/** One fighter's live control state: held directions plus one-shot presses. */
function emptyFighterInput() {
  return { move: 0, jump: false, crouch: false, block: false, jab: false, heavy: false, special: false };
}

const P1_KEYS = {
  left: ['KeyA'], right: ['KeyD'], jump: ['KeyW'], crouch: ['KeyS'], block: ['KeyS'],
  jab: ['KeyF'], heavy: ['KeyG'], special: ['KeyH'],
};
const P2_KEYS = {
  left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp'], crouch: ['ArrowDown'], block: ['ArrowDown'],
  jab: ['Comma', 'Numpad1'], heavy: ['Period', 'Numpad2'], special: ['Slash', 'Numpad3'],
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let actions = 0;
  let mouseJab = null;
  let click = null;

  function onKeyDown(event) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    click = { x, y };
    mouseJab = x < 0.5 ? 0 : 1;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);

  function readFighter(keys) {
    const input = emptyFighterInput();
    const has = (list) => list.some((code) => held.has(code));
    const hit = (list) => list.some((code) => pressed.has(code));
    input.move = (has(keys.right) ? 1 : 0) - (has(keys.left) ? 1 : 0);
    input.jump = hit(keys.jump);
    input.crouch = has(keys.crouch);
    input.block = has(keys.block);
    input.jab = hit(keys.jab);
    input.heavy = hit(keys.heavy);
    input.special = hit(keys.special);
    return input;
  }

  return {
    /** Read both fighters' inputs for this frame; one-shot presses are consumed. */
    read() {
      const pair = [readFighter(P1_KEYS), readFighter(P2_KEYS)];
      if (mouseJab !== null) {
        pair[mouseJab].jab = true;
        mouseJab = null;
      }
      pressed.clear();
      return pair;
    },
    takeActions() {
      const value = actions;
      actions = 0;
      return value;
    },
    takeClick() {
      const value = click;
      click = null;
      return value;
    },
  };
}
