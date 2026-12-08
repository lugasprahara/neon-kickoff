// Keyboard and mouse, read as one intent: a movement vector, a sprint flag, an aim point and
// edge-triggered actions. The mouse aims kicks — wherever the pointer sits on the stage is
// where a shot or a pass is directed — while the keys alone can play the whole game (shots
// then fly toward the goal the carrier faces, passes to the best-placed team-mate).

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_SWITCH = 'switch';

const KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  shoot: ['Space'],
  pass: ['KeyX', 'KeyK'],
  switchPlayer: ['KeyC', 'Tab'],
  pause: ['KeyP', 'Escape'],
  confirm: ['Enter', 'Space'],
};

export function createInput(canvas, toStage) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, down: false, rightDown: false, active: false };
  let mouseClicked = false;
  let mouseRightClicked = false;

  function onKeyDown(event) {
    if (event.repeat) {
      if (KEYS.shoot.includes(event.code)) event.preventDefault();
      return;
    }
    held.add(event.code);
    pressed.add(event.code);
    if ([...KEYS.up, ...KEYS.down, ...KEYS.left, ...KEYS.right, ...KEYS.shoot, ...KEYS.switchPlayer].includes(event.code)) {
      event.preventDefault();
    }
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onMouseMove(event) {
    const p = toStage(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.active = true;
  }
  function onMouseDown(event) {
    const p = toStage(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.active = true;
    if (event.button === 0) {
      mouse.down = true;
      mouseClicked = true;
    } else if (event.button === 2) {
      mouse.rightDown = true;
      mouseRightClicked = true;
    }
  }
  function onMouseUp(event) {
    if (event.button === 0) mouse.down = false;
    if (event.button === 2) mouse.rightDown = false;
  }
  function onContextMenu(event) {
    event.preventDefault();
  }
  function onBlur() {
    held.clear();
    mouse.down = false;
    mouse.rightDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  const any = (codes) => codes.some((code) => held.has(code));
  const tapped = (codes) => codes.some((code) => pressed.has(code));

  return {
    /** The per-frame intent the world consumes. Reading it clears the edge triggers. */
    read() {
      const intent = {
        moveX: (any(KEYS.right) ? 1 : 0) - (any(KEYS.left) ? 1 : 0),
        moveY: (any(KEYS.down) ? 1 : 0) - (any(KEYS.up) ? 1 : 0),
        sprint: any(KEYS.sprint),
        shootHeld: any(KEYS.shoot) || mouse.down,
        shootTapped: tapped(KEYS.shoot) || mouseClicked,
        passTapped: tapped(KEYS.pass) || mouseRightClicked,
        switchTapped: tapped(KEYS.switchPlayer),
        confirm: tapped(KEYS.confirm) || mouseClicked,
        pause: tapped(KEYS.pause),
        aim: { x: mouse.x, y: mouse.y },
        aimActive: mouse.active,
      };
      pressed.clear();
      mouseClicked = false;
      mouseRightClicked = false;
      return intent;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
    },
  };
}
