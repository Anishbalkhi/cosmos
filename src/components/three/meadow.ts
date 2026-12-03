import * as THREE from "three";

/**
 * The footer's night meadow (references: the user's "Neuralyn" recording, a meadow framing the page bottom;
 * the Fernhollow / gladeye night flower valley's behaviours). Everything is our own code:
 *   - wild plants grow up from below the frame, dense at the edges and low in the middle so the copy stays
 *     clear: grass blades, dandelion clocks, star-shaped wildflowers in gold and amber, ivory umbels, ferns
 *   - stems rise, then heads bloom from nothing; everything sways in a slow wind
 *   - the cursor pushes stems and heads aside in screen space, strongest close by, and makes them glow
 *   - fireflies drift up through it, faint rays of light fall from above, a haze sits on the ground, and
 *     distant plants fade blue into the dark
 *   - disperse (hovering the launch-list button): the wind drops, the flower heads lift off and scatter into
 *     floating motes of light, like dandelion seeds, and settle back when it ends
 * Positions are stored with x as a share of the screen's half width, so the meadow fits any screen.
 */

type Kind = "grass" | "dandelion" | "star" | "umbel" | "fern";

const STEM_VS = /* glsl */ `
uniform float uTime;
uniform float uGrow;
uniform float uWind;
uniform float uW;
uniform float uGround;
uniform float uAspect;
uniform vec2 uMouse;
attribute vec3 aBase;
attribute vec4 aParam;   // height, bend, seed, delay
attribute float aT;
attribute float aSide;
attribute float aWidth;
varying float vT;
varying float vFog;
varying float vGlow;
float grown(float delay){ float g = clamp((uGrow - delay) / 0.45, 0.0, 1.0); return g * g * (3.0 - 2.0 * g); }
vec3 stemAt(vec3 b, vec4 q, float t){
  float sway = (sin(uTime * 0.9 + q.z * 6.283 + b.x * 0.35) * 0.09 + sin(uTime * 1.73 + q.z * 3.1) * 0.03) * uWind;
  return b + vec3((q.y + sway) * q.x * t * t, q.x * t, sin(q.z * 9.0) * 0.15 * t * t * q.x);
}
void main(){
  // every plant is rooted just below the bottom edge of the view at its own depth (camera at z = 10)
  vec3 b = vec3(aBase.x * uW * (10.0 - aBase.z) * 0.1, uGround * (10.0 - aBase.z) * 0.1 - 0.3, aBase.z);
  float g = grown(aParam.w);
  float t = aT * g;
  vec3 p = stemAt(b, aParam, t);
  vec3 tg = stemAt(b, aParam, t + 0.01) - p;
  vec2 n = normalize(vec2(-tg.y, tg.x) + 1e-5);
  p.xy += n * aSide * aWidth * (1.0 - 0.85 * aT);
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  // the cursor pushes the stem aside in screen space (the tip most, the root not at all)
  vec2 ndc = clip.xy / clip.w;
  vec2 d = (ndc - uMouse) * vec2(uAspect, 1.0);
  float r2 = dot(d, d);
  float f = exp(-r2 / 0.03) * 0.08 * aT * aT;
  ndc += d / max(sqrt(r2), 1e-3) * f / vec2(uAspect, 1.0);
  clip.xy = ndc * clip.w;
  vGlow = exp(-r2 / 0.05) * aT;
  vT = aT;
  vFog = smoothstep(1.5, -5.0, aBase.z);
  gl_Position = clip;
}`;
const STEM_FS = /* glsl */ `
uniform float uFade;
uniform vec3 uGold;
varying float vT;
varying float vFog;
varying float vGlow;
void main(){
  // dark silhouettes, lit a little toward the tips; distant stems fade blue into the night
  vec3 col = mix(vec3(0.05, 0.08, 0.07), vec3(0.2, 0.27, 0.2), vT);
  col = mix(col, vec3(0.14, 0.18, 0.32), vFog * 0.7);
  col += uGold * vGlow * 0.5;
  // distant roots dissolve into the ground haze
  float a = (0.92 - 0.55 * vFog) * mix(1.0, smoothstep(0.0, 0.35, vT), vFog) * uFade;
  gl_FragColor = vec4(col * a, a);
}`;

const HEAD_VS = /* glsl */ `
uniform float uTime;
uniform float uGrow;
uniform float uWind;
uniform float uW;
uniform float uGround;
uniform float uAspect;
uniform float uPx;
uniform float uDisperse;
uniform vec2 uMouse;
attribute vec3 aBase;
attribute vec4 aParam;
attribute float aAlong;   // where on its stem it sits (1 = the tip)
attribute vec3 aOff;      // offset from that point
attribute vec4 aLook;     // kind, size, seed, spin
attribute vec3 aColor;
varying vec3 vColor;
varying float vKind;
varying float vSpin;
varying float vFog;
varying float vGlow;
float grown(float delay){ float g = clamp((uGrow - delay) / 0.45, 0.0, 1.0); return g * g * (3.0 - 2.0 * g); }
vec3 stemAt(vec3 b, vec4 q, float t){
  float sway = (sin(uTime * 0.9 + q.z * 6.283 + b.x * 0.35) * 0.09 + sin(uTime * 1.73 + q.z * 3.1) * 0.03) * uWind;
  return b + vec3((q.y + sway) * q.x * t * t, q.x * t, sin(q.z * 9.0) * 0.15 * t * t * q.x);
}
void main(){
  // every plant is rooted just below the bottom edge of the view at its own depth (camera at z = 10)
  vec3 b = vec3(aBase.x * uW * (10.0 - aBase.z) * 0.1, uGround * (10.0 - aBase.z) * 0.1 - 0.3, aBase.z);
  float g = grown(aParam.w);
  // heads bloom once their stem has nearly finished growing
  float bloom = smoothstep(0.6, 1.0, g);
  vec3 p = stemAt(b, aParam, aAlong * g) + aOff * bloom;
  float sd = aLook.z;
  // disperse: each head lifts off and drifts away as a mote of light
  vec3 dir = normalize(vec3(sin(sd * 12.9) * 1.2, 0.7 + fract(sd * 7.3), cos(sd * 4.1) * 0.6));
  float k = uDisperse;
  p += dir * k * (0.5 + 1.8 * fract(sd * 3.7));
  p += vec3(sin(uTime * 0.7 + sd * 6.0), cos(uTime * 0.5 + sd * 4.0), 0.0) * 0.12 * k;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec4 clip = projectionMatrix * mv;
  vec2 ndc = clip.xy / clip.w;
  vec2 d = (ndc - uMouse) * vec2(uAspect, 1.0);
  float r2 = dot(d, d);
  float f = exp(-r2 / 0.03) * 0.08;
  ndc += d / max(sqrt(r2), 1e-3) * f / vec2(uAspect, 1.0);
  clip.xy = ndc * clip.w;
  vGlow = exp(-r2 / 0.05);
  float size = aLook.y * bloom * mix(1.0, 0.22, k);
  gl_PointSize = max(0.0, size * uPx / -mv.z);
  vColor = aColor;
  vKind = aLook.x;
  vSpin = aLook.w + uTime * 0.05 * sin(sd * 20.0);
  vFog = smoothstep(1.5, -5.0, aBase.z);
  gl_Position = clip;
}`;
const HEAD_FS = /* glsl */ `
uniform float uFade;
uniform float uDisperse;
varying vec3 vColor;
varying float vKind;
varying float vSpin;
varying float vFog;
varying float vGlow;
void main(){
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float cs = cos(vSpin), sn = sin(vSpin);
  c = vec2(cs * c.x - sn * c.y, sn * c.x + cs * c.y);
  float r = length(c);
  if (r > 1.0) discard;
  float th = atan(c.y, c.x);
  float shape;
  float core;
  if (vKind < 0.5) {
    // dandelion clock: fine filaments out to a ring of seed tips around a small core
    float rays = pow(abs(cos(th * 20.0)), 24.0) * smoothstep(1.0, 0.2, r);
    float tips = smoothstep(0.16, 0.0, abs(r - 0.84)) * pow(abs(cos(th * 20.0)), 4.0);
    core = smoothstep(0.24, 0.0, r);
    shape = max(max(rays * 0.7, tips * 0.8), core) + smoothstep(0.95, 0.0, r) * 0.3;
  } else if (vKind < 1.5) {
    // star wildflower: six soft petals and a bright centre
    float pr = 0.5 + 0.5 * pow(abs(cos(th * 3.0)), 0.6);
    shape = smoothstep(pr, pr - 0.22, r);
    core = smoothstep(0.26, 0.08, r);
  } else if (vKind < 2.5) {
    // umbel floret or bud: a soft round glow
    shape = pow(smoothstep(1.0, 0.0, r), 2.0);
    core = smoothstep(0.35, 0.0, r);
  } else {
    // fern leaflet: a narrow leaf
    shape = smoothstep(1.0, 0.75, length(c * vec2(2.8, 1.0)));
    core = 0.0;
  }
  // dispersing heads become plain motes of light
  float mote = pow(smoothstep(1.0, 0.0, r), 2.5);
  shape = mix(shape, mote, uDisperse);
  vec3 col = vColor * (0.75 + 0.6 * core) + vec3(1.0, 0.95, 0.85) * core * 0.35;
  col = mix(col, vec3(0.35, 0.42, 0.75), vFog * 0.55);
  col *= 1.0 + vGlow * 1.4 + uDisperse * 0.6;
  float a = shape * (1.0 - 0.6 * vFog) * uFade;
  // mostly additive: they glow over the dark
  gl_FragColor = vec4(col * a, a * 0.45);
}`;

const FLY_VS = /* glsl */ `
uniform float uTime;
uniform float uW;
uniform float uGround;
uniform float uPx;
attribute vec4 aSeed;
varying float vA;
void main(){
  float sp = 0.5 + aSeed.w;
  float rise = mod(aSeed.y * 3.2 + uTime * 0.11 * sp, 3.2);
  vec3 p = vec3(aSeed.x * uW * (10.0 - aSeed.z) * 0.1 + sin(uTime * 0.35 * sp + aSeed.w * 9.0) * 0.35, uGround * (10.0 - aSeed.z) * 0.1 + rise, aSeed.z);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  // they blink, and fade in low and out high
  vA = (0.45 + 0.55 * pow(0.5 + 0.5 * sin(uTime * (1.5 + aSeed.w * 2.0) + aSeed.w * 30.0), 3.0)) * smoothstep(0.0, 0.4, rise) * (1.0 - smoothstep(2.2, 3.2, rise));
  gl_PointSize = (0.05 + 0.04 * aSeed.w) * uPx / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FLY_FS = /* glsl */ `
uniform float uFade;
uniform vec3 uGold;
varying float vA;
void main(){
  float r = length(gl_PointCoord * 2.0 - 1.0);
  float a = pow(smoothstep(1.0, 0.0, r), 2.2) * vA * uFade;
  gl_FragColor = vec4(uGold * 1.3 * a, a * 0.3);
}`;

const RAY_VS = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RAY_FS = /* glsl */ `
uniform float uFade;
uniform float uTime;
uniform float uSeed;
uniform vec3 uGold;
varying vec2 vUv;
void main(){
  float across = smoothstep(0.0, 0.5, vUv.x) * smoothstep(1.0, 0.5, vUv.x);
  float along = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
  float flick = 0.7 + 0.3 * sin(uTime * 0.6 + uSeed * 7.0);
  float a = across * across * along * 0.03 * flick * uFade;
  gl_FragColor = vec4(uGold * a, a * 0.2);
}`;

const HAZE_FS = /* glsl */ `
uniform float uFade;
varying vec2 vUv;
void main(){
  float a = pow(1.0 - vUv.y, 1.6) * 0.75 * uFade;
  gl_FragColor = vec4(vec3(0.02, 0.031, 0.086) * a, a);
}`;

const blend = {
  transparent: true,
  depthWrite: false,
  depthTest: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
} as const;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

const STAR_COLOURS = [
  [1.0, 0.55, 0.22],
  [0.91, 0.72, 0.43],
  [0.96, 0.84, 0.6],
  [1.0, 0.62, 0.3],
  [0.62, 0.53, 1.0],
];

export type Meadow = {
  group: THREE.Group;
  update: (o: { t: number; grow: number; disperse: number; mouse: THREE.Vector2; W: number; H: number; aspect: number }) => void;
  setPx: (px: number) => void;
};

export function createMeadow(small: boolean): Meadow {
  const group = new THREE.Group();
  const uTime = { value: 0 };
  const uGrow = { value: 0 };
  const uWind = { value: 1 };
  const uW = { value: 5 };
  const uGround = { value: -3.4 };
  const uAspect = { value: 1.6 };
  const uPx = { value: 900 };
  const uFade = { value: 0 };
  const uDisperse = { value: 0 };
  const uMouse = { value: new THREE.Vector2(9, 9) };
  const uGold = { value: new THREE.Color(0.91, 0.72, 0.43) };
  const shared = { uTime, uGrow, uWind, uW, uGround, uAspect, uPx, uFade, uDisperse, uMouse, uGold };

  // ---- plants ----
  const SEG = small ? 7 : 10;
  // wide screens get a taller meadow with bigger flowers, so it still frames the page like a border
  const TALL = small ? 1 : 1.4;
  const BIG = small ? 1 : 1.3;
  const sBase: number[] = [], sParam: number[] = [], sT: number[] = [], sSide: number[] = [], sWidth: number[] = [], sIdx: number[] = [];
  const hBase: number[] = [], hParam: number[] = [], hAlong: number[] = [], hOff: number[] = [], hLook: number[] = [], hColor: number[] = [];

  const addStem = (x: number, z: number, h: number, bend: number, seed: number, delay: number, width: number) => {
    const o = sT.length;
    for (let s = 0; s <= SEG; s++)
      for (const side of [-1, 1]) {
        sBase.push(x, 0, z);
        sParam.push(h, bend, seed, delay);
        sT.push(s / SEG);
        sSide.push(side);
        sWidth.push(width);
      }
    for (let s = 0; s < SEG; s++) {
      const a = o + s * 2;
      sIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  };
  const addHead = (x: number, z: number, param: number[], along: number, off: number[], kind: number, size: number, colour: number[]) => {
    size *= BIG;
    hBase.push(x, 0, z);
    hParam.push(...param);
    hAlong.push(along);
    hOff.push(...off);
    hLook.push(kind, size, Math.random(), Math.random() * 6.283);
    hColor.push(...colour);
  };

  const N = small ? 150 : 400;
  const GRASS = small ? 220 : 520;
  // dense at the edges, sparse and low in the middle, where the copy is
  const place = () => {
    for (;;) {
      const x = rnd(-1.35, 1.35);
      const e = THREE.MathUtils.smoothstep(Math.abs(x), 0.15, 0.95);
      if (Math.random() < 0.12 + 0.88 * e) return { x, e };
    }
  };
  for (let i = 0; i < GRASS; i++) {
    const { x, e } = place();
    const z = rnd(-5, 2.6);
    const h = (0.35 + 1.4 * e) * rnd(0.5, 1.15) * (z < -2 ? 1.3 : 1) * TALL;
    addStem(x, z, h, rnd(-0.35, 0.35), Math.random(), rnd(0, 0.35) + (1 - e) * 0.1, rnd(0.012, 0.024));
  }
  for (let i = 0; i < N; i++) {
    const { x, e } = place();
    const z = rnd(-5, 2.4);
    const kind: Kind = pick(["dandelion", "star", "star", "star", "umbel", "umbel", "fern", "fern"]);
    const h = (0.45 + 2.1 * e) * rnd(0.6, 1.1) * (z < -2 ? 1.25 : 1) * TALL;
    const seed = Math.random();
    const delay = rnd(0.05, 0.5) + (1 - e) * 0.1;
    const bend = kind === "fern" ? rnd(0.25, 0.45) * (x < 0 ? 1 : -1) : rnd(-0.15, 0.15);
    const param = [h, bend, seed, delay];
    addStem(x, z, h, bend, seed, delay, kind === "fern" ? 0.011 : rnd(0.007, 0.011));
    if (kind === "dandelion") addHead(x, z, param, 1, [0, 0.02, 0], 0, rnd(0.14, 0.22), [0.95, 0.93, 0.86]);
    else if (kind === "star") {
      const col = pick(STAR_COLOURS);
      addHead(x, z, param, 1, [0, 0.02, 0], 1, rnd(0.13, 0.22), col);
      // a bud or two lower on the stem
      if (Math.random() < 0.5) addHead(x, z, param, rnd(0.6, 0.85), [rnd(-0.08, 0.08), 0, 0], 2, rnd(0.04, 0.07), col);
    } else if (kind === "umbel") {
      // a flat dome of small ivory florets
      const n = small ? 7 : 11;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const rr = rnd(0.04, 0.16);
        addHead(x, z, param, 1, [Math.cos(a) * rr, 0.03 - rr * rr * 2, Math.sin(a) * rr * 0.5], 2, rnd(0.035, 0.055), [0.92, 0.93, 0.98]);
      }
    } else {
      // fern: pairs of narrow leaflets along the frond, shrinking toward the tip
      const pairs = small ? 6 : 9;
      for (let k = 1; k <= pairs; k++) {
        const along = 0.25 + (0.73 * k) / pairs;
        const sz = 0.11 * (1 - 0.6 * (k / pairs)) * h * 0.6;
        for (const side of [-1, 1]) addHead(x, z, param, along, [side * sz * 0.45, sz * 0.15, 0], 3, sz, [0.3, 0.42, 0.33]);
      }
    }
  }
  const stemGeo = new THREE.BufferGeometry();
  stemGeo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(sT.length * 3), 3));
  stemGeo.setAttribute("aBase", new THREE.Float32BufferAttribute(sBase, 3));
  stemGeo.setAttribute("aParam", new THREE.Float32BufferAttribute(sParam, 4));
  stemGeo.setAttribute("aT", new THREE.Float32BufferAttribute(sT, 1));
  stemGeo.setAttribute("aSide", new THREE.Float32BufferAttribute(sSide, 1));
  stemGeo.setAttribute("aWidth", new THREE.Float32BufferAttribute(sWidth, 1));
  stemGeo.setIndex(sIdx);
  const stems = new THREE.Mesh(stemGeo, new THREE.ShaderMaterial({ uniforms: shared, vertexShader: STEM_VS, fragmentShader: STEM_FS, side: THREE.DoubleSide, ...blend }));
  stems.frustumCulled = false;
  stems.renderOrder = 2;

  const headGeo = new THREE.BufferGeometry();
  headGeo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(hAlong.length * 3), 3));
  headGeo.setAttribute("aBase", new THREE.Float32BufferAttribute(hBase, 3));
  headGeo.setAttribute("aParam", new THREE.Float32BufferAttribute(hParam, 4));
  headGeo.setAttribute("aAlong", new THREE.Float32BufferAttribute(hAlong, 1));
  headGeo.setAttribute("aOff", new THREE.Float32BufferAttribute(hOff, 3));
  headGeo.setAttribute("aLook", new THREE.Float32BufferAttribute(hLook, 4));
  headGeo.setAttribute("aColor", new THREE.Float32BufferAttribute(hColor, 3));
  const heads = new THREE.Points(headGeo, new THREE.ShaderMaterial({ uniforms: shared, vertexShader: HEAD_VS, fragmentShader: HEAD_FS, ...blend }));
  heads.frustumCulled = false;
  heads.renderOrder = 3;

  // ---- fireflies ----
  const F = small ? 50 : 110;
  const fly: number[] = [];
  for (let i = 0; i < F; i++) {
    const { x } = place();
    fly.push(x, Math.random(), rnd(-4, 2.5), Math.random());
  }
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(F * 3), 3));
  flyGeo.setAttribute("aSeed", new THREE.Float32BufferAttribute(fly, 4));
  const flies = new THREE.Points(flyGeo, new THREE.ShaderMaterial({ uniforms: shared, vertexShader: FLY_VS, fragmentShader: FLY_FS, ...blend }));
  flies.frustumCulled = false;
  flies.renderOrder = 4;

  // ---- light rays falling from the upper left, behind the plants ----
  const rays: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(rnd(0.6, 1.3), 11),
      new THREE.ShaderMaterial({ uniforms: { uFade, uTime, uGold, uSeed: { value: i } }, vertexShader: RAY_VS, fragmentShader: RAY_FS, ...blend }),
    );
    m.rotation.z = -0.38 + i * 0.05;
    m.renderOrder = 0;
    rays.push(m);
  }

  // ---- ground haze in front of the distant plants' roots ----
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { uFade }, vertexShader: RAY_VS, fragmentShader: HAZE_FS, ...blend }));
  haze.renderOrder = 5;

  group.add(...rays, haze, stems, heads, flies);

  return {
    group,
    setPx(px) {
      uPx.value = px;
    },
    update({ t, grow, disperse, mouse, W, H, aspect }) {
      uTime.value = t;
      uGrow.value = grow;
      uFade.value = Math.min(1, grow * 2.5);
      uDisperse.value = disperse;
      // the wind drops while the heads are dispersed
      uWind.value = 1 - 0.75 * disperse;
      uW.value = W;
      uGround.value = -H;
      uAspect.value = aspect;
      uMouse.value.copy(mouse);
      group.visible = grow > 0.001;
      rays.forEach((m, i) => m.position.set(-W * (0.75 - i * 0.28), H * 0.35, -3.5));
      haze.scale.set(W * 4, 1.6, 1);
      haze.position.set(0, -H + 0.35, -1.2);
    },
  };
}
