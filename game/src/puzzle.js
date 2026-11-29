// The puzzle's rules and state, with no drawing and no browser in it: the ring, its twelve
// hollows, the motes that drift in one at a time, the slow dimming, and the breathing cue
// that closes the session. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react — chime, announce — without the world knowing about sound
// or screens. There is no score, no timer and no fail state: a mote simply waits, glowing,
// until its hollow is turned to the top.

import {
  ALIGN_TOLERANCE,
  BREATH,
  DIM,
  HOVER_SECONDS,
  HUES,
  RING,
  SETTLE_SECONDS,
  SHAPES,
  STILL_SECONDS,
  TURN_EASE,
  TURN_SPEED,
} from './config.js';

export const EVENT_SETTLE = 1;
export const EVENT_BREATH = 2;
export const EVENT_DONE = 4;

export const PHASE_WAITING = 'waiting';
export const PHASE_SETTLING = 'settling';
export const PHASE_STILL = 'still';
export const PHASE_BREATHING = 'breathing';
export const PHASE_DONE = 'done';

/** The top of the ring, where a hollow must be for its mote to settle. */
export const TOP_ANGLE = -Math.PI / 2;

function angleDifference(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function createPuzzle(random) {
  const sockets = [];
  for (let index = 0; index < RING.sockets; index += 1) {
    sockets.push({
      baseAngle: (index / RING.sockets) * Math.PI * 2,
      shape: SHAPES[index % SHAPES.length],
      hue: HUES[Math.floor(index / SHAPES.length) % HUES.length],
      settled: false,
      glow: 0,
    });
  }
  // The order the motes arrive in, shuffled once per session.
  const order = sockets.map((_, index) => index);
  for (let index = order.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [order[index], order[other]] = [order[other], order[index]];
  }
  // The night sky's stars, fixed for the session.
  const stars = [];
  for (let index = 0; index < 90; index += 1) {
    stars.push({
      x: random() * 1280,
      y: random() * 620,
      radius: 0.6 + random() * 1.5,
      phase: random() * Math.PI * 2,
      speed: 0.25 + random() * 0.4,
    });
  }

  const state = {
    sockets,
    order,
    stars,
    rotation: 0,
    velocity: 0,
    settled: 0,
    motePhase: PHASE_WAITING,
    moteTimer: 0,
    moteFrom: { x: 0, y: 0 },
    moteAt: { x: 0, y: 0 },
    stillTimer: 0,
    breathTimer: 0,
    breathIndex: 0,
    dim: 0,
    time: 0,
  };

  function reset() {
    for (const socket of sockets) {
      socket.settled = false;
      socket.glow = 0;
    }
    for (let index = order.length - 1; index > 0; index -= 1) {
      const other = Math.floor(random() * (index + 1));
      [order[index], order[other]] = [order[other], order[index]];
    }
    state.rotation = 0;
    state.velocity = 0;
    state.settled = 0;
    state.motePhase = PHASE_WAITING;
    state.moteTimer = 0;
    state.stillTimer = 0;
    state.breathTimer = 0;
    state.breathIndex = 0;
    state.dim = 0;
    state.time = 0;
  }

  /** The socket the current mote belongs to, or null once every mote has settled. */
  function activeSocket() {
    if (state.settled >= order.length) return null;
    return sockets[order[state.settled]];
  }

  /** Where the waiting mote hovers: just above the ring, bobbing gently. */
  function hoverPosition() {
    const bob = Math.sin(state.time * 0.7) * 6;
    return { x: RING.x, y: RING.y - RING.radius - 74 + bob };
  }

  /** Where a socket sits on the ring right now, given the ring's rotation. */
  function socketPosition(socket) {
    const angle = socket.baseAngle + state.rotation;
    return { x: RING.x + Math.cos(angle) * RING.radius, y: RING.y + Math.sin(angle) * RING.radius };
  }

  /** How bright the scene is, 1 at the start easing to DIM.brightnessEnd at the last mote. */
  function brightness() {
    return 1 - (1 - DIM.brightnessEnd) * state.dim;
  }

  /** How loud the sound is, 1 at the start easing to DIM.volumeEnd at the last mote. */
  function volume() {
    return 1 - (1 - DIM.volumeEnd) * state.dim;
  }

  /** 0 to 1 through the current breath: in-breath rises, out-breath falls. */
  function breathAmount() {
    const cycle = BREATH.inSeconds + BREATH.outSeconds;
    const t = state.breathTimer % cycle;
    if (t < BREATH.inSeconds) return 0.25 + 0.75 * (t / BREATH.inSeconds);
    return 1 - 0.75 * ((t - BREATH.inSeconds) / BREATH.outSeconds);
  }

  /** True while the breath is on its in half, for the "breathe in" / "breathe out" words. */
  function breathingIn() {
    const cycle = BREATH.inSeconds + BREATH.outSeconds;
    return (state.breathTimer % cycle) < BREATH.inSeconds;
  }

  /**
   * One fixed step. `turn` is -1, 0 or 1 (left, still, right) from the keys, and
   * `dragTurn` is a small extra rotation from dragging the ring with the pointer.
   */
  function step(dt, turn, dragTurn) {
    let events = 0;
    state.time += dt;

    // The ring eases toward its turning speed and coasts gently to a stop.
    const target = turn * TURN_SPEED;
    const rate = 1 - Math.exp(-TURN_EASE * dt);
    state.velocity += (target - state.velocity) * rate;
    state.rotation += state.velocity * dt + (dragTurn ?? 0);

    // The dimming follows the settled motes, easing toward them, never jumping.
    const dimTarget = state.settled / RING.sockets;
    state.dim += (dimTarget - state.dim) * (1 - Math.exp(-0.8 * dt));

    // A settled hollow's glow fades slowly back to a soft ember.
    for (const socket of sockets) {
      if (socket.settled && socket.glow > 0.25) socket.glow = Math.max(0.25, socket.glow - dt * 0.12);
    }

    if (state.motePhase === PHASE_WAITING) {
      state.moteTimer += dt;
      const socket = activeSocket();
      if (socket && state.moteTimer >= HOVER_SECONDS) {
        const worldAngle = socket.baseAngle + state.rotation;
        if (Math.abs(angleDifference(worldAngle, TOP_ANGLE)) < ALIGN_TOLERANCE) {
          state.motePhase = PHASE_SETTLING;
          state.moteTimer = 0;
          state.moteFrom = hoverPosition();
          state.moteAt = { ...state.moteFrom };
        }
      }
    } else if (state.motePhase === PHASE_SETTLING) {
      state.moteTimer += dt;
      const socket = activeSocket();
      const progress = Math.min(1, state.moteTimer / SETTLE_SECONDS);
      const eased = progress * progress * (3 - 2 * progress);
      const targetPos = socket ? socketPosition(socket) : state.moteFrom;
      state.moteAt.x = state.moteFrom.x + (targetPos.x - state.moteFrom.x) * eased;
      state.moteAt.y = state.moteFrom.y + (targetPos.y - state.moteFrom.y) * eased;
      if (progress >= 1 && socket) {
        socket.settled = true;
        socket.glow = 1;
        state.settled += 1;
        state.moteTimer = 0;
        events |= EVENT_SETTLE;
        if (state.settled >= RING.sockets) {
          state.motePhase = PHASE_STILL;
          state.stillTimer = 0;
        } else {
          state.motePhase = PHASE_WAITING;
        }
      }
    } else if (state.motePhase === PHASE_STILL) {
      state.stillTimer += dt;
      if (state.stillTimer >= STILL_SECONDS) {
        state.motePhase = PHASE_BREATHING;
        state.breathTimer = 0;
        state.breathIndex = 0;
        events |= EVENT_BREATH;
      }
    } else if (state.motePhase === PHASE_BREATHING) {
      state.breathTimer += dt;
      const cycle = BREATH.inSeconds + BREATH.outSeconds;
      state.breathIndex = Math.floor(state.breathTimer / cycle);
      if (state.breathIndex >= BREATH.count) {
        state.motePhase = PHASE_DONE;
        events |= EVENT_DONE;
      }
    }
    return events;
  }

  reset();
  return {
    state,
    reset,
    step,
    activeSocket,
    hoverPosition,
    socketPosition,
    brightness,
    volume,
    breathAmount,
    breathingIn,
  };
}
