// Drawing only: the puzzle's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the night
// colour. Soft shapes, a low-contrast palette, and nothing that flashes: the scene only
// ever gets darker and quieter as the night settles.

import { FIELD, FONT, PALETTE, RING } from './config.js';
import { TOP_ANGLE } from './puzzle.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_BREATHING = 'breathing';
export const SCREEN_DONE = 'done';

function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function rgb(color) {
  return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
}

function withAlpha(hex, alpha) {
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** One hollow's shape, drawn centred at (x, y) with radius r, in `fill`. */
export function drawShape(context, shape, x, y, r, fill) {
  context.fillStyle = fill;
  context.beginPath();
  if (shape === 'circle') {
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  } else if (shape === 'crescent') {
    // A crescent as one closed path: the long way around the outer circle, then back
    // along the offset inner circle, so it fills cleanly with no erasing of the sky.
    const innerX = x + r * 0.45;
    const outerA = 1.007;
    const innerA = 1.473;
    context.beginPath();
    context.moveTo(x + Math.cos(-outerA) * r, y + Math.sin(-outerA) * r);
    context.arc(x, y, r, -outerA, outerA, true);
    context.arc(innerX, y, r * 0.85, innerA, -innerA, false);
    context.closePath();
    context.fill();
  } else if (shape === 'star') {
    for (let point = 0; point < 10; point += 1) {
      const angle = -Math.PI / 2 + (point * Math.PI) / 5;
      const radius = point % 2 === 0 ? r : r * 0.45;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (point === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
  } else {
    // drop: a round bottom with a soft point on top.
    context.moveTo(x, y - r);
    context.bezierCurveTo(x + r * 0.9, y - r * 0.1, x + r * 0.75, y + r * 0.85, x, y + r * 0.85);
    context.bezierCurveTo(x - r * 0.75, y + r * 0.85, x - r * 0.9, y - r * 0.1, x, y - r);
    context.closePath();
    context.fill();
  }
}

export function createRenderer(canvas, puzzle) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${weight ?? ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawSky(state, brightness) {
    const dim = 1 - brightness;
    const top = mix(PALETTE.skyTop, PALETTE.skyTopDim, dim);
    const bottom = mix(PALETTE.skyBottom, PALETTE.skyBottomDim, dim);
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, rgb(top));
    gradient.addColorStop(1, rgb(bottom));
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // Stars grow a little clearer as the sky darkens, and twinkle very slowly.
    for (const star of state.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(state.time * star.speed + star.phase);
      context.globalAlpha = (0.35 + 0.55 * dim) * twinkle;
      context.fillStyle = PALETTE.star;
      context.beginPath();
      context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;

    // The moon, high and soft, dimming with the rest of the sky.
    const moonX = 1080;
    const moonY = 108;
    const moonGlow = context.createRadialGradient(moonX, moonY, 8, moonX, moonY, 110);
    moonGlow.addColorStop(0, withAlpha(PALETTE.moon, 0.5 * brightness));
    moonGlow.addColorStop(1, withAlpha(PALETTE.moon, 0));
    context.fillStyle = moonGlow;
    context.fillRect(moonX - 110, moonY - 110, 220, 220);
    context.fillStyle = withAlpha(PALETTE.moon, 0.9 * brightness);
    context.beginPath();
    context.arc(moonX, moonY, 34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = withAlpha(PALETTE.moon, 0.35 * brightness);
    context.beginPath();
    context.arc(moonX - 12, moonY - 8, 7, 0, Math.PI * 2);
    context.arc(moonX + 10, moonY + 12, 5, 0, Math.PI * 2);
    context.fill();
  }

  function drawRing(state, brightness) {
    const ringColor = withAlpha(PALETTE.ring, 0.55 + 0.45 * brightness);
    context.strokeStyle = ringColor;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(RING.x, RING.y, RING.radius, 0, Math.PI * 2);
    context.stroke();
    context.lineWidth = 1.5;
    context.globalAlpha = 0.6;
    context.beginPath();
    context.arc(RING.x, RING.y, RING.radius - 26, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(RING.x, RING.y, RING.radius + 26, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 1;

    // A small soft marker at the top: this is where a hollow must be for its mote.
    const markX = RING.x + Math.cos(TOP_ANGLE) * (RING.radius + 26);
    const markY = RING.y + Math.sin(TOP_ANGLE) * (RING.radius + 26);
    context.fillStyle = withAlpha(PALETTE.text, 0.5 * brightness);
    context.beginPath();
    context.arc(markX, markY, 4, 0, Math.PI * 2);
    context.fill();

    for (const socket of state.sockets) {
      const pos = puzzle.socketPosition(socket);
      if (socket.settled) {
        // A settled hollow glows softly, then rests as a quiet ember.
        const glow = context.createRadialGradient(pos.x, pos.y, 2, pos.x, pos.y, 44);
        glow.addColorStop(0, withAlpha(socket.hue.glow, 0.55 * socket.glow));
        glow.addColorStop(1, withAlpha(socket.hue.glow, 0));
        context.fillStyle = glow;
        context.fillRect(pos.x - 44, pos.y - 44, 88, 88);
        drawShape(context, socket.shape, pos.x, pos.y, 15, withAlpha(socket.hue.fill, 0.95));
      } else {
        context.strokeStyle = withAlpha(socket.hue.fill, 0.55 * brightness);
        context.lineWidth = 2;
        context.beginPath();
        context.arc(pos.x, pos.y, 21, 0, Math.PI * 2);
        context.stroke();
        drawShape(context, socket.shape, pos.x, pos.y, 10, withAlpha(socket.hue.fill, 0.45 * brightness));
      }
    }
  }

  function drawMote(state, brightness) {
    const socket = puzzle.activeSocket();
    if (!socket || state.motePhase === 'still' || state.motePhase === 'breathing' || state.motePhase === 'done') return;
    const pos = state.motePhase === 'settling' ? state.moteAt : puzzle.hoverPosition();
    const pulse = 1 + 0.08 * Math.sin(state.time * 1.4);
    const glow = context.createRadialGradient(pos.x, pos.y, 4, pos.x, pos.y, 58 * pulse);
    glow.addColorStop(0, withAlpha(socket.hue.glow, 0.85));
    glow.addColorStop(1, withAlpha(socket.hue.glow, 0));
    context.fillStyle = glow;
    context.fillRect(pos.x - 58, pos.y - 58, 116, 116);
    context.fillStyle = withAlpha(socket.hue.fill, 0.95);
    context.beginPath();
    context.arc(pos.x, pos.y, 15 * pulse, 0, Math.PI * 2);
    context.fill();
    drawShape(context, socket.shape, pos.x, pos.y, 9, withAlpha('#2a2350', 0.85));

    // A faint dotted thread from the mote down toward the ring, to show where it belongs.
    context.strokeStyle = withAlpha(socket.hue.glow, 0.35 * brightness);
    context.lineWidth = 1.5;
    context.setLineDash([2, 8]);
    context.beginPath();
    context.moveTo(pos.x, pos.y + 20);
    context.lineTo(RING.x, RING.y - RING.radius - 26);
    context.stroke();
    context.setLineDash([]);
  }

  function drawProgress(state, brightness) {
    const dotGap = 26;
    const total = (RING.sockets - 1) * dotGap;
    const startX = (FIELD.width - total) / 2;
    const y = FIELD.height - 34;
    for (let index = 0; index < RING.sockets; index += 1) {
      context.fillStyle = withAlpha(PALETTE.text, (index < state.settled ? 0.85 : 0.25) * brightness);
      context.beginPath();
      context.arc(startX + index * dotGap, y, index < state.settled ? 5 : 3.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawTitle(state, brightness) {
    text('Lullock', FIELD.width / 2, 104, 64, withAlpha(PALETTE.text, brightness), 'center', '300 ');
    text('a bedtime puzzle', FIELD.width / 2, 144, 24, withAlpha(PALETTE.muted, 0.9 * brightness), 'center', '300 ');
    text('Turn the ring slowly — ← → or drag — and settle each glowing mote', FIELD.width / 2, 674, 20, withAlpha(PALETTE.hint, 0.9 * brightness), 'center');
    text('into the hollow that matches it. Then breathe, and sleep.', FIELD.width / 2, 698, 20, withAlpha(PALETTE.hint, 0.9 * brightness), 'center');
    text('Press Space or click to begin', FIELD.width / 2, 646, 22, withAlpha(PALETTE.text, 0.85 * brightness), 'center');
  }

  function drawBreathing(state, brightness) {
    const amount = puzzle.breathAmount();
    const radius = 56 + 92 * amount;
    const glow = context.createRadialGradient(FIELD.width / 2, 330, 10, FIELD.width / 2, 330, radius + 70);
    glow.addColorStop(0, withAlpha(PALETTE.breath, 0.4));
    glow.addColorStop(1, withAlpha(PALETTE.breath, 0));
    context.fillStyle = glow;
    context.fillRect(FIELD.width / 2 - radius - 70, 330 - radius - 70, (radius + 70) * 2, (radius + 70) * 2);
    context.strokeStyle = withAlpha(PALETTE.breath, 0.8);
    context.lineWidth = 2;
    context.beginPath();
    context.arc(FIELD.width / 2, 330, radius, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = withAlpha(PALETTE.breath, 0.5);
    context.beginPath();
    context.arc(FIELD.width / 2, 330, radius * 0.35, 0, Math.PI * 2);
    context.fill();
    const word = puzzle.breathingIn() ? 'breathe in…' : 'breathe out…';
    text(word, FIELD.width / 2, 540, 34, withAlpha(PALETTE.text, 0.95), 'center', '300 ');
    const breathNumber = Math.min(state.breathIndex + 1, 3);
    text(`breath ${breathNumber} of 3`, FIELD.width / 2, 578, 20, withAlpha(PALETTE.muted, 0.85), 'center');
  }

  function drawDone(brightness) {
    text('Sleep well.', FIELD.width / 2, 330, 52, withAlpha(PALETTE.text, 0.95 * brightness), 'center', '300 ');
    text('The night has settled. The ring will keep for tomorrow.', FIELD.width / 2, 380, 22, withAlpha(PALETTE.muted, 0.9 * brightness), 'center');
    text('Press Space or click to begin again', FIELD.width / 2, 440, 20, withAlpha(PALETTE.hint, 0.85 * brightness), 'center');
  }

  /** Paint one frame: the sky, the ring and its motes, then the screen's own words. */
  function draw(state, screen) {
    const brightness = puzzle.brightness();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = rgb(PALETTE.skyTopDim);
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    drawSky(state, brightness);
    if (screen === SCREEN_TITLE) {
      drawRing(state, brightness);
      // No mote on the title: it would hover right over the words.
      drawTitle(state, brightness);
      return;
    }
    if (screen === SCREEN_BREATHING) {
      drawBreathing(state, brightness);
      return;
    }
    if (screen === SCREEN_DONE) {
      drawDone(brightness);
      return;
    }
    // Play: the ring, the waiting mote, and the quiet progress of the night.
    drawRing(state, brightness);
    drawMote(state, brightness);
    drawProgress(state, brightness);
    text('Lullock', 28, 44, 22, withAlpha(PALETTE.muted, 0.7 * brightness), 'left', '300 ');
    const socket = puzzle.activeSocket();
    if (socket) {
      text('turn the ring until its hollow reaches the top', FIELD.width / 2, 44, 18, withAlpha(PALETTE.hint, 0.75 * brightness), 'center');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
