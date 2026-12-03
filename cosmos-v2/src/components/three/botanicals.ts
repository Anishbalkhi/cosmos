import * as THREE from "three";
import type { Product } from "@/lib/data";

/**
 * The middle chapters' objects, drawn in the same language as the hero's glass leaf and the footer's night
 * meadow: glowing flower heads, dandelion seeds and fireflies that bend away from the cursor.
 *   - Halo (the range): each pouch stands in a bed of small cannabis sativa plants, with pollen rising
 *     slowly around it
 *   - Scan (science): a fine gold line of light sweeps down the specimen leaf
 *   - Seeds (numbers): a few dandelion seeds drift up the margins, clear of the figures
 *   - Vine (how to take it): the dosing clock is a vine that grows around the circle; flowers open at 45 and
 *     90 minutes and the bud at the top becomes a full bloom when the circle closes at 120
 */

// flower-head shapes: 0 puff, 1 five-petal flower, 2 berry or bud, 3 leaflet, 4 dandelion seed, 5 shaggy pom
export const SHAPE = /* glsl */ `
float flowerShape(float kind, vec2 c, out float core){
  float r = length(c);
  float th = atan(c.y, c.x);
  core = 0.0;
  if (kind < 0.5) {
    float rays = pow(abs(cos(th * 20.0)), 24.0) * smoothstep(1.0, 0.2, r);
    float tips = smoothstep(0.16, 0.0, abs(r - 0.84)) * pow(abs(cos(th * 20.0)), 4.0);
    core = smoothstep(0.24, 0.0, r);
    return max(max(rays * 0.7, tips * 0.8), core) + smoothstep(0.95, 0.0, r) * 0.3;
  } else if (kind < 1.5) {
    // five rounded petals, a little notch at each tip, a golden disc in the middle
    float pr = 0.55 + 0.45 * pow(abs(cos(th * 2.5)), 0.8) - 0.06 * pow(abs(cos(th * 2.5 + 1.5708)), 12.0);
    core = smoothstep(0.3, 0.16, r);
    return smoothstep(pr, pr - 0.16, r) * (0.75 + 0.25 * smoothstep(0.2, 0.8, r));
  } else if (kind < 2.5) {
    core = smoothstep(0.35, 0.0, r);
    return pow(smoothstep(1.0, 0.0, r), 2.0);
  } else if (kind < 3.5) {
    return smoothstep(1.0, 0.75, length(c * vec2(2.8, 1.0)));
  } else if (kind < 4.5) {
    // a dandelion seed: an umbrella of fine hairs with tiny tufts at their tips, a thin stalk, the seed below
    vec2 q = c - vec2(0.0, 0.18);
    float qa = atan(q.y, q.x);
    float qr = length(q);
    float up = smoothstep(-0.35, 0.05, sin(qa));
    float hairs = pow(abs(cos(qa * 13.0)), 60.0) * smoothstep(0.7, 0.08, qr) * up * 0.7;
    float tufts = smoothstep(0.08, 0.0, abs(qr - 0.68)) * pow(abs(cos(qa * 13.0)), 10.0) * up * 0.8;
    float stalk = smoothstep(0.018, 0.0, abs(c.x)) * step(-0.62, c.y) * step(c.y, 0.18) * 0.6;
    float seed = smoothstep(1.0, 0.6, length((c - vec2(0.0, -0.74)) * vec2(9.0, 4.0)));
    core = smoothstep(0.05, 0.0, qr);
    return max(max(hairs * 0.9, tufts), max(max(stalk, seed), core));
  }
  // a shaggy pom (lion's mane): a soft round head with a ragged edge and no bright heart
  float edge = 0.72 + 0.09 * sin(th * 23.0) + 0.05 * sin(th * 41.0 + 1.3);
  core = 0.0;
  return smoothstep(edge, edge - 0.25, r) * (0.55 + 0.3 * smoothstep(0.7, 0.1, r));
}`;

// the cursor pushes points aside in screen space and lights up the ones close to it
export const PUSH = /* glsl */ `
uniform vec2 uMouse;
uniform float uAspect;
float pushGlow;
vec4 push(vec4 clip, float k){
  vec2 ndc = clip.xy / clip.w;
  vec2 d = (ndc - uMouse) * vec2(uAspect, 1.0);
  float r2 = dot(d, d);
  ndc += d / max(sqrt(r2), 1e-3) * exp(-r2 / 0.03) * 0.08 * k / vec2(uAspect, 1.0);
  pushGlow = exp(-r2 / 0.05);
  clip.xy = ndc * clip.w;
  return clip;
}`;

// one fragment shader for every head: shape, a golden heart, cursor glow, mostly additive
const HEAD_FS = /* glsl */ `
${SHAPE}
varying vec3 vColor;
varying float vKind;
varying float vSpin;
varying float vA;
varying float vGlow;
void main(){
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  c.y = -c.y;
  float cs = cos(vSpin), sn = sin(vSpin);
  c = vec2(cs * c.x - sn * c.y, sn * c.x + cs * c.y);
  if (length(c) > 1.0) discard;
  float core;
  float shape = flowerShape(vKind, c, core);
  // petals in their own colour, a warm golden disc at the heart of the five-petal flowers
  vec3 heart = vKind > 0.5 && vKind < 1.5 ? vec3(1.0, 0.78, 0.4) : vec3(1.0, 0.95, 0.85);
  vec3 col = mix(vColor * 0.9, heart, core * 0.85);
  col *= 1.0 + vGlow * 1.2;
  float a = shape * vA;
  gl_FragColor = vec4(col * a, a * 0.55);
}`;

export const blend = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
} as const;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function pointsGeometry(count: number, attrs: Record<string, [number[], number]>) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3));
  for (const [k, [data, size]] of Object.entries(attrs)) g.setAttribute(k, new THREE.Float32BufferAttribute(data, size));
  return g;
}

/** a small canvas label drawn in the page's label face (wide-tracked Montserrat capitals) */
function labelTexture(text: string) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d")!;
  const fam = getComputedStyle(document.documentElement).getPropertyValue("--font-montserrat").trim() || "Montserrat, sans-serif";
  g.font = `600 26px ${fam}`;
  g.letterSpacing = "6px";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "rgba(245,245,240,0.85)";
  g.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

type View = { t: number; mouse: THREE.Vector2; aspect: number };

// ---------------------------------------------------------------- the range: a bed of cannabis sativa plants around the pouch

/**
 * Each plant is drawn from small sprites, in order from the ground up so they overlap as a real plant would:
 *   9 a soft shadow on the ground at its root
 *   8 the stem: a chain of round dots, thick at the root and tapering to the tip, lit from the upper left
 *   6 fan leaves on short stalks: 7 or 9 long, narrow, serrated leaflets that droop under their own weight,
 *     folded along a pale midrib (one half lit, one in shade), darker at the base and lighter at the tips;
 *     each turned and foreshortened a little differently, the lower ones reaching out flat, the upper ones up
 *   7 the cola at the tip: a long, knobbly bud with orange pistils and a frost of trichomes
 *   2 pollen rising slowly around the pouch
 */
const PLANT_VS = /* glsl */ `
${PUSH}
uniform float uTime;
uniform float uPx;
uniform vec3 uCentre;   // the pouch's foot
uniform float uR;       // the bed's radius
uniform float uFocus;
uniform float uShow;
attribute vec4 aLook;   // product, kind, size, plant seed
attribute vec2 aOrbit;  // the plant's angle around the pouch, and its distance (in bed radii)
attribute vec2 aOn;     // how far up its plant (0 root, 1 tip), and how far out to the side (in bed radii)
attribute float aFall;  // 1 = pollen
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
float bloomOf(){ return smoothstep(0.0, 1.0, clamp(1.0 - abs(aLook.x - uFocus) * 2.0, 0.0, 1.0)); }
vec3 plantAt(float at, float off){
  float sd = aLook.w;
  float a = aOrbit.x;
  float rr = uR * aOrbit.y;
  float front = sin(a);
  // plants in front of the pouch stay short, so the label is never covered
  float tall = mix(0.22 + 0.5 * fract(sd * 5.3), 0.05 + 0.1 * fract(sd * 5.3), smoothstep(0.1, 0.6, front) * smoothstep(0.7, 0.2, abs(cos(a))));
  float b = bloomOf();
  // the whole plant sways from its root, more toward the top
  float sway = sin(uTime * 0.9 + sd * 20.0) * 0.03 * uR * at * at;
  return uCentre + vec3(cos(a) * rr + sway + off * uR * b, uR * tall * b * at + abs(off) * uR * 0.2 * b, front * rr * 0.45);
}
void main(){
  float sd = aLook.w;
  float kind = aLook.y;
  float bloom = bloomOf();
  float size = aLook.z * 1.8 * uR;
  float side = sign(aOn.y);
  float hs = fract(sin(sd * 91.7 + aOn.x * 37.1 + aOn.y * 13.3) * 43758.5);
  vSeed = hs;
  vSpin = 0.0;
  vSquash = 1.0;
  vN = 7.0;
  vDroop = 0.0;
  float fade = 1.0;
  float give = aOn.x;
  vec3 p;
  if (aFall > 0.5) {
    float ph = fract(uTime * 0.07 + sd * 3.0);
    float a = aOrbit.x;
    p = uCentre + vec3(cos(a) * uR * aOrbit.y * 0.8 + sin(ph * 6.0 + sd * 10.0) * 0.15 * uR, ph * uR * 2.6, sin(a) * uR * aOrbit.y * 0.35);
    fade = smoothstep(0.0, 0.12, ph) * (1.0 - smoothstep(0.65, 1.0, ph));
    give = 1.0;
  } else {
    p = plantAt(aOn.x, aOn.y);
    if (kind > 5.5 && kind < 6.5) {
      vSpin = side * (1.15 - 0.75 * aOn.x) + (hs - 0.5) * 0.3 + sin(uTime * 0.8 + sd * 7.0 + aOn.x * 4.0) * 0.05;
      vSquash = 0.62 + 0.38 * fract(hs * 7.1);
      vN = fract(hs * 3.7) < 0.5 ? 7.0 : 9.0;
      vDroop = 0.32 - 0.22 * aOn.x;
      // the leaf grows from the low point of its sprite: lift the sprite along its lean so that point meets the stalk
      p.xy += vec2(sin(vSpin), cos(vSpin)) * 0.17 * vSquash * size * bloom;
    } else if (kind > 6.5 && kind < 7.5) {
      vSpin = (hs - 0.5) * 0.2 + sin(uTime * 0.9 + sd * 20.0) * 0.05;
      p.y += 0.28 * size * bloom;
    }
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = push(projectionMatrix * mv, give);
  gl_PointSize = size * uPx / -mv.z * bloom;
  vColor = aColor;
  vKind = kind;
  vA = uShow * fade;
  vGlow = pushGlow;
}`;

export const PLANT_FS = /* glsl */ `
varying vec3 vColor;
varying float vKind;
varying float vSpin;
varying float vSquash;
varying float vN;
varying float vDroop;
varying float vSeed;
varying float vA;
varying float vGlow;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main(){
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  c.y = -c.y;
  float cs = cos(vSpin), sn = sin(vSpin);
  c = vec2(cs * c.x - sn * c.y, sn * c.x + cs * c.y);
  // the light (upper left, in the world) and gravity, turned into the sprite's own frame
  vec2 Lw = normalize(vec2(-0.55, 0.85));
  vec2 Ll = vec2(cs * Lw.x - sn * Lw.y, sn * Lw.x + cs * Lw.y);
  vec2 g = vec2(sn, -cs);
  vec3 col = vec3(0.0);
  float a = 0.0;
  if (vKind > 8.5) {
    // a soft shadow on the ground
    a = smoothstep(1.0, 0.0, length(c * vec2(1.0, 3.2))) * 0.5;
  } else if (vKind > 7.5) {
    // a section of stem, shaded across like a round stalk (not as a ball), so the pieces blend into one stem
    float r = length(c);
    a = smoothstep(1.0, 0.85, r);
    col = vColor * (0.95 - 0.35 * c.x - 0.25 * c.x * c.x);
  } else if (vKind > 6.5) {
    // the cola: a long, knobbly bud
    float e = length(c * vec2(1.85, 1.08)) + (vnoise(c * 7.0 + vSeed * 10.0) - 0.5) * 0.24;
    a = smoothstep(1.0, 0.86, e);
    float cells = vnoise(c * 11.0 + vSeed * 31.0);
    col = mix(vColor * 0.55, vColor * 1.15, smoothstep(0.25, 0.75, cells));
    col *= 0.8 + 0.3 * clamp(dot(c, Lw) * 0.5 + 0.5, 0.0, 1.0);
    // orange pistils, and a frost of trichomes
    float hairs = smoothstep(0.8, 0.95, vnoise(c * vec2(26.0, 9.0) + vSeed * 7.0));
    col = mix(col, vec3(0.88, 0.5, 0.22), hairs * 0.85);
    col = mix(col, vec3(0.95), step(0.94, h21(floor(c * 40.0) + vSeed)) * 0.55);
  } else if (vKind > 5.5) {
    // a fan leaf
    vec2 q = vec2(c.x, c.y / vSquash) - vec2(0.0, -0.5);
    float hn = (vN - 1.0) * 0.5;
    float best = 0.0;
    vec3 lc = vec3(0.0);
    for (int i = 0; i < 9; i++) {
      float fi = float(i);
      if (fi >= vN) break;
      // straight up, then pairs fanning out to about 100 degrees either side, shorter as they go
      float k = floor((fi + 1.0) * 0.5);
      float sg = mod(fi, 2.0) > 0.5 ? 1.0 : -1.0;
      float ang = sg * k / hn * 1.75;
      float L = 1.32 * (1.0 - 0.55 * pow(k / hn, 1.6));
      vec2 d = vec2(sin(ang), cos(ang));
      vec2 pp = vec2(d.y, -d.x);
      float t = dot(q, d) / L;
      if (t <= 0.0 || t >= 1.0) continue;
      // the leaflet bends down under its own weight toward its tip
      float ac = dot(q, pp) - vDroop * t * t * L * dot(g, pp);
      float w = L * 0.085 * pow(sin(3.14159 * pow(t, 0.72)), 0.85);
      w *= 1.0 - 0.3 * (1.0 - fract(t * 17.0)) * step(0.1, t) * (1.0 - step(0.93, t));
      float m = smoothstep(w, w * 0.6, abs(ac));
      if (m > best) {
        best = m;
        float lit = 0.5 + 0.5 * dot(d, Ll);
        float fold = 0.84 + 0.16 * sign(ac) * sign(dot(pp, Ll) + 1e-4);
        vec3 base = mix(vColor * 0.5, vColor, smoothstep(0.0, 0.45, t));
        vec3 sh = mix(base, vColor * 1.2 + vec3(0.03, 0.05, 0.0), smoothstep(0.55, 1.0, t)) * (0.72 + 0.38 * lit) * fold;
        // faint side veins running out to the teeth, and the pale midrib
        float vein = smoothstep(0.85, 1.0, 0.5 + 0.5 * sin((t * L * 9.0 - abs(ac) * 12.0) * 6.283)) * smoothstep(w, 0.0, abs(ac));
        sh += vColor * 0.12 * vein;
        float rib = smoothstep(0.016, 0.0, abs(ac)) * (1.0 - t) * step(0.03, t);
        lc = mix(sh, vColor * 1.45 + 0.05, rib * 0.6);
      }
    }
    // the stalk below the hub
    float stalk = smoothstep(0.03, 0.0, abs(c.x)) * step(c.y / vSquash, -0.48);
    if (stalk > best) { best = stalk; lc = vColor * 0.7; }
    a = best;
    col = lc;
  } else {
    // pollen
    a = pow(smoothstep(1.0, 0.0, length(c)), 2.0) * 0.8;
    col = vColor * 1.2;
  }
  a *= vA;
  if (a < 0.003) discard;
  col *= 1.0 + vGlow * 0.25;
  gl_FragColor = vec4(col * a, a);
}`;

// leaf greens, from a cool deep green to a fresh one; lower leaves turn a little yellow with age
export const LEAF_GREENS = ["#447d31", "#4c8a36", "#5a9a3e", "#63a045"];
export const STEM = "#4f7f35";
export const COLA = ["#a8c06e", "#b5c47a", "#9db866"];

export function createHalo(products: Product[], small: boolean) {
  type Pt = { look: number[]; orbit: number[]; on: [number, number]; fall: number; colour: THREE.Color };
  const plants: { depth: number; pts: Pt[] }[] = [];
  const motes: Pt[] = [];
  const P = small ? 9 : 14;
  const STEM_N = small ? 30 : 44;
  const MOTES = small ? 6 : 10;
  const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
  products.forEach((_, pi) => {
    for (let k = 0; k < P; k++) {
      const sd = Math.random();
      // nothing grows straight in front of the pouch, so its label stays clear: those go to its sides
      let a = rnd(0, Math.PI * 2);
      if (Math.sin(a) > 0.25 && Math.abs(Math.cos(a)) < 0.85) a = (Math.cos(a) >= 0 ? 0.2 : Math.PI - 0.2) + rnd(-0.3, 0.3);
      // planted a little way out from the pouch, so no leaf reaches across its label
      const orbit = [a, rnd(0.66, 1.1)];
      const scale = rnd(0.8, 1.15);
      const pts: Pt[] = [];
      const add = (kind: number, size: number, at: number, off: number, colour: THREE.Color) =>
        pts.push({ look: [pi, kind, size, sd], orbit, on: [at, off], fall: 0, colour });
      add(9, 0.16 * scale, 0, 0, new THREE.Color(0));
      // the stem, thick at the root
      for (let i = 0; i <= STEM_N; i++) {
        const at = i / STEM_N;
        add(8, (0.034 - 0.018 * at) * scale, at, 0, new THREE.Color(STEM).multiplyScalar(0.85 + 0.2 * at));
      }
      // fan leaves: opposite pairs low down, then alternating, the lower and middle ones largest
      const nodes: [number, number, number][] = [
        [0.2, 0, 0.2],
        [0.36, 0, 0.22],
        [0.52, 1, 0.21],
        [0.66, -1, 0.18],
        [0.78, 1, 0.15],
        [0.88, -1, 0.12],
        [0.95, 0, 0.075],
      ];
      const flip = Math.random() < 0.5 ? -1 : 1;
      for (const [at, one, sz0] of nodes) {
        const sides = one === 0 ? [-1, 1] : [one * flip];
        for (const sideSign of sides) {
          const sz = sz0 * scale * rnd(0.9, 1.1);
          const reach = sz * 0.45;
          // the leaf's stalk, then the leaf
          for (let f = 0.1; f < 1; f += 0.1) add(8, 0.012 * scale, at, sideSign * reach * f, new THREE.Color(STEM));
          const g = new THREE.Color(pick(LEAF_GREENS));
          if (at < 0.3) g.lerp(new THREE.Color("#8f9a3c"), 0.25);
          add(6, sz, at, sideSign * reach, g);
        }
      }
      add(7, rnd(0.07, 0.085) * scale, 1, 0, new THREE.Color(pick(COLA)));
      // further back plants are drawn first, so nearer ones overlap them
      plants.push({ depth: Math.sin(a) * orbit[1], pts });
    }
    for (let k = 0; k < MOTES; k++)
      motes.push({ look: [pi, 2, rnd(0.035, 0.06), Math.random()], orbit: [rnd(0, Math.PI * 2), rnd(0.45, 1.05)], on: [1, 0], fall: 1, colour: new THREE.Color("#f6e6c4") });
  });
  plants.sort((x, y) => x.depth - y.depth);
  const all = [...plants.flatMap((p) => p.pts), ...motes];
  const look: number[] = [], orbit: number[] = [], on: number[] = [], fall: number[] = [], colour: number[] = [];
  for (const p of all) {
    look.push(...p.look);
    orbit.push(...p.orbit);
    on.push(...p.on);
    fall.push(p.fall);
    colour.push(p.colour.r, p.colour.g, p.colour.b);
  }
  const uniforms = {
    uTime: { value: 0 },
    uPx: { value: 900 },
    uCentre: { value: new THREE.Vector3() },
    uR: { value: 1 },
    uFocus: { value: 0 },
    uShow: { value: 0 },
    uMouse: { value: new THREE.Vector2(9, 9) },
    uAspect: { value: 1 },
  };
  const bed = new THREE.Points(
    pointsGeometry(all.length, { aLook: [look, 4], aOrbit: [orbit, 2], aOn: [on, 2], aFall: [fall, 1], aColor: [colour, 3] }),
    new THREE.ShaderMaterial({ uniforms, vertexShader: PLANT_VS, fragmentShader: PLANT_FS, ...blend }),
  );
  bed.frustumCulled = false;
  bed.renderOrder = 3;
  const group = new THREE.Group();
  group.add(bed);
  return {
    object: group,
    setPx: (px: number) => (uniforms.uPx.value = px),
    /** foot: the bottom centre of the pouch in focus; r: the bed's radius */
    update(v: View & { foot: THREE.Vector3; r: number; focus: number; show: number }) {
      uniforms.uTime.value = v.t;
      uniforms.uCentre.value.copy(v.foot);
      uniforms.uR.value = v.r;
      uniforms.uFocus.value = v.focus;
      uniforms.uShow.value = v.show;
      uniforms.uMouse.value.copy(v.mouse);
      uniforms.uAspect.value = v.aspect;
      group.visible = v.show > 0.002;
    },
  };
}

// ---------------------------------------------------------------- science: the scan

const SCAN_VS = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SCAN_FS = /* glsl */ `
uniform float uFade;
uniform vec3 uGold;
varying vec2 vUv;
void main(){
  // a fine line of light with a faint glow behind it, fading out well before its ends
  float line = smoothstep(0.03, 0.0, abs(vUv.y - 0.5));
  float halo = smoothstep(0.5, 0.0, abs(vUv.y - 0.5)) * 0.12;
  float side = pow(sin(3.14159 * vUv.x), 2.5);
  float a = (line + halo) * side * uFade;
  gl_FragColor = vec4(uGold * 1.2 * a, a * 0.2);
}`;

export function createScan() {
  const group = new THREE.Group();
  const lineFade = { value: 0 };
  const uGold = { value: new THREE.Color(0.95, 0.8, 0.52) };
  const line = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { uFade: lineFade, uGold }, vertexShader: SCAN_VS, fragmentShader: SCAN_FS, ...blend, depthTest: false }));
  line.renderOrder = 9;
  group.add(line);
  return {
    group,
    /** centre and half-size of the specimen, in world units */
    update(t: number, centre: THREE.Vector3, r: number, fade: number) {
      group.visible = fade > 0.002;
      // the line sweeps slowly down the leaf, rests, and starts again
      const ph = (t * 0.22) % 1;
      const k = Math.min(1, ph / 0.8);
      line.scale.set(r * 1.5, r * 0.16, 1);
      line.position.set(centre.x, centre.y + r * 0.85 - k * r * 1.7, centre.z + 0.4);
      lineFade.value = fade * Math.sin(Math.PI * k) * 0.9;
    },
  };
}

// ---------------------------------------------------------------- numbers: drifting seeds

const SEED_VS = /* glsl */ `
${PUSH}
uniform float uTime;
uniform float uPx;
uniform float uW;
uniform float uH;
uniform float uFade;
attribute vec4 aSeed;   // x, y, z, seed
attribute float aKind;
varying vec3 vColor;
varying float vKind;
varying float vSpin;
varying float vA;
varying float vGlow;
void main(){
  float sd = aSeed.w;
  float sp = 0.5 + sd;
  // they rise slowly up the margins, clear of the figures, and stop short of the header
  float y = mod(aSeed.y * uH + uTime * 0.07 * sp + 1.1 * uH, 1.95 * uH) - 1.1 * uH;
  float x = aSeed.x * uW + sin(uTime * 0.35 * sp + sd * 20.0) * 0.18;
  vec3 p = vec3(x, y, aSeed.z);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = push(projectionMatrix * mv, 1.0);
  float size = aKind > 3.5 ? 0.28 + 0.14 * fract(sd * 9.0) : 0.05 + 0.04 * fract(sd * 9.0);
  gl_PointSize = size * uPx / -mv.z;
  vColor = aKind > 3.5 ? vec3(0.98, 0.93, 0.82) : vec3(0.98, 0.8, 0.5);
  vKind = aKind;
  vSpin = sin(uTime * 0.4 + sd * 30.0) * 0.35;
  float edgeFade = smoothstep(-1.1 * uH, -0.8 * uH, y) * (1.0 - smoothstep(0.6 * uH, 0.85 * uH, y));
  vA = uFade * edgeFade * (aKind > 3.5 ? 0.6 : 0.5 + 0.4 * sin(uTime * 2.0 + sd * 40.0));
  vGlow = pushGlow;
}`;

export function createSeeds(small: boolean) {
  const N = small ? 22 : 40;
  const seed: number[] = [], kind: number[] = [];
  for (let i = 0; i < N; i++) {
    // the margins left and right of the figures
    const side = Math.random() < 0.5 ? -1 : 1;
    seed.push(side * rnd(small ? 0.55 : 0.72, 1.25), rnd(-1, 1), rnd(-2.5, 2), Math.random());
    kind.push(i % 3 === 0 ? 2 : 4);
  }
  const uniforms = {
    uTime: { value: 0 },
    uPx: { value: 900 },
    uW: { value: 5 },
    uH: { value: 3 },
    uFade: { value: 0 },
    uMouse: { value: new THREE.Vector2(9, 9) },
    uAspect: { value: 1 },
  };
  const pts = new THREE.Points(pointsGeometry(N, { aSeed: [seed, 4], aKind: [kind, 1] }), new THREE.ShaderMaterial({ uniforms, vertexShader: SEED_VS, fragmentShader: HEAD_FS, ...blend, depthTest: false }));
  pts.frustumCulled = false;
  return {
    object: pts,
    setPx: (px: number) => (uniforms.uPx.value = px),
    update(v: View & { W: number; H: number; fade: number }) {
      uniforms.uTime.value = v.t;
      uniforms.uW.value = v.W;
      uniforms.uH.value = v.H;
      uniforms.uFade.value = v.fade;
      uniforms.uMouse.value.copy(v.mouse);
      uniforms.uAspect.value = v.aspect;
      pts.visible = v.fade > 0.002;
    },
  };
}

// ---------------------------------------------------------------- how to take it: the vine clock

const VINE_VS = /* glsl */ `
${PUSH}
uniform vec3 uCentre;
uniform float uR;
attribute float aU;
attribute float aSide;
varying float vU;
varying float vGlow;
void main(){
  // a full circle, clockwise from the top, with only a gentle organic sway in its line
  float a = 1.5708 - aU * 6.2832;
  float wob = 1.0 + 0.006 * sin(aU * 6.2832 * 3.0);
  vec2 dir = vec2(cos(a), sin(a));
  float w = uR * 0.014 * (1.0 + 0.25 * sin(aU * 50.0));
  vec3 p = uCentre + vec3(dir * (uR * wob + aSide * w), 0.0);
  vU = aU;
  gl_Position = push(projectionMatrix * modelViewMatrix * vec4(p, 1.0), 0.4);
  vGlow = pushGlow;
}`;
const VINE_FS = /* glsl */ `
uniform float uFill;
uniform float uFade;
varying float vU;
varying float vGlow;
void main(){
  if (vU > uFill) discard;
  // a sage stem warmed with gold, brightest where it has just grown
  float fresh = smoothstep(uFill - 0.12, uFill, vU);
  vec3 col = mix(vec3(0.48, 0.6, 0.4), vec3(0.85, 0.78, 0.5), fresh * 0.6) * (1.0 + vGlow);
  float a = 0.9 * uFade;
  gl_FragColor = vec4(col * a, a);
}`;
// the faint full circle the vine grows along
const TRACK_FS = /* glsl */ `
uniform float uFade;
varying float vU;
varying float vGlow;
void main(){
  float a = 0.24 * uFade;
  gl_FragColor = vec4(vec3(0.96, 0.96, 0.94) * a, a);
}`;
const SPROUT_VS = /* glsl */ `
${PUSH}
uniform float uTime;
uniform float uPx;
uniform vec3 uCentre;
uniform float uR;
uniform float uFill;
uniform float uFade;
attribute vec4 aLook;   // u (or -1: the growing tip, -2: the closing bloom), side, kind, size
attribute vec3 aColor;
varying vec3 vColor;
varying float vKind;
varying float vSpin;
varying float vA;
varying float vGlow;
void main(){
  float u = aLook.x < -0.5 ? (aLook.x < -1.5 ? 0.0 : uFill) : aLook.x;
  float a = 1.5708 - u * 6.2832;
  vec2 dir = vec2(cos(a), sin(a));
  float size = aLook.w * uR;
  // leaves grow from the stem: their base sits on the vine and they point out (or in) from it
  float off = aLook.z > 2.5 ? aLook.y * size * 0.42 : 0.0;
  vec3 p = uCentre + vec3(dir * (uR + off), 0.05);
  float open;
  if (aLook.x < -1.5) open = smoothstep(0.96, 1.0, uFill);                 // the closing bloom
  else if (aLook.x < -0.5) open = step(0.002, uFill) * (1.0 - smoothstep(0.96, 1.0, uFill)); // the tip
  else if (u < 0.001) open = step(0.0001, uFade) * (1.0 - smoothstep(0.96, 1.0, uFill));     // the first bud
  else open = smoothstep(u - 0.03, u + 0.02, uFill);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = push(projectionMatrix * mv, 0.6);
  float breathe = 1.0 + 0.06 * sin(uTime * 1.55 + u * 20.0);
  gl_PointSize = size * open * breathe * uPx / -mv.z;
  vColor = aColor;
  vKind = aLook.z;
  vSpin = aLook.z > 2.5 ? -a + (aLook.y > 0.0 ? 0.0 : 3.1416) + 1.5708 : uTime * 0.1 + u * 9.0;
  vA = (open > 0.001 ? 1.0 : 0.0) * uFade;
  vGlow = pushGlow;
}`;

export function createVine(small: boolean) {
  const group = new THREE.Group();
  const SEG = small ? 220 : 360;
  const pos: number[] = [], u: number[] = [], side: number[] = [], idx: number[] = [];
  for (let i = 0; i <= SEG; i++)
    for (const s of [-1, 1]) {
      pos.push(0, 0, 0);
      u.push(i / SEG);
      side.push(s);
    }
  for (let i = 0; i < SEG; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const vg = new THREE.BufferGeometry();
  vg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  vg.setAttribute("aU", new THREE.Float32BufferAttribute(u, 1));
  vg.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 1));
  vg.setIndex(idx);
  const uniforms = {
    uTime: { value: 0 },
    uPx: { value: 900 },
    uCentre: { value: new THREE.Vector3() },
    uR: { value: 1 },
    uFill: { value: 0 },
    uFade: { value: 0 },
    uMouse: { value: new THREE.Vector2(9, 9) },
    uAspect: { value: 1 },
  };
  const track = new THREE.Mesh(vg, new THREE.ShaderMaterial({ uniforms, vertexShader: VINE_VS, fragmentShader: TRACK_FS, ...blend, depthTest: false }));
  const vine = new THREE.Mesh(vg, new THREE.ShaderMaterial({ uniforms, vertexShader: VINE_VS, fragmentShader: VINE_FS, ...blend, depthTest: false, side: THREE.DoubleSide }));
  track.frustumCulled = vine.frustumCulled = false;
  track.renderOrder = 6;
  vine.renderOrder = 7;

  // what grows along it, all in one warm family: leaves between, a small flower at 45 min, a larger one at
  // 90, and the bud at the top (0 min) that becomes the full bloom when the circle closes at 120
  const look: number[] = [], colour: number[] = [];
  const add = (uu: number, s: number, kind: number, size: number, c: string) => {
    look.push(uu, s, kind, size);
    const col = new THREE.Color(c);
    colour.push(col.r, col.g, col.b);
  };
  const LEAVES = small ? 14 : 22;
  for (let i = 1; i < LEAVES; i++) {
    const uu = i / LEAVES;
    if (Math.abs(uu - 0.375) < 0.03 || Math.abs(uu - 0.75) < 0.03) continue;
    add(uu, i % 2 ? 1 : -1, 3, 0.18, "#86a873");
  }
  add(0.0, 0, 2, 0.1, "#f3d9a8");
  add(0.375, 0, 1, 0.2, "#f0c27a");
  add(0.75, 0, 1, 0.26, "#e8b86d");
  add(-2, 0, 1, 0.36, "#f6e2b8");
  add(-1, 0, 2, 0.08, "#fff1cc");
  const n = look.length / 4;
  const sprouts = new THREE.Points(pointsGeometry(n, { aLook: [look, 4], aColor: [colour, 3] }), new THREE.ShaderMaterial({ uniforms, vertexShader: SPROUT_VS, fragmentShader: HEAD_FS, ...blend, depthTest: false }));
  sprouts.frustumCulled = false;
  sprouts.renderOrder = 8;

  // the marks, labelled just outside the circle
  const MARKS: [number, string][] = [
    [0, "0 MIN"],
    [0.375, "45 MIN"],
    [0.75, "90 MIN"],
  ];
  const tags = MARKS.map(([uu, text]) => {
    const tex = labelTexture(text);
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
    m.renderOrder = 9;
    group.add(m);
    return { uu, m, tex };
  });
  const closeTex = labelTexture("2 HOURS");
  const closeTag = new THREE.Sprite(new THREE.SpriteMaterial({ map: closeTex, transparent: true, depthTest: false, depthWrite: false }));
  closeTag.renderOrder = 9;
  group.add(track, vine, sprouts, closeTag);

  return {
    group,
    setPx: (px: number) => (uniforms.uPx.value = px),
    update(v: View & { centre: THREE.Vector3; r: number; fill: number; fade: number }) {
      uniforms.uTime.value = v.t;
      uniforms.uCentre.value.copy(v.centre);
      uniforms.uR.value = v.r;
      uniforms.uFill.value = v.fill;
      uniforms.uFade.value = v.fade;
      uniforms.uMouse.value.copy(v.mouse);
      uniforms.uAspect.value = v.aspect;
      group.visible = v.fade > 0.002;
      const tw = v.r * 0.42;
      for (const { uu, m } of tags) {
        const a = Math.PI / 2 - uu * Math.PI * 2;
        const out = v.r * (uu === 0 ? 1.2 : 1.32);
        m.position.set(v.centre.x + Math.cos(a) * out, v.centre.y + Math.sin(a) * out, 0.1);
        m.scale.set(tw, tw / 4, 1);
        // each label shows once the vine has reached it (the 0 min label until the circle closes)
        const shown = uu === 0 ? 1 - THREE.MathUtils.smoothstep(v.fill, 0.96, 1) : THREE.MathUtils.smoothstep(v.fill, uu - 0.02, uu + 0.04);
        m.material.opacity = v.fade * shown;
      }
      closeTag.position.set(v.centre.x, v.centre.y + v.r * 1.2, 0.1);
      closeTag.scale.set(tw, tw / 4, 1);
      closeTag.material.opacity = v.fade * THREE.MathUtils.smoothstep(v.fill, 0.96, 1);
    },
    dispose() {
      tags.forEach((x) => x.tex.dispose());
      closeTex.dispose();
    },
  };
}
