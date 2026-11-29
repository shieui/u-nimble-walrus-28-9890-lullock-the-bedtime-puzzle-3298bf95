// The screenshot scenes behind ?shot=start|dim|breathe. Each one plays the real rules
// forward from a fresh puzzle for a fixed number of steps, steering the ring the way a
// player would — turning the next mote's hollow to the top and waiting for it to settle —
// so the frame is what a real session looks like at that point, and the same seed always
// gives the same frame.

import { STEP } from './config.js';
import { TOP_ANGLE } from './puzzle.js';
import { SCREEN_BREATHING, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const DIM_SETTLED = 9;

/** Turn the ring, one step at a time, until the next mote's hollow reaches the top. */
function alignNextMote(puzzle) {
  const socket = puzzle.activeSocket();
  if (!socket) return;
  const state = puzzle.state;
  let guard = 0;
  while (guard < 60 * 20) {
    const worldAngle = socket.baseAngle + state.rotation;
    let diff = worldAngle - TOP_ANGLE;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) < 0.05) break;
    puzzle.step(STEP, diff > 0 ? -1 : 1, 0);
    guard += 1;
  }
}

/** Step forward until the current mote has settled (or there is none left). */
function settleNextMote(puzzle) {
  const before = puzzle.state.settled;
  let guard = 0;
  while (puzzle.state.settled === before && guard < 60 * 10) {
    puzzle.step(STEP, 0, 0);
    guard += 1;
  }
}

/** Settle `count` motes the honest way: align each hollow, wait for the glide in. */
function settleMotes(puzzle, count) {
  for (let index = 0; index < count; index += 1) {
    alignNextMote(puzzle);
    settleNextMote(puzzle);
  }
}

/**
 * Set `puzzle` to the named scene (start, dim or breathe; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, puzzle) {
  puzzle.reset();
  if (name !== 'dim' && name !== 'breathe') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) puzzle.step(STEP, 0, 0);
    return SCREEN_TITLE;
  }
  if (name === 'dim') {
    settleMotes(puzzle, DIM_SETTLED);
    // Let the dimming ease most of the way toward the settled count before the frame.
    for (let index = 0; index < 3 / STEP; index += 1) puzzle.step(STEP, 0, 0);
    return SCREEN_PLAY;
  }
  // breathe: settle the whole ring, wait through the stillness, and stop mid in-breath.
  settleMotes(puzzle, 12);
  let guard = 0;
  while (puzzle.state.motePhase !== 'breathing' && guard < 60 * 10) {
    puzzle.step(STEP, 0, 0);
    guard += 1;
  }
  for (let index = 0; index < 2 / STEP; index += 1) puzzle.step(STEP, 0, 0);
  return SCREEN_BREATHING;
}
