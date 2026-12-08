// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between title, play, paused and full-time screens; the demo match plays itself
// behind the title, and the human takes over team Neon City on the whistle.
//
// ?seed=N fixes the match's random stream. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.

import { LAST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_POST, EVENT_TACKLE, EVENT_WHISTLE } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { sfx, unlockAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readLast() {
  try {
    return window.localStorage.getItem(LAST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveLast(line) {
  try {
    window.localStorage.setItem(LAST_KEY, line);
  } catch {
    // Storage can be off (private windows): the last result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { resultLine: scene.resultLine, lastLine: readLast() });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toStage(x, y));
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let hintT = 0;
  let announcedOver = false;

  window.addEventListener('pointerdown', unlockAudio);
  window.addEventListener('keydown', unlockAudio);

  function playSounds(events) {
    if (events & EVENT_GOAL) sfx.goal();
    else if (events & EVENT_FULLTIME) sfx.whistleLong();
    else if (events & EVENT_WHISTLE) sfx.whistleShort();
    if (events & EVENT_POST) sfx.post();
    else if (events & EVENT_KICK) sfx.kick(0.55);
    else if (events & EVENT_TACKLE) sfx.bounce();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    let elapsed = (now - last) / 1000;
    last = now;
    if (elapsed > MAX_FRAME) elapsed = MAX_FRAME;
    const intent = input.read();

    if (screen === SCREEN_TITLE) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        world.step(STEP, null, true);
        accumulator -= STEP;
      }
      if (intent.confirm) {
        sfx.click();
        world.startMatch();
        screen = SCREEN_PLAY;
        hintT = 6;
        announcedOver = false;
        status.textContent = 'Kick off. Neon City in cyan, Solar FC in amber. First to the final whistle wins.';
      }
    } else if (screen === SCREEN_PLAY) {
      if (intent.pause) {
        screen = SCREEN_PAUSED;
      } else {
        accumulator += elapsed;
        hintT = Math.max(0, hintT - elapsed);
        while (accumulator >= STEP) {
          const events = world.step(STEP, intent, false);
          playSounds(events);
          if (events & EVENT_GOAL) status.textContent = `Goal! The score is ${world.state.score[0]} to ${world.state.score[1]}.`;
          accumulator -= STEP;
        }
        if (world.state.phase === 'over') {
          screen = SCREEN_OVER;
          if (!announcedOver) {
            announcedOver = true;
            const line = world.resultLine();
            saveLast(line);
            status.textContent = `Full time. ${line}.`;
          }
        }
      }
    } else if (screen === SCREEN_PAUSED) {
      if (intent.pause || intent.confirm) screen = SCREEN_PLAY;
    } else if (screen === SCREEN_OVER) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        world.step(STEP, null, true);
        accumulator -= STEP;
      }
      if (intent.confirm) {
        sfx.click();
        world.startMatch();
        screen = SCREEN_PLAY;
        hintT = 6;
        announcedOver = false;
      }
    }

    renderer.draw(world.state, screen, {
      resultLine: world.resultLine(),
      lastLine: readLast(),
      hintT,
    });
  }
  requestAnimationFrame(frame);
}

if (shot !== null) runShot(shot);
else runGame();
