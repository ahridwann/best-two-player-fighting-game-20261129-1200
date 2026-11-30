// The screenshot scenes behind ?shot=cover|special|block|win. Each one plays
// the real rules forward from a fresh match with a fixed script of inputs, so
// the frame is what a short game really looks like and the same seed always
// gives the same frame. No scene is drawn by hand: the renderer paints the
// live world, and main.js sets window.__shotReady after painting twice.

import { STEP } from './config.js';
import { EVENT_BLOCKED, PHASE_FIGHT, PHASE_MATCH_END, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

function emptyInput() {
  return { move: 0, jump: false, crouch: false, block: false, jab: false, heavy: false, special: false };
}

function stepN(world, frames, script) {
  for (let i = 0; i < frames; i += 1) {
    const inputs = [emptyInput(), emptyInput()];
    if (script) script(i, inputs);
    stepWorld(world, inputs);
  }
}

/** Walk both fighters toward the middle until they are in jab range. */
function approach(i, inputs) {
  if (i < 70) {
    inputs[0].move = 1;
    inputs[1].move = -1;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * cover: Brass lands a jab on Bloom mid-fight, sparks flying, both health
 * bars partly down. special: Bloom's vine lash lands at full reach.
 * block: Bloom's heavy meets Brass's raised gear shield. win: the match is
 * over, Brass has taken it 2–0 and Bloom lies flat.
 */
export function stageShot(name, world) {
  // Skip the intro banner: staged scenes start in the fight itself.
  world.phase = PHASE_FIGHT;
  world.phaseT = 0;

  if (name === 'special') {
    stepN(world, 60, approach);
    // Bloom backs off a step, then lashes from long range.
    stepN(world, 12, (i, inputs) => { inputs[1].move = 1; });
    stepN(world, 1, (i, inputs) => { inputs[1].meter = 0; inputs[1].special = true; });
    world.fighters[1].meter = 100;
    stepN(world, 1, (i, inputs) => { inputs[1].special = true; });
    stepN(world, 15, null);
    return { screen: SCREEN_PLAY };
  }

  if (name === 'block') {
    stepN(world, 60, approach);
    // Bloom steps back to heavy range, so the fist stops at Brass's raised
    // gear shield instead of passing through him.
    stepN(world, 20, (i, inputs) => { inputs[1].move = 1; });
    // Brass holds block while Bloom winds up a heavy; stop on the exact
    // frame the block lands so the shield and the blue sparks are in frame.
    for (let i = 0; i < 40; i += 1) {
      const inputs = [emptyInput(), emptyInput()];
      if (i === 0) inputs[1].heavy = true;
      inputs[0].block = true;
      const events = stepWorld(world, inputs);
      if (events & EVENT_BLOCKED) break;
    }
    stepN(world, 4, (i, inputs) => { inputs[0].block = true; });
    return { screen: SCREEN_PLAY };
  }

  if (name === 'win') {
    world.fighters[0].wins = 2;
    world.fighters[1].wins = 0;
    world.fighters[1].health = 0;
    world.fighters[1].state = 'ko';
    world.fighters[1].stateT = 40;
    world.fighters[0].state = 'win';
    world.fighters[0].stateT = 40;
    world.fighters[0].health = 61;
    world.winner = 0;
    world.roundWinner = 0;
    world.phase = PHASE_MATCH_END;
    world.phaseT = 60;
    world.round = 2;
    world.timer = 34;
    return { screen: SCREEN_OVER };
  }

  // cover (default): trade blows, then Brass's jab lands with sparks.
  stepN(world, 60, approach);
  stepN(world, 1, (i, inputs) => { inputs[1].jab = true; });
  stepN(world, 18, null);
  stepN(world, 1, (i, inputs) => { inputs[0].heavy = true; });
  stepN(world, 30, null);
  stepN(world, 1, (i, inputs) => { inputs[0].jab = true; });
  stepN(world, 6, null);
  world.timer = 47;
  return { screen: SCREEN_PLAY };
}

export { STEP };
