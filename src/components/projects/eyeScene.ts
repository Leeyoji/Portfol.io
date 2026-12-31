import * as THREE from 'three';
import { EYE } from '@/lib/layout';
import { WIND_OUT } from '@/lib/kamui';
import { createWalker } from '@/components/projects/walker';
import { onMark } from '@/components/wallpaper/DitheredEye';
import {
  ditherFragment,
  eyeballFragment,
  inkFragment,
  RIPPLES,
  screenVertex,
  worldVertex,
} from '@/components/projects/eyeShaders';

/*
 * Inside the eye. It unwinds out of the pupil you were pulled into, and then so do you: a small figure on black ink,
 * where the projects stand along a spiral of stepping stones. The camera follows behind you, and comes round to
 * the front of a project when you stop at it. Choosing a project walks you there.
 *
 * Each frame is drawn in three passes. The world goes to a small buffer and is reduced to four tones and red with
 * the same ordered dithering as the eye. Then its depth is laid down again at full size, so that last, the pictures
 * on the blocks can be drawn sharp and in their real colors.
 */

export interface SceneProject {
  id: string;
  title: string;
  category: string;
  cover: string | null;
}

export interface EyeSceneOptions {
  /** The project to face on arrival. */
  selected: string | null;
  /** You walked up to another project. */
  onNear: (id: string) => void;
  /** The world has unwound: the controls can appear. */
  onArrive: () => void;
  /** May things move by themselves? */
  ambient: () => boolean;
}

export interface EyeScene {
  /** Which projects are present. The rest sink into the ink. */
  setMatches: (ids: string[]) => void;
  /** Walk to a project, unless you are already standing at it. */
  select: (id: string | null) => void;
  /** Move the camera right up to the selected block (while its details are open). */
  dive: (close: boolean) => void;
  setRunning: (running: boolean) => void;
  /** Keep walking: right and forward from -1 to 1. Zero stops. */
  walk: (right: number, forward: number, run?: boolean) => void;
  /** Keep turning: -1 left, 1 right. */
  turn: (direction: number) => void;
  /** Look around by a drag of this many CSS px. */
  look: (dx: number, dy: number) => void;
  /** One push forward or back (the wheel). */
  push: (amount: number) => void;
  /** Walk to what was clicked. Returns true when it is the project you are standing at. */
  tap: (clientX: number, clientY: number) => boolean;
  /** Hurry the arrival along. */
  land: () => void;
  /** Wind the world back into the eye. */
  leave: () => void;
  /** Settles once the browser has built the shaders. */
  built: Promise<void>;
  dispose: () => void;
}

interface Point {
  x: number;
  z: number;
}

interface Block extends Point {
  id: string;
  group: THREE.Group;
  mirror: THREE.Group;
  faces: THREE.MeshBasicMaterial[];
  /** Direction from the middle, clockwise from the iris. */
  angle: number;
  /** Place along the spiral path. */
  along: number;
  here: boolean;
  phase: number;
}

const WORLD = 0;
const FACES = 1;
/** CSS px per drawn pixel. */
const CELL = 3;
const BLOCK = { w: 3.6, h: 2.25, d: 0.9 };
const TURN = Math.PI * 2;

/* The path: it winds out from the middle, `gap` further away each time round. */
const PATH = { start: 5, gap: 9.5, heading: -0.62, firstTurn: -2.6 };
/** How far beside the path a block stands, and how far apart blocks are. */
const BESIDE = 3.4;
const APART = 8;

/* The iris: how high it hangs and how wide it is, in radians. */
const AXIS = new THREE.Vector3(0, Math.sin(0.5), -Math.cos(0.5));
const REACH = 0.62;

const WALK = 3.9;
const RUN = 7.8;
/** How far apart footsteps are. */
const STRIDE = 1;

/* The camera: how far behind you it stays, and the height it circles. */
const BEHIND = 4.4;
const SHOULDER = 1.7;

/* Arriving, in seconds: the world unwinds, you unwind into it, the projects rise. */
const UNWIND = 1.5;
const APPEAR = { at: 0.75, takes: 1 };
const RISE = 1.15;
const ARRIVED = 1.75;

const rgb = (hex: string) => {
  const n = parseInt(hex.trim().slice(1), 16);
  return new THREE.Vector3((n >> 16) & 255, (n >> 8) & 255, n & 255).divideScalar(255);
};

/** Frame-rate independent easing towards a target. */
const damp = (from: number, to: number, speed: number, dt: number) => to + (from - to) * Math.exp(-speed * dt);

/** The same, the short way round. */
const dampAngle = (from: number, to: number, speed: number, dt: number) => {
  const way = ((((to - from + Math.PI) % TURN) + TURN) % TURN) - Math.PI;
  return damp(from, from + way, speed, dt);
};

const clamp = THREE.MathUtils.clamp;
/** Fast at first, then settling. */
const settle = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const smooth = (t: number) => THREE.MathUtils.smootherstep(t, 0, 1);
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const headingTo = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z);

/** The same every visit. */
const chance = (n: number) => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

const pathRadius = (along: number) => PATH.start + (PATH.gap * along) / TURN;
const polar = (angle: number, r: number): Point => ({ x: Math.sin(angle) * r, z: -Math.cos(angle) * r });
const pathPoint = (along: number) => polar(along + PATH.heading, pathRadius(along));

let irisCanvas: HTMLCanvasElement | null = null;
/** Black and white mask of the Kamui pattern. Slow to draw, so it is only drawn once. */
const drawIris = () => {
  if (irisCanvas) return irisCanvas;
  const size = 768;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / (size / 2) - 1;
      const v = (y + 0.5) / (size / 2) - 1;
      const q = Math.sqrt(u * u + v * v);
      const i = (y * size + x) * 4;
      if (q <= 1 && onMark(q, Math.atan2(v, u) + Math.PI / 2, 1)) image.data[i] = 255;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return (irisCanvas = canvas);
};

let veinCanvas: HTMLCanvasElement | null = null;
/** The wall of the eye opposite the iris: veins branching out of one spot. */
const drawVeins = () => {
  if (veinCanvas) return veinCanvas;
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#fff';
  ctx.lineCap = 'round';
  let seed = 1;
  const grow = (x: number, y: number, angle: number, width: number, length: number) => {
    ctx.globalAlpha = Math.min(0.7, 0.2 + width / 9);
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 0; i < 9; i++) {
      angle += (chance(seed++) - 0.5) * 0.5;
      x += (Math.cos(angle) * length) / 9;
      y += (Math.sin(angle) * length) / 9;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    if (width < 1.1) return;
    grow(x, y, angle + 0.25 + chance(seed++) * 0.4, width * 0.66, length * 0.8);
    grow(x, y, angle - 0.25 - chance(seed++) * 0.4, width * 0.6, length * 0.76);
  };
  for (let i = 0; i < 9; i++)
    grow(size / 2, size * 0.5, (i / 9) * TURN + chance(i + 50) * 0.4, 4 + chance(i) * 2.5, 175);
  return (veinCanvas = canvas);
};

/** The front of a block: the project's picture, or its name when there is none yet. */
const faceTexture = (project: SceneProject, onReady: () => void) => {
  const W = 1024;
  const H = Math.round((W * BLOCK.h) / BLOCK.w);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-red-hat-mono') || 'monospace';
  ctx.fillStyle = '#111415';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#dde0d8';
  ctx.textBaseline = 'alphabetic';
  let size = 104;
  const lines = project.title.split(' ');
  do ctx.font = `500 ${size}px ${family}`;
  while (Math.max(...lines.map((l) => ctx.measureText(l).width)) > W - 128 && (size -= 6) > 40);
  lines.forEach((line, i) => ctx.fillText(line, 64, H - 64 - (lines.length - 1 - i) * size * 1.12));
  ctx.fillStyle = '#abb3ad';
  ctx.font = `400 34px ${family}`;
  ctx.fillText(project.category, 64, 96);

  if (project.cover) {
    const image = new Image();
    image.onload = () => {
      const scale = Math.max(W / image.naturalWidth, H / image.naturalHeight);
      const w = image.naturalWidth * scale;
      const h = image.naturalHeight * scale;
      ctx.drawImage(image, (W - w) / 2, (H - h) / 2, w, h);
      texture.needsUpdate = true;
      onReady();
    };
    image.src = project.cover;
  }
  return texture;
};

/** Throws if the browser can't do WebGL. */
export const createEyeScene = (host: HTMLElement, projects: SceneProject[], options: EyeSceneOptions): EyeScene => {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.autoClear = false;
  renderer.localClippingEnabled = true;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  /* ---- Where everything stands */
  let along = 0;
  const places = projects.map(() => {
    const place = along;
    along += APART / (pathRadius(along) + BESIDE);
    return place;
  });
  const lastPlace = places[places.length - 1] ?? 0;
  /** As far as you can walk. */
  const EDGE = pathRadius(lastPlace) + BESIDE + 9;
  const EYEBALL = Math.max(60, EDGE * 2.2);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, EYEBALL * 2.5);
  const fog = new THREE.Fog(0x000000, 16, 62);
  scene.fog = fog;
  const light = new THREE.DirectionalLight(0xffffff, 2.2);
  light.position.copy(AXIS).add(new THREE.Vector3(-0.5, 0.4, 0.5));
  const ambient = new THREE.AmbientLight(0xffffff, 0.35);
  scene.add(light, ambient);

  /* ---- The eyeball */
  const space = new THREE.Color();
  const voidColor = new THREE.Color();
  const sky = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: worldVertex,
    fragmentShader: eyeballFragment,
    uniforms: {
      iris: { value: new THREE.CanvasTexture(drawIris()) },
      veins: { value: new THREE.CanvasTexture(drawVeins()) },
      axis: { value: AXIS },
      space: { value: space },
      reach: { value: REACH },
      turn: { value: 0 },
      time: { value: 0 },
    },
  });
  const eyeball = new THREE.Mesh(new THREE.SphereGeometry(EYEBALL, 64, 40), sky);
  scene.add(eyeball);

  /* ---- The ink. What stands on it is built twice, the second time upside down underneath. */
  const ripples = Array.from({ length: RIPPLES }, () => new THREE.Vector4());
  const ink = new THREE.ShaderMaterial({
    transparent: true,
    vertexShader: worldVertex,
    fragmentShader: inkFragment,
    uniforms: {
      ink: { value: new THREE.Color() },
      space: { value: space },
      stone: { value: new THREE.Color() },
      ring: { value: new THREE.Color() },
      mirror: { value: 0.8 },
      time: { value: 0 },
      start: { value: PATH.start },
      gap: { value: PATH.gap },
      firstTurn: { value: PATH.firstTurn },
      lastTurn: { value: lastPlace + 0.5 },
      heading: { value: PATH.heading },
      ripples: { value: ripples },
    },
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(EYEBALL * 0.98, 64), ink);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const above = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)];
  const below = [new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)];
  const stone = new THREE.MeshLambertMaterial({ color: 0xb9beba, clippingPlanes: above });
  const stoneBelow = new THREE.MeshLambertMaterial({ color: 0xb9beba, clippingPlanes: below });

  /* ---- Lashes: a ring of tall black hairs at the horizon, curling outwards. */
  const LASHES = 54;
  const hair = new THREE.ConeGeometry(0.55, 1, 5);
  const black = new THREE.MeshBasicMaterial({ color: 0x050505, fog: false });
  const lashes = new THREE.InstancedMesh(hair, black, LASHES * 2);
  const place = new THREE.Object3D();
  place.rotation.order = 'YXZ';
  for (let i = 0; i < LASHES; i++) {
    const angle = ((i + chance(i) * 0.7) / LASHES) * TURN;
    const at = polar(angle, EDGE + 5 + chance(i + 70) * 5);
    const height = 5 + chance(i + 30) * 8;
    for (const side of [1, -1]) {
      place.position.set(at.x, side * height * 0.42, at.z);
      place.rotation.set(side * -0.35, -angle, (chance(i + 11) - 0.5) * 0.5 * side);
      place.scale.set(1, side * height, 1);
      place.updateMatrix();
      lashes.setMatrixAt(i * 2 + (side < 0 ? 1 : 0), place.matrix);
    }
  }
  lashes.frustumCulled = false;
  black.side = THREE.DoubleSide;
  scene.add(lashes);

  /* ---- One block per project, rising out of the ink. */
  const slab = new THREE.BoxGeometry(BLOCK.w, BLOCK.h, BLOCK.d);
  const plate = new THREE.PlaneGeometry(BLOCK.w - 0.2, BLOCK.h - 0.2);
  const SUNK = -BLOCK.h;
  const blocks: Block[] = projects.map((project, i) => {
    const map = faceTexture(project, () => schedule());
    const angle = places[i] + PATH.heading;
    const at = polar(angle, pathRadius(places[i]) + BESIDE);
    const faces: THREE.MeshBasicMaterial[] = [];
    // The picture is on both sides, so a block is never blank from behind.
    const build = (body: THREE.Material, planes: THREE.Plane[], layer: number) => {
      const face = new THREE.MeshBasicMaterial({ fog: false, map, clippingPlanes: planes });
      faces.push(face);
      const group = new THREE.Group();
      group.add(new THREE.Mesh(slab, body));
      for (const side of [0, 1]) {
        const front = new THREE.Mesh(plate, face);
        front.position.z = (side ? -1 : 1) * (BLOCK.d / 2 + 0.01);
        front.rotation.y = side * Math.PI;
        front.layers.set(layer);
        group.add(front);
      }
      group.position.set(at.x, SUNK, at.z);
      scene.add(group);
      return group;
    };
    const group = build(stone, above, FACES);
    const mirror = build(stoneBelow, below, WORLD);
    group.userData.id = project.id;
    mirror.scale.y = -1;
    return { id: project.id, group, mirror, faces, angle, along: places[i], here: true, phase: i * 1.7, ...at };
  });

  const outline = new THREE.Mesh(
    new THREE.BoxGeometry(BLOCK.w + 0.16, BLOCK.h + 0.16, BLOCK.d - 0.14),
    new THREE.MeshBasicMaterial({ color: 0xff0000, fog: false, clippingPlanes: above }),
  );
  scene.add(outline);

  const walker = createWalker();
  scene.add(walker.group);

  /* ---- Passes */
  const buffer = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    type: THREE.HalfFloatType,
  });
  const dither = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    vertexShader: screenVertex,
    fragmentShader: ditherFragment,
    uniforms: {
      picture: { value: buffer.texture },
      size: { value: new THREE.Vector2() },
      tones: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) },
      red: { value: new THREE.Vector3() },
      dark: { value: new THREE.Vector3() },
      middle: { value: new THREE.Vector2(0.5, 0.5) },
      wound: { value: still ? 0 : 1 },
      twist: { value: 0 },
    },
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), dither);
  screen.frustumCulled = false;
  const screenScene = new THREE.Scene().add(screen);
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false });

  const readTheme = () => {
    const css = getComputedStyle(document.documentElement);
    const bright = document.documentElement.dataset.theme === 'light';
    const token = (name: string) => css.getPropertyValue(name).trim();
    const tones = bright
      ? ['#23292b', '#858d89', '#cdd2ce', token('--mica')]
      : ['#0b0d0e', '#2b3033', '#566064', '#b4bbb5'];
    (dither.uniforms.tones.value as THREE.Vector3[]).forEach((tone, i) => tone.copy(rgb(tones[i])));
    dither.uniforms.red.value.copy(rgb(token(bright ? '--iris-l' : '--iris-d')));
    dither.uniforms.dark.value.copy(rgb(token('--eye-void')));
    voidColor.set(token('--eye-void'));
    walker.paint(bright);
    // Things fade into the page: black in the dark scheme, white in the light one.
    space.set(bright ? 0xffffff : 0x000000);
    fog.color.copy(space);
    ambient.intensity = bright ? 0.9 : 0.35;
    ink.uniforms.ink.value.setScalar(bright ? 0.95 : 0.004);
    ink.uniforms.stone.value.setScalar(bright ? 0.3 : 0.42);
    ink.uniforms.ring.value.setScalar(bright ? 0.05 : 0.8);
    ink.uniforms.mirror.value = bright ? 0.4 : 0.5;
  };

  /* ---- You */
  const you = { x: 0, z: 0, yaw: 0, pitch: 0.06, vx: 0, vz: 0, walked: 0, facing: 0, glance: 0 };
  const input = { right: 0, forward: 0, run: false, turn: 0 };
  /** Where you are being walked to: the way there, and the block to face at the end. */
  let trip: { way: Point[]; face: Block | null; speed: number; since: number } | null = null;
  let selected: Block | null = blocks.find((b) => b.id === options.selected) ?? blocks[0] ?? null;
  // Face between the block and the iris, or on a narrow screen the block itself.
  if (selected) you.yaw = selected.angle * (host.clientWidth < host.clientHeight ? 0.95 : 0.55);
  you.facing = you.yaw;
  let close = false;
  let running = false;
  let frame = 0;
  let last = 0;
  let aspect = 1;
  let turned = 0;
  let clock = 0;
  /** Seconds since the world began to unwind. */
  let age = still ? 99 : 0.08;
  let hurry = 1;
  let arrived = false;
  let appeared = still;
  /** Seconds since it began to wind back in, or -1. */
  let leaving = -1;
  /** The block the camera has come round to face, once you stand at it. */
  let focus: Block | null = null;
  /* When the camera changes what it is doing, it drifts over from where it was instead of jumping. */
  let shot = '';
  let shotAge = 99;
  let behind = BEHIND;
  const seen = { at: new THREE.Vector3(), look: new THREE.Vector3() };
  const drift = { at: new THREE.Vector3(), look: new THREE.Vector3() };
  const goal = { at: new THREE.Vector3(), look: new THREE.Vector3() };
  let lastStep = 0;
  let nextRipple = 0;

  const ripple = (x: number, z: number, strength: number) => {
    if (still) return;
    ripples[nextRipple].set(x, z, 0, strength);
    nextRipple = (nextRipple + 1) % RIPPLES;
  };

  const canAct = () => age > APPEAR.at + APPEAR.takes * 0.6 && leaving < 0;

  /** Where you stand at a block: to the right of it, or on a narrow screen below it, so you never cover its name. */
  const spotAt = (block: Block): Point => {
    const at = polar(block.angle, pathRadius(block.along) + BESIDE - (aspect < 1 ? 2.8 : 1));
    const aside = aspect < 1 ? 0.3 : 2.35;
    return { x: at.x + Math.cos(block.angle) * aside, z: at.z + Math.sin(block.angle) * aside };
  };

  /** Is the straight line between two points free of blocks? */
  const isClear = (a: Point, b: Point, except: Block | null = null) => {
    const length = distance(a, b);
    if (length < 0.01) return true;
    return blocks.every((block) => {
      if (!block.here || block === except) return true;
      const t = clamp(((block.x - a.x) * (b.x - a.x) + (block.z - a.z) * (b.z - a.z)) / (length * length), 0, 1);
      return distance(block, { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }) > 2.4;
    });
  };

  const travel = (to: Point, face: Block | null) => {
    if (still) {
      Object.assign(you, to, { vx: 0, vz: 0 });
      focus = face;
      if (face) {
        you.yaw = face.angle;
        you.facing = headingTo(you, face);
      }
      schedule();
      return;
    }
    if (focus !== face) focus = null;
    let way = [to];
    if (face && !isClear(you, to, face)) {
      // Something is in between: go by the stepping stones, cutting corners where it's open.
      const angle = Math.atan2(you.x, -you.z) - PATH.heading;
      const winding = Math.round((Math.hypot(you.x, you.z) - PATH.start) / PATH.gap - angle / TURN);
      const from = clamp(angle + winding * TURN, PATH.firstTurn, lastPlace);
      const count = Math.max(1, Math.ceil(Math.abs(face.along - from) / 0.25));
      const stops = [
        ...Array.from({ length: count + 1 }, (_, i) => pathPoint(from + ((face.along - from) * i) / count)),
        to,
      ];
      way = [];
      let at: Point = you;
      for (let i = 0; i < stops.length;) {
        let next = i;
        for (let j = stops.length - 1; j > i; j--) {
          if (isClear(at, stops[j], face)) {
            next = j;
            break;
          }
        }
        at = stops[next];
        way.push(at);
        i = next + 1;
      }
    }
    const length = way.reduce((sum, p, i) => sum + distance(i ? way[i - 1] : you, p), 0);
    // Far away is not slow: any trip takes about two and a half seconds at most.
    trip = { way, face, speed: clamp(length / 1.9, WALK, 26), since: clock };
    schedule();
  };

  const approach = (block: Block) => travel(spotAt(block), block);

  /** Keep out of the blocks and inside the eye. */
  const collide = () => {
    for (const block of blocks) {
      if (!block.here) continue;
      const sin = Math.sin(-block.angle);
      const cos = Math.cos(-block.angle);
      const dx = you.x - block.x;
      const dz = you.z - block.z;
      let u = dx * cos - dz * sin;
      let v = dx * sin + dz * cos;
      const w = BLOCK.w / 2 + 0.35;
      const d = BLOCK.d / 2 + 0.4;
      if (Math.abs(u) >= w || Math.abs(v) >= d) continue;
      if (w - Math.abs(u) < d - Math.abs(v)) u = Math.sign(u || 1) * w;
      else v = Math.sign(v || 1) * d;
      you.x = block.x + u * cos + v * sin;
      you.z = block.z - u * sin + v * cos;
    }
    const r = Math.hypot(you.x, you.z);
    if (r > EDGE) {
      you.x *= EDGE / r;
      you.z *= EDGE / r;
    }
  };

  const move = (dt: number) => {
    const wants = !close && leaving < 0 && (input.right || input.forward || input.turn);
    if (wants) {
      trip = null;
      focus = null;
    }
    let vx = 0;
    let vz = 0;
    if (trip) {
      // The way can be done before you have finished turning to the block.
      const target = trip.way[0] ?? { x: you.x, z: you.z };
      const left = trip.way.reduce((sum, p, i) => sum + distance(i ? trip!.way[i - 1] : you, p), 0);
      const gap = distance(you, target);
      const speed = Math.min(trip.speed, left * 4 + 0.25);
      if (gap <= Math.max(speed * dt, 0.03)) {
        you.x = target.x;
        you.z = target.z;
        trip.way.shift();
      } else {
        vx = ((target.x - you.x) / gap) * speed;
        vz = ((target.z - you.z) / gap) * speed;
      }
      // Look where you're going, then at what you came for.
      const ahead =
        trip.face && (left < 5 || trip.way.length < 2) ? trip.face.angle : gap > 1 ? headingTo(you, target) : you.yaw;
      you.yaw = dampAngle(you.yaw, ahead, 3.2, dt);
      if (trip.face) {
        you.pitch = damp(you.pitch, 0.06, 3, dt);
        if (left < 2.6) focus = trip.face;
      }
      if (!trip.way.length) trip = null;
      you.vx = damp(you.vx, vx, 7, dt);
      you.vz = damp(you.vz, vz, 7, dt);
    } else {
      if (wants) {
        you.yaw += input.turn * 1.9 * dt;
        const length = Math.max(1, Math.hypot(input.right, input.forward));
        const speed = (input.run ? RUN : WALK) / length;
        vx = (Math.sin(you.yaw) * input.forward + Math.cos(you.yaw) * input.right) * speed;
        vz = (-Math.cos(you.yaw) * input.forward + Math.sin(you.yaw) * input.right) * speed;
      }
      you.vx = damp(you.vx, vx, 7, dt);
      you.vz = damp(you.vz, vz, 7, dt);
    }
    const before = { x: you.x, z: you.z };
    you.x += you.vx * dt;
    you.z += you.vz * dt;
    // If a trip gets stuck on a corner, let it through rather than leave you pushing at a wall.
    if (!trip || clock - trip.since < 4) collide();
    const step = distance(before, you);
    if (step > 0.0005) you.walked += step;
    if (you.walked - lastStep > STRIDE) {
      lastStep = you.walked;
      const side = Math.floor(you.walked / STRIDE) % 2 ? 0.13 : -0.13;
      ripple(you.x + Math.cos(you.facing) * side, you.z + Math.sin(you.facing) * side, 0.6);
    }
    // The body turns the way it walks; standing at a block, it turns to the block.
    const pace = Math.hypot(you.vx, you.vz);
    const towards = pace > 0.4 ? Math.atan2(you.vx, -you.vz) : focus ? headingTo(you, focus) : you.facing;
    you.facing = dampAngle(you.facing, towards, still ? 99 : 11, dt);
    return pace;
  };

  /** Walking freely, the project in front of you becomes the current one. */
  const notice = () => {
    if (trip || close || focus) return;
    let best: Block | null = null;
    let score = 7.5;
    for (const block of blocks) {
      if (!block.here) continue;
      const d = distance(you, block);
      const facing = Math.cos(headingTo(you, block) - you.yaw);
      if (facing > 0.6 && d < score) {
        score = d;
        best = block;
      }
    }
    if (best && best !== selected) {
      selected = best;
      options.onNear(best.id);
    }
  };

  /** How far behind you there is room for the camera, before a block gets in its way. */
  const roomBehind = (x: number, y: number, z: number, wanted: number) => {
    for (let d = 0.6; d < wanted; d += 0.2) {
      const px = seen.look.x + x * d;
      const pz = seen.look.z + z * d;
      const py = seen.look.y + y * d;
      for (const block of blocks) {
        if (!block.here || Math.abs(py - block.group.position.y) > BLOCK.h / 2 + 0.2) continue;
        const sin = Math.sin(-block.angle);
        const cos = Math.cos(-block.angle);
        const u = (px - block.x) * cos - (pz - block.z) * sin;
        const v = (px - block.x) * sin + (pz - block.z) * cos;
        if (Math.abs(u) < BLOCK.w / 2 + 0.25 && Math.abs(v) < BLOCK.d / 2 + 0.25) return Math.max(0.9, d - 0.3);
      }
    }
    return wanted;
  };

  const placeCamera = (dt: number) => {
    // It swings in from high and far behind as the world unwinds, and is at rest when you appear.
    const swing = still ? 0 : 1 - settle(age / 2.1);
    const now = focus ? `${focus.id} ${close}` : 'follow';
    if (focus) {
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const back = close ? 1.7 : BLOCK.d / 2 + Math.max(3.9, 2 / (half * aspect));
      const at = polar(focus.angle, pathRadius(focus.along) + BESIDE - back);
      // On a narrow screen it looks from higher up, over your head.
      goal.at.set(at.x, aspect < 1 && !close ? 2.6 : 1.75, at.z);
      goal.look.set(focus.x, close ? 1.85 : 1.72, focus.z);
      behind = Math.min(behind, 3.2);
    } else {
      const yaw = you.yaw - swing * 1.1;
      const pitch = you.pitch - swing * 0.42;
      const flat = Math.cos(pitch);
      const dir = { x: Math.sin(yaw) * flat, y: Math.sin(pitch), z: -Math.cos(yaw) * flat };
      seen.look.set(you.x, SHOULDER, you.z);
      const room = roomBehind(-dir.x, -dir.y, -dir.z, BEHIND);
      behind = still ? room : damp(behind, room, room < behind ? 14 : 2.5, dt);
      const back = behind + swing * 9;
      goal.at.set(you.x - dir.x * back, Math.max(0.35, SHOULDER - dir.y * back), you.z - dir.z * back);
      goal.look.copy(goal.at).add(new THREE.Vector3(dir.x, dir.y, dir.z).multiplyScalar(6));
    }
    if (now !== shot) {
      if (shot && !still) {
        drift.at.copy(camera.position).sub(goal.at);
        camera.getWorldDirection(drift.look).multiplyScalar(6).add(camera.position).sub(goal.look);
        shotAge = 0;
      }
      shot = now;
    }
    shotAge += dt;
    const left = 1 - smooth(shotAge / (close ? 0.6 : 1.1));
    camera.position.copy(goal.at).addScaledVector(drift.at, left);
    camera.lookAt(goal.look.addScaledVector(drift.look, left));
  };

  const update = (dt: number) => {
    const lively = !still && options.ambient();
    if (lively) clock += dt;
    else if (!still) clock += trip ? dt : 0;
    age += dt * hurry;
    if (!arrived && age > RISE) {
      arrived = true;
      options.onArrive();
    }
    if (age > ARRIVED) hurry = 1;
    if (!appeared && age > APPEAR.at + 0.25) {
      appeared = true;
      ripple(you.x, you.z, 1.8);
      ripple(you.x, you.z, 1);
    }

    const speed = canAct() ? move(dt) : 0;
    if (canAct()) notice();

    blocks.forEach((block, i) => {
      const { group, mirror, phase } = block;
      const up = block.here;
      const waiting = !still && age < RISE + i * 0.13;
      const bob = lively ? Math.sin(clock * 0.9 + phase) * 0.06 : 0;
      group.position.y = still
        ? up
          ? 1.85
          : SUNK
        : damp(group.position.y, up && !waiting ? 1.85 + bob : SUNK, up ? 3.4 : 2.6, dt);
      const top = group.position.y > SUNK + 0.05;
      group.visible = mirror.visible = top;
      group.rotation.set(0, -block.angle, lively ? Math.sin(clock * 0.6 + phase) * 0.01 : 0);
      mirror.position.y = -group.position.y;
      mirror.rotation.set(0, -block.angle, -group.rotation.z);
      const away = distance(you, block);
      const lit = block === selected ? 1 : clamp(1.25 - away / 22, 0.3, 0.8);
      block.faces.forEach((face) => face.color.setScalar(damp(face.color.r, lit, still ? 99 : 6, dt)));
    });

    ripples.forEach((drop) => {
      if (drop.w > 0 && (drop.z += dt) > 3.2) drop.w = 0;
    });

    if (selected?.group.visible) {
      outline.visible = true;
      outline.position.copy(selected.group.position);
      outline.rotation.copy(selected.group.rotation);
    } else outline.visible = false;

    // The iris turns by itself, and a little faster as you walk.
    turned += (lively ? dt * 0.05 : 0) + speed * dt * 0.02;
    sky.uniforms.turn.value = turned + (still ? 0 : (1 - settle(age / 2.4)) * 4);
    sky.uniforms.time.value = clock;
    ink.uniforms.time.value = clock;

    // Kamui: out of one point on the way in, back into it on the way out.
    if (leaving >= 0) {
      leaving += dt;
      const t = clamp(leaving / WIND_OUT, 0, 1);
      dither.uniforms.wound.value = Math.pow(t, 2.6);
      dither.uniforms.twist.value = 9 * t * t;
    } else if (!still) {
      dither.uniforms.wound.value = 1 - settle(age / (UNWIND * 0.85));
      const t = 1 - clamp(age / UNWIND, 0, 1);
      dither.uniforms.twist.value = 9 * t * t * t;
    }

    if (focus) {
      const way = headingTo(you, focus) - you.facing;
      you.glance = damp(you.glance, clamp(Math.atan2(Math.sin(way), Math.cos(way)), -0.8, 0.8), 6, dt);
    } else you.glance = damp(you.glance, 0, 4, dt);
    walker.pose({
      x: you.x,
      z: you.z,
      yaw: you.facing,
      walked: you.walked / STRIDE,
      speed,
      glance: you.glance,
      wound: still ? 0 : 1 - settle((age - APPEAR.at) / APPEAR.takes),
      time: lively ? clock : 0.5,
    });
    placeCamera(dt);
  };

  const draw = (everything = false) => {
    const flat = dither.uniforms.twist.value < 0.001 && dither.uniforms.wound.value < 0.001;
    camera.layers.set(WORLD);
    // While it swirls, the pictures swirl along with everything else.
    if (!flat) camera.layers.enable(FACES);
    renderer.setRenderTarget(buffer);
    renderer.setClearColor(space, 1);
    renderer.clear();
    renderer.render(scene, camera);

    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(screenScene, camera);

    // The sharp pictures come on top once the picture is flat.
    if (!flat && !everything) return;
    scene.overrideMaterial = depthOnly;
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    camera.layers.set(FACES);
    renderer.render(scene, camera);
  };

  const isMoving = () =>
    Boolean(input.right || input.forward || input.turn || trip || Math.hypot(you.vx, you.vz) > 0.02);
  /* Building the shaders takes a while, so the browser does it in the background; the world waits for that. */
  let ready = false;
  const build = async () => {
    const sharp = new THREE.Scene();
    if (blocks[0]) sharp.add(new THREE.Mesh(plate, blocks[0].faces[0]), new THREE.Mesh(plate, depthOnly));
    renderer.setRenderTarget(buffer);
    const world = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    await Promise.race([
      Promise.all([world, renderer.compileAsync(screenScene, camera), renderer.compileAsync(sharp, camera, scene)]),
      new Promise((done) => window.setTimeout(done, 2500)),
    ]);
    ready = true;
    schedule();
  };
  let warm = still;
  const tick = (now: number) => {
    frame = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    // The first picture is the slow one, so it is drawn while there is nothing to see yet.
    if (!warm) {
      warm = true;
      blocks.forEach((b) => (b.group.visible = b.mirror.visible = true));
      outline.visible = true;
      draw(true);
      renderer.setRenderTarget(null);
      renderer.setClearColor(voidColor, 1);
      renderer.clear();
      last = 0;
      frame = requestAnimationFrame(tick);
      return;
    }
    update(dt);
    draw();
    // Under reduced motion nothing moves but you.
    if (running && (!still || isMoving())) frame = requestAnimationFrame(tick);
    else last = 0;
  };
  const schedule = () => {
    if (!frame && running && ready) frame = requestAnimationFrame(tick);
  };

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    aspect = w / h;
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    camera.fov = aspect < 1 ? 70 : 58;
    camera.updateProjectionMatrix();
    const bw = Math.ceil(w / CELL);
    const bh = Math.ceil(h / CELL);
    buffer.setSize(bw, bh);
    dither.uniforms.size.value.set(bw, bh);
    // The world comes out where the eye on the desk was.
    const box = host.getBoundingClientRect();
    const wide = window.innerWidth >= 768;
    dither.uniforms.middle.value.set(
      wide ? clamp((window.innerWidth * EYE.x - box.left) / w, 0, 1) : 0.5,
      wide ? clamp(1 - (window.innerHeight * EYE.y - box.top) / h, 0, 1) : 0.5,
    );
    schedule();
  };

  readTheme();
  const built = build();
  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(host);
  const schemeObserver = new MutationObserver(() => {
    readTheme();
    schedule();
  });
  schemeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme', 'data-accent'],
  });

  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  return {
    built,
    setMatches: (ids) => {
      for (const block of blocks) block.here = ids.includes(block.id);
      schedule();
    },
    select: (id) => {
      const block = blocks.find((b) => b.id === id) ?? null;
      if (block === selected) return;
      selected = block;
      if (block) approach(block);
      schedule();
    },
    dive: (value) => {
      if (value === close) return;
      close = value;
      if (value && selected && focus !== selected) approach(selected);
      schedule();
    },
    setRunning: (value) => {
      running = value;
      last = 0;
      schedule();
    },
    walk: (right, forward, run = false) => {
      Object.assign(input, { right, forward, run });
      schedule();
    },
    turn: (direction) => {
      input.turn = direction;
      schedule();
    },
    look: (dx, dy) => {
      if (close || !canAct()) return;
      trip = null;
      focus = null;
      const scale = THREE.MathUtils.degToRad(camera.fov) / host.clientHeight;
      you.yaw -= dx * scale;
      you.pitch = clamp(you.pitch + dy * scale, -0.9, 1.1);
      schedule();
    },
    push: (amount) => {
      if (close || !canAct()) return;
      trip = null;
      focus = null;
      you.vx = clamp(you.vx + Math.sin(you.yaw) * amount, -RUN, RUN);
      you.vz = clamp(you.vz - Math.cos(you.yaw) * amount, -RUN, RUN);
      schedule();
    },
    tap: (clientX, clientY) => {
      if (close || !canAct()) return false;
      const box = canvas.getBoundingClientRect();
      const at = new THREE.Vector2(
        ((clientX - box.left) / box.width) * 2 - 1,
        1 - ((clientY - box.top) / box.height) * 2,
      );
      ray.setFromCamera(at, camera);
      const hit = ray.intersectObjects(
        blocks.filter((b) => b.here).map((b) => b.group),
        true,
      )[0];
      const block = blocks.find((b) => b.id === hit?.object.parent?.userData.id);
      if (block) {
        const atIt = block === focus || (block === selected && distance(you, block) < 3.5);
        if (atIt) return true;
        if (block !== selected) {
          selected = block;
          options.onNear(block.id);
        }
        approach(block);
        return false;
      }
      const point = ray.ray.intersectPlane(ground, new THREE.Vector3());
      if (!point) return false;
      const r = Math.hypot(point.x, point.z);
      if (r > EDGE) point.multiplyScalar(EDGE / r);
      ripple(point.x, point.z, 1);
      travel({ x: point.x, z: point.z }, null);
      return false;
    },
    land: () => {
      if (age < ARRIVED) hurry = 3;
    },
    leave: () => {
      if (leaving < 0 && !still) leaving = 0;
      schedule();
    },
    dispose: () => {
      running = false;
      cancelAnimationFrame(frame);
      sizeObserver.disconnect();
      schemeObserver.disconnect();
      walker.group.removeFromParent();
      walker.dispose();
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        const material = object.material as THREE.Material & { map?: THREE.Texture | null };
        material.map?.dispose();
        material.dispose();
      });
      sky.uniforms.iris.value.dispose();
      sky.uniforms.veins.value.dispose();
      lashes.dispose();
      buffer.dispose();
      dither.dispose();
      depthOnly.dispose();
      screen.geometry.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
};

let prepared = false;
/**
 * Do the slow work ahead of time, so the way in doesn't stutter: draw the big pictures, and have the browser build the
 * shaders once. It remembers them, so the real world gets them straight away.
 */
export const prepareEyeScene = async () => {
  if (prepared) return;
  prepared = true;
  drawIris();
  drawVeins();
  await new Promise((done) => window.setTimeout(done, 50));
  try {
    const scene = createEyeScene(document.createElement('div'), [{ id: '', title: '', category: '', cover: null }], {
      selected: null,
      onNear: () => {},
      onArrive: () => {},
      ambient: () => false,
    });
    await scene.built;
    scene.dispose();
  } catch {
    // No WebGL: Projects shows its list instead.
  }
};
