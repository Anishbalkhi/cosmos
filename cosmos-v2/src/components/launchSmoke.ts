import * as THREE from "three";

/**
 * The launch's fire and smoke, drawn with WebGL. Rebuilt on 3 Dec 2026 from the user's two launch videos (a big
 * rocket at dusk, and a small one whose smoke climbs in two towers), studied frame by frame:
 *
 * - The flame is white-hot under the nozzle with pale yellow edges, widens as it falls, and turns into lumpy orange
 *   puffs lower down. While the rocket is low it runs straight down to the ground and stops there, splashing out
 *   both ways; once the rocket is high it is a free plume behind it, and it leaves the screen with the rocket.
 * - The smoke is many separate round puffs, not one sheet: a low bank rolling out sideways along the ground from where
 *   the flame hits, then two towers climbing either side of the flame with a gap kept round it. Each puff is shaded
 *   on its own (lit from above, dark underneath, so the puffs stand apart), and lit orange to white only on the side
 *   that faces the fire and only near it. The smoke stays low, under the rocket and the COSMOS title.
 * - As the rocket climbs, the camera follows it (Intro.tsx moves the land and the pad down): the smoke is placed
 *   against the ground, so it slides down out of the frame with it and thins.
 *
 * Nothing is drawn below the ground line (the pad's foot), so the flame and smoke never run behind the words at the
 * bottom of the screen. The motion is a small simulation in JS; the puffs, flame and glow are shaders.
 */
type P = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  gr: number;
  a: number;
  life: number;
  age: number;
  rot: number;
  vr: number;
  drag: number;
  // lift (in pad heights a second, per second), and the height above the ground it stops climbing at (pad heights)
  b: number;
  top: number;
  // how much of the puff may sit below the ground (as a share of its radius)
  sink: number;
  seed: number;
  warm: number;
  fog?: boolean;
  // left behind by the flame in the air: it goes with the flame
  trail?: boolean;
};
type Spark = { x: number; y: number; vx: number; vy: number; life: number; age: number; size: number };

const CAP = 1100;
const SPARKS = 140;

const NOISE = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}`;

const SMOKE_VS = /* glsl */ `
attribute vec4 iPos;   // x, y (canvas px, y down), radius (px), rotation
attribute vec4 iMisc;  // alpha, seed, warmth, age (0–1)
uniform vec2 uView;
varying vec2 vUv;
varying vec2 vOff;
varying vec2 vWorld;
varying vec4 vMisc;
void main() {
  vec2 local = position.xy * 2.0;                // -1..1
  float c = cos(iPos.w), s = sin(iPos.w);
  vec2 off = vec2(c * local.x - s * local.y, s * local.x + c * local.y);
  vUv = local;                                   // turns with the puff: the lumps roll
  vOff = off;                                    // upright: the light stays put
  vWorld = iPos.xy + off * iPos.z;
  vMisc = iMisc;
  gl_Position = vec4(vWorld.x / uView.x * 2.0 - 1.0, 1.0 - vWorld.y / uView.y * 2.0, 0.0, 1.0);
}`;

const SMOKE_FS = /* glsl */ `
precision highp float;
uniform float uTime;
uniform vec2 uFire;
uniform vec2 uFireA;
uniform float uFireR;
uniform float uFireI;
uniform float uGround;
uniform float uFeather;
varying vec2 vUv;
varying vec2 vOff;
varying vec2 vWorld;
varying vec4 vMisc;
${NOISE}
// the colour smoke takes in the fire's light, from the reference: near-black brown in shadow, burnt orange, amber,
// cream, and white right at the flame
vec3 ramp(float I) {
  vec3 c = mix(vec3(0.03, 0.022, 0.02), vec3(0.3, 0.13, 0.05), smoothstep(0.0, 0.3, I));
  c = mix(c, vec3(0.74, 0.42, 0.16), smoothstep(0.25, 0.6, I));
  c = mix(c, vec3(0.94, 0.76, 0.5), smoothstep(0.55, 0.9, I));
  return mix(c, vec3(1.0, 0.95, 0.85), smoothstep(0.9, 1.4, I));
}
void main() {
  float r = length(vOff);
  if (r > 1.0) discard;
  // a soft billow: big gentle lumps, a rim broken into thin wisps, and more see-through as it ages and spreads
  // (4 Dec 2026, "less dense and more real": the hard round outlines and the dark spots between small bumps read as
  // a wall of grey balls)
  float age = vMisc.w;
  vec2 q = vUv * 1.1 + vMisc.y * 37.0 + vec2(0.0, -uTime * 0.05);
  float big = noise(q * 1.6);
  float mid = noise(q * 3.2) * 0.6 + noise(q * 6.4 + 7.3) * 0.4;
  float fine = noise(q * 11.0 + vec2(uTime * 0.15, 0.0));
  float sphere = sqrt(max(0.0, 1.0 - r * r));
  float d = sphere * 1.15 + (big - 0.5) * 0.85 + (mid - 0.5) * 0.55 * (1.0 - 0.4 * age) - 0.3;
  // the thin outer parts frayed into wisps
  d -= (fine - 0.5) * 0.3 * (1.0 - smoothstep(0.0, 0.45, d));
  float dens = smoothstep(0.0, mix(0.42, 0.95, age), d);
  float a = dens * vMisc.x * (1.0 - 0.5 * age);
  // nothing below the ground line
  a *= 1.0 - smoothstep(uGround, uGround + uFeather, vWorld.y);
  if (a < 0.004) discard;
  // the surface: the ball gently bent by the big lumps, so the light rolls over it softly
  float e = 0.22;
  float hx = noise((q + vec2(e, 0.0)) * 1.6) + noise((q + vec2(e, 0.0)) * 3.2) * 0.3 - noise((q - vec2(e, 0.0)) * 1.6) - noise((q - vec2(e, 0.0)) * 3.2) * 0.3;
  float hy = noise((q + vec2(0.0, e)) * 1.6) + noise((q + vec2(0.0, e)) * 3.2) * 0.3 - noise((q - vec2(0.0, e)) * 1.6) - noise((q - vec2(0.0, e)) * 3.2) * 0.3;
  vec3 N = normalize(vec3(vOff - vec2(hx, -hy) * 0.5, sphere + 0.3));
  // the fire's light, as in the reference: it comes from the whole flame column (nozzle to ground) and most of all
  // from where it hits, so the side of each billow facing it glows cream to amber and the far side falls to dark brown
  vec2 ab = uFire - uFireA;
  float hk = clamp(dot(vWorld - uFireA, ab) / max(dot(ab, ab), 1.0), 0.0, 1.0);
  vec2 toF = uFireA + ab * hk - vWorld;
  float df = length(toF);
  float db = length(uFire - vWorld);
  float fall = uFireI * max(exp(-(df * df) / (uFireR * uFireR * 1.8)) * mix(0.55, 1.0, hk), exp(-(db * db) / (uFireR * uFireR * 4.0)));
  vec3 Lf = normalize(vec3(toF / max(df, 1.0) * 0.85, 0.55));
  float lf = clamp(dot(N, Lf) * 0.62 + 0.38, 0.0, 1.0);
  // older smoke, higher up and further out, browner and dimmer
  float I = fall * lf * lf * 1.4 * (1.0 - 0.35 * age);
  vec3 col = ramp(I);
  // a faint night light from above, so smoke away from the fire still shows against the dark
  vec3 L = normalize(vec3(-0.35, -0.85, 0.45));
  float lam = clamp(dot(N, L) * 0.6 + 0.4, 0.0, 1.0);
  col += vec3(0.3, 0.26, 0.22) * lam * lam * (1.0 - 0.3 * age) * 0.34;
  col *= 0.9 + 0.2 * fract(vMisc.y * 13.7);
  // puffs born in the flame keep an ember glow
  col += vec3(0.9, 0.32, 0.06) * vMisc.z * (0.2 + 0.4 * lam);
  gl_FragColor = vec4(min(col, vec3(1.0)) * a, a);
}`;

// added light, written as a valid premultiplied colour (its alpha as strong as its brightest channel): with no alpha
// the canvas held colours brighter than their alpha, which the browser mis-blends (green patches) once the canvas is masked
const LIGHT = /* glsl */ `
vec4 light(vec3 c) {
  c = min(c, vec3(1.0));
  return vec4(c, max(c.r, max(c.g, c.b)));
}`;

// the flame: a quad hanging off the nozzle; x across, y along (0 at the nozzle, 1 at the tail)
const FLAME_VS = /* glsl */ `
uniform vec2 uView;
uniform vec2 uN;
uniform float uW;
uniform float uL;
varying vec2 vF;
varying float vY;
void main() {
  vF = vec2(position.x * 2.0, 0.5 - position.y);
  vF.x *= 2.4;
  vec2 w = uN + vec2(vF.x * uW, vF.y * uL);
  vY = w.y;
  gl_Position = vec4(w.x / uView.x * 2.0 - 1.0, 1.0 - w.y / uView.y * 2.0, 0.0, 1.0);
}`;
const FLAME_FS = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uI;
uniform float uHit;
uniform float uGround;
varying vec2 vF;
varying float vY;
${NOISE}
${LIGHT}
void main() {
  // as in the reference: a long straight column, white-hot nearly all the way, a thin cream-yellow edge, a soft warm
  // glow round it; it runs into the smoke at the bottom (no orange lumps)
  float v = vF.y;
  float t = uTime;
  float n = fbm(vec2(vF.x * 2.0, v * 4.0 - t * 10.0));
  float n2 = noise(vec2(vF.x * 6.0, v * 16.0 - t * 26.0));
  float x = vF.x + (n - 0.5) * 0.12 * v + (n2 - 0.5) * 0.05 * v;
  // the nozzle's width at the top, widening a little as it falls
  float w = mix(0.6, 1.0, smoothstep(0.0, 0.12, v)) * (1.0 + 0.6 * v);
  float edge = 1.0 - smoothstep(w * 0.35, w, abs(x));
  // in the air the tail fades out; on the ground it is full down to where it hits
  float tail = mix(pow(max(0.0, 1.0 - v), 0.6), 1.0 - smoothstep(0.96, 1.0, v), uHit);
  float I = edge * tail * (0.85 + 0.3 * n);
  float coreLen = mix(0.7, 1.0, uHit);
  float core = (1.0 - smoothstep(0.0, w * 0.55, abs(x))) * (1.0 - smoothstep(coreLen * 0.7, coreLen, v));
  I = clamp(I + core, 0.0, 1.8);
  vec3 c = mix(vec3(0.95, 0.45, 0.12), vec3(1.0, 0.78, 0.45), smoothstep(0.05, 0.4, I));
  c = mix(c, vec3(1.0, 0.93, 0.78), smoothstep(0.4, 0.8, I));
  c = mix(c, vec3(1.0, 0.99, 0.97), smoothstep(0.8, 1.2, I));
  float halo = exp(-x * x * 1.4) * (1.0 - v * 0.4) * 0.28 * tail;
  float a = smoothstep(0.02, 0.2, I) * uI;
  // it ends at the ground
  float g = 1.0 - smoothstep(uGround - 2.0, uGround + 1.0, vY);
  gl_FragColor = light(c * a * 1.15 + vec3(1.0, 0.66, 0.36) * halo * uI) * g;
}`;

const GLOW_VS = /* glsl */ `
uniform vec2 uView;
uniform vec2 uC;
uniform float uR;
uniform float uAsp;
varying vec2 vP;
varying float vY;
void main() {
  vP = position.xy * 2.0;
  vec2 w = uC + vP * vec2(uR * uAsp, uR);
  vY = w.y;
  gl_Position = vec4(w.x / uView.x * 2.0 - 1.0, 1.0 - w.y / uView.y * 2.0, 0.0, 1.0);
}`;
// added light: white-hot core, orange, a dark red-brown halo; stretched sideways where the flame splashes on the ground
const GLOW_FS = /* glsl */ `
precision highp float;
uniform float uI;
uniform float uGround;
uniform float uFeather;
varying vec2 vP;
varying float vY;
${LIGHT}
void main() {
  float r = length(vP);
  if (r > 1.0) discard;
  vec3 c = vec3(1.0, 0.88, 0.7) * exp(-r * r * 30.0) + vec3(1.0, 0.42, 0.12) * exp(-r * r * 7.0) * 0.55 + vec3(0.45, 0.1, 0.03) * exp(-r * r * 2.2) * 0.4;
  c *= 1.0 - smoothstep(uGround, uGround + uFeather, vY);
  gl_FragColor = light(c * uI);
}`;

const SPARK_VS = /* glsl */ `
attribute float aT;
attribute float aSize;
uniform vec2 uView;
varying float vT;
void main() {
  vT = aT;
  gl_PointSize = aSize;
  gl_Position = vec4(position.x / uView.x * 2.0 - 1.0, 1.0 - position.y / uView.y * 2.0, 0.0, 1.0);
}`;
const SPARK_FS = /* glsl */ `
precision highp float;
varying float vT;
${LIGHT}
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r > 1.0) discard;
  float k = (1.0 - r * r) * (1.0 - vT);
  vec3 c = mix(vec3(1.0, 0.9, 0.55), vec3(1.0, 0.45, 0.12), vT);
  gl_FragColor = light(c * k);
}`;

export type Smoke = { ignite(): void; dispose(): void };

/**
 * @param ship the rocket's layer (its nozzle sits at 500/520 of its height, centred)
 * @param pad the pad's box (its bottom is the ground; its height sets the scale)
 * @param heat 0–1, the engine's warm-up before ignition (the loading count)
 */
export function createSmoke(cv: HTMLCanvasElement, ship: HTMLElement, pad: HTMLElement, heat: () => number): Smoke {
  const renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "high-performance" });
  // drawn at the screen's own size (at 3/4 the puffs looked blocky up close)
  renderer.setPixelRatio(1);
  // (shader errors are only looked for while developing: the check makes the page wait for each compile)
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const view = new THREE.Vector2(1, 1);
  const premul = { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
  const add = { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;

  // the smoke: one instanced quad per puff
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index;
  geo.setAttribute("position", quad.getAttribute("position"));
  const iPos = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const iMisc = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("iPos", iPos);
  geo.setAttribute("iMisc", iMisc);
  geo.instanceCount = 0;
  const su = {
    uView: { value: view },
    uTime: { value: 0 },
    uFire: { value: new THREE.Vector2() },
    uFireA: { value: new THREE.Vector2() },
    uFireR: { value: 100 },
    uFireI: { value: 0 },
    uGround: { value: 1e6 },
    uFeather: { value: 40 },
  };
  const smokeMesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: su, vertexShader: SMOKE_VS, fragmentShader: SMOKE_FS, ...premul }));
  smokeMesh.frustumCulled = false;
  smokeMesh.renderOrder = 1;
  scene.add(smokeMesh);

  // the flame, added over the smoke it burns through
  const fu = { uView: { value: view }, uN: { value: new THREE.Vector2() }, uW: { value: 10 }, uL: { value: 0 }, uTime: { value: 0 }, uI: { value: 0 }, uHit: { value: 1 }, uGround: { value: 1e6 } };
  const flame = new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: fu, vertexShader: FLAME_VS, fragmentShader: FLAME_FS, ...add }));
  flame.frustumCulled = false;
  flame.renderOrder = 2;
  scene.add(flame);

  // the glow where the flame hits the ground, and the one round the engines
  const gu = { uView: { value: view }, uC: { value: new THREE.Vector2() }, uR: { value: 100 }, uAsp: { value: 1 }, uI: { value: 0 }, uGround: { value: 1e6 }, uFeather: { value: 40 } };
  const glow = new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: gu, vertexShader: GLOW_VS, fragmentShader: GLOW_FS, ...add }));
  glow.frustumCulled = false;
  glow.renderOrder = 3;
  scene.add(glow);
  const nu = { uView: { value: view }, uC: { value: new THREE.Vector2() }, uR: { value: 100 }, uAsp: { value: 1 }, uI: { value: 0 }, uGround: { value: 1e6 }, uFeather: { value: 40 } };
  const glowN = new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: nu, vertexShader: GLOW_VS, fragmentShader: GLOW_FS, ...add }));
  glowN.frustumCulled = false;
  glowN.renderOrder = 3;
  scene.add(glowN);

  // sparks
  const sg = new THREE.BufferGeometry();
  const sPos = new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const sT = new THREE.BufferAttribute(new Float32Array(SPARKS), 1).setUsage(THREE.DynamicDrawUsage);
  const sSize = new THREE.BufferAttribute(new Float32Array(SPARKS), 1).setUsage(THREE.DynamicDrawUsage);
  sg.setAttribute("position", sPos);
  sg.setAttribute("aT", sT);
  sg.setAttribute("aSize", sSize);
  sg.setDrawRange(0, 0);
  const sparkPts = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: { uView: { value: view } }, vertexShader: SPARK_VS, fragmentShader: SPARK_FS, ...add }));
  sparkPts.frustumCulled = false;
  sparkPts.renderOrder = 4;
  scene.add(sparkPts);

  let W = 1;
  let H = 1;
  let sized = 0;
  // everything fades out just above the sound switch and its line at the bottom of the screen: as the camera followed the
  // rocket up, the fire slid down behind them (live site, frame by frame, 4 Dec 2026)
  const foot = document.querySelector<HTMLElement>(".in-foot");
  let maskAt = -1;
  const fitMask = (cr: DOMRect) => {
    const cut = Math.round(foot ? foot.getBoundingClientRect().top - cr.top - 6 : cr.height * 0.94);
    if (cut === maskAt) return;
    maskAt = cut;
    const m = `linear-gradient(to bottom, #000 ${Math.max(0, cut - 36)}px, transparent ${cut}px)`;
    cv.style.maskImage = m;
    cv.style.setProperty("-webkit-mask-image", m);
  };
  const resize = () => {
    W = Math.max(1, Math.round(cv.clientWidth));
    H = Math.max(1, Math.round(cv.clientHeight));
    renderer.setSize(W, H, false);
    view.set(W, H);
    sized++;
  };
  resize();
  window.addEventListener("resize", resize);

  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  const ps: P[] = [];
  const sparks: Spark[] = [];
  let fire = false;
  let fireT = 0;
  const acc = { vent: 0, bank: 0, tower: 0, trail: 0, spark: 0 };
  // the two towers either side of the flame: where each column stands (pad heights from the flame), when it starts
  let towers: { x: number; t0: number; k: number }[] = [];
  let primed = false;
  let raf = 0;
  const t0 = performance.now();
  let last = t0;
  // the ground's place last frame and the size it was measured at: when the camera follows the rocket (the land and
  // pad move down), everything already in the air moves down with it
  let lastGy = NaN;
  let lastSized = 0;

  const loop = (now: number) => {
    // slow frames catch up (up to a tenth of a second), so the cloud keeps pace with the launch timeline
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const cr = cv.getBoundingClientRect();
    fitMask(cr);
    const sr = ship.getBoundingClientRect();
    const pr = pad.getBoundingClientRect();
    const sx = W / Math.max(1, cr.width);
    const sy = H / Math.max(1, cr.height);
    const ph = pr.height * sy;
    const nx = (sr.left + sr.width / 2 - cr.left) * sx;
    const ny = (sr.top + (sr.height * 500) / 520 - cr.top) * sy;
    const gy = (pr.bottom - cr.top) * sy;
    // wide screens get more smoke, so the bank is as thick across them as on a phone
    const dens = Math.min(2.2, Math.max(1, W / (1.6 * ph)));

    // the camera's follow: the ground moved, so does the smoke on it
    if (sized === lastSized && Number.isFinite(lastGy)) {
      const dg = gy - lastGy;
      if (dg !== 0) {
        for (const p of ps) p.y += dg;
        for (const k of sparks) k.y += dg;
      }
    }
    lastGy = gy;
    lastSized = sized;

    // the flame reaches the ground while the rocket is low (up to about 3/4 of a pad's height up)
    const reachMax = ph * 0.75;
    const drop = gy - ny;
    const hit = Math.max(0, Math.min(1, (reachMax - drop) / (ph * 0.12)));
    const L = Math.max(ph * 0.02, Math.min(drop, reachMax));
    const contactY = ny + L;

    // the ground fog: wide, faint drifts, there from the first frame (drawn first, under the exhaust)
    const fogs = ps.reduce((k, p) => k + (p.fog ? 1 : 0), 0);
    for (let i = fogs; i < 10 * dens; i++) {
      const life = rnd(9, 14);
      ps.unshift({
        x: rnd(-0.1, 1.1) * W,
        y: gy - ph * rnd(0, 0.06),
        vx: rnd(-1, 1) * ph * 0.03,
        vy: 0,
        r: ph * rnd(0.16, 0.28),
        gr: ph * 0.01,
        a: rnd(0.08, 0.14),
        life,
        age: primed ? 0 : rnd(0, life),
        rot: rnd(0, 6.28),
        vr: rnd(-0.06, 0.06),
        drag: 0,
        b: 0,
        top: 1,
        sink: 0.7,
        seed: Math.random(),
        warm: 0,
        fog: true,
      });
    }
    primed = true;

    if (!fire) {
      // vapour venting off the rocket's sides, falling a little as it spreads
      acc.vent += dt * 6;
      while (acc.vent >= 1) {
        acc.vent -= 1;
        const s = Math.random() < 0.5 ? -1 : 1;
        ps.push({ x: nx + s * ph * 0.045, y: ny - ph * rnd(0.05, 0.5), vx: s * ph * rnd(0.05, 0.12), vy: ph * rnd(0.01, 0.04), r: ph * 0.02, gr: ph * rnd(0.04, 0.07), a: rnd(0.2, 0.3), life: rnd(2, 3), age: 0, rot: rnd(0, 6.28), vr: rnd(-0.4, 0.4), drag: 0.6, b: -0.3, top: 9, sink: 0.6, seed: Math.random(), warm: 0 });
      }
    } else {
      fireT += dt;
      if (hit > 0.05) {
        // the bank: where the flame hits, the exhaust bursts out low both ways and rolls along the ground, slowing
        acc.bank += dt * (fireT < 0.6 ? 34 : 12) * dens * hit;
        while (acc.bank >= 1) {
          acc.bank -= 1;
          const s = Math.random() < 0.5 ? -1 : 1;
          const k = Math.pow(Math.random(), 1.4);
          ps.push({
            x: nx + s * ph * rnd(0, 0.04),
            y: gy - ph * rnd(0.01, 0.04),
            vx: s * (ph * 0.35 + (W * 0.22 + ph * 0.8) * k),
            vy: -ph * rnd(0, 0.08),
            r: ph * rnd(0.06, 0.1),
            gr: ph * rnd(0.045, 0.075),
            a: rnd(0.62, 0.85),
            life: rnd(4.6, 6.6),
            age: 0,
            rot: rnd(0, 6.28),
            vr: rnd(-0.25, 0.25),
            drag: rnd(1.2, 1.6),
            b: rnd(0.02, 0.06),
            top: rnd(0.12, 0.22),
            sink: rnd(0.25, 0.6),
            seed: Math.random(),
            warm: 0,
          });
        }
        // the towers: columns climbing either side of the flame, a gap kept round it
        acc.tower += dt * (5 + 8 * Math.min(1, fireT / 2)) * dens * hit;
        while (acc.tower >= 1) {
          acc.tower -= 1;
          const live = towers.filter((c) => fireT >= c.t0);
          if (!live.length) break;
          const c = live[(Math.random() * live.length) | 0];
          const s = Math.sign(c.x);
          ps.push({
            x: nx + c.x * ph + rnd(-1, 1) * ph * 0.04,
            y: gy - ph * rnd(0.02, 0.08),
            vx: s * ph * rnd(0.01, 0.06),
            vy: -ph * rnd(0.14, 0.26) * c.k,
            r: ph * rnd(0.065, 0.1),
            gr: ph * rnd(0.04, 0.065),
            a: rnd(0.66, 0.9),
            life: rnd(4.2, 6),
            age: 0,
            rot: rnd(0, 6.28),
            vr: rnd(-0.2, 0.2),
            drag: rnd(0.35, 0.6),
            b: rnd(0.04, 0.1) * c.k,
            top: rnd(0.2, 0.3) * c.k,
            sink: 0.3,
            seed: Math.random(),
            warm: 0,
          });
        }
      }
      // the trail: once the flame is off the ground, its tail breaks into flame-lit puffs left behind
      if (hit < 0.9 && ny > -ph * 0.1) {
        acc.trail += dt * 90 * (1 - hit);
        while (acc.trail >= 1) {
          acc.trail -= 1;
          ps.push({ x: nx + rnd(-1, 1) * ph * 0.02, y: ny + L * rnd(0.45, 1), vx: rnd(-1, 1) * ph * 0.04, vy: ph * rnd(0.0, 0.06), r: ph * rnd(0.022, 0.036), gr: ph * rnd(0.05, 0.08), a: rnd(0.3, 0.5), life: rnd(1.2, 1.8), age: 0, rot: rnd(0, 6.28), vr: rnd(-0.4, 0.4), drag: 1.2, b: 0, top: 9, sink: 0.3, seed: Math.random(), warm: rnd(0.15, 0.45), trail: true });
        }
      }
      // sparks thrown out where the flame hits (off the engines once it is high)
      if (ny > -ph * 0.1) {
        acc.spark += dt * 50;
        while (acc.spark >= 1 && sparks.length < SPARKS) {
          acc.spark -= 1;
          const ang = rnd(-Math.PI * 0.95, -Math.PI * 0.05);
          const v = ph * rnd(0.3, 1.1);
          const sy0 = hit > 0.5 ? contactY - ph * 0.01 : ny + ph * rnd(0.02, 0.1);
          sparks.push({ x: nx + rnd(-1, 1) * ph * 0.03, y: sy0, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v * 0.6, life: rnd(0.5, 1.1), age: 0, size: rnd(1.5, 3) });
        }
        acc.spark = Math.min(acc.spark, 1);
      }
    }
    // over the cap, the oldest exhaust goes first (the fog stays)
    while (ps.length > CAP) {
      const i = ps.findIndex((p) => !p.fog);
      if (i < 0) break;
      ps.splice(i, 1);
    }

    // how much of the flame is still on screen (it fades as the rocket leaves the top)
    const out = Math.max(0, Math.min(1, (ny + H * 0.08) / (H * 0.28)));
    // the trail fades with it: once the fire was gone, its puffs were left as a column of dark brown dots under the
    // title (live site, frame by frame, 4 Dec 2026)
    const trailK = fire ? out : 1;

    // move: drag, a little lift from the heat until each puff reaches its height, growth slowing with age; puffs rest
    // on the ground rather than sinking through it. Then write the instances, oldest first.
    let n = 0;
    const pa = iPos.array as Float32Array;
    const ma = iMisc.array as Float32Array;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.age += dt;
      if (p.age >= p.life) {
        ps.splice(i--, 1);
        continue;
      }
      const f = Math.exp(-p.drag * dt);
      p.vx *= f;
      const height = (gy - p.y) / ph;
      if (height < p.top) p.vy = p.vy * f - ph * p.b * dt;
      else p.vy *= Math.exp(-5 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.gr * dt * (1 - (0.7 * p.age) / p.life);
      const floor = gy - p.r * (1 - p.sink);
      if (!p.fog && p.y > floor) {
        p.y = floor;
        p.vy = Math.min(p.vy, 0);
      }
      p.rot += p.vr * dt;
      const t = p.age / p.life;
      const env = p.fog ? Math.sin(Math.PI * t) : t < 0.06 ? t / 0.06 : Math.pow(1 - (t - 0.06) / 0.94, 1.6);
      pa[n * 4] = p.x;
      pa[n * 4 + 1] = p.y;
      pa[n * 4 + 2] = p.r;
      pa[n * 4 + 3] = p.rot;
      ma[n * 4] = p.a * Math.min(1, env * 1.6) * (p.trail ? trailK : 1);
      ma[n * 4 + 1] = p.seed;
      ma[n * 4 + 2] = p.warm * (1 - t);
      // (its age, 0–1: older smoke is thinner and softer)
      ma[n * 4 + 3] = p.fog ? 0.6 : t;
      n++;
    }
    geo.instanceCount = n;
    iPos.needsUpdate = true;
    iMisc.needsUpdate = true;

    let m = 0;
    const spa = sPos.array as Float32Array;
    const sta = sT.array as Float32Array;
    const ssa = sSize.array as Float32Array;
    for (let i = 0; i < sparks.length; i++) {
      const k = sparks[i];
      k.age += dt;
      if (k.age >= k.life || k.y > gy) {
        sparks.splice(i--, 1);
        continue;
      }
      k.vx *= Math.exp(-1.5 * dt);
      k.vy = k.vy * Math.exp(-1.5 * dt) + ph * 0.5 * dt;
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      spa[m * 3] = k.x;
      spa[m * 3 + 1] = k.y;
      spa[m * 3 + 2] = 0;
      sta[m] = k.age / k.life;
      ssa[m] = k.size;
      m++;
    }
    sg.setDrawRange(0, m);
    sPos.needsUpdate = true;
    sT.needsUpdate = true;
    sSize.needsUpdate = true;

    // the flame: bursts out at ignition, runs down to the ground while the rocket is low, then hangs behind it as a
    // plume; it fades as the rocket leaves the top of the screen
    const burst = fire ? 1 - Math.pow(1 - Math.min(1, fireT / 0.3), 3) : 0;
    const fI = burst * out;
    // the fire's light: a faint warm-up before ignition; where the flame hits while it is on the ground; then from the
    // flame itself, weaker, lighting the trail
    const h = fire ? (0.45 + 0.55 * hit) * out : heat() * 0.25;
    const fx = nx;
    const fy = fire ? (hit > 0 ? ny + L * (0.55 + 0.45 * hit) : ny + L * 0.5) : ny + ph * 0.06;
    su.uTime.value = (now - t0) / 1000;
    su.uFire.value.set(fx, fy);
    // (the top of the column that lights the smoke: the nozzle once it burns, the glow itself before)
    if (fire) su.uFireA.value.set(nx, ny);
    else su.uFireA.value.set(fx, fy);
    su.uFireR.value = ph * (fire ? 0.22 + 0.1 * Math.min(1, fireT / 2) : 0.16);
    su.uFireI.value = h * 1.15;
    su.uGround.value = gy + ph * 0.02;
    su.uFeather.value = ph * 0.08;
    fu.uN.value.set(nx, ny - ph * 0.005);
    fu.uW.value = ph * (0.03 + 0.008 * burst);
    fu.uL.value = L * (hit > 0.5 ? 1 : burst * (0.97 + 0.03 * Math.sin(now * 0.05)));
    fu.uTime.value = (now - t0) / 1000;
    fu.uI.value = fI;
    fu.uHit.value = hit;
    fu.uGround.value = gy;
    // the splash where it hits the ground, wide and low
    gu.uC.value.set(fx, fire ? contactY : fy);
    gu.uR.value = ph * (fire ? 0.13 + 0.1 * hit : 0.16 + 0.12 * h);
    gu.uAsp.value = fire ? 1 + 1.8 * hit : 1;
    gu.uI.value = fire ? hit * fI * 0.95 : h * 0.85;
    gu.uGround.value = gy;
    gu.uFeather.value = ph * 0.05;
    nu.uC.value.set(nx, ny + ph * 0.02);
    nu.uR.value = ph * 0.15;
    nu.uI.value = fire ? fI * 0.75 : 0;
    nu.uGround.value = gy;
    nu.uFeather.value = ph * 0.03;

    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  };
  // the loop starts once the shaders are prepared off the page's thread: compiling them in the first frame held the
  // page for 0.15 s while the loader counted (perf audit, 4 Dec 2026)
  let gone = false;
  void renderer
    .compileAsync(scene, camera)
    .catch(() => undefined)
    .then(() => {
      if (gone) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    });

  return {
    ignite() {
      fire = true;
      fireT = 0;
      // two towers, one each side of the flame, each a cluster of columns; on wide screens a third, further out
      const wide = cv.clientWidth / Math.max(1, pad.getBoundingClientRect().height) > 2;
      towers = [];
      for (const s of [-1, 1]) {
        towers.push({ x: s * rnd(0.17, 0.22), t0: rnd(0.25, 0.45), k: rnd(0.95, 1.1) });
        towers.push({ x: s * rnd(0.3, 0.38), t0: rnd(0.5, 0.8), k: rnd(0.85, 1) });
        if (wide) towers.push({ x: s * rnd(0.6, 0.8), t0: rnd(1, 1.4), k: rnd(0.6, 0.75) });
      }
    },
    dispose() {
      gone = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      geo.dispose();
      quad.dispose();
      sg.dispose();
      (smokeMesh.material as THREE.Material).dispose();
      (glow.material as THREE.Material).dispose();
      (glowN.material as THREE.Material).dispose();
      (flame.material as THREE.Material).dispose();
      (sparkPts.material as THREE.Material).dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
