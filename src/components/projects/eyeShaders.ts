/*
 * The shaders for the world inside the eye. Everything is drawn in plain tones and pure red here;
 * `ditherFragment` then turns the small picture into the same pixels as the eye on the home screen.
 */

/** How many rings on the ink can be alive at once. */
export const RIPPLES = 10;

export const worldVertex = `
  varying vec3 at;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    at = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

/**
 * The eyeball. From inside, the iris hangs over the horizon with grey smoke winding round it, and veins cover the
 * wall behind you. The half below the horizon repeats the top half, which is what the ink mirrors.
 */
export const eyeballFragment = `
  uniform sampler2D iris; uniform sampler2D veins;
  uniform vec3 axis; uniform vec3 space;
  uniform float reach; uniform float turn; uniform float time;
  varying vec3 at;
  void main() {
    vec3 dir = normalize(at);
    dir.y = abs(dir.y);
    float height = dir.y;
    vec3 right = normalize(cross(axis, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(right, axis);
    vec2 flatAt = vec2(dot(dir, right), dot(dir, up));
    float away = acos(clamp(dot(dir, axis), -1.0, 1.0));
    float angle = atan(flatAt.y, flatAt.x);
    float q = away / reach;

    vec3 c;
    if (q < 1.0) {
      float spun = angle + turn;
      float mark = texture2D(iris, vec2(cos(spun), sin(spun)) * q * 0.5 + 0.5).r;
      c = mark > 0.5 || q > 0.965 ? vec3(0.0) : vec3(1.0, 0.0, 0.0);
    } else {
      float arm = sin(angle * 4.0 + log(away) * 7.0 - time * 0.12) * 0.5 + 0.5;
      float smoke = arm * arm * smoothstep(2.3, reach, away);
      c = mix(space, vec3(0.13), smoke * 0.8);
      vec2 back = vec2(cos(angle), sin(angle)) * (3.14159 - away) / 2.2;
      if (dot(back, back) < 1.0) c = mix(c, vec3(1.0, 0.0, 0.0), texture2D(veins, back * 0.5 + 0.5).r);
    }
    c = mix(space, c, smoothstep(0.01, 0.075, height));
    gl_FragColor = vec4(c, 1.0);
  }`;

/** The ink you walk on: a dark mirror with a spiral of stepping stones, and rings wherever it is touched. */
export const inkFragment = `
  uniform vec3 ink; uniform vec3 space; uniform vec3 stone; uniform vec3 ring;
  uniform float mirror; uniform float time;
  uniform float start; uniform float gap; uniform float firstTurn; uniform float lastTurn; uniform float heading;
  uniform vec4 ripples[${RIPPLES}];
  varying vec3 at;
  const float TURN = 6.2831853;
  void main() {
    vec2 p = at.xz;
    float far = distance(at, cameraPosition);
    float r = length(p);

    float wave = 0.0;
    for (int i = 0; i < ${RIPPLES}; i++) {
      vec4 drop = ripples[i];
      if (drop.w <= 0.0) continue;
      float front = distance(p, drop.xy) - drop.z * 2.4;
      wave += drop.w * cos(front * 9.0) * exp(-abs(front) * 3.2) * exp(-drop.z * 1.5);
    }

    // Which winding of the spiral is nearest, and how far along it this point is.
    float angle = atan(p.x, -p.y) - heading;
    float winding = floor((r - start) / gap - angle / TURN + 0.5);
    float along = angle + winding * TURN;
    float off = abs(r - start - gap * along / TURN);
    float walked = start * along + gap * along * along / (2.0 * TURN);
    float slab = abs(fract(walked / 1.7) - 0.5);
    bool onPath = off < 0.75 && slab < 0.36 && along > firstTurn && along < lastTurn && r > 2.0;
    bool dais = r < 1.35 || (r > 1.55 && r < 1.7);

    float slant = 1.0 - clamp(normalize(cameraPosition - at).y, 0.0, 1.0);
    float clear = mirror * mix(0.35, 1.0, slant * slant);
    vec3 c = ink;
    float solid = 1.0 - clamp(clear + wave * 0.35, 0.0, 0.95);
    c = mix(c, ring, clamp(wave * 1.3, 0.0, 1.0));
    if (onPath || dais) {
      bool edge = off > 0.66 || slab > 0.32;
      c = stone * (onPath && edge ? 0.45 : 1.0);
      solid = 0.94;
    }
    float mist = smoothstep(14.0, 52.0, far);
    gl_FragColor = vec4(mix(c, space, mist * (onPath || dais ? 1.0 : 0.6)), solid);
  }`;

export const screenVertex = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/**
 * Four tones and red. The redder a pixel is than it is grey, the more of its dots come out red.
 *
 * `wound` is Kamui: at 1 the whole picture is wound into `middle` and gone, at 0 it is flat. It turns hardest near the
 * middle, and black arms spiral through it while it moves. The home screen's eye warps by the same rule.
 */
export const ditherFragment = `
  uniform sampler2D picture; uniform vec2 size; uniform vec3 tones[4]; uniform vec3 red; uniform vec3 dark;
  uniform vec2 middle; uniform float wound; uniform float twist;
  varying vec2 at;
  float bayer2(vec2 p) { p = floor(mod(p, 2.0)); return mod(2.0 * p.x + 3.0 * p.y, 4.0) / 4.0; }
  void main() {
    vec2 cell = floor(at * size);
    vec2 from = (cell + 0.5) / size;
    float threshold = bayer2(floor(cell / 2.0)) / 4.0 + bayer2(cell) + 0.03;
    if (wound > 0.0 || twist > 0.001) {
      vec2 stretch = vec2(size.x / size.y, 1.0);
      vec2 off = (from - middle) * stretch;
      float r = length(off) / (length(stretch) * 0.5);
      float near = max(0.0, 1.0 - r / 1.6);
      float turn = -twist * near * near;
      float c = cos(turn); float s = sin(turn);
      off = mat2(c, s, -s, c) * off / max(1.0 - wound, 0.0001);
      from = middle + off / stretch;
      float amount = clamp(twist / 5.0, 0.0, 1.0);
      vec2 rim = min(from, 1.0 - from);
      float edge = min(rim.x, rim.y);
      float arm = sin(atan(off.y, off.x) * 3.0 + log(length(off) + 0.02) * 5.0) * 0.5 + 0.5;
      float shade = max(1.0 - smoothstep(0.0, 0.02 + 0.3 * amount, edge), arm * arm * amount * 0.8);
      if (edge <= 0.0 || shade > threshold) { gl_FragColor = vec4(dark, 1.0); return; }
    }
    vec3 c = texture2D(picture, from).rgb;
    if ((c.r - c.g) * 1.5 > threshold) { gl_FragColor = vec4(red, 1.0); return; }
    float level = sqrt(clamp(c.g, 0.0, 1.0)) * 3.0;
    int i = int(min(3.0, floor(level) + step(threshold, fract(level))));
    gl_FragColor = vec4(i == 0 ? tones[0] : i == 1 ? tones[1] : i == 2 ? tones[2] : tones[3], 1.0);
  }`;
