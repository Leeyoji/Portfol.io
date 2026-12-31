/*
 * UI sounds synthesized with the Web Audio API, so there are no audio files to ship.
 * Browsers only allow audio after a user gesture; the sign-in click unlocks it.
 */

export type SoundName = 'startup' | 'notify' | 'snap' | 'lock';

let ctx: AudioContext | null = null;

const getContext = () => {
  if (typeof window === 'undefined' || !window.AudioContext) return null;
  ctx ??= new window.AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
};

const tone = (
  c: AudioContext,
  out: AudioNode,
  freq: number,
  start: number,
  duration: number,
  { gain = 0.5, attack = 0.015, type = 'sine' as OscillatorType } = {}
) => {
  const osc = c.createOscillator();
  const env = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  env.gain.setValueAtTime(0, start);
  env.gain.linearRampToValueAtTime(gain, start + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(env).connect(out);
  osc.start(start);
  osc.stop(start + duration + 0.05);
};

/** `volume` is 0–100, the master volume from quick settings. */
export const playSound = (name: SoundName, volume = 100) => {
  if (volume <= 0) return;
  const c = getContext();
  if (!c) return;
  const t = c.currentTime + 0.01;
  const master = c.createGain();
  master.gain.value = 0.16 * (volume / 100);
  master.connect(c.destination);

  switch (name) {
    case 'startup':
      // A soft, rising E-major chord that rings out.
      [329.63, 493.88, 659.25, 830.61, 987.77].forEach((f, i) => {
        tone(c, master, f, t + i * 0.09, 2.4, { gain: 0.35, attack: 0.12 });
        tone(c, master, f * 2, t + i * 0.09, 1.2, { gain: 0.05, attack: 0.12, type: 'triangle' });
      });
      break;
    case 'notify':
      tone(c, master, 880, t, 0.45, { gain: 0.4 });
      tone(c, master, 1318.5, t + 0.1, 0.6, { gain: 0.35 });
      break;
    case 'snap':
      tone(c, master, 1400, t, 0.06, { gain: 0.25, attack: 0.003, type: 'triangle' });
      break;
    case 'lock':
      tone(c, master, 659.25, t, 0.35, { gain: 0.3 });
      tone(c, master, 440, t + 0.12, 0.5, { gain: 0.3 });
      break;
  }
};
