// Sound, all of it synthesised in the browser with the Web Audio API — no audio files,
// nothing fetched. A very quiet two-note pad hums underneath the whole session, and each
// mote that settles rings one soft pentatonic chime. The master volume follows the dimming:
// as the night deepens, the sound quiets with it, smoothly, never in a jump.

import { CHIME_NOTES } from './config.js';

export function createAudio() {
  let context = null;
  let master = null;
  let padGain = null;
  let started = false;

  /** Start the audio graph. Browsers only allow sound after a gesture, so call this from one. */
  function ensure() {
    if (context !== null) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return;
    }
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0;
      master.connect(context.destination);

      // The pad: two low sines a fifth apart through a low-pass filter, barely there.
      padGain = context.createGain();
      padGain.gain.value = 0.05;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      padGain.connect(filter);
      filter.connect(master);
      for (const frequency of [110, 164.81]) {
        const osc = context.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = frequency;
        osc.connect(padGain);
        osc.start();
      }
      // A slow swell on the pad so it breathes almost imperceptibly.
      const lfo = context.createOscillator();
      lfo.frequency.value = 0.05;
      const lfoGain = context.createGain();
      lfoGain.gain.value = 0.02;
      lfo.connect(lfoGain);
      lfoGain.connect(padGain.gain);
      lfo.start();
      started = true;
    } catch {
      context = null;
    }
  }

  /** Set the overall loudness, 0 to 1; the change glides over about a second. */
  function setVolume(level) {
    if (!context || !master) return;
    const target = Math.max(0, Math.min(1, level));
    master.gain.setTargetAtTime(target * 0.5, context.currentTime, 0.8);
  }

  /** One soft chime for a mote settling; `index` picks the note, lowest first. */
  function chime(index) {
    if (!context || !master || !started) return;
    try {
      const frequency = CHIME_NOTES[Math.min(index, CHIME_NOTES.length - 1)];
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      const gain = context.createGain();
      const now = context.currentTime;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + 3);
      // A faint octave shimmer above the note, gone in a second.
      const shimmer = context.createOscillator();
      shimmer.type = 'sine';
      shimmer.frequency.value = frequency * 2;
      const shimmerGain = context.createGain();
      shimmerGain.gain.setValueAtTime(0, now);
      shimmerGain.gain.linearRampToValueAtTime(0.05, now + 0.03);
      shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
      shimmer.connect(shimmerGain);
      shimmerGain.connect(master);
      shimmer.start(now);
      shimmer.stop(now + 1.3);
    } catch {
      // Sound is garnish: a failure here must never stop the game.
    }
  }

  return { ensure, setVolume, chime };
}
