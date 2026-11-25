import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createLeaf, LEAF_TOP, type Creature } from "./leaf";
import { pouchLabel } from "./pouchLabel";
import { products } from "@/lib/data";

/**
 * One scene behind the whole home page (project brief, "Home page sections"), driven by one scroll value
 * `s`: +1 per chapter. 0 leaf hero, 1 manifesto (starlit valley), 2 the range (pouches),
 * 3 science and standards, 4 numbers, 5 how to take it, 6 journal and launch list.
 *
 * The glass fan leaf (the hero creature, after the Noomo Labs jellyfish) stays on screen from the hero through
 * the manifesto's statements, swimming to the free side of each one over a valley of star-shaped botanicals
 * that bloom as you scroll (Fernhollow). Then one gold light carries the rest of the way (reference: Klick
 * Consulting's orb behind large type): born from the plant's glow as the range opens, it drops the botanicals into each pouch in turn (Emberleaf), becomes the core the lab
 * rings scan (Mossline), sits huge behind the numbers, keeps time for the dosing steps, and rests behind
 * the COSMOS wordmark at the end. Nothing cuts between chapters.
 *
 * Positions are in screen terms (x, y in -1..1, sizes as a share of the shorter half), with separate
 * paths for wide and tall screens, so the 3D sits where the page's text leaves room.
 */

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

type Key = [s: number, x: number, y: number, r: number];
function track(keys: Key[], s: number): [number, number, number] {
  if (s <= keys[0][0]) return [keys[0][1], keys[0][2], keys[0][3]];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (s <= b[0]) {
      const k = sm(a[0], b[0], s);
      return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)];
    }
  }
  const z = keys[keys.length - 1];
  return [z[1], z[2], z[3]];
}

// the gold light's path: [s, x, y, size]
const ORB_WIDE: Key[] = [
  [1.84, 0.0, 0.42, 0],
  [2.25, 0.44, 0.5, 0.07],
  [2.95, 0.44, 0.5, 0.07],
  [3.3, 0.46, 0.02, 0.3],
  [3.92, 0.46, 0.02, 0.3],
  [4.3, 0.0, 0.0, 0.55],
  [4.9, 0.0, 0.0, 0.55],
  [5.3, 0.46, 0.02, 0.18],
  [5.95, 0.46, 0.02, 0.18],
  [6.4, 0.0, -0.38, 0.6],
];
const ORB_TALL: Key[] = [
  [1.84, 0.0, 0.5, 0],
  [2.25, 0.0, 0.7, 0.09],
  [2.95, 0.0, 0.7, 0.09],
  [3.3, 0.0, 0.48, 0.36],
  [3.92, 0.0, 0.48, 0.36],
  [4.3, 0.0, 0.05, 0.75],
  [4.9, 0.0, 0.05, 0.75],
  [5.3, 0.0, 0.5, 0.3],
  [5.95, 0.0, 0.5, 0.3],
  [6.4, 0.0, -0.45, 0.8],
];

// the plant's path: [s, x, y, size]. The hero, then one place per manifesto statement (the page alternates
// the statements left and right, so the plant swims to the other side), then it gives its light to the orb.
const PLANT_WIDE: Key[] = [
  [0.1, 0.05, 0.02, 1],
  [0.7, 0.5, -0.04, 0.74],
  [0.98, 0.5, -0.04, 0.74],
  [1.17, 0.5, -0.04, 0.74],
  [1.33, -0.5, -0.04, 0.74],
  [1.42, -0.5, -0.04, 0.74],
  [1.58, 0.5, -0.04, 0.74],
  [1.67, 0.5, -0.04, 0.74],
  [1.8, 0.0, 0.42, 0.42],
  [2.12, 0.44, 0.5, 0.08],
];
const PLANT_TALL: Key[] = [
  [0.1, 0.0, 0.06, 1],
  [0.7, 0.0, 0.46, 0.62],
  [0.98, 0.0, 0.46, 0.62],
  [1.17, 0.0, 0.46, 0.62],
  [1.33, 0.0, -0.5, 0.62],
  [1.42, 0.0, -0.5, 0.62],
  [1.58, 0.0, 0.46, 0.62],
  [1.67, 0.0, 0.46, 0.62],
  [1.8, 0.0, 0.5, 0.42],
  [2.12, 0.0, 0.7, 0.1],
];

const ORB_VS = /* glsl */ `
uniform float uTime;
uniform float uMorph;
varying vec3 vN;
varying vec3 vV;
float n3(vec3 p){ return sin(p.x * 1.7 + uTime * 0.6) * sin(p.y * 1.9 - uTime * 0.5) * sin(p.z * 1.5 + uTime * 0.4); }
void main(){
  vec3 p = position;
  p += normal * (n3(p * 1.3) * 0.6 + n3(p * 2.7 + 4.0) * 0.25) * uMorph;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const ORB_FS = /* glsl */ `
uniform vec3 uA;
uniform vec3 uB;
uniform float uDark;
varying vec3 vN;
varying vec3 vV;
void main(){
  vec3 n = normalize(vN);
  float f = 1.0 - max(dot(n, vV), 0.0);
  vec3 col = mix(uA, uB, smoothstep(0.0, 0.95, f));
  col += uA * 0.4 * smoothstep(0.6, 0.0, f);
  col += uB * pow(f, 3.0) * 0.6;
  // eclipse: a dark face with a glowing gold rim, so large white type stays readable over it
  vec3 ecl = vec3(0.02, 0.03, 0.08) + vec3(1.0, 0.78, 0.45) * pow(f, 2.2) * 1.4 + vec3(0.5, 0.4, 0.9) * pow(f, 6.0);
  gl_FragColor = vec4(mix(col, ecl, uDark), 1.0);
}`;

const STARS_VS = /* glsl */ `
uniform float uTime;
uniform float uS;
attribute float aSeed;
varying float vA;
varying float vSeed;
void main(){
  vec3 p = position;
  p.y = mod(p.y + uTime * (0.02 + aSeed * 0.03) + uS * 0.9 + 7.0, 14.0) - 7.0;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vA = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * (0.6 + aSeed * 2.0) + aSeed * 40.0));
  vSeed = aSeed;
  gl_PointSize = (0.7 + aSeed * aSeed * 2.8) * (10.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const STARS_FS = /* glsl */ `
varying float vA;
varying float vSeed;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c);
  if (d > 0.25) discard;
  vec3 col = vSeed < 0.6 ? vec3(0.95, 0.96, 1.0) : (vSeed < 0.82 ? vec3(0.62, 0.74, 1.0) : (vSeed < 0.93 ? vec3(0.78, 0.66, 1.0) : vec3(1.0, 0.84, 0.6)));
  float a = (1.0 - d * 4.0) * vA * 0.7;
  gl_FragColor = vec4(col * a, a);
}`;

// the valley: star-shaped botanicals on a dark field that open as you scroll
const VALLEY_VS = /* glsl */ `
uniform float uTime;
uniform float uGrow;
uniform float uPx;
attribute float aSeed;
attribute float aKind;
attribute vec3 aColor;
varying vec3 vColor;
varying float vOpen;
varying float vKind;
varying float vSeed;
varying float vBlur;
void main(){
  vec3 p = position;
  float thr = aSeed * 0.85;
  float open = smoothstep(thr, thr + 0.14, uGrow);
  p.y += sin(uTime * 0.6 + aSeed * 40.0) * 0.03 * open;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float depth = -mv.z;
  vBlur = smoothstep(7.0, 3.0, depth) + smoothstep(18.0, 30.0, depth) * 0.6;
  float size = aKind < 0.5 ? (0.12 + aSeed * 0.14) : (0.04 + aSeed * 0.04);
  gl_PointSize = size * max(open, aKind) * uPx / depth * (1.0 + vBlur * 2.0);
  vColor = aColor;
  vOpen = max(open, aKind * 0.6);
  vKind = aKind;
  vSeed = aSeed;
  gl_Position = projectionMatrix * mv;
}`;
const VALLEY_FS = /* glsl */ `
uniform float uTime;
uniform float uFade;
varying vec3 vColor;
varying float vOpen;
varying float vKind;
varying float vSeed;
varying float vBlur;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c) * 2.0;
  if (r > 1.0) discard;
  float a;
  if (vKind < 0.5) {
    // a six-pointed star blossom with a bright heart
    float ang = atan(c.y, c.x) + vSeed * 6.283;
    float star = 0.42 + 0.58 * pow(abs(cos(ang * 3.0)), 3.0);
    a = smoothstep(star, star - mix(0.08, 0.45, vBlur), r) + smoothstep(0.3, 0.0, r) * 0.9;
  } else {
    a = smoothstep(1.0, 0.0, r) * 0.55;
  }
  a *= vOpen * (0.82 + 0.18 * sin(uTime * 2.0 + vSeed * 70.0)) * (1.0 - vBlur * 0.5) * uFade;
  gl_FragColor = vec4(vColor * a, a);
}`;

// botanicals falling from the light into the pouch
const FALL_VS = /* glsl */ `
uniform float uTime;
uniform vec3 uFrom;
uniform vec3 uTo;
uniform float uSpread;
attribute float aSeed;
varying float vT;
varying float vSeed;
void main(){
  float t = fract(uTime * (0.22 + aSeed * 0.12) + aSeed * 7.0);
  vec3 p = mix(uFrom, uTo, t * t);
  p.x += sin(aSeed * 40.0 + t * 6.0) * uSpread * (1.0 - t * 0.7);
  p.z += cos(aSeed * 23.0) * uSpread * 0.5;
  vT = t;
  vSeed = aSeed;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = (2.0 + aSeed * 4.0) * (10.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const FALL_FS = /* glsl */ `
uniform vec3 uC1;
uniform vec3 uC2;
uniform float uOn;
varying float vT;
varying float vSeed;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float ang = atan(c.y, c.x) + vSeed * 6.0;
  float petal = 0.3 + 0.2 * cos(ang * 5.0);
  float r = length(c);
  if (r > petal) discard;
  vec3 col = vSeed < 0.45 ? uC1 : (vSeed < 0.9 ? uC2 : vec3(1.0, 0.85, 0.6));
  float a = smoothstep(0.0, 0.12, vT) * smoothstep(1.0, 0.85, vT) * uOn;
  gl_FragColor = vec4(col * a, a);
}`;

const POUCH_VS = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
varying vec2 vUv;
varying vec3 vObjN;
void main(){
  vUv = uv;
  vObjN = normal;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const POUCH_FS = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uC;
uniform float uOpacity;
varying vec3 vN;
varying vec3 vV;
varying vec2 vUv;
varying vec3 vObjN;
void main(){
  vec3 n = normalize(vN);
  vec3 alb = vObjN.z > 0.5 ? texture2D(uMap, vUv).rgb : uC * 0.85;
  vec3 L = normalize(vec3(-0.4, 0.6, 0.7));
  float diff = max(dot(n, L), 0.0);
  float f = pow(1.0 - max(dot(n, vV), 0.0), 3.0);
  vec3 col = alb * (0.35 + 0.75 * diff) + vec3(1.0, 0.9, 0.75) * pow(max(dot(n, normalize(L + vV)), 0.0), 50.0) * 0.35 + vec3(0.6, 0.7, 1.0) * f * 0.35;
  gl_FragColor = vec4(col, uOpacity);
}`;

const GUM_VS = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
varying vec3 vP;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  vP = position;
  gl_Position = projectionMatrix * mv;
}`;
const GUM_FS = /* glsl */ `
uniform vec3 uC;
varying vec3 vN;
varying vec3 vV;
varying vec3 vP;
void main(){
  vec3 n = normalize(vN);
  float f = 1.0 - max(dot(n, vV), 0.0);
  vec3 L = normalize(vec3(-0.5, 0.8, 0.6));
  float diff = max(dot(n, L), 0.0);
  vec3 col = uC * (0.22 + 0.7 * diff) + uC * uC * 1.3 * pow(f, 2.0) + vec3(1.0) * pow(max(dot(n, normalize(L + vV)), 0.0), 40.0) * 0.55;
  float sugar = step(0.991, fract(sin(dot(floor(vP * 60.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453));
  col += sugar * 0.45 * diff;
  gl_FragColor = vec4(col, 1.0);
}`;

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.3, "rgba(255,255,255,0.35)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const VALLEY_COLOURS = [
  [0.95, 0.95, 1.0],
  [0.72, 0.62, 1.0],
  [0.56, 0.74, 1.0],
  [1.0, 0.8, 0.5],
  [0.82, 0.9, 1.0],
];

export class StageScene {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  s = 0;
  bgEl: HTMLElement | null = null;
  /** where the hero headline's O sits (x, y in -1..1, h as a share of the screen height) */
  slot = { x: 0, y: 0, h: 0 };
  onFirstFrame?: () => void;
  private small: boolean;
  private reduced: boolean;
  private clock = new THREE.Clock();
  private raf = 0;
  private frames = 0;
  private pointer = new THREE.Vector2();
  private target = new THREE.Vector2();
  private glow = new THREE.Vector2(0.12, 0.24);
  private H = 3.15;
  private W = 3.15;
  private disposers: (() => void)[] = [];

  private stars: THREE.ShaderMaterial;
  private jelly: Creature;
  private swim = 0;
  private orb: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private orbGlow: THREE.Sprite;
  private valley = new THREE.Group();
  private valleyMat: THREE.ShaderMaterial;
  private fall: THREE.ShaderMaterial;
  private fallPts: THREE.Points;
  private pouches: THREE.Mesh<RoundedBoxGeometry, THREE.ShaderMaterial>[] = [];
  private rings: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>[] = [];
  private clockLine: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private clockTicks: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>[] = [];
  private gummy: THREE.Mesh<RoundedBoxGeometry, THREE.ShaderMaterial>;

  constructor(canvas: HTMLCanvasElement, { small, reduced }: { small: boolean; reduced: boolean }) {
    this.small = small;
    this.reduced = reduced;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 1.75));
    this.camera.position.set(0, 0, 10);
    const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;

    // subtle stars through everything
    const M = small ? 700 : 1500;
    const sp: number[] = [];
    const ss: number[] = [];
    for (let i = 0; i < M; i++) {
      sp.push((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 14, -2 - Math.random() * 8);
      ss.push(Math.random());
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    sg.setAttribute("aSeed", new THREE.Float32BufferAttribute(ss, 1));
    this.stars = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uS: { value: 0 } }, vertexShader: STARS_VS, fragmentShader: STARS_FS, ...additive });
    this.scene.add(new THREE.Points(sg, this.stars));

    // the starlit valley (Fernhollow): star blossoms and specks of light on a field receding into the dark
    const N = small ? 9000 : 22000;
    const vp = new Float32Array(N * 3);
    const vs = new Float32Array(N);
    const vk = new Float32Array(N);
    const vc = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const z = -Math.random() * 26 + 4;
      let x = (Math.random() - 0.5) * 34;
      const path = Math.sin(z * 0.2) * 1.8;
      if (Math.abs(x - path) < 0.9) x += Math.sign(x - path || 1) * 1.2;
      const drift = 0.5 + 0.5 * Math.sin(x * 0.6 + z * 0.4) * Math.cos(z * 0.25 - x * 0.3);
      const bloom = Math.random() < 0.3 * drift + 0.05;
      vp[i * 3] = x;
      vp[i * 3 + 1] = Math.random() * 0.2;
      vp[i * 3 + 2] = z;
      vs[i] = Math.random();
      vk[i] = bloom ? 0 : 1;
      const c = bloom ? VALLEY_COLOURS[Math.floor(Math.random() * VALLEY_COLOURS.length)] : [0.3, 0.38, 0.62];
      const k = bloom ? 1 : 0.5 + Math.random() * 0.3;
      vc[i * 3] = c[0] * k;
      vc[i * 3 + 1] = c[1] * k;
      vc[i * 3 + 2] = c[2] * k;
    }
    const vg = new THREE.BufferGeometry();
    vg.setAttribute("position", new THREE.BufferAttribute(vp, 3));
    vg.setAttribute("aSeed", new THREE.BufferAttribute(vs, 1));
    vg.setAttribute("aKind", new THREE.BufferAttribute(vk, 1));
    vg.setAttribute("aColor", new THREE.BufferAttribute(vc, 3));
    this.valleyMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uGrow: { value: 0 }, uPx: { value: 900 }, uFade: { value: 0 } },
      vertexShader: VALLEY_VS,
      fragmentShader: VALLEY_FS,
      ...additive,
    });
    const vpts = new THREE.Points(vg, this.valleyMat);
    vpts.frustumCulled = false;
    this.valley.add(vpts);
    this.scene.add(this.valley);

    // the hero's creature: one big glass fan leaf (the logo's mark) that moves like the Noomo jellyfish
    this.jelly = createLeaf(small);
    this.scene.add(this.jelly.group);

    // the gold light
    const glowTex = glowTexture();
    this.orbGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xe8b86d, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.scene.add(this.orbGlow);
    this.orb = new THREE.Mesh(
      new THREE.SphereGeometry(1, 96, 64),
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uMorph: { value: 0.16 }, uDark: { value: 0 }, uA: { value: new THREE.Color(1.0, 0.88, 0.62) }, uB: { value: new THREE.Color(0.85, 0.5, 0.42) } },
        vertexShader: ORB_VS,
        fragmentShader: ORB_FS,
      }),
    );
    this.scene.add(this.orb);

    // botanicals falling into the pouch (Emberleaf)
    const F = small ? 140 : 260;
    const fs: number[] = [];
    const fp: number[] = [];
    for (let i = 0; i < F; i++) {
      fs.push(Math.random());
      fp.push(0, 0, 0);
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute("position", new THREE.Float32BufferAttribute(fp, 3));
    fg.setAttribute("aSeed", new THREE.Float32BufferAttribute(fs, 1));
    this.fall = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uSpread: { value: 0.3 }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uOn: { value: 0 } },
      vertexShader: FALL_VS,
      fragmentShader: FALL_FS,
      ...additive,
    });
    this.fallPts = new THREE.Points(fg, this.fall);
    this.fallPts.frustumCulled = false;
    this.scene.add(this.fallPts);

    // the three pouches, each with its celestial character
    const pGeo = new RoundedBoxGeometry(1, 1.37, 0.22, 4, 0.07);
    for (const p of products) {
      const map = pouchLabel(p);
      const m = new THREE.Mesh(
        pGeo,
        new THREE.ShaderMaterial({ uniforms: { uMap: { value: map }, uC: { value: new THREE.Color(p.color) }, uOpacity: { value: 1 } }, vertexShader: POUCH_VS, fragmentShader: POUCH_FS, transparent: true }),
      );
      this.pouches.push(m);
      this.scene.add(m);
      this.disposers.push(() => map.dispose());
    }

    // lab rings
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.007, 6, 220), new THREE.MeshBasicMaterial({ color: i === 1 ? 0xf3d9a8 : 0xe8b86d, ...additive }));
      this.rings.push(r);
      this.scene.add(r);
    }

    // the dosing clock: a ring that fills, with marks at 0, 45, 90 and 120 minutes
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 200; i++) {
      const a = Math.PI / 2 - (i / 200) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
    }
    this.clockLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xe8b86d, transparent: true }));
    this.scene.add(this.clockLine);
    for (let i = 0; i < 4; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xf3d9a8, transparent: true }));
      this.clockTicks.push(d);
      this.scene.add(d);
    }
    const gGeo = new RoundedBoxGeometry(1, 1, 0.7, 4, 0.28);
    this.gummy = new THREE.Mesh(gGeo, new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(0xe8b86d) } }, vertexShader: GUM_VS, fragmentShader: GUM_FS }));
    this.scene.add(this.gummy);

    this.disposers.push(() => {
      this.jelly.dispose();
      glowTex.dispose();
      pGeo.dispose();
      gGeo.dispose();
    });

    this.resize();
    if (reduced) {
      this.render(4);
      this.onFirstFrame?.();
    } else this.raf = requestAnimationFrame(this.loop);
  }

  setPointer(x: number, y: number) {
    this.target.set(x, y);
  }

  resize() {
    const c = this.renderer.domElement;
    const w = c.clientWidth || 1;
    const h = c.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.H = Math.tan(((this.camera.fov / 2) * Math.PI) / 180) * this.camera.position.z;
    this.W = this.H * this.camera.aspect;
    this.small = w / h < 0.85;
    this.valleyMat.uniforms.uPx.value = h * this.renderer.getPixelRatio() * 1.1;
    if (this.reduced) this.render(4);
  }

  redraw() {
    if (this.reduced) this.render(4);
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    if (document.hidden) return;
    this.render(this.clock.getElapsedTime());
    if (++this.frames === 2) this.onFirstFrame?.();
  };

  /** screen position (-1..1) and size (share of the shorter half) to world */
  private at(x: number, y: number, r: number, z = 0) {
    const m = Math.min(this.H, this.W);
    return { p: new THREE.Vector3(x * this.W, y * this.H, z), r: r * m };
  }

  private render(t: number) {
    const s = this.s;
    const tall = this.small;
    this.pointer.lerp(this.target, 0.04);
    this.camera.position.x = this.pointer.x * 0.25;
    this.camera.position.y = this.pointer.y * 0.15;
    this.camera.lookAt(0, 0, 0);

    // ---- 0. the glass fan leaf; its glow hands its light to the gold orb ----
    // As the hero scrolls, it glides into the headline's O and shrinks to the letter's size; the page swaps
    // in the logo's leaf there (C-leaf-SMOS) and holds; then the plant grows back out of the word and swims on
    // through the manifesto's statements, and fades as its light becomes the orb.
    const [tx, ty, tr] = track(tall ? PLANT_TALL : PLANT_WIDE, s);
    const sl = this.slot;
    const k = sl.h > 0 ? sm(0.1, 0.4, s) * (1 - sm(0.66, 0.92, s)) : 0;
    const inWord = sm(0.36, 0.43, s) * (1 - sm(0.64, 0.7, s));
    const jf = (1 - inWord) * (1 - sm(1.86, 2.1, s));
    const free = 1 - k;
    const j = this.at(tx + (Math.sin(t * 0.21) * 0.03 + this.pointer.x * 0.05) * free, ty + Math.sin(t * 0.33) * 0.025 * free, 0);
    const pulse = Math.pow(0.5 + 0.5 * Math.sin(t * 1.55), 2.2);
    j.p.y += pulse * 0.08 * free;
    // the leaf's origin is its hub. Swimming free, it is lifted so the whole leaf is centred on its path.
    // In the word it matches the logo mark exactly: the mark's box is 1.84 leaflet-lengths wide and its hub
    // sits 0.31 of a leaflet below the box's centre.
    const unit = (sl.h * 2 * this.H) / 1.84;
    const fit = unit / LEAF_TOP;
    const swimSize = (tall ? 0.72 : 1.15) * tr;
    const lift = 0.3 * LEAF_TOP * swimSize;
    const jx = lerp(tx, sl.x, k);
    const jy = lerp(ty, sl.y, k);
    const pos = new THREE.Vector3(lerp(j.p.x, sl.x * this.W, k), lerp(j.p.y - lift, sl.y * this.H - 0.31 * unit, k), 0);
    // it leans into its swim: the faster it crosses the screen, the more it tilts
    this.swim = lerp(this.swim, (pos.x - this.jelly.group.position.x) * 4, 0.08);
    this.jelly.group.position.copy(pos);
    this.jelly.group.rotation.z = (Math.sin(t * 0.27) * 0.12 - this.pointer.x * 0.12) * free - clamp(this.swim, -0.35, 0.35);
    // it turns slowly in 3D, never far enough to go edge-on, and faces front as it settles into the word
    this.jelly.group.rotation.y = Math.sin(t * 0.22) * 0.4 * free;
    this.jelly.group.rotation.x = -0.25 * free;
    this.jelly.group.scale.setScalar(Math.max(0.0001, lerp(swimSize, fit, k)));
    this.jelly.update(t, jf);

    // ---- the gold light ----
    const [ox, oy, or] = track(tall ? ORB_TALL : ORB_WIDE, s);
    const o = this.at(ox, oy, or);
    this.orb.position.copy(o.p);
    this.orb.scale.setScalar(Math.max(0.0001, o.r * (1 + Math.sin(t * 1.1) * 0.025)));
    this.orb.visible = o.r > 0.002;
    this.orb.material.uniforms.uTime.value = t;
    this.orb.material.uniforms.uMorph.value = lerp(0.16, 0.3, sm(4.0, 4.3, s) * (1 - sm(4.9, 5.3, s)));
    this.orb.material.uniforms.uDark.value = sm(4.0, 4.3, s) * (1 - sm(4.9, 5.2, s)) + sm(6.0, 6.4, s);
    this.orbGlow.position.copy(o.p).setZ(-0.5);
    this.orbGlow.scale.setScalar(o.r * 4.4);
    this.orbGlow.material.opacity = 0.42 * clamp(o.r * 4);

    // ---- 1. the starlit valley rises into view and blooms, then sinks away ----
    const vIn = sm(0.55, 1.15, s);
    const vOut = sm(1.72, 2.08, s);
    this.valley.position.set(0, lerp(-7.5, tall ? -2.2 : -2.6, vIn) - vOut * 5, 0);
    this.valley.rotation.x = 0.18;
    this.valleyMat.uniforms.uTime.value = t;
    this.valleyMat.uniforms.uGrow.value = sm(0.85, 1.9, s);
    this.valleyMat.uniforms.uFade.value = vIn * (1 - vOut);
    this.valley.visible = vIn * (1 - vOut) > 0.002;

    // ---- 2. the range: one pouch at a time, its botanicals falling in from the light ----
    const show = sm(1.95, 2.25, s) * (1 - sm(2.9, 3.2, s));
    const f2 = clamp(s - 2);
    const focus = clamp(f2 * 3 - 0.5, 0, 2);
    const active = Math.round(focus);
    const base = this.at(tall ? 0 : 0.44, tall ? 0.22 : -0.14, tall ? 0.36 : 0.36, 0);
    this.pouches.forEach((m, i) => {
      // the one in focus at the front; the next ones wait to the right (below on a phone), the ones you've
      // seen rise and fade, so nothing drifts behind the text
      const d = i - focus;
      const p = base.p.clone();
      if (d > 0) {
        if (tall) p.y -= d * base.r * 1.2;
        else p.x += d * base.r * 1.6;
      } else p.y -= d * base.r * 2.4;
      p.z -= Math.abs(d) * 1.4;
      m.position.copy(p);
      m.position.y += Math.sin(t * 0.8 + i) * 0.05;
      const sc = base.r * 1.25 * (1 - Math.min(1, Math.abs(d)) * 0.35) * show;
      m.scale.setScalar(Math.max(0.0001, sc));
      m.rotation.set(0.04, Math.sin(t * 0.4 + i) * 0.18 - d * 0.5, Math.sin(t * 0.3 + i) * 0.03);
      m.material.uniforms.uOpacity.value = show * (d < 0 ? 1 - Math.min(1, -d * 1.3) : 1 - Math.min(1, d) * 0.6);
      m.visible = sc > 0.002;
    });
    const fp = this.fall.uniforms;
    fp.uTime.value = t;
    (fp.uFrom.value as THREE.Vector3).copy(o.p);
    (fp.uTo.value as THREE.Vector3).copy(base.p).add(new THREE.Vector3(0, base.r * 1.25 * 0.6, 0.3));
    fp.uSpread.value = base.r * 0.35;
    const acts = products[active].actives;
    (fp.uC1.value as THREE.Color).set(acts[0].hue);
    (fp.uC2.value as THREE.Color).set(acts[1].hue);
    fp.uOn.value = show * (1 - Math.min(1, Math.abs(focus - active) * 3));
    this.fallPts.visible = show > 0.01;

    // ---- 3. science: the lab rings scan the light ----
    const ring = sm(3.0, 3.35, s) * (1 - sm(3.85, 4.1, s));
    this.rings.forEach((r, i) => {
      r.position.copy(o.p);
      r.scale.setScalar(Math.max(0.0001, o.r * (1.5 + i * 0.24) * (0.8 + 0.2 * ring)));
      r.rotation.set(1.2 + i * 0.4 + t * (0.2 + i * 0.07), t * (0.3 - i * 0.12), i * 0.9);
      r.material.opacity = ring * (0.8 - i * 0.15);
      r.visible = ring > 0.002;
    });

    // ---- 5. how to take it: one gummy, and the light keeps time (0, 45, 90, 120 min) ----
    const dose = sm(5.0, 5.3, s) * (1 - sm(5.85, 6.15, s));
    const f5 = clamp((s - 5) * 1.1);
    const fill = f5 < 0.34 ? 0 : clamp((f5 - 0.34) / 0.6);
    const clockR = o.r * 1.75;
    this.clockLine.position.copy(o.p);
    this.clockLine.scale.setScalar(Math.max(0.0001, clockR));
    this.clockLine.geometry.setDrawRange(0, Math.max(2, Math.round(201 * fill)));
    this.clockLine.material.opacity = dose;
    this.clockLine.visible = dose > 0.002;
    [0, 45, 90, 120].forEach((min, i) => {
      const a = Math.PI / 2 - (min / 120) * Math.PI * 2 + (i === 3 ? 0.04 : 0);
      const d = this.clockTicks[i];
      d.position.set(o.p.x + Math.cos(a) * clockR, o.p.y + Math.sin(a) * clockR, o.p.z);
      d.scale.setScalar(Math.max(0.0001, o.r * 0.07 * dose * (fill * 120 >= min - 0.5 ? 1.4 : 0.8)));
      d.material.opacity = dose;
      d.visible = dose > 0.002;
    });
    const gIn = sm(5.0, 5.25, s) * (1 - sm(5.85, 6.1, s));
    this.gummy.position.copy(o.p).setZ(o.p.z + o.r * 1.3);
    this.gummy.scale.setScalar(Math.max(0.0001, o.r * 0.55 * gIn));
    this.gummy.rotation.set(0.5 + Math.sin(t * 0.4) * 0.3, t * 0.5, 0.3);
    this.gummy.visible = gIn > 0.002;

    // ---- background (CSS behind the canvas) and stars ----
    const glowAt = s < 1.9 ? [jx, jy] : [ox, oy];
    this.glow.lerp(new THREE.Vector2(glowAt[0], glowAt[1]), 0.08);
    const nebula = 0.6 + 0.4 * sm(0.7, 1.3, s) - 0.2 * sm(3.9, 4.3, s) + 0.2 * sm(6.0, 6.4, s);
    const tint = show > 0.05 ? new THREE.Color(products[active].color) : new THREE.Color(0, 0, 0);
    if (this.bgEl) {
      const st = this.bgEl.style;
      st.setProperty("--gx", `${((this.glow.x + 1) * 50).toFixed(2)}%`);
      st.setProperty("--gy", `${((1 - this.glow.y) * 50).toFixed(2)}%`);
      st.setProperty("--gv", nebula.toFixed(3));
      st.setProperty("--gl", (0.4 + 0.6 * clamp(o.r * 3)).toFixed(3));
      st.setProperty("--ga", show.toFixed(3));
      st.setProperty("--tint", `${Math.round(tint.r * 255)} ${Math.round(tint.g * 255)} ${Math.round(tint.b * 255)}`);
    }
    this.stars.uniforms.uTime.value = t;
    this.stars.uniforms.uS.value = s;

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.disposers.forEach((d) => d());
    this.scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose?.();
    });
    this.renderer.dispose();
  }
}
