import * as THREE from "three";

/**
 * The hero's creature: a whole cannabis plant in translucent, iridescent glass, moving the way the Noomo Labs
 * jellyfish did:
 *   - the pulse: on every beat the fan leaves open out and curl back, then relax (the bell's contraction);
 *     the beat rises up the stalk as a wave, from the lowest leaves to the crown
 *   - the swim: it lifts a little on each beat, sways and turns slowly in 3D, and follows the cursor
 * A tapering stalk, pairs of fan leaves (the Cosmos mark's seven leaflets, smaller toward the top), a crown
 * and short roots. Glowing glass: light over the night sky, a green tint where it passes in front of the letters.
 */

// leaflets of a fan leaf: angle (degrees, 90 = along the leaf's axis) and relative length
const SEVEN: [number, number][] = [
  [90, 1],
  [52, 0.88],
  [128, 0.88],
  [14, 0.7],
  [166, 0.7],
  [-22, 0.5],
  [202, 0.5],
];
const FIVE: [number, number][] = [
  [90, 1],
  [50, 0.82],
  [130, 0.82],
  [12, 0.58],
  [168, 0.58],
];
const LEAFLET = 0.86; // the top leaflet's length on a full-size fan leaf

// pairs of fan leaves up the stalk: where (0 base .. 1 tip), size, how far they lean out (deg), leaflets, turn
const NODES = [
  { u: 0.16, size: 1, tilt: 84, seven: true, yaw: 0 },
  { u: 0.34, size: 0.86, tilt: 74, seven: true, yaw: 0.3 },
  { u: 0.51, size: 0.7, tilt: 63, seven: true, yaw: -0.05 },
  { u: 0.66, size: 0.54, tilt: 52, seven: false, yaw: 0.28 },
  { u: 0.8, size: 0.4, tilt: 42, seven: false, yaw: 0 },
  { u: 0.91, size: 0.28, tilt: 32, seven: false, yaw: 0.25 },
];

const BLADE_VS = /* glsl */ `
uniform float uTime;
attribute float aAng;
attribute float aLen;
attribute float aK;
attribute float aDelay;
varying float vT;
varying float vU;
varying vec3 vView;
void main(){
  float pulse = pow(0.5 + 0.5 * sin(uTime * 1.55 - aDelay), 2.2);
  float t = position.y + 0.5;                  // 0 at the base, 1 at the tip
  float u = position.x * 2.0;                  // -1 .. 1 across the blade
  float L = aLen;
  // a long serrated blade: widest just past the middle, teeth leaning toward the tip
  float w = L * 0.125 * pow(sin(3.14159 * pow(t, 0.78)), 0.85);
  float saw = fract(t * 15.0 + 0.2);
  w *= 0.84 + 0.16 * saw * smoothstep(0.06, 0.18, t);
  vec3 p = vec3(u * w, t * L, 0.0);
  // it curls back along its length and cups across, more on each beat; the tips flutter
  p.z -= L * t * t * (0.16 + 0.2 * pulse);
  p.z += L * 0.05 * u * u;
  p.z += sin(t * 7.0 - uTime * 2.2 + aK * 1.3) * 0.025 * t;
  p.x += sin(t * 5.0 - uTime * 1.6 + aK) * 0.018 * t;
  // the fan opens on the beat
  float a = aAng * (1.0 + 0.09 * pulse);
  float c = cos(a), s = sin(a);
  p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  p.z -= abs(sin(aAng)) * t * L * 0.22;        // side leaflets droop back
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vT = t;
  vU = u;
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const BLADE_FS = /* glsl */ `
uniform float uTime;
uniform float uFade;
uniform vec3 uLeaf;
uniform vec3 uPale;
uniform vec3 uGold;
uniform vec3 uViolet;
varying float vT;
varying float vU;
varying vec3 vView;
void main(){
  vec3 n = normalize(cross(dFdx(vView), dFdy(vView)));
  vec3 v = normalize(-vView);
  float f = pow(1.0 - abs(dot(n, v)), 1.6);
  // thin-film colours, like the jellyfish's bell
  vec3 iri = 0.5 + 0.5 * cos(6.2831 * (f * 0.8 + vT * 0.45 + uTime * 0.05 + vec3(0.0, 0.33, 0.67)));
  vec3 base = mix(uLeaf, uPale, vT * 0.45);
  float mid = smoothstep(0.1, 0.0, abs(vU));                                        // the midrib
  float veins = smoothstep(0.9, 1.0, sin(vT * 28.0 - abs(vU) * 6.5)) * (1.0 - abs(vU)) * smoothstep(0.05, 0.2, vT);
  float edge = smoothstep(0.7, 1.0, abs(vU));
  float tip = smoothstep(0.85, 1.0, vT);
  vec3 col = base * 0.12 + mix(base, iri, 0.45) * f * 1.25 + base * (mid * 0.6 + veins * 0.3) + uGold * (edge * 0.35 + tip * 0.4) + uViolet * f * 0.25;
  float a = (0.09 + f * 0.8 + mid * 0.38 + veins * 0.18 + edge * 0.2) * uFade;
  // glass, not just light: it glows over the night and tints the white letters it passes in front of
  gl_FragColor = vec4(col * a, min(1.0, a * 1.7));
}`;

const STEM_VS = /* glsl */ `
varying vec3 vN;
varying vec3 vView;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vView = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const STEM_FS = /* glsl */ `
uniform vec3 uColor;
uniform float uFade;
uniform float uAlpha;
varying vec3 vN;
varying vec3 vView;
void main(){
  float f = pow(1.0 - abs(dot(normalize(vN), vView)), 1.5);
  float a = (0.14 + 0.75 * f) * uFade * uAlpha;
  gl_FragColor = vec4(uColor * 1.2 * a, min(1.0, a * 1.5));
}`;

const additive = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
} as const;

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,0.9)");
  grd.addColorStop(0.3, "rgba(255,255,255,0.3)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** one fan leaf: every leaflet a strip of the same grid, merged so the leaf is a single draw */
function fanLeafGeometry(leaflets: [number, number][], seed: number, delay: number, small: boolean) {
  const SX = small ? 4 : 6;
  const SY = small ? 32 : 48;
  const pos: number[] = [], ang: number[] = [], len: number[] = [], k: number[] = [], del: number[] = [], idx: number[] = [];
  leaflets.forEach(([deg, l], b) => {
    const o = pos.length / 3;
    for (let y = 0; y <= SY; y++)
      for (let x = 0; x <= SX; x++) {
        pos.push(x / SX - 0.5, y / SY - 0.5, 0);
        ang.push(((deg - 90) * Math.PI) / 180);
        len.push(l * LEAFLET);
        k.push(seed + b);
        del.push(delay);
      }
    for (let y = 0; y < SY; y++)
      for (let x = 0; x < SX; x++) {
        const a = o + y * (SX + 1) + x;
        const c = a + SX + 1;
        idx.push(a, c, a + 1, a + 1, c, c + 1);
      }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aAng", new THREE.Float32BufferAttribute(ang, 1));
  g.setAttribute("aLen", new THREE.Float32BufferAttribute(len, 1));
  g.setAttribute("aK", new THREE.Float32BufferAttribute(k, 1));
  g.setAttribute("aDelay", new THREE.Float32BufferAttribute(del, 1));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.3, 0), 1);
  return g;
}

/** a tube whose radius narrows from r0 at its start to r1 at its end */
function taperedTube(curve: THREE.Curve<THREE.Vector3>, seg: number, r0: number, r1: number, radial: number) {
  const g = new THREE.TubeGeometry(curve, seg, 1, radial, false);
  const p = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i);
    curve.getPointAt(u, c);
    v.fromBufferAttribute(p, i).sub(c).multiplyScalar(r0 + (r1 - r0) * u).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export type Creature = { group: THREE.Group; update: (t: number, fade: number) => void; dispose: () => void };

export function createLeaf(small: boolean): Creature {
  const group = new THREE.Group();
  const uTime = { value: 0 };
  const uFade = { value: 1 };
  const colours = {
    uLeaf: { value: new THREE.Color(0.62, 0.85, 0.42) },
    uPale: { value: new THREE.Color(0.9, 0.97, 0.86) },
    uGold: { value: new THREE.Color(1.0, 0.8, 0.5) },
    uViolet: { value: new THREE.Color(0.55, 0.5, 1.0) },
  };
  const geos: THREE.BufferGeometry[] = [];
  const bladeMat = new THREE.ShaderMaterial({ uniforms: { uTime, uFade, ...colours }, vertexShader: BLADE_VS, fragmentShader: BLADE_FS, side: THREE.DoubleSide, ...additive });
  const stemMat = new THREE.ShaderMaterial({ uniforms: { uFade, uColor: colours.uLeaf, uAlpha: { value: 1 } }, vertexShader: STEM_VS, fragmentShader: STEM_FS, ...additive });
  const rootMat = new THREE.ShaderMaterial({ uniforms: { uFade, uColor: { value: new THREE.Color(0.95, 0.78, 0.5) }, uAlpha: { value: 0.55 } }, vertexShader: STEM_VS, fragmentShader: STEM_FS, ...additive });
  const mats = [bladeMat, stemMat, rootMat];

  // the stalk, with a gentle S-curve, narrowing toward the tip
  const BASE = -1.2;
  const stalk = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, BASE, 0),
    new THREE.Vector3(0.035, -0.6, 0.02),
    new THREE.Vector3(-0.02, 0, 0),
    new THREE.Vector3(0.025, 0.6, -0.02),
    new THREE.Vector3(0, 1.1, 0),
  ]);
  const stalkGeo = taperedTube(stalk, 64, 0.034, 0.008, 8);
  geos.push(stalkGeo);
  group.add(new THREE.Mesh(stalkGeo, stemMat));

  // fan leaves: each sits on a short stalk (petiole) on a pivot that leans out from the node
  type Leaf = { pivot: THREE.Group; side: number; tilt: number; delay: number; seed: number };
  const leaves: Leaf[] = [];
  const addLeaf = (node: THREE.Group, side: number, size: number, tilt: number, leaflets: [number, number][], delay: number, seed: number) => {
    const pivot = new THREE.Group();
    pivot.rotation.z = -side * tilt;
    node.add(pivot);
    const plen = 0.06 + 0.2 * size;
    const petiole = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * 0.01, plen * 0.55, 0.01), new THREE.Vector3(0, plen, 0)]);
    const pg = taperedTube(petiole, 8, 0.012 * Math.max(size, 0.5), 0.007, 5);
    geos.push(pg);
    pivot.add(new THREE.Mesh(pg, stemMat));
    const lg = fanLeafGeometry(leaflets, seed, delay, small);
    geos.push(lg);
    const leaf = new THREE.Mesh(lg, bladeMat);
    leaf.position.y = plen;
    leaf.rotation.x = 0.1 + 0.15 * (1 - size); // faces a little up; the smaller ones lean back more
    leaf.scale.setScalar(size);
    pivot.add(leaf);
    leaves.push({ pivot, side, tilt, delay, seed });
  };
  NODES.forEach((n, i) => {
    const node = new THREE.Group();
    node.position.copy(stalk.getPointAt(n.u));
    node.rotation.y = n.yaw;
    group.add(node);
    const tilt = (n.tilt * Math.PI) / 180;
    // the beat climbs the stalk: lower leaves open first
    const delay = n.u * 1.3;
    addLeaf(node, 1, n.size, tilt, n.seven ? SEVEN : FIVE, delay, i * 13);
    addLeaf(node, -1, n.size * 0.96, tilt * 1.04, n.seven ? SEVEN : FIVE, delay + 0.08, i * 13 + 7);
  });
  // the crown: one upright leaf at the tip
  const crown = new THREE.Group();
  crown.position.copy(stalk.getPointAt(1));
  group.add(crown);
  addLeaf(crown, 1, 0.36, 0.04, FIVE, 1.4, 99);

  // short roots, fanning down from the base
  const ROOTS = small ? 6 : 9;
  for (let i = 0; i < ROOTS; i++) {
    const a = -1.15 + (2.3 * i) / (ROOTS - 1) + (Math.random() - 0.5) * 0.2;
    const l = 0.2 + Math.random() * 0.22 * (1 - Math.abs(a) * 0.3);
    const z = (Math.random() - 0.5) * 0.12;
    const dir = new THREE.Vector3(Math.sin(a), -Math.cos(a), z);
    const root = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, BASE + 0.02, 0),
      new THREE.Vector3(dir.x * l * 0.45 + (Math.random() - 0.5) * 0.03, BASE + dir.y * l * 0.5, dir.z * l * 0.5),
      new THREE.Vector3(dir.x * l, BASE + dir.y * l * 0.85, dir.z * l),
    ]);
    const rg = taperedTube(root, 14, 0.011, 0.002, 4);
    geos.push(rg);
    group.add(new THREE.Mesh(rg, rootMat));
  }

  // soft light at the crown and along the stalk
  const glowTex = glowTexture();
  const crownGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xd8f0b0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.3 }));
  crownGlow.scale.set(1.2, 1.2, 1);
  crownGlow.position.set(0, 0.85, 0);
  const bodyGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xb8d890, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.12 }));
  bodyGlow.scale.set(2.6, 3.2, 1);
  bodyGlow.position.set(0, -0.1, -0.2);
  group.add(crownGlow, bodyGlow);

  // its face turned a little up toward the light
  group.rotation.x = -0.12;

  return {
    group,
    update(t, fade) {
      uTime.value = t;
      uFade.value = fade;
      group.visible = fade > 0.002;
      const beat = Math.pow(0.5 + 0.5 * Math.sin(t * 1.55), 2.2);
      crownGlow.material.opacity = 0.3 * fade * (0.8 + 0.4 * beat);
      bodyGlow.material.opacity = 0.12 * fade;
      // the leaves lift and spread on their beat and sway on their own
      for (const l of leaves) {
        const p = Math.pow(0.5 + 0.5 * Math.sin(t * 1.55 - l.delay), 2.2);
        l.pivot.rotation.z = -l.side * l.tilt * (1 + 0.07 * p) + Math.sin(t * 0.8 + l.seed) * 0.045;
        l.pivot.rotation.x = Math.sin(t * 0.65 + l.seed * 0.7) * 0.06;
      }
    },
    dispose() {
      mats.forEach((m) => m.dispose());
      geos.forEach((g) => g.dispose());
      glowTex.dispose();
      crownGlow.material.dispose();
      bodyGlow.material.dispose();
    },
  };
}
