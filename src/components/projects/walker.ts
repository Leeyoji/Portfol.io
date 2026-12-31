import * as THREE from 'three';

/*
 * The little pixel person you walk as: boxes in flat tones, so the dithering leaves them clean, with a black outline
 * to lift them off the background. Built twice, the second time upside down as the reflection.
 */

type Tone = 'hair' | 'skin' | 'coat' | 'dark' | 'red' | 'line';
type Joint = 'body' | 'head' | 'armL' | 'armR' | 'legL' | 'legR' | 'tail0' | 'tail1' | 'tail2' | 'tail3' | 'eyes';
type Triple = [number, number, number];

/** Where each joint turns, relative to its parent. */
const JOINTS: [Joint, Joint | null, Triple][] = [
  ['body', null, [0, 0.4, 0]],
  ['head', 'body', [0, 0.56, 0]],
  ['eyes', 'head', [0, 0, 0]],
  ['armL', 'body', [-0.31, 0.46, 0]],
  ['armR', 'body', [0.31, 0.46, 0]],
  ['legL', null, [-0.13, 0.4, 0]],
  ['legR', null, [0.13, 0.4, 0]],
  ['tail0', 'body', [0.08, 0.52, 0.2]],
  ['tail1', 'tail0', [0, -0.17, 0]],
  ['tail2', 'tail1', [0, -0.17, 0]],
  ['tail3', 'tail2', [0, -0.17, 0]],
];

/** Joint, tone, size, middle, and tilt. They face -z. */
const PARTS: [Joint, Tone, Triple, Triple, number?][] = [
  ['legL', 'dark', [0.17, 0.4, 0.19], [0, -0.2, 0]],
  ['legR', 'dark', [0.17, 0.4, 0.19], [0, -0.2, 0]],
  ['body', 'coat', [0.48, 0.44, 0.3], [0, 0.26, 0]],
  ['body', 'coat', [0.58, 0.2, 0.4], [0, 0.0, 0]],
  ['armL', 'coat', [0.15, 0.36, 0.18], [0, -0.16, 0]],
  ['armR', 'coat', [0.15, 0.36, 0.18], [0, -0.16, 0]],
  ['armL', 'skin', [0.12, 0.09, 0.14], [0, -0.37, 0]],
  ['armR', 'skin', [0.12, 0.09, 0.14], [0, -0.37, 0]],
  ['body', 'red', [0.52, 0.15, 0.4], [0, 0.52, 0]],
  ['tail0', 'red', [0.17, 0.19, 0.07], [0, -0.08, 0]],
  ['tail1', 'red', [0.16, 0.19, 0.07], [0, -0.08, 0]],
  ['tail2', 'red', [0.15, 0.19, 0.07], [0, -0.08, 0]],
  ['tail3', 'red', [0.12, 0.17, 0.07], [0, -0.07, 0]],
  ['head', 'skin', [0.48, 0.4, 0.42], [0, 0.22, 0]],
  ['head', 'hair', [0.56, 0.18, 0.52], [0, 0.45, 0.01]],
  ['head', 'hair', [0.56, 0.36, 0.16], [0, 0.26, 0.19]],
  ['head', 'hair', [0.09, 0.24, 0.3], [-0.24, 0.32, 0.03]],
  ['head', 'hair', [0.09, 0.24, 0.3], [0.24, 0.32, 0.03]],
  ['head', 'hair', [0.17, 0.2, 0.17], [-0.14, 0.58, -0.06], 0.45],
  ['head', 'hair', [0.18, 0.24, 0.18], [0.05, 0.6, 0.04], -0.3],
  ['head', 'hair', [0.15, 0.18, 0.16], [0.22, 0.55, 0.12], -0.7],
  ['head', 'hair', [0.16, 0.12, 0.08], [0.1, 0.34, -0.22], 0.2],
  ['eyes', 'line', [0.07, 0.11, 0.02], [-0.11, 0.2, -0.22]],
  ['eyes', 'red', [0.07, 0.11, 0.02], [0.11, 0.2, -0.22]],
];

const LINE = 0.05;

/* While they arrive they are wound up round a point at their chest, thin and stretched, and unwind from it. */
const vertexShader = `
  uniform vec3 origin; uniform float wound; uniform float behind;
  void main() {
    vec4 at = modelMatrix * vec4(position, 1.0);
    vec3 middle = vec3(origin.x, at.y < 0.0 ? -0.8 : 0.8, origin.z);
    vec3 off = at.xyz - middle;
    float turn = wound * (7.0 + off.y * 5.0);
    float c = cos(turn); float s = sin(turn);
    off.xz = mat2(c, s, -s, c) * off.xz * (1.0 - wound);
    off.y *= (1.0 - wound) * (1.0 + 2.2 * wound);
    vec4 seen = viewMatrix * vec4(middle + off, 1.0);
    gl_Position = projectionMatrix * seen;
    // The outline sits a little further away than it looks, so it only shows round the outside of them.
    vec4 back = projectionMatrix * (seen - vec4(0.0, 0.0, behind, 0.0));
    gl_Position.z = back.z / back.w * gl_Position.w;
  }`;
const fragmentShader = 'uniform vec3 color; void main() { gl_FragColor = vec4(color, 1.0); }';

export interface WalkerPose {
  x: number;
  z: number;
  /** Which way they face, clockwise from the iris. */
  yaw: number;
  /** Distance walked so far. */
  walked: number;
  /** Metres per second. */
  speed: number;
  /** Where the head looks, relative to the body. */
  glance: number;
  /** 1 is wound up to nothing, 0 is all there. */
  wound: number;
  /** For breathing, blinking and the scarf. */
  time: number;
}

export interface Walker {
  group: THREE.Group;
  paint: (bright: boolean) => void;
  pose: (pose: WalkerPose) => void;
  dispose: () => void;
}

export const createWalker = (): Walker => {
  const shared = { origin: { value: new THREE.Vector3() }, wound: { value: 0 } };
  const materials = new Map<string, THREE.ShaderMaterial>();
  const material = (name: string, side: THREE.Side = THREE.FrontSide) => {
    const known = materials.get(name);
    if (known) return known;
    const made = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      side,
      uniforms: {
        ...shared,
        color: { value: new THREE.Vector3() },
        behind: { value: side === THREE.BackSide ? 0.5 : 0 },
      },
    });
    materials.set(name, made);
    return made;
  };
  const line = material('line outline', THREE.BackSide);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const group = new THREE.Group();

  const bodies = [1, -1].map((up) => {
    const root = new THREE.Group();
    root.scale.y = up;
    group.add(root);
    const joints = {} as Record<Joint, THREE.Group>;
    for (const [name, parent, at] of JOINTS) {
      joints[name] = new THREE.Group();
      joints[name].position.set(...at);
      (parent ? joints[parent] : root).add(joints[name]);
    }
    for (const [joint, tone, size, at, tilt = 0] of PARTS) {
      // Lit from the front and back, shaded at the sides, the way a sprite would be.
      const front = material(tone);
      const side = material(`${tone} side`);
      const mesh = new THREE.Mesh(box, [side, side, front, side, front, front]);
      mesh.scale.set(...size);
      const outline = new THREE.Mesh(box, line);
      outline.scale.set(size[0] + LINE, size[1] + LINE, size[2] + LINE);
      for (const m of joint === 'eyes' ? [mesh] : [mesh, outline]) {
        m.position.set(...at);
        m.rotation.z = tilt;
        m.frustumCulled = false;
        joints[joint].add(m);
      }
    }
    return { root, joints };
  });

  return {
    group,
    paint: (bright) => {
      // Greys that land exactly on one of the four tones: 0, 0.115, 0.45, 1.
      const greys: Record<string, [number, number]> = bright
        ? { hair: [0, 0.115], skin: [1, 0.45], coat: [0.115, 0], dark: [0, 0], line: [0, 0] }
        : { hair: [1, 0.45], skin: [0.45, 0.115], coat: [0.115, 0.115], dark: [0.115, 0], line: [0, 0] };
      const set = (name: string, r: number, g: number) => materials.get(name)?.uniforms.color.value.set(r, g, g);
      for (const [tone, [front, side]] of Object.entries(greys)) {
        set(tone, front, front);
        set(`${tone} side`, side, side);
      }
      set('red', 1, 0);
      set('red side', 0.5, 0);
      set('line outline', 0, 0);
    },
    pose: ({ x, z, yaw, walked, speed, glance, wound, time }) => {
      shared.origin.value.set(x, 0, z);
      shared.wound.value = wound;
      group.visible = wound < 0.995;
      const pace = Math.min(1, speed / 4);
      const run = THREE.MathUtils.clamp((speed - 4.5) / 4, 0, 1);
      const swing = Math.sin(walked * Math.PI) * pace;
      const breath = Math.sin(time * 1.8) * 0.012 * (1 - pace);
      const bounce = Math.abs(Math.cos(walked * Math.PI)) * 0.06 * pace;
      const blinking = time % 4.3 > 4.18;
      for (const { root, joints } of bodies) {
        root.position.set(x, 0, z);
        root.rotation.y = -yaw;
        joints.body.position.y = 0.4 + bounce + breath;
        joints.body.rotation.set(-0.06 * pace - 0.2 * run, swing * 0.1, 0);
        joints.head.rotation.set(0.05 * pace + 0.12 * run, -glance - swing * 0.08, 0);
        joints.eyes.visible = !blinking;
        joints.legL.position.y = joints.legR.position.y = 0.4 + bounce * 0.6;
        joints.legL.rotation.x = swing * (0.7 + run * 0.35);
        joints.legR.rotation.x = -swing * (0.7 + run * 0.35);
        joints.armL.rotation.set(-swing * (0.6 + run * 0.5), 0, -0.08);
        joints.armR.rotation.set(swing * (0.6 + run * 0.5), 0, 0.08);
        // The scarf hangs down their back and streams out behind as they pick up speed.
        [joints.tail0, joints.tail1, joints.tail2, joints.tail3].forEach((tail, i) => {
          const sway = Math.sin(time * (2 + pace * 7) - i * 1.1) * (0.05 + pace * 0.16);
          tail.rotation.x = (i ? 0.02 - pace * 0.05 : -0.12 - pace * 1.05 - run * 0.25) + sway;
          tail.rotation.z = Math.sin(time * (1.4 + pace * 4) - i * 0.9) * (0.05 + pace * 0.08);
        });
      }
    },
    dispose: () => {
      box.dispose();
      materials.forEach((m) => m.dispose());
    },
  };
};
