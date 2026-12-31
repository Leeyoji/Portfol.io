/*
 * Ink splashes. Shapes are drawn with the ordinary canvas API onto a small mask, and the eye's
 * drawing loop turns that mask into hard pixels, so a splash dissolves in the same dots as everything else.
 */

interface Drop {
  angle: number;
  /** How far it flies, in half screen diagonals. */
  reach: number;
  /** Radius when it leaves, in the same unit. */
  size: number;
  delay: number;
  /** How much its path bends as it flies. */
  curl: number;
  red: boolean;
  /** After landing, a run of ink this long creeps down the screen. */
  drip: number;
}

interface Splash {
  born: number;
  life: number;
  /** The iris, wherever it is, or a fixed point in CSS px. */
  at: 'iris' | { x: number; y: number };
  drops: Drop[];
  /** The blot in the middle: its size, and how far each point of its edge is thrown out. */
  blot: number;
  spikes: number[];
}

export interface InkView {
  /** The iris in canvas pixels. */
  x: number;
  y: number;
  radius: number;
  /** Half the canvas diagonal. */
  span: number;
  /** CSS px per canvas pixel. */
  cell: number;
}

const between = (a: number, b: number) => a + Math.random() * (b - a);
const TURN = Math.PI * 2;

/** The edge of a blot: slow lumps all round, plus a few tongues of any length and width, wherever they fall. */
const ragged = () => {
  const points = 96;
  const waves = [2, 3, 5].map((n) => ({ n, phase: between(0, TURN), size: between(0.05, 0.16) }));
  const tongues = Array.from({ length: 20 }, () => ({
    at: between(0, points),
    length: 0.15 + 1.3 * Math.random() ** 2,
    width: between(0.5, 1.9),
  }));
  return Array.from({ length: points }, (_, i) => {
    let edge = between(0, 0.05);
    for (const { n, phase, size } of waves) edge += size * (1 + Math.sin((i / points) * TURN * n + phase));
    for (const { at, length, width } of tongues) {
      const gap = Math.min(Math.abs(i - at), points - Math.abs(i - at));
      edge += length * Math.exp(-((gap / width) ** 2));
    }
    return edge;
  });
};

export const createInk = () => {
  let splashes: Splash[] = [];
  let wake = () => {};

  const add = (splash: Omit<Splash, 'born'>) => {
    splashes.push({ ...splash, born: performance.now() / 1000 });
    wake();
  };

  return {
    /** Called whenever there is something new to draw. */
    onSplash: (listener: () => void) => {
      wake = listener;
    },

    active: () => splashes.length > 0,

    /** Drops flung off the edge of the spinning iris for `seconds`. */
    spray: (seconds: number) =>
      add({
        at: 'iris',
        life: 0.9,
        blot: 0,
        spikes: [],
        drops: Array.from({ length: 70 }, (_, i) => ({
          angle: between(0, TURN),
          reach: between(0.25, 0.95),
          size: between(0.006, 0.022),
          // More and more of them as the spin speeds up.
          delay: seconds * Math.sqrt(i / 70),
          curl: between(-1.1, -0.6),
          red: i % 6 === 0,
          drip: 0,
        })),
      }),

    /** A few small drops left behind by the pointer. */
    trail: (x: number, y: number) =>
      add({
        at: { x, y },
        life: 0.75,
        blot: 0,
        spikes: [],
        drops: Array.from({ length: 4 }, () => ({
          angle: between(0, TURN),
          reach: between(0.004, 0.035),
          size: between(0.003, 0.011),
          delay: 0,
          curl: 0,
          red: Math.random() < 0.12,
          drip: 0,
        })),
      }),

    /** One hard burst. `force` 1 covers the screen; a click uses far less. */
    burst: (at: Splash['at'], force: number) =>
      add({
        at,
        life: 1.1 + force * 0.6,
        blot: 0.34 * force,
        spikes: ragged(),
        drops: Array.from({ length: Math.round(26 + force * 60) }, (_, i) => ({
          angle: between(0, TURN),
          reach: force * between(0.3, 1.15),
          size: (0.35 + force * 0.65) * (i % 9 === 0 ? between(0.03, 0.06) : between(0.005, 0.02)),
          delay: between(0, 0.07),
          curl: between(-0.25, 0.1),
          red: i % 7 === 3,
          drip: i % 9 === 0 ? force * between(0.12, 0.4) : 0,
        })),
      }),

    /** Draws every live splash: black ink as black, red ink as red, drying ink as transparency. */
    paint: (mask: CanvasRenderingContext2D, view: InkView) => {
      const now = performance.now() / 1000;
      const { span } = view;
      mask.clearRect(0, 0, mask.canvas.width, mask.canvas.height);
      splashes = splashes.filter((s) => now - s.born < s.life + Math.max(...s.drops.map((d) => d.delay)));

      for (const { born, life, at, drops, blot, spikes } of splashes) {
        const age = now - born;
        const x = at === 'iris' ? view.x : at.x / view.cell;
        const y = at === 'iris' ? view.y : at.y / view.cell;
        const start = at === 'iris' ? view.radius * 0.92 : 0;

        if (blot) {
          const grown = 1 - Math.exp(-age * 11);
          mask.globalAlpha = Math.max(0, 1 - Math.pow(age / life, 2.2));
          mask.fillStyle = '#000';
          mask.beginPath();
          spikes.forEach((spike, i) => {
            const a = (i / spikes.length) * TURN;
            const r = start + blot * span * grown * (0.12 + spike);
            // Curves through the midpoints keep the blot liquid rather than star-shaped.
            const next = ((i + 1) / spikes.length) * TURN;
            const rn = start + blot * span * grown * (0.12 + spikes[(i + 1) % spikes.length]);
            const px = x + Math.cos(a) * r;
            const py = y + Math.sin(a) * r;
            mask.quadraticCurveTo(px, py, (px + x + Math.cos(next) * rn) / 2, (py + y + Math.sin(next) * rn) / 2);
          });
          mask.fill();
        }

        for (const drop of drops) {
          const t = age - drop.delay;
          if (t < 0 || t > life) continue;
          const place = (time: number) => {
            const flown = 1 - Math.exp(-Math.max(0, time) * 5.5);
            const a = drop.angle + drop.curl * flown;
            const r = start + drop.reach * span * flown;
            return [x + Math.cos(a) * r, y + Math.sin(a) * r + span * 0.05 * time * time] as const;
          };
          const [hx, hy] = place(t);
          const [tx, ty] = place(t - 0.1);
          const r = Math.max(0.8, drop.size * span);
          mask.globalAlpha = Math.max(0, 1 - Math.pow(t / life, 3));
          mask.fillStyle = drop.red ? '#f00' : '#000';
          mask.beginPath();
          mask.arc(hx, hy, r, 0, TURN);
          mask.fill();
          // In flight it stretches into a tail; as it slows the tail catches up.
          const d = Math.sqrt((hx - tx) ** 2 + (hy - ty) ** 2);
          if (d > r) {
            const nx = (-(hy - ty) / d) * r;
            const ny = ((hx - tx) / d) * r;
            mask.beginPath();
            mask.moveTo(hx + nx, hy + ny);
            mask.lineTo(tx, ty);
            mask.lineTo(hx - nx, hy - ny);
            mask.fill();
          }
          if (drop.drip) {
            // A landed blob is lopsided, and runs: wide where it leaves the blob, thin by the end.
            for (let k = 0; k < 3; k++) {
              const a = drop.angle * (k + 2) + k * 2.1;
              mask.beginPath();
              mask.arc(hx + Math.cos(a) * r * 0.8, hy + Math.sin(a) * r * 0.7, r * (0.6 - k * 0.12), 0, TURN);
              mask.fill();
            }
            const run = drop.drip * span * (1 - Math.exp(-Math.max(0, t - 0.25) * 2.2));
            mask.beginPath();
            mask.moveTo(hx - r * 0.7, hy);
            mask.quadraticCurveTo(hx - 0.7, hy + r, hx - 0.7, hy + r + run);
            mask.lineTo(hx + 0.7, hy + r + run);
            mask.quadraticCurveTo(hx + 0.7, hy + r, hx + r * 0.7, hy);
            mask.fill();
          }
        }
      }
      mask.globalAlpha = 1;
    },
  };
};

export type Ink = ReturnType<typeof createInk>;
