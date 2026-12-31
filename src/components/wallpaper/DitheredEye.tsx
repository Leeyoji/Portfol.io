'use client';

import React, { useEffect, useRef } from 'react';
import { EYE } from '@/lib/layout';
import { MotionValue } from 'framer-motion';
import { Ink } from '@/components/wallpaper/ink';

/* 4x4 Bayer matrix: turns a shade into a crisp on/off pixel pattern. */
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

const LASHES = [-0.78, -0.58, -0.36, -0.12, 0.12, 0.36, 0.58, 0.78];

/** Drawn pixels grow with the screen, so a big monitor shows the same picture and costs no more to draw. */
export const cellFor = (width: number) => Math.max(4, Math.round(width / 340));

/* Math.hypot is many times slower than this, and it runs for every pixel. */
const length = (x: number, y: number) => Math.sqrt(x * x + y * y);

type RGB = [number, number, number];

export const hex = (value: string): RGB => {
  const n = parseInt(value.trim().slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const segmentDistance = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return length(px - ax - t * dx, py - ay - t * dy);
};

/** Everything about the eye that can be animated. */
export interface EyeMotion {
  /** 0 closed, 1 open. */
  open: MotionValue<number>;
  /** 0 in its place on the desk, 1 filling the screen. The pixels stay the same size throughout. */
  zoom: MotionValue<number>;
  /** 0 a plain iris, about 0.3 three comma marks, 1 the full Kamui pattern. */
  awaken: MotionValue<number>;
  /** Rotation of the marks, in radians. */
  spin: MotionValue<number>;
  /** How far the snapshot (see `snap`) is wound up around the pupil, in radians. */
  twist: MotionValue<number>;
  /** 0 full size, 1 swallowed into the pupil. */
  suck: MotionValue<number>;
  /** 0 clear air, 1 ink smoke across the screen. */
  smoke: MotionValue<number>;
  /** 1 while travelling to Projects or back: `suck` and `twist` then wind up a snapshot of the whole picture. */
  snap: MotionValue<number>;
}

/** Turns run anticlockwise (negative), so the blade tips lead. */
interface Pose extends Record<keyof Omit<EyeMotion, 'zoom' | 'twist' | 'suck' | 'snap'>, number> {
  /** Where the iris looks, -1 to 1 on each axis. */
  x: number;
  y: number;
  /** How far the marks turned since the last frame. */
  blur: number;
  /** 0 to 1, how much smoke drifts round the resting eye. */
  haze: number;
  /** Seconds; only the smoke uses it. */
  time: number;
}

interface Placement {
  cx: number;
  cy: number;
  /** Half the eye's width, in canvas pixels. */
  r: number;
}

interface Palette {
  ink: RGB;
  iris: RGB;
  /** The darkest tone: pupil, blades and the heart of the smoke. */
  dark: RGB;
  /** The faint smoke that drifts round the resting eye. */
  haze: RGB;
  light: boolean;
}

const readPalette = (): Palette => {
  const css = getComputedStyle(document.documentElement);
  const light = document.documentElement.dataset.theme === 'light';
  return {
    light,
    ink: hex(css.getPropertyValue('--eye-ink')),
    iris: hex(css.getPropertyValue(light ? '--iris-l' : '--iris-d')),
    dark: hex(css.getPropertyValue('--eye-void')),
    haze: hex(css.getPropertyValue('--picture-ink')),
  };
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/* ---------------- Ink smoke ---------------- */

const TILE = 256;
let cloudTile: Float32Array | null = null;

/** Layered value noise, baked once into a repeating tile so the smoke costs only a few lookups per pixel. */
const clouds = () => {
  if (cloudTile) return cloudTile;
  const tile = new Float32Array(TILE * TILE);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let lo = Infinity;
  let hi = -Infinity;
  [8, 16, 32, 64].forEach((grid, octave) => {
    const lattice = Float32Array.from({ length: grid * grid }, random);
    const step = TILE / grid;
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const gx = Math.floor(x / step);
        const gy = Math.floor(y / step);
        const fx = x / step - gx;
        const fy = y / step - gy;
        const sx = fx * fx * (3 - 2 * fx);
        const sy = fy * fy * (3 - 2 * fy);
        const at = (i: number, j: number) => lattice[((gy + j) % grid) * grid + ((gx + i) % grid)];
        tile[y * TILE + x] += mix(mix(at(0, 0), at(1, 0), sx), mix(at(0, 1), at(1, 1), sx), sy) / 2 ** octave;
      }
    }
  });
  for (const v of tile) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  return (cloudTile = tile.map((v) => (v - lo) / (hi - lo)));
};

const cloud = (tile: Float32Array, x: number, y: number) =>
  tile[(Math.floor(y * TILE) & (TILE - 1)) * TILE + (Math.floor(x * TILE) & (TILE - 1))];

/**
 * How thick the ink is at a point, 0 to 1. `x`, `y` run from the pupil; 1 is about half the screen.
 * The noise is bent by more noise (which gives curling tendrils) and wound into a spiral around the pupil.
 */
const smokeAt = (tile: Float32Array, x: number, y: number, amount: number, time: number) => {
  const d = length(x, y);
  const angle = time * 0.5 + 0.9 / (d + 0.3);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const px = (c * x - s * y) * 0.34;
  const py = (s * x + c * y) * 0.34;
  const bend = cloud(tile, px + time * 0.012, py);
  const n = cloud(tile, px * 1.7 + bend * 0.3, py * 1.7 - bend * 0.24 - time * 0.02);
  // The front rolls outward as the amount grows, ragged where the noise is thin.
  return clamp01((n - 0.42) * 2.1 + Math.min(0.42, (amount * 1.75 - d) * 1.1)) * clamp01(amount * 4);
};

/** Thin smoke rising slowly round the resting eye, gone before it reaches the edges of the screen. */
const hazeAt = (tile: Float32Array, x: number, y: number, time: number) => {
  const near = clamp01(1.25 - length(x, y * 1.35) * 1.35);
  if (near === 0) return 0;
  const bend = cloud(tile, x * 0.45 + 0.3, y * 0.45 + time * 0.018);
  const n = cloud(tile, x * 0.6 + bend * 0.34, y * 0.42 + time * 0.034 - bend * 0.2);
  return clamp01((n - 0.47) * 3) * near;
};

/* ---------------- Iris marks ---------------- */

export const THIRD = (Math.PI * 2) / 3;
/** The Kamui pattern, measured in iris radii. */
const CORE = 0.19;
const INNER = 0.583;
const SICKLE = { t: 0.098, s: -0.332, r: 0.961 };

/**
 * Is this point part of the black pattern? `q` is the distance from the middle (1 is the iris edge), `angle`
 * runs clockwise from the top. It starts as three commas; as `form` goes to 1 they grow into the Kamui pattern:
 * three blades from the middle to the rim, each with a sickle sweeping round to the next, and an open core.
 */
export const onMark = (q: number, angle: number, form: number) => {
  if (q < CORE * clamp01(form * 2.5 - 1.5)) return false;
  if (q < mix(0.42, 0.27, form)) return true;

  // Clockwise distance from the tip of the blade behind this point, 0 to a third of a turn.
  const past = angle - Math.floor(angle / THIRD) * THIRD;
  const side = past > THIRD / 2 ? past - THIRD : past;
  const t = q * Math.cos(side);
  const s = q * Math.sin(side);

  const head = 0.17 * (1 - form);
  if (head > 0.01 && length(t - 0.62, s) < head) return true;

  if (form > 0 && t > 0.5 * (1 - form) && t < mix(0.75, 1, form)) {
    if (Math.abs(s) < 0.235 * form * (1 - Math.pow(t, 2.6))) return true;
  }

  // The comma's tail is the start of the sickle, which then sweeps all the way to the next blade.
  if (past > THIRD * mix(0.42, 1, form)) return false;
  const st = q * Math.cos(past) - SICKLE.t;
  const ss = q * Math.sin(past) - SICKLE.s;
  const thin = (1 - form) * (0.1 + past * 0.12);
  return q > INNER + thin && q < 1 - (1 - form) * 0.2 && length(st, ss) < SICKLE.r;
};

/** How much of the arc a point sweeps in one frame is covered, 0 to 1: the blur of a fast spin. */
const markCover = (q: number, angle: number, form: number, blur: number) => {
  if (Math.abs(blur) < 0.07) return onMark(q, angle, form) ? 1 : 0;
  let hits = 0;
  for (let i = 0; i < 6; i++) if (onMark(q, angle + (blur * i) / 6, form)) hits++;
  return hits / 6;
};

/* ---------------- Drawing ---------------- */

const draw = (ctx: CanvasRenderingContext2D, pose: Pose, { cx, cy, r }: Placement, palette: Palette, splash: Uint8ClampedArray | null) => {
  const { width: W, height: H } = ctx.canvas;
  const { ink, iris, dark, light } = palette;
  const { awaken, smoke, haze } = pose;

  const image = ctx.createImageData(W, H);
  const stroke = Math.max(1 / r, 0.014);
  const ix = pose.x * 0.2;
  const iy = -0.06 + pose.y * 0.09;

  const lower = (u: number) => 0.3 * (1 - u * u);
  const upper = (u: number) => {
    const raised = -0.5 * Math.pow(Math.max(0, 1 - u * u), 0.8);
    return lower(u) + (raised - lower(u)) * pose.open;
  };
  // Lashes hang from a closed lid and draw in as it lifts, so they never cross the iris.
  const hang = Math.max(0, 1 - pose.open / 0.3);
  const lashes = LASHES.map((u) => {
    const y = upper(u);
    return [u, y, u * (1 + 0.13 * hang), y + 0.13 * hang * (1.1 - u * u * 0.6)] as const;
  });

  // The marks only fade in once there is something to see; before that the iris is plain.
  const marks = awaken > 0.04;
  const form = clamp01((awaken - 0.3) / 0.7);

  const pupilX = cx + ix * r;
  const pupilY = cy + iy * r;
  const span = length(W, H) / 2;
  const tile = smoke > 0.001 ? clouds() : null;
  const drift = haze > 0.001 ? clouds() : null;

  // At rest only the eye itself is drawn; smoke and splashes reach across the whole screen.
  const full = tile || splash || drift;
  const x0 = full ? 0 : Math.max(0, Math.floor(cx - r * 1.4));
  const x1 = full ? W : Math.min(W, Math.ceil(cx + r * 1.4));
  const y0 = full ? 0 : Math.max(0, Math.floor(cy - r));
  const y1 = full ? H : Math.min(H, Math.ceil(cy + r));

  for (let py = y0; py < y1; py++) {
    for (let px = x0; px < x1; px++) {
      const u = (px - cx) / r;
      const v = (py - cy) / r;
      const sx = (px - pupilX) / span;
      const sy = (py - pupilY) / span;

      const inside = Math.abs(u) < 1;
      const top = inside ? upper(u) : 0;
      const bottom = inside ? lower(u) : 0;
      let shade = 0;
      let color = ink;
      let solid = false;
      let onIris = false;
      let inEye = false;

      if (inside && v > top && v < bottom) {
        solid = true;
        inEye = true;
        const d = length(u - ix, v - iy);
        if (d < 0.36) {
          color = iris;
          onIris = true;
          const angle = Math.atan2(v - iy, u - ix);
          const fibers = 0.5 + 0.28 * Math.sin(angle * 22) * Math.sin(angle * 7 + 1);
          const cover = marks ? markCover(d / 0.36, angle + Math.PI / 2 - pose.spin, form, pose.blur) : d < 0.15 ? 1 : 0;
          if (cover > BAYER[(py & 3) * 4 + (px & 3)]) [shade, color] = [1, dark];
          else if (d > 0.335) shade = 1;
          // Awake, the fibers fill in to one flat color.
          else shade = mix(fibers + (0.24 - d) * 1.2, 1.05, clamp01(awaken * 1.4));
          // The catchlight: a hard square, the way a pixel artist would place it. The full pattern has none.
          if (form < 0.5 && Math.abs(u - ix + 0.1) < 0.035 && Math.abs(v - iy + 0.11) < 0.035)
            [shade, color] = [light ? 0 : 1, iris];
        } else {
          // Shadow floods the white of the eye first, from the iris outward.
          solid = false;
          // The upper lid casts a shadow over the white of the eye.
          shade = light ? 0.3 - (v - top) * 1.9 : 0.12 + (v - top) * 0.35;
        }
      } else {
        // Shading around the socket, fading out into the desk. Black dots on white are too busy, so not in light mode.
        const reach = length(u * 0.72, v * 1.15);
        shade = light ? 0 : 0.42 * Math.max(0, 1 - reach / 0.86);
        // An open eye has a crease above the lid; a closed one shows its lashes instead (below).
        if (inside && pose.open > 0.6 && Math.abs(v - (top - 0.17 * (1 - u * u) - 0.03)) < stroke) [shade, solid] = [1, true];
      }

      if (Math.abs(u) < 1.01) {
        if (Math.abs(v - top) < stroke * 2.4 * (1.15 - u * u * 0.6)) [shade, color, solid] = [1, ink, true];
        else if (Math.abs(v - bottom) < stroke) [shade, color, solid] = [1, ink, true];
      }
      if (hang > 0) {
        for (const [ax, ay, bx, by] of lashes) {
          if (Math.abs(u - ax) < 0.2 && segmentDistance(u, v, ax, ay, bx, by) < stroke) [shade, color, solid] = [1, ink, true];
        }
      }

      const threshold = BAYER[(py & 3) * 4 + (px & 3)];
      if (drift && !solid && !inEye) {
        const thin = hazeAt(drift, sx, sy, pose.time) * haze;
        if (thin > shade && thin > threshold) [shade, color] = [thin, palette.haze];
      }
      // Smoke hangs behind the eye: grey at its edges, black where it is thick.
      if (tile && !solid) {
        const thick = smokeAt(tile, sx, sy, smoke, pose.time);
        if (thick * 1.7 - 0.7 > threshold) [shade, color] = [1, dark];
        else shade = Math.max(shade, thick * 1.3);
      }

      // Splashes land on top of everything but the iris they came from.
      if (splash && !onIris) {
        const i = (py * W + px) * 4;
        if (splash[i + 3] / 255 > threshold) [shade, color] = [1, splash[i] > 127 ? iris : dark];
      }

      if (shade > threshold) {
        const i = (py * W + px) * 4;
        image.data[i] = color[0];
        image.data[i + 1] = color[1];
        image.data[i + 2] = color[2];
        image.data[i + 3] = 255;
      }
    }
  }
  ctx.putImageData(image, 0, 0);
};

/** For every pixel, its distance and direction from the point everything winds into. Kept until the size changes. */
interface Whirl {
  key: string;
  r: Float32Array;
  angle: Float32Array;
  arms: Float32Array;
}

const whirlFor = (W: number, H: number, x: number, y: number): Whirl => {
  const whirl = { key: `${W} ${H} ${x} ${y}`, r: new Float32Array(W * H), angle: new Float32Array(W * H), arms: new Float32Array(W * H) };
  for (let i = 0; i < W * H; i++) {
    const dx = (i % W) + 0.5 - x;
    const dy = Math.floor(i / W) + 0.5 - y;
    whirl.r[i] = Math.sqrt(dx * dx + dy * dy);
    whirl.angle[i] = Math.atan2(dy, dx);
    whirl.arms[i] = Math.log(whirl.r[i] / H + 0.02) * 5;
  }
  return whirl;
};

/**
 * Winds a finished picture into a point. The same rule as `ditherFragment` in the Projects world, which takes over
 * from here. One look-up per pixel, so it keeps up with the screen where redrawing the eye and its smoke would not.
 */
const windUp = (ctx: CanvasRenderingContext2D, picture: Uint32Array, whirl: Whirl, x: number, y: number, wound: number, twist: number, dark: RGB) => {
  const { width: W, height: H } = ctx.canvas;
  const image = ctx.createImageData(W, H);
  const out = new Uint32Array(image.data.buffer);
  const black = (255 << 24) | (dark[2] << 16) | (dark[1] << 8) | dark[0];
  const reach = (Math.sqrt(W * W + H * H) / 2) * 1.6;
  const grow = 1 / Math.max(1 - wound, 0.0001);
  const amount = Math.min(1, twist / 5);
  const gone = wound * wound * wound;
  const spread = Math.log(grow) * 5;
  for (let i = 0; i < out.length; i++) {
    const r = whirl.r[i];
    const near = Math.max(0, 1 - r / reach);
    const angle = whirl.angle[i] + twist * near * near;
    const fromX = Math.floor(x + Math.cos(angle) * r * grow);
    const fromY = Math.floor(y + Math.sin(angle) * r * grow);
    out[i] = black;
    if (fromX < 0 || fromY < 0 || fromX >= W || fromY >= H) continue;
    const arm = Math.sin(angle * 3 - whirl.arms[i] - spread) * 0.5 + 0.5;
    const px = i % W;
    const py = (i - px) / W;
    if (Math.max(gone, arm * arm * amount * 0.8) > BAYER[(py & 3) * 4 + (px & 3)]) continue;
    out[i] = picture[fromY * W + fromX];
  }
  ctx.putImageData(image, 0, 0);
};

interface DitheredEyeProps {
  /** Size of one drawn pixel, in CSS px; by default it follows the screen width. */
  cell?: number;
  /** Omit for an eye that is simply open and awake. */
  motion?: EyeMotion;
  /** Splashes to draw over the eye. */
  ink?: Ink;
  /** Follow the pointer. */
  alive?: boolean;
  /** Let thin smoke drift round it. */
  hazy?: boolean;
  /** Keep the marks turning, slowly (while music plays). */
  turning?: boolean;
  /** A small centered preview that never moves. */
  still?: boolean;
}

/**
 * The eye, drawn in flat colors with ordered dithering.
 * It redraws only while something about it is changing, so it is idle at rest.
 */
export const DitheredEye: React.FC<DitheredEyeProps> = ({
  cell: fixedCell,
  motion,
  ink,
  alive = false,
  hazy = false,
  turning = false,
  still = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const aliveRef = useRef(alive);
  const turningRef = useRef(turning);
  const hazyRef = useRef(hazy);
  const wakeRef = useRef<() => void>(() => {});
  const gaze = useRef({ x: 0, y: 0, toX: 0, toY: 0, turn: 0, speed: 0, spin: 0, haze: 0, steady: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const g = gaze.current;
    let palette = readPalette();
    let cell = fixedCell ?? 4;
    let frame = 0;
    let last = 0;
    let rest: Placement = { cx: 0, cy: 0, r: 1 };
    let close: Placement = rest;
    let snapshot: Uint32Array | null = null;
    let whirl: Whirl | null = null;
    const mask = ink ? document.createElement('canvas').getContext('2d', { willReadFrequently: true }) : null;

    const render = (): void => {
      const t = motion?.zoom.get() ?? 0;
      const spin = (motion?.spin.get() ?? 0) + g.turn;
      const blur = spin - g.spin;
      g.spin = spin;
      const cx = mix(rest.cx, close.cx, t);
      const cy = mix(rest.cy, close.cy, t);
      const r = mix(rest.r, close.r, t);
      const travelling = motion?.snap.get() === 1;
      if (!travelling) snapshot = null;
      if (snapshot) {
        const { width: W, height: H } = canvas;
        const x = Math.round(cx);
        const y = Math.round(cy - 0.06 * r);
        if (whirl?.key !== `${W} ${H} ${x} ${y}`) whirl = whirlFor(W, H, x, y);
        windUp(ctx, snapshot, whirl, x, y, motion!.suck.get(), motion!.twist.get(), palette.dark);
        return;
      }
      let splash: Uint8ClampedArray | null = null;
      if (ink?.active() && mask && !travelling) {
        const { width: W, height: H } = canvas;
        if (mask.canvas.width !== W) mask.canvas.width = W;
        if (mask.canvas.height !== H) mask.canvas.height = H;
        ink.paint(mask, {
          x: cx + g.x * 0.2 * r,
          y: cy + (-0.06 + g.y * 0.09) * r,
          radius: 0.36 * r,
          span: Math.sqrt(W * W + H * H) / 2,
          cell,
        });
        splash = mask.getImageData(0, 0, W, H).data;
      }
      draw(
        ctx,
        {
          x: g.x,
          y: g.y,
          open: motion?.open.get() ?? 1,
          awaken: motion?.awaken.get() ?? 1,
          spin,
          blur,
          haze: g.haze,
          smoke: travelling ? 0 : (motion?.smoke.get() ?? 0),
          time: performance.now() / 1000,
        },
        { cx, cy, r },
        palette,
        splash
      );
      if (travelling) {
        snapshot = new Uint32Array(ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
        render();
      }
    };
    const tick = (now: number) => {
      frame = 0;
      // Turning alone runs at half rate: smooth enough for pixels this size, and easy on the battery.
      if (g.steady && last && now - last < (g.speed > 0 ? 30 : 48)) {
        frame = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      g.x += (g.toX - g.x) * 0.16;
      g.y += (g.toY - g.y) * 0.16;
      if (Math.abs(g.toX - g.x) + Math.abs(g.toY - g.y) < 0.006) [g.x, g.y] = [g.toX, g.toY];
      // Music spins the marks up; when it stops they coast to rest.
      const speed = turningRef.current && !reduced ? 1.1 : 0;
      g.speed += (speed - g.speed) * Math.min(1, dt * 1.8);
      if (!speed && g.speed < 0.02) g.speed = 0;
      g.turn -= g.speed * dt;
      g.haze = hazyRef.current && !reduced ? Math.min(1, g.haze + dt * 0.5) : Math.max(0, g.haze - dt * 1.5);
      render();
      const drifting = g.x !== g.toX || g.y !== g.toY || (motion?.smoke.get() ?? 0) > 0.001 || Boolean(ink?.active());
      const hazing = g.haze > 0;
      g.steady = !drifting && (speed > 0 || hazing);
      if (drifting || speed > 0 || g.speed > 0 || hazing) frame = requestAnimationFrame(tick);
      else last = 0;
    };
    const wake = () => {
      g.steady = false;
      if (!frame) frame = requestAnimationFrame(tick);
    };
    wakeRef.current = wake;
    ink?.onSplash(wake);

    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      cell = fixedCell ?? cellFor(width);
      const W = (canvas.width = Math.ceil(width / cell));
      const H = (canvas.height = Math.ceil(height / cell));
      const narrow = still || width < 768;
      // On the desktop the eye sits right of center, clear of the menu.
      rest = {
        cx: W * (narrow ? 0.5 : EYE.x),
        cy: H * (still ? 0.52 : narrow ? 0.34 : 0.48),
        r: Math.min(W * (narrow ? 0.38 : 0.28), H * (still ? 0.7 : 0.5)),
      };
      // Close enough that the iris nearly fills the height.
      const r = Math.max(W * 0.54, H * 0.55);
      close = { cx: W / 2, cy: H / 2 + r * 0.06, r };
      snapshot = null;
      render();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!aliveRef.current) return;
      const box = canvas.getBoundingClientRect();
      g.toX = Math.max(-1, Math.min(1, (e.clientX - rest.cx * cell - box.left) / (box.width * 0.4)));
      g.toY = Math.max(-1, Math.min(1, (e.clientY - rest.cy * cell - box.top) / (box.height * 0.5)));
      wake();
    };

    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(canvas);
    // Theme and accent live on <html>; redraw in the new colors.
    const schemeObserver = new MutationObserver(() => {
      palette = readPalette();
      snapshot = null;
      render();
    });
    schemeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent'] });
    const stops = motion ? Object.values(motion).map((value: MotionValue<number>) => value.on('change', wake)) : [];
    wake();
    if (!still && !reduced) window.addEventListener('pointermove', onPointerMove);

    return () => {
      cancelAnimationFrame(frame);
      sizeObserver.disconnect();
      schemeObserver.disconnect();
      stops.forEach((stop) => stop());
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [fixedCell, still, motion, ink]);

  // Asleep, it forgets the pointer and looks straight ahead.
  useEffect(() => {
    aliveRef.current = alive;
    if (!alive) {
      gaze.current.toX = 0;
      gaze.current.toY = 0;
      wakeRef.current();
    }
  }, [alive]);

  useEffect(() => {
    turningRef.current = turning;
    wakeRef.current();
  }, [turning]);

  useEffect(() => {
    hazyRef.current = hazy;
    wakeRef.current();
  }, [hazy]);

  return <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full [image-rendering:pixelated]" />;
};
