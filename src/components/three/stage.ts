import * as THREE from "three";
import { createLeaf, LEAF_TOP, type Creature } from "./leaf";
import { createBackdropPlanet, type Backdrop } from "../space/backdropPlanet";
import { createMeadow, type Meadow } from "./meadow";
import { COLA, LEAF_GREENS, PLANT_FS, PUSH, STEM, blend, createHalo, createSeeds } from "./botanicals";
import { pouchLabel } from "./pouchLabel";
import { products } from "@/lib/data";
import { precompile } from "./precompile";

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

// the gold light only rises at the close, out of the footer's meadow, and rests behind the wordmark
const ORB_WIDE: Key[] = [
  [6.55, 0.0, -1.4, 0.0],
  [6.95, 0.0, -0.55, 0.55],
];
const ORB_TALL: Key[] = [
  [6.55, 0.0, -1.4, 0.0],
  [6.95, 0.0, -0.6, 0.7],
];

// the plant's path: [s, x, y, size]. The hero, then one place per manifesto statement (the page alternates
// the statements left and right, so the plant swims to the other side), then it gives its light to the orb.
// The manifesto has eight screens (2 Dec 2026): three statements (words left, right, left), the last line
// (centred), then the four microdosing screens (words right, left, right, left). Each screen holds the leaf on the
// other side; on tall screens it swims above the words. MANI_HOLDS matches the copy's timing in Chapters.tsx.
const MANI_HOLDS = 8;
const holdS = (j: number, q: number) => 1 + (j + q) / (MANI_HOLDS * 1.02);
// where the words sit on each screen: -1 left, 1 right, 0 centred
const MANI_WORDS = [-1, 1, -1, 0, 1, -1, 1, -1];
const maniKeys = (tall: boolean): Key[] =>
  MANI_WORDS.flatMap((w, j) => {
    const at: [number, number, number] = tall
      ? w === 0 || j > 3
        ? [0, j > 3 ? 0.74 : 0.66, j > 3 ? 0.24 : 0.38]
        : [0, j % 2 ? -0.58 : 0.64, 0.48]
      : w === 0
        ? [0, 0.5, 0.36]
        : [-w * 0.5, -0.04, 0.74];
    return [
      [holdS(j, 0.22), ...at] as Key,
      [holdS(j, 0.74), ...at] as Key,
    ];
  });
const PLANT_WIDE: Key[] = [
  [0.1, 0.05, 0.02, 1],
  [0.72, 0.07, 0.0, 0.74],
  [0.97, 0.07, 0.0, 0.74],
  ...maniKeys(false),
  [2.12, 0.5, -0.04, 0.74],
];
// on tall screens the statements are centred: the leaf swims above them, clear of their label, or below them
const PLANT_TALL: Key[] = [
  [0.1, 0.0, 0.06, 1],
  [0.72, 0.0, 0.04, 0.62],
  [0.97, 0.0, 0.04, 0.62],
  ...maniKeys(true),
  [2.12, 0.0, 0.74, 0.24],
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

// the story's valley (the user's Fernhollow recording, in our own code): a deep valley seen like a tunnel, the
// far end lost in the dark, now grown over with cannabis sativa plants at night (the client found the flowers
// drifted from the brand, 29 Nov 2026). Each plant is the range's: a stem of dots, fan leaves of 7 or 9 serrated
// leaflets on short stalks, a cola at the tip, darkened for the night, with a soft green and ember glow under
// some, fireflies drifting over them and a carpet of fallen leaves on the ground. You glide forward through it
// (faster as you scroll); the cursor pushes the plants aside a little and lights them. The glass leaf swims over it.
const VALLEY_VS = /* glsl */ `
${PUSH}
uniform float uTime;
uniform float uFly;
uniform float uPx;
uniform float uFade;
attribute vec4 aLook;   // kind (1 firefly, 2 glow, 3 a glowing leaf's halo, 5 glowing leaf, 6 leaf, 7 cola, 8 stem), size, seed, the plant's height
attribute vec2 aOn;     // how far up its plant (0 root, 1 tip), and how far out to the side (world units)
attribute vec3 aColor;
varying vec3 vColor;
varying float vKind;
varying float vSpin;
varying float vSquash;
varying float vN;
varying float vDroop;
varying float vSeed;
varying float vA;
varying float vGlow;
void main(){
  float kind = aLook.x;
  float size = aLook.y;
  float sd = aLook.z;
  float tall = aLook.w;
  vec3 root = position;
  // the field repeats every 40 units, so the flight never ends
  root.z = mod(root.z + uFly + 36.0, 40.0) - 36.0;
  float at = aOn.x;
  float off = aOn.y;
  float side = sign(off);
  float hs = fract(sin(sd * 91.7 + at * 37.1 + off * 13.3) * 43758.5);
  vSeed = hs;
  vSpin = (hs - 0.5) * 6.283;
  vSquash = 1.0;
  vN = 7.0;
  vDroop = 0.0;
  float fade = 1.0;
  // the glowing leaves breathe slowly, each out of step with the others
  float pulse = 0.55 + 0.45 * sin(uTime * 1.1 + sd * 23.0 + at * 5.0);
  // gusts of wind (V3 of the Pinterest references): bands roll across the valley, bending the plants over and
  // catching the moonlight as they pass, so the field moves like grass in the wind rather than standing still
  float g1 = pow(0.5 + 0.5 * sin(root.x * 0.32 + root.z * 0.55 - uTime * 1.7), 6.0);
  float g2 = 0.6 * pow(0.5 + 0.5 * sin(root.x * 0.15 - root.z * 0.3 - uTime * 1.1 + 2.0), 4.0);
  float gust = max(g1, g2);
  vec3 p;
  if (kind < 1.5) {
    // a firefly, drifting over the plants and blinking
    p = root + vec3(sin(uTime * 0.5 + sd * 30.0) * 0.4 + gust * 0.3, tall + sin(uTime * 0.7 + sd * 11.0) * 0.3, cos(uTime * 0.4 + sd * 17.0) * 0.4);
    fade = pow(0.5 + 0.5 * sin(uTime * (1.2 + sd * 2.0) + sd * 40.0), 3.0);
  } else if (kind < 2.5) {
    // a soft light under the leaves
    p = root + vec3(0.0, tall * 0.3, 0.0);
    fade = 0.18;
  } else {
    float sway = (sin(uTime * 0.9 + sd * 20.0) * 0.05 + gust * 0.3) * tall * at * at;
    // bent over, the plant is a little lower at the top
    p = root + vec3(sway + off, tall * at * (1.0 - 0.06 * gust * at) + abs(off) * 0.2, 0.0);
    if (kind > 4.5 && kind < 6.5) {
      vSquash = 0.62 + 0.38 * fract(hs * 7.1);
      vN = fract(hs * 3.7) < 0.5 ? 7.0 : 9.0;
      if (tall > 0.0) {
        vSpin = side * (1.15 - 0.75 * at) + (hs - 0.5) * 0.3 + sin(uTime * 0.8 + sd * 7.0 + at * 4.0) * 0.05 + gust * 0.35;
        vDroop = 0.32 - 0.22 * at;
        // the leaf grows from the low point of its sprite: lift the sprite along its lean so that point meets the stalk
        p.xy += vec2(sin(vSpin), cos(vSpin)) * 0.17 * vSquash * size;
      } else {
        vDroop = 0.1;
        // the fallen leaves flutter as a gust goes over them
        vSpin += gust * 0.6 * (hs - 0.3);
      }
    } else if (kind > 6.5 && kind < 7.5) {
      vSpin = (hs - 0.5) * 0.2 + sin(uTime * 0.9 + sd * 20.0) * 0.05;
      p.y += 0.28 * size;
    } else vSpin = 0.0;
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float depth = -mv.z;
  gl_Position = push(projectionMatrix * mv, 0.6);
  gl_PointSize = size * uPx / depth;
  float near = smoothstep(1.6, 3.4, depth);
  float far = 1.0 - smoothstep(16.0, 33.0, depth);
  vColor = aColor;
  // the passing gust catches the light on the leaves, stems and colas
  if (kind > 5.5) vColor *= 1.0 + 0.45 * gust;
  // a glowing leaf: the logo green, lit from within; its halo: a soft disc of the same light behind it
  if (kind > 4.5 && kind < 5.5) vColor = aColor * (0.85 + 0.55 * pulse);
  if (kind > 2.5 && kind < 3.5) { fade = 0.3 * pulse; p.y += 0.15 * size; }
  vKind = kind < 3.5 ? 2.0 : kind < 5.5 ? 6.0 : kind;
  vA = near * far * uFade * fade;
  vGlow = pushGlow;
}`;

const POUCH_VS = /* glsl */ `
attribute float aFront;
varying vec3 vN;
varying vec3 vV;
varying vec2 vUv;
varying float vFront;
void main(){
  vUv = uv;
  vFront = aFront;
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
varying float vFront;
void main(){
  vec3 n = normalize(vN);
  vec3 alb = vFront > 0.5 ? texture2D(uMap, vUv).rgb : uC * 0.85;
  vec3 L = normalize(vec3(-0.4, 0.6, 0.7));
  float diff = max(dot(n, L), 0.0);
  float f = pow(1.0 - max(dot(n, vV), 0.0), 3.0);
  vec3 col = alb * (0.35 + 0.75 * diff) + vec3(1.0, 0.9, 0.75) * pow(max(dot(n, normalize(L + vV)), 0.0), 50.0) * 0.35 + vec3(0.6, 0.7, 1.0) * f * 0.35;
  gl_FragColor = vec4(col, uOpacity);
}`;

/**
 * A stand-up pouch: soft and puffed in the middle, pinched to a flat edge at the sides, a flat crimped heat
 * seal across the top and a slightly fuller base it stands on. aFront marks the printed front.
 */
function pouchGeometry() {
  const g = new THREE.BoxGeometry(1, 1.37, 0.26, 24, 34, 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const n = g.attributes.normal as THREE.BufferAttribute;
  const front = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    front[i] = n.getZ(i) > 0.5 ? 1 : 0;
    const x = p.getX(i);
    const y = p.getY(i);
    const u = x / 0.5;
    const v = y / 0.685;
    const puff = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 4)));
    const seal = THREE.MathUtils.smoothstep(v, 0.66, 0.84);
    const base = 1 + 0.12 * THREE.MathUtils.smoothstep(-v, 0.75, 1);
    const thick = Math.max(0.05, puff * (1 - 0.92 * seal) * base);
    p.setZ(i, p.getZ(i) * thick);
    // the sides draw in a touch at the waist, as a filled pouch does
    p.setX(i, x * (1 - 0.025 * Math.sin(Math.PI * (v * 0.5 + 0.5)) * (1 - seal)));
  }
  g.setAttribute("aFront", new THREE.BufferAttribute(front, 1));
  g.computeVertexNormals();
  return g;
}

// the range's planet (Agrumea Farm's turning shape, the user's pick, 30 Nov 2026): a dark disc rising behind the
// pouches, lit along its rim in the product's colour, with a faint glow past its edge
const PLANET_VS = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const PLANET_FS = /* glsl */ `
uniform vec3 uGlow;
uniform float uOpacity;
varying vec2 vUv;
void main(){
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  // the disc fills 0.8 of the plane; the rest is its glow
  float R = 0.8;
  float inside = 1.0 - smoothstep(R - 0.004, R, r);
  // lit from above: lighter towards the top of the disc, deep violet below
  vec3 body = mix(vec3(0.03), vec3(0.13), smoothstep(-0.2, 0.85, p.y));
  float rim = smoothstep(R - 0.06, R, r) * inside * smoothstep(-0.3, 0.7, p.y);
  vec3 col = body + uGlow * rim * 0.9;
  float halo = (1.0 - inside) * pow(clamp(1.0 - (r - R) / (1.0 - R), 0.0, 1.0), 2.5) * smoothstep(-0.2, 0.6, p.y);
  gl_FragColor = vec4(col + uGlow * halo * 0.6, (inside + halo * 0.5) * uOpacity);
}`;

/** words set round a circle (0.86 of the texture's width), for the band of text that turns with the planet */
function ringTextTexture(words: string) {
  const S = 2048;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  g.translate(S / 2, S / 2);
  g.font = "600 46px Montserrat, ui-sans-serif, system-ui, sans-serif";
  g.fillStyle = "rgba(181,214,120,0.82)";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const r = S * 0.43;
  // repeat the line until it fills the circle, letter by letter along the arc
  const unit = ` ${words.toUpperCase()} ·`;
  const per = Math.max(1, Math.floor((Math.PI * 2 * r) / g.measureText(unit).width));
  const text = unit.repeat(per);
  // (spread from the letters' own widths, as they are drawn one by one, so the line closes exactly on itself)
  let sum = 0;
  for (const ch of text) sum += g.measureText(ch).width;
  const spread = (Math.PI * 2 * r) / sum;
  let a = 0;
  for (const ch of text) {
    const w = g.measureText(ch).width * spread;
    g.save();
    g.rotate(a + w / r / 2);
    g.translate(0, -r);
    g.fillText(ch, 0, 0);
    g.restore();
    a += w / r;
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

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

export class StageScene {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  s = 0;
  bgEl: HTMLElement | null = null;
  /** where the hero headline's O sits (x, y in -1..1, h as a share of the screen height) */
  slot = { x: 0, y: 0, h: 0 };
  /** where the second O sits: the leaf grows out of it when the page opens */
  from = { x: 0, y: 0, h: 0 };
  /** the contact page's figure: where it holds the leaf (x, y in -1..1, h the leaf's height as a share of the
   * screen's), and k, how far that page has come up the screen (0..1) */
  hold = { x: 0, y: 0, h: 0, k: 0, fade: false };
  /** the intro has opened (the leaf starts growing then) */
  intro = false;
  /** the footer is on the page (its meadow and gold light only grow when it is) */
  footer = true;
  /** the last chapter on the page: when it is the range, the pouch stays rather than fading at its end */
  lastStage = 6;
  private introAt = -1;
  /** the footer meadow's flower heads scatter while this is on */
  disperse = false;
  private disp = 0;
  private meadow: Meadow;
  onFirstFrame?: () => void;
  private small: boolean;
  private reduced: boolean;
  private timer = new THREE.Timer();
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
  private valleyMat!: THREE.ShaderMaterial;
  // the manifesto's space background since 2 Dec 2026: a swept band of stars in place of the green valley
  private band!: Backdrop;
  private nebula: THREE.Sprite[] = [];
  private pouches: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private planet!: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private ringText!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private plinth!: THREE.Group;
  private halo: ReturnType<typeof createHalo>;
  private pool: THREE.Sprite;
  private backlight: THREE.Sprite;
  private lightbox: THREE.Sprite;
  private specimen: Creature;
  private seeds: ReturnType<typeof createSeeds>;

  constructor(canvas: HTMLCanvasElement, { small, reduced }: { small: boolean; reduced: boolean }) {
    this.small = small;
    this.reduced = reduced;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 1.75));
    // (shader compile errors are only looked for while developing: the check makes the page wait for each compile)
    this.renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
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

    // the valley: a U-shaped valley whose walls rise steeply, grown over with sativa plants, a carpet of fallen
    // leaves between them and fireflies above; the plants are sorted far to near, so nearer ones overlap
    {
      const PN = small ? 280 : 640;
      const CARPET = small ? 3000 : 7000;
      const FLIES = small ? 70 : 150;
      const pos: number[] = [];
      const look: number[] = [];
      const on: number[] = [];
      const col: number[] = [];
      const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
      const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
      const dusk = new THREE.Color(0.05, 0.08, 0.2);
      const LOGO_GREEN = new THREE.Color("#9fc657");
      const night = (hex: string, k = 1) => new THREE.Color(hex).multiplyScalar(0.85 * k).lerp(dusk, 0.12);
      const put = (q: number[], kind: number, size: number, seed: number, tall: number, at: number, off: number, c: THREE.Color) => {
        pos.push(q[0], q[1], q[2]);
        look.push(kind, size, seed, tall);
        on.push(at, off);
        col.push(c.r, c.g, c.b);
      };
      // a spot on the valley's floor or walls, clear of the path down the middle
      const place = (clear = 0.9) => {
        const z = -Math.random() * 40 + 4;
        const path = Math.sin(z * 0.15) * 1.6;
        const off = clear + Math.pow(Math.random(), 0.8) * (9 - clear);
        const x = path + (Math.random() < 0.5 ? -1 : 1) * off;
        return [x, 0.18 * off * off + Math.sin(x * 0.7 + z * 0.4) * 0.12, z];
      };
      for (let i = 0; i < CARPET; i++) put(place(0.3), 6, rand(0.09, 0.16), Math.random(), 0, 0, 0, night(pick(LEAF_GREENS), 0.65));
      const roots = Array.from({ length: PN }, () => place()).sort((p, q) => p[2] - q[2]);
      const nodes: [number, number, number][] = [
        [0.2, 0, 0.2],
        [0.36, 0, 0.22],
        [0.52, 1, 0.21],
        [0.66, -1, 0.18],
        [0.78, 1, 0.15],
        [0.88, -1, 0.12],
        [0.95, 0, 0.075],
      ];
      for (const q of roots) {
        const R = rand(1.3, 2.0);
        const tall = R * rand(0.45, 0.75);
        const sd = Math.random();
        if (Math.random() < 0.3) put(q, 2, R * 0.85, sd, tall, 0, 0, Math.random() < 0.5 ? new THREE.Color(1.0, 0.55, 0.25) : new THREE.Color(0.62, 0.8, 0.36));
        // the stem: enough dots, a little fat, that they read as one stalk even on the nearest plants
        const SN = small ? 26 : 34;
        for (let k = 0; k <= SN; k++) put(q, 8, (0.034 - 0.018 * (k / SN)) * 2.3 * R, sd, tall, k / SN, 0, night(STEM, 0.85 + 0.2 * (k / SN)));
        const flip = Math.random() < 0.5 ? -1 : 1;
        // about one plant in eight has one or two upper leaves that glow (F1, F2)
        const glowing = Math.random() < 0.125 ? new Set([2 + Math.floor(Math.random() * 4), ...(Math.random() < 0.5 ? [2 + Math.floor(Math.random() * 4)] : [])]) : null;
        for (const [ni, [at, one, sz0]] of nodes.entries()) {
          for (const sg of one === 0 ? [-1, 1] : [one * flip]) {
            const sz = sz0 * R * rand(0.9, 1.1);
            const reach = sz * 0.45;
            put(q, 8, 0.012 * 1.8 * R, sd, tall, at, sg * reach * 0.35, night(STEM));
            put(q, 8, 0.012 * 1.8 * R, sd, tall, at, sg * reach * 0.7, night(STEM));
            if (glowing?.has(ni)) {
              put(q, 3, sz * 4.2, sd, tall, at, sg * reach, LOGO_GREEN);
              put(q, 5, sz * 1.8, sd, tall, at, sg * reach, LOGO_GREEN);
              continue;
            }
            const g = night(pick(LEAF_GREENS));
            if (at < 0.3) g.lerp(night("#8f9a3c"), 0.25);
            put(q, 6, sz * 1.8, sd, tall, at, sg * reach, g);
          }
        }
        put(q, 7, rand(0.07, 0.085) * 1.8 * R, sd, tall, 1, 0, night(pick(COLA), 1.2));
      }
      for (let i = 0; i < FLIES; i++) put(place(0.3), 1, rand(0.12, 0.2), Math.random(), rand(0.6, 2.4), 0, 0, Math.random() < 0.55 ? new THREE.Color(1.0, 0.72, 0.42) : new THREE.Color(0.85, 1.0, 0.62));
      const vg = new THREE.BufferGeometry();
      vg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      vg.setAttribute("aLook", new THREE.Float32BufferAttribute(look, 4));
      vg.setAttribute("aOn", new THREE.Float32BufferAttribute(on, 2));
      vg.setAttribute("aColor", new THREE.Float32BufferAttribute(col, 3));
      this.valleyMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uFly: { value: 0 },
          uPx: { value: 900 },
          uFade: { value: 0 },
          uMouse: { value: new THREE.Vector2(9, 9) },
          uAspect: { value: 1 },
        },
        vertexShader: VALLEY_VS,
        fragmentShader: PLANT_FS,
        ...blend,
      });
      const vpts = new THREE.Points(vg, this.valleyMat);
      vpts.frustumCulled = false;
      this.valley.add(vpts);
      // a nebula where the valley meets the sky
      const nebTex = glowTexture();
      for (const [x, y, z, w, h, c] of [
        [-2, 3.2, -27, 44, 15, 0x5a5a5a],
        [6, 5, -29, 26, 10, 0x3a3a3a],
        [-6, 2.2, -25, 18, 7, 0x9fc657],
      ] as [number, number, number, number, number, number][]) {
        const neb = new THREE.Sprite(new THREE.SpriteMaterial({ map: nebTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: c === 0x9fc657 ? 0.12 : 0.32 }));
        neb.scale.set(w, h, 1);
        neb.position.set(x, y, z);
        neb.renderOrder = -2;
        neb.userData.opacity = neb.material.opacity;
        this.nebula.push(neb);
        this.valley.add(neb);
      }
    }
    this.scene.add(this.valley);
    // a realistic planet behind the manifesto, in place of the swept ring of stars (the user's request, 2 Dec 2026)
    this.band = createBackdropPlanet(small);
    this.scene.add(this.band.object);

    // the hero's creature: one big glass fan leaf (the logo's mark) that moves like the Noomo jellyfish
    // (the glass fan leaf, built on the logo's own seven leaflets: back by the user's request, 2 Dec 2026, after a
    // short spell with the previous site's sativa leaf)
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

    // each product's botanicals circle its pouch (Emberleaf)
    this.halo = createHalo(products, small);
    this.scene.add(this.halo.object);
    // a soft shadow the bed sits in, and a faint backlight in the product's colour
    this.pool = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x000000, depthWrite: false, transparent: true }));
    this.scene.add(this.pool);
    this.backlight = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.backlight.renderOrder = -1;
    this.scene.add(this.backlight);
    // and a lightbox glow behind the science specimen
    this.lightbox = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xf3d9a8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.lightbox.renderOrder = -1;
    this.scene.add(this.lightbox);

    // the range's planet, the band of words that turns with it, and the lit plinth under the pouch in front
    this.planet = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        uniforms: { uGlow: { value: new THREE.Color(products[0].glow) }, uOpacity: { value: 0 } },
        vertexShader: PLANET_VS,
        fragmentShader: PLANET_FS,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      }),
    );
    this.planet.renderOrder = -1;
    this.scene.add(this.planet);
    const words = ringTextTexture("Cosmos · Leaf only · Lab-tested · Made for adults");
    this.ringText = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: words, transparent: true, depthWrite: false, depthTest: false, opacity: 0 }));
    this.ringText.renderOrder = -1;
    this.scene.add(this.ringText);
    this.disposers.push(() => words.dispose());
    // the plinth (Ciao Energy's lit disc, the same pick): a dark disc seen from just above, with a lit rim
    this.plinth = new THREE.Group();
    const plinthGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    plinthGlow.scale.set(3.2, 3.2, 1);
    plinthGlow.position.set(0, 0, -0.01);
    const plinthTop = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ color: 0x07071a, transparent: true, depthWrite: false }));
    const plinthRim = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.0, 96), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.plinth.add(plinthGlow, plinthTop, plinthRim);
    this.scene.add(this.plinth);

    // the three pouches, each with its celestial character
    const pGeo = pouchGeometry();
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

    // science: the same glass fan leaf as the hero, held up as a specimen and scanned
    this.specimen = createLeaf(small);
    this.scene.add(this.specimen.group);

    // numbers: dandelion seeds and motes drifting behind the figures
    this.seeds = createSeeds(small);
    this.scene.add(this.seeds.object);

    // the footer's night meadow
    this.meadow = createMeadow(small);
    this.scene.add(this.meadow.group);

    this.disposers.push(() => {
      this.jelly.dispose();
      this.specimen.dispose();
      glowTex.dispose();
      pGeo.dispose();
    });

    this.resize();
    // every part's shaders are prepared now, a part at a time in idle moments, while the intro plays: otherwise each part's are
    // compiled the first time it shows, and the page froze for up to two seconds there (perf audit, 3 Dec 2026)
    void precompile(this.renderer, this.scene, this.camera, () => !this.gone);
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
    const px = h * this.renderer.getPixelRatio() * 1.1;
    this.meadow.setPx(px);
    this.halo.setPx(px);
    this.band.setPx(px);
    this.seeds.setPx(px);
    if (this.reduced) this.render(4);
  }

  redraw() {
    if (this.reduced) this.render(4);
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    if (document.hidden) return;
    this.timer.update();
    this.render(this.timer.getElapsed());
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
    // the leaf going to the contact page's figure (0 still in the manifesto, 1 held)
    const hd = this.hold;
    const hk = hd.h > 0 ? sm(0.08, 0.9, hd.k) : 0;
    this.pointer.lerp(this.target, 0.04);
    // (the camera stops drifting with the pointer there, so the leaf stays on the figure's chest)
    this.camera.position.x = this.pointer.x * 0.25 * (1 - hk);
    this.camera.position.y = this.pointer.y * 0.15 * (1 - hk);
    this.camera.lookAt(0, 0, 0);

    // ---- 0. the glass fan leaf; its glow hands its light to the gold orb ----
    // As the hero scrolls, it glides into the headline's O and shrinks to the letter's size; the page swaps
    // in the logo's leaf there (C-leaf-SMOS) and holds; then the plant grows back out of the word and swims on
    // through the manifesto's statements, and fades as its light becomes the orb.
    // the hero's place is the second O: the leaf grows out of it as the page opens, swims there, and glides
    // from there into the first O as you scroll
    const keys = tall ? PLANT_TALL : PLANT_WIDE;
    const f2 = this.from;
    const path: Key[] = f2.h > 0 ? [[keys[0][0], f2.x, f2.y, keys[0][3]], ...keys.slice(1)] : keys;
    // (when the page ends at the manifesto, the leaf rests where it stands over the last line)
    const [tx, ty, tr] = track(path, s);
    if (this.intro && this.introAt < 0) this.introAt = t;
    const grow = this.reduced ? 1 : this.introAt < 0 ? 0 : sm(0.05, 2.0, t - this.introAt);
    // it first shows as a grainy, dotted leaf that fills in as it grows (the client's reel)
    const grain = this.reduced ? 0 : this.introAt < 0 ? 1 : 1 - sm(1.4, 2.6, t - this.introAt);
    const sl = this.slot;
    // it stays in the first O (hidden, the page's logo leaf showing) until the ink that swallows the word clears
    const k = sl.h > 0 ? sm(0.1, 0.4, s) * (1 - sm(0.715, 0.725, s)) : 0;
    // it shows again over the ink as the ink covers the word, so the darkest moment of the wipe is the leaf alone
    // on the dark (the ink is drawn below the scene), never an empty screen
    const inWord = sm(0.36, 0.43, s) * (1 - sm(0.64, 0.69, s));
    // (when the manifesto ends the page, the leaf stays for its last line)
    // (and when the mark it flies to takes it in, it fades as it lands: the range's island)
    const jf = (1 - inWord) * (this.lastStage > 1 ? 1 - sm(1.86, 2.1, s) : 1) * (hd.fade ? 1 - sm(0.6, 0.98, hd.k) : 1);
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
    // in the second O's place it is sized to fit that letter (a little wider than the logo's leaf), and takes
    // its full swimming size again once it has left the word
    const oFit = f2.h > 0 ? ((f2.h * 2 * this.H) / 1.84 / LEAF_TOP) * 1.15 : swimSize;
    const fitted = lerp(swimSize, Math.min(swimSize, oFit), 1 - sm(0.1, 0.4, s));
    // as the ink clears it stands big: about two thirds of the screen's height (of its width on tall screens),
    // then shrinks back to its swimming size as it heads for the first statement
    const big = sm(0.72, 0.86, s) * (1 - sm(0.97, 1.03, s));
    const freeSize = lerp(fitted, tall ? this.W * 0.6 : this.H * 0.7, big);
    const lift = 0.3 * LEAF_TOP * freeSize * grow;
    const jx = lerp(tx, sl.x, k);
    const jy = lerp(ty, sl.y, k);
    const pos = new THREE.Vector3(lerp(j.p.x, sl.x * this.W, k), lerp(j.p.y - lift, sl.y * this.H - 0.31 * unit, k), 0);
    // ---- 3. contact: the figure on the white page takes the leaf and holds it against its chest ----
    // Its size there: the leaf runs from its stalk's end (0.42 of a leaflet below the hub) to its top leaflet, so
    // that span is the mark's height; it is centred on the mark. While the figure is still below the screen (phones,
    // where the video comes after the words) the leaf drops out of sight just under the bottom edge and waits there.
    const holdSize = (hd.h * 2 * this.H) / (1.42 * LEAF_TOP);
    const hx = hd.x * this.W;
    const hy = Math.max(hd.y, -1.35) * this.H - 0.29 * LEAF_TOP * holdSize + Math.sin(t * 1.2) * 0.015;
    pos.set(lerp(pos.x, hx, hk), lerp(pos.y, hy, hk), 0);
    // it leans into its swim: the faster it crosses the screen, the more it tilts
    this.swim = lerp(this.swim, (pos.x - this.jelly.group.position.x) * 4, 0.08);
    this.jelly.group.position.copy(pos);
    // as it grows out of the O it unfolds with a turn
    this.jelly.group.rotation.z = lerp((Math.sin(t * 0.27) * 0.12 - this.pointer.x * 0.12) * free - clamp(this.swim, -0.35, 0.35) - (1 - grow) * 1.4, 0.12 + Math.sin(t * 0.5) * 0.04, hk);
    // it turns slowly in 3D, never far enough to go edge-on, and faces front as it settles into the word
    // and, standing big after the ink clears, it turns from the front towards its side as you scroll
    const turn = sm(0.76, 1.0, s) * (1 - sm(1.02, 1.15, s)) * 0.45;
    this.jelly.group.rotation.y = lerp(clamp(Math.sin(t * 0.22) * 0.4 * free + (1 - grow) * 0.9 + turn, -0.75, 0.75), -0.35 + Math.sin(t * 0.3) * 0.12, hk);
    this.jelly.group.rotation.x = lerp(-0.25 * free, -0.1, hk);
    this.jelly.group.scale.setScalar(Math.max(0.0001, lerp(lerp(freeSize, fit, k) * lerp(0.05, 1, grow), holdSize, hk)));
    this.jelly.update(t, jf * Math.min(1, grow * 1.6), grain);

    // ---- the gold light ----
    const [ox, oy, orKey] = track(tall ? ORB_TALL : ORB_WIDE, s);
    const or = this.footer ? orKey : 0;
    const o = this.at(ox, oy, or);
    this.orb.position.copy(o.p);
    this.orb.scale.setScalar(Math.max(0.0001, o.r * (1 + Math.sin(t * 1.1) * 0.025)));
    this.orb.visible = o.r > 0.002;
    this.orb.material.uniforms.uTime.value = t;
    // a calm, round eclipse (no wobble)
    this.orb.material.uniforms.uMorph.value = 0.02;
    this.orb.material.uniforms.uDark.value = 1;
    this.orbGlow.position.copy(o.p).setZ(-0.5);
    this.orbGlow.scale.setScalar(o.r * 4.4);
    this.orbGlow.material.opacity = 0.42 * clamp(o.r * 4);

    // ---- 1. the sativa valley rises once the leaf has lifted out of the word; you fly through it ----
    // (it rises as the hero's ink clears, so it comes up through the opening rather than over the ink)
    const vIn = sm(0.9, 1.2, s);
    const vOut = this.lastStage > 1 ? sm(1.72, 2.08, s) : 0;
    this.valley.position.set(0, lerp(-9, tall ? -1.5 : -2.2, vIn) - vOut * 6, 0);
    this.valley.rotation.x = 0;
    const vu = this.valleyMat.uniforms;
    vu.uTime.value = t;
    // scrolling flies you forward through it; at rest it drifts on slowly by itself
    vu.uFly.value = s * 18 + t * 0.5;
    vu.uFade.value = vIn * (1 - vOut);
    vu.uMouse.value.copy(this.target);
    vu.uAspect.value = this.camera.aspect;
    // (the green valley and its nebulae stay built but hidden: the user asked for a space background here,
    // 2 Dec 2026)
    this.valley.visible = false;
    // (the stars give way to the white contact page, gone before much of it shows: over white they read as dust)
    const white = 1 - sm(0.0, 0.4, hd.h > 0 ? hd.k : 0);
    this.band.update(t, s - 1, vIn * (1 - vOut) * white);
    for (const n of this.nebula) n.material.opacity = n.userData.opacity * vIn * (1 - vOut) * white;

    const view = { t, mouse: this.target, aspect: this.camera.aspect };

    // ---- 2. the range: the pouches orbit a planet, the one in front on a lit plinth, then all three line up ----
    // From the user's picks (30 Nov 2026): Agrumea Farm's jars that turn round a shape (here the pouches ride the
    // rim of a planet, its band of words turning with them), and Ciao Energy's lit plinth and closing line-up of
    // every flavour. One hold per product in front, then all of them together.
    // (none of it shows when the page ends before the range)
    const show = this.lastStage < 2 ? 0 : sm(1.95, 2.2, s) * (this.lastStage > 2 ? 1 - sm(2.86, 3.0, s) : 1);
    const N = this.pouches.length;
    const raw = clamp(clamp(s - 2) * (N + 1) - 0.5, 0, N);
    const fl = Math.min(N - 1, Math.floor(raw));
    const focus = raw >= N ? N : fl + sm(0.3, 0.7, raw - fl);
    const orbitAt = Math.min(N - 1, focus);
    const line = clamp(focus - (N - 1));
    const active = Math.min(N - 1, Math.round(focus));
    // on phones it sits higher and a little smaller, so its bed stays clear of the copy below; landscape: in the
    // middle, between the copy (left) and the glass cards (right); upright tablets a little lower
    const pouchXY: [number, number] = tall ? [0, this.camera.aspect > 0.6 ? 0.42 : 0.62] : [0.02, -0.02];
    const base = this.at(pouchXY[0], pouchXY[1], tall ? 0.44 : 0.46, 0);
    const pouchS = base.r * 1.25;
    const pouchH = pouchS * 1.37;
    const bob = Math.sin(t * 0.8) * 0.04;
    // the planet: its top just under the front pouch's foot; the pouches' centres ride a circle round its middle
    // (on phones it is much bigger than the screen, so only its top arc shows and its words run along that arc)
    const Rp = tall ? this.H * 1.7 : this.H * 1.25;
    const foot0 = base.p.y - pouchH * 0.5;
    const centre = new THREE.Vector3(base.p.x, foot0 - Rp, -0.6);
    const Ro = Rp + pouchH * 0.5;
    const step = tall ? 0.22 : 0.36;
    // the line-up: all of them side by side on a gentle rise, smaller, facing a little inwards
    const mid = (N - 1) / 2;
    const lineS = pouchS * (tall ? 0.4 : 0.5);
    const gap = tall ? this.W * 0.38 : pouchS * 0.88;
    const lineY = tall ? this.H * 0.3 : -this.H * 0.12;
    this.pouches.forEach((m, i) => {
      const d = i - orbitAt;
      const ad = Math.abs(d);
      const a = d * step;
      const ox = centre.x + Math.sin(a) * Ro;
      const oy = centre.y + Math.cos(a) * Ro + bob * (1 - Math.min(1, ad));
      const oS = pouchS * (1 - 0.38 * Math.min(1, ad));
      const lx = base.p.x + (i - mid) * gap;
      const ly = lineY + (i - mid) * (tall ? 0.05 : 0.12) + Math.sin(t * 0.8 + i * 1.3) * 0.04;
      m.position.set(lerp(ox, lx, line), lerp(oy, ly, line), lerp(-0.2 * Math.min(1, ad), 0, line));
      m.scale.setScalar(Math.max(0.0001, lerp(oS, lineS, line)));
      // round the orbit each leans with the rim and turns its face away; in the line-up they face front
      const swing = -d * 0.9 + Math.sin(t * 0.4 + i) * 0.1 + this.pointer.x * 0.25;
      m.rotation.set(0.04, lerp(swing, (mid - i) * 0.12 + this.pointer.x * 0.15, line), lerp(-a, -0.04 * (i - mid), line));
      // the ones beside the front pouch stay faint, so they never fight the copy
      const vis = lerp(clamp(1 - ad * 0.75) * (ad < 0.5 ? 1 : 0.55), 1, line);
      m.material.uniforms.uOpacity.value = show * vis;
      m.visible = vis * show > 0.002;
    });
    const foot = new THREE.Vector3(base.p.x, foot0 + bob, 0);
    this.halo.update({ ...view, foot, r: pouchS * 0.95, focus: orbitAt, show: show * (1 - line) });
    this.pool.position.copy(foot).add(new THREE.Vector3(0, pouchH * 0.02, -0.2));
    this.pool.scale.set(pouchS * 2.4, pouchS * 0.55, 1);
    this.pool.material.opacity = 0.55 * show * (1 - line);
    this.pool.visible = show * (1 - line) > 0.002;
    const glowCol = new THREE.Color(products[active].glow);
    this.backlight.position.copy(base.p).add(new THREE.Vector3(0, 0, -1.2));
    this.backlight.scale.setScalar(pouchS * 2.6);
    this.backlight.material.color.copy(glowCol);
    this.backlight.material.opacity = 0.22 * show * (1 - line);
    this.backlight.visible = show * (1 - line) > 0.002;
    // the planet sinks a little for the line-up, and its band of words turns as the pouches go round
    const sink = line * Rp * (tall ? 0.3 : 0.18);
    this.planet.position.set(centre.x, centre.y - sink, centre.z);
    this.planet.scale.setScalar((Rp * 2) / 0.8);
    this.planet.material.uniforms.uGlow.value.lerp(glowCol, 0.06);
    this.planet.material.uniforms.uOpacity.value = show;
    this.planet.visible = show > 0.002;
    this.ringText.position.set(centre.x, centre.y - sink, centre.z + 0.01);
    // the words sit just inside the rim (the texture's circle is 0.86 of its width)
    this.ringText.scale.setScalar((Rp * 2 * 0.93) / 0.86);
    this.ringText.rotation.z = orbitAt * step + line * 0.5 + (this.reduced ? 0 : t * 0.01);
    // its words step back for the line-up, so they never run behind the closing line
    this.ringText.material.opacity = 0.75 * show * (1 - line);
    this.ringText.visible = show * (1 - line) > 0.002;
    // the plinth stands under the pouch in front, on the planet's rim
    const pr = pouchS * 0.62;
    const pm = 1 - line;
    this.plinth.position.set(base.p.x, foot0 + pouchH * 0.02, -0.15);
    this.plinth.scale.set(pr, pr * 0.26, 1);
    for (const c of this.plinth.children) {
      if (c instanceof THREE.Sprite) {
        c.material.color.copy(glowCol);
        c.material.opacity = 0.55 * show * pm;
      } else if (c instanceof THREE.Mesh) {
        const mat = c.material as THREE.MeshBasicMaterial;
        if (c.geometry instanceof THREE.RingGeometry) mat.color.copy(glowCol).lerp(new THREE.Color(1, 1, 1), 0.35);
        mat.opacity = 0.9 * show * pm;
      }
    }
    this.plinth.visible = show * pm > 0.002;

    // ---- 3. science: the glass leaf as a specimen, a scan line sweeping down it ----
    const sci = sm(3.02, 3.22, s) * (1 - sm(3.72, 3.95, s));
    // landscape: in the middle, between the heading (left) and the standards list (right), under its hotspots
    const specXY: [number, number] = tall ? [0, 0.6] : [0.0, 0.0];
    const spec = this.at(specXY[0], specXY[1], tall ? 0.42 : 0.44, 0);
    const specSize = spec.r / (LEAF_TOP * 0.75);
    this.specimen.group.position.copy(spec.p).add(new THREE.Vector3(0, -0.3 * LEAF_TOP * specSize, 0));
    this.specimen.group.position.y += Math.sin(t * 0.7) * 0.04;
    this.specimen.group.scale.setScalar(Math.max(0.0001, specSize * (0.85 + 0.15 * sci)));
    this.specimen.group.rotation.set(-0.3, 0.45 + Math.sin(t * 0.25) * 0.25 + this.pointer.x * 0.3, Math.sin(t * 0.2) * 0.05);
    // on a phone the copy covers most of the screen, so the specimen stays soft behind it
    this.specimen.update(t, sci * (tall ? 0.35 : 1));
    // the specimen sits on a soft lightbox glow, so it reads luminous rather than dark
    this.lightbox.position.copy(spec.p).add(new THREE.Vector3(0, 0, -1.5));
    this.lightbox.scale.setScalar(spec.r * 3.2);
    this.lightbox.material.opacity = 0.32 * sci * (tall ? 0.5 : 1);
    this.lightbox.visible = sci > 0.002;

    // ---- 4. numbers: seeds drifting behind the figures ----
    const num = sm(3.97, 4.2, s) * (1 - sm(4.62, 4.9, s));
    this.seeds.update({ ...view, W: this.W, H: this.H, fade: num });

    // ---- 5. how to take it: the page draws an unfurling fern on the right; the background glow follows it ----
    const clockXY: [number, number] = tall ? [0, 0.4] : [0.42, -0.1];

    // ---- 6. the footer's night meadow grows up around the launch list and the wordmark ----
    this.disp = lerp(this.disp, this.disperse ? 1 : 0, this.reduced ? 1 : 0.035);
    this.meadow.update({ t, grow: this.footer ? sm(6.0, 6.7, s) * 1.05 : 0, disperse: this.disp, mouse: this.target, W: this.W, H: this.H, aspect: this.camera.aspect });

    // ---- background (CSS behind the canvas) and stars ----
    const glowAt = s < 1.95 ? [jx, jy] : s < 2.95 ? pouchXY : s < 3.95 ? specXY : s < 4.95 ? [0, 0] : s < 5.9 ? clockXY : [ox, oy];
    this.glow.lerp(new THREE.Vector2(glowAt[0], glowAt[1]), 0.08);
    const nebula = 0.6 + 0.4 * sm(0.7, 1.3, s) - 0.2 * sm(3.9, 4.3, s) + 0.2 * sm(6.0, 6.4, s);
    const tint = show > 0.05 ? new THREE.Color(products[active].color) : new THREE.Color(0, 0, 0);
    if (this.bgEl) {
      const st = this.bgEl.style;
      st.setProperty("--gx", `${((this.glow.x + 1) * 50).toFixed(2)}%`);
      st.setProperty("--gy", `${((1 - this.glow.y) * 50).toFixed(2)}%`);
      st.setProperty("--gv", nebula.toFixed(3));
      st.setProperty("--gl", (s < 5.9 ? 0.75 : 0.4 + 0.6 * clamp(o.r * 3)).toFixed(3));
      st.setProperty("--ga", show.toFixed(3));
      st.setProperty("--tint", `${Math.round(tint.r * 255)} ${Math.round(tint.g * 255)} ${Math.round(tint.b * 255)}`);
    }
    this.stars.uniforms.uTime.value = t;
    this.stars.uniforms.uS.value = s;

    this.renderer.render(this.scene, this.camera);
  }

  private gone = false;

  dispose() {
    this.gone = true;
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
