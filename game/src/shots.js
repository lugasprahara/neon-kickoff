// The screenshot scenes behind ?shot=start|play|end. Each one sets a real match running with
// the seeded ball and the game's own AI in charge of both teams, then lets the simulation run
// forward a fixed number of steps — so the frame is an honest moment of play and the same
// seed always gives the same frame.

import { MATCH_SECONDS, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 13;
const END_BUDGET_SECONDS = 20;

/** Run the demo match forward `seconds` of game time. */
function simulate(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP, null, true);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it plus the result line for the end card.
 */
export function stageShot(name, world) {
  const state = world.state;
  if (name === 'play') {
    // Mid-match: Neon City lead 1-0 with 67 seconds gone, ball live in open play.
    world.startMatch();
    state.score = [1, 0];
    state.clock = 67;
    state.phase = 'play';
    state.banner = '';
    simulate(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, resultLine: '' };
  }
  if (name === 'end') {
    // The last seconds of a 2-1 classic: run the clock out to the final whistle.
    world.startMatch();
    state.score = [2, 1];
    state.clock = MATCH_SECONDS - 5;
    state.phase = 'play';
    state.banner = '';
    simulate(world, END_BUDGET_SECONDS);
    return { screen: SCREEN_OVER, resultLine: world.resultLine() };
  }
  // Start: the demo match idles behind the title card.
  world.reset();
  simulate(world, START_SECONDS);
  return { screen: SCREEN_TITLE, resultLine: '' };
}
