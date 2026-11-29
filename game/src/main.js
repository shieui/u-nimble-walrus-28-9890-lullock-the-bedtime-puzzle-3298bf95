// Boot and the one loop: input is read every frame, the puzzle advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The session moves between four screens: title, play, breathing and done.
//
// ?seed=N fixes the night's stars and the order of the motes. ?shot=start|dim|breathe
// (with &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createPuzzle, EVENT_BREATH, EVENT_DONE, EVENT_SETTLE } from './puzzle.js';
import { ACTION_CONFIRM, createInput } from './input.js';
import { createRenderer, SCREEN_BREATHING, SCREEN_DONE, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const puzzle = createPuzzle(createRandom(seed));
const renderer = createRenderer(canvas, puzzle);
const audio = createAudio();

function runShot(name) {
  const screen = stageShot(name, puzzle);
  let painted = 0;
  function paint() {
    renderer.draw(puzzle.state, screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startSession() {
    puzzle.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.ensure();
    audio.setVolume(puzzle.volume());
    announce('Lullock. Turn the ring slowly and settle each mote into its hollow.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_DONE) startSession();
      else audio.ensure();
    }
  }

  function step() {
    const events = puzzle.step(STEP, input.turn(), input.takeDragTurn());
    if (events & EVENT_SETTLE) {
      audio.chime(puzzle.state.settled - 1);
      audio.setVolume(puzzle.volume());
      const remaining = 12 - puzzle.state.settled;
      announce(remaining === 0 ? 'The last mote has settled. Breathe now.' : `${remaining} motes still drift.`);
    }
    if (events & EVENT_BREATH) {
      screen = SCREEN_BREATHING;
      announce('Breathe in slowly… and out. Three breaths, then sleep.');
    }
    if (events & EVENT_DONE) {
      screen = SCREEN_DONE;
      announce('Sleep well. Press Space to begin again.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(puzzle.state, screen);
  }

  // Leaving the tab quiets the pad while the player is away.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.setVolume(0);
    else if (screen === SCREEN_PLAY) audio.setVolume(puzzle.volume());
  });

  announce('Lullock, a bedtime puzzle. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
