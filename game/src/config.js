// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// Everything here is slow on purpose: this is a wind-down, not a race.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The ring the player turns: centre, radius, and how many hollows it holds. */
export const RING = { x: 640, y: 392, radius: 188, sockets: 12 };

/** How fast the ring may turn, radians per second — a slow, sleepy turn. */
export const TURN_SPEED = 0.55;
/** How quickly the ring speeds up and slows down, per second. */
export const TURN_EASE = 2.2;
/** How close, in radians, a hollow must be to the top for its mote to settle. */
export const ALIGN_TOLERANCE = 0.14;
/** Seconds a mote takes to glide from its hover into its hollow. */
export const SETTLE_SECONDS = 1.4;
/** Seconds the mote waits, hovering, after arriving before it may settle. */
export const HOVER_SECONDS = 0.6;
/** Seconds of stillness after the last mote settles before the breathing cue begins. */
export const STILL_SECONDS = 1.6;

/** One breath: seconds in, seconds out; how many breaths close the session. */
export const BREATH = { inSeconds: 4, outSeconds: 6, count: 3 };

/** How far the scene dims and quiets by the last mote: brightness 1 -> 0.45, volume 1 -> 0.25. */
export const DIM = { brightnessEnd: 0.45, volumeEnd: 0.25 };

/** The four hollow shapes and three soft hues; 4 x 3 = the ring's 12 hollows. */
export const SHAPES = ['circle', 'crescent', 'star', 'drop'];
export const HUES = [
  { name: 'rose', fill: '#e8a7b8', glow: '#f4c6d2' },
  { name: 'gold', fill: '#e3c98f', glow: '#f0dcae' },
  { name: 'mint', fill: '#a8cbb8', glow: '#c4ddcd' },
];

/** Soft pentatonic notes, one per settled mote, lowest first. */
export const CHIME_NOTES = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77, 1046.5, 1174.66, 1318.51, 1396.91, 1567.98];

export const PALETTE = {
  skyTop: [26, 24, 58],
  skyBottom: [58, 48, 92],
  skyTopDim: [10, 10, 26],
  skyBottomDim: [22, 18, 44],
  star: '#dfe4f5',
  moon: '#f2ead8',
  ring: '#8d86b8',
  ringDim: '#5d5784',
  text: '#efeaf6',
  muted: '#b9b3d0',
  hint: '#9a93b8',
  breath: '#cbb8e8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
