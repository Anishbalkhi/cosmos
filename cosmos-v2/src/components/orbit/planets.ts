import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { NOISE } from "../space/noise";
import { createSky } from "../space/sky";
import { ATMO_FRAG, ATMO_VERT, PLANET_FRAG, PLANET_VERT } from "../space/planetShaders";
import { makePouch, type PouchFace } from "../pouch/pouch";
import { precompile } from "../three/precompile";

/**
 * The range's fly-in, as five planets in place of the Mossline video (the user's request, 2 Dec 2026): one for each
 * product, in the pack's colours: a blue ocean world with clouds (Space Elevator), a grey cratered moon (Lunar
 * Landing), a rust desert world inside a belt of rocks (Asteroid Belt), a black lava world with glowing cracks (Event
 * Horizon) and a green and gold ringed gas giant (Nirvana Bites). The camera starts wide on the system and, as the
 * story scrolls, zooms in on each planet in turn, the way the video pushed in, pulling back between them.
 *
 * Every surface is drawn by its own shader from 3D noise (no textures to download): craters, seas, clouds, cracks
 * and cloud bands, with bump lighting, a soft atmosphere at the limb, ring shadows on the giant and the giant's shadow
 * on its rings. Fine detail fades out with distance, so far planets stay cheap and only the ground under the camera
 * at the landing gets the smallest craters.
 */

export const PLANET_SLUGS = ["space-elevator", "lunar-landing", "asteroid-belt", "event-horizon", "nirvana-bites"] as const;

export type PlanetScene = {
  /**
   * places the camera on its tour and draws. `pos` runs -1..4: -1 is the wide view of the system, 0..4 is close in on
   * that planet (in PLANET_SLUGS order), and fractions are the flight between two of them. `creep` (0..1) eases the
   * camera a little closer while it holds on a planet. sx, sy: the pointer, -0.5..0.5.
   */
  frame(t: number, pos: number, creep: number, sx: number, sy: number): void;
  /** a planet's centre on screen, in CSS px, from the last frame */
  project(i: number): { x: number; y: number; r: number; on: boolean };
  /** a point on screen for a world position (used for a spot on the moon's ground) */
  projectPoint(p: { x: number; y: number; z: number }): { x: number; y: number; on: boolean };
  /** each product's pack face (in tour order), drawn on a canvas, and its pack colour: they float by their planets */
  setPacks(faces: PouchFace[]): void;
  ready: Promise<void>;
  resize(): void;
  dispose(): void;
};


// the giant's rings, with the giant's shadow on them
const RING_VERT = /* glsl */ `
uniform vec3 uSunW;
varying vec3 vP;
varying vec3 vSun;
varying vec3 vView;
void main() {
  vP = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  mat3 Rt = transpose(mat3(modelMatrix));
  vSun = normalize(Rt * uSunW);
  vView = normalize(Rt * (cameraPosition - wp.xyz));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const RING_FRAG = /* glsl */ `
uniform float uSunI;
uniform vec2 uRing;
varying vec3 vP;
varying vec3 vSun;
varying vec3 vView;
${NOISE}
vec3 srgb(vec3 c) { return pow(c, vec3(2.2)); }
float ringDensity(float r) {
  float t = (r - uRing.x) / (uRing.y - uRing.x);
  if (t < 0.0 || t > 1.0) return 0.0;
  float d = 0.55 + 0.28 * snoise(vec3(r * 26.0, 0.5, 0.0)) + 0.17 * snoise(vec3(r * 90.0, 2.0, 0.0));
  d *= smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.9, 1.0, t));
  d *= 0.12 + 0.88 * smoothstep(0.012, 0.03, abs(t - 0.63));
  d *= mix(0.55, 1.0, smoothstep(0.2, 0.35, t));
  return clamp(d, 0.0, 1.0);
}
void main() {
  float r = length(vP.xz);
  float d = ringDensity(r);
  if (d < 0.01) discard;
  vec3 L = normalize(vSun);
  float t = (r - uRing.x) / (uRing.y - uRing.x);
  vec3 c = mix(srgb(vec3(0.78, 0.74, 0.6)), srgb(vec3(0.5, 0.55, 0.4)), 0.5 + 0.5 * snoise(vec3(r * 12.0, 7.0, 0.0)));
  c = mix(c, srgb(vec3(0.93, 0.8, 0.5)), smoothstep(0.55, 0.9, t) * 0.5);
  // lit side vs the side away from the sun, which only glows through
  float sameSide = step(0.0, L.y * vView.y);
  float lit = mix(0.25, 1.0, sameSide) * (0.35 + 0.65 * abs(L.y));
  // the planet's shadow (a unit sphere at the centre)
  float b = dot(vP, L);
  float closest = sqrt(max(dot(vP, vP) - b * b, 0.0));
  float sh = b < 0.0 ? smoothstep(0.96, 1.04, closest) : 1.0;
  vec3 col = c * uSunI * lit * sh;
  gl_FragColor = vec4(col, d * 0.9);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;


// ---------------------------------------------------------------------------------------------------------------
// value noise on the CPU, for the asteroid rocks' shapes
// ---------------------------------------------------------------------------------------------------------------
const hash = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
function vnoise(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const l = (a: number, b: number, k: number) => a + (b - a) * k;
  const c = (dx: number, dy: number, dz: number) => hash(xi + dx, yi + dy, zi + dz);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
function rockGeometry(seed: number) {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 2);
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  g = mergeVertices(g);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const sq = [0.7 + hash(seed, 1, 2) * 0.5, 0.6 + hash(seed, 3, 4) * 0.4, 0.8 + hash(seed, 5, 6) * 0.4];
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = vnoise(v.x * 1.6 + seed, v.y * 1.6, v.z * 1.6) * 0.5 + vnoise(v.x * 4 + seed, v.y * 4, v.z * 4) * 0.18;
    v.multiplyScalar(0.75 + n);
    pos.setXYZ(i, v.x * sq[0], v.y * sq[1], v.z * sq[2]);
  }
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------------------------------------------------------
// the system
// ---------------------------------------------------------------------------------------------------------------
type Spec = {
  slug: (typeof PLANET_SLUGS)[number];
  kind: number;
  R: number;
  // where it hangs, seen from the landing spot: degrees right, degrees up, distance
  az: number;
  el: number;
  dist: number;
  spin: number;
  tilt: [number, number];
  atmo: string;
  dusk: string;
  haze: number;
  glow: number;
  seg: number;
};

const SPECS: Spec[] = [
  { slug: "space-elevator", kind: 2, R: 1.5, az: -8, el: 11.5, dist: 19, spin: 0.018, tilt: [0.2, 0.41], atmo: "#4f8dff", dusk: "#ff9a5a", haze: 0.85, glow: 2.4, seg: 128 },
  { slug: "lunar-landing", kind: 0, R: 1, az: 0, el: 0, dist: 0, spin: 0.004, tilt: [0, 0.1], atmo: "#000000", dusk: "#000000", haze: 0, glow: 0, seg: 320 },
  { slug: "asteroid-belt", kind: 1, R: 0.8, az: 23, el: 1.5, dist: 9, spin: 0.03, tilt: [-0.18, 0.34], atmo: "#e9a07a", dusk: "#c9876a", haze: 0.35, glow: 0.9, seg: 128 },
  { slug: "event-horizon", kind: 3, R: 0.95, az: -24, el: 0.5, dist: 11, spin: 0.025, tilt: [0.1, -0.2], atmo: "#ff6a1e", dusk: "#b8320a", haze: 0.4, glow: 1.3, seg: 128 },
  { slug: "nirvana-bites", kind: 4, R: 4.1, az: 16, el: 13, dist: 36, spin: 0.012, tilt: [0.32, 0.22], atmo: "#e8e0a8", dusk: "#f2c95c", haze: 0.5, glow: 1.0, seg: 160 },
];

// the planets hang at fixed angles from this point just above the moon
const LAND = new THREE.Vector3(0, 1.045, 0.2);
// the wide opening view of the whole system
const START = new THREE.Vector3(0, 0.25, 8.6);
const START_LOOK = new THREE.Vector3(0.4, 1.0, -8);
// how close the camera comes to each planet, in planet radii (the ringed and belted ones need more room)
const CLOSE = [3.3, 3.1, 3.7, 3.1, 4.9];
const SUN = new THREE.Vector3(0.86, 0.32, 0.4).normalize();
const SUN_I = 2.7;

export function createPlanetScene(canvas: HTMLCanvasElement): PlanetScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  // (shader compile errors are only looked for while developing: the check makes the page wait for each compile)
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.setClearColor(0x000000, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.004, 900);

  scene.add(new THREE.AmbientLight(0xffffff, 0.04));
  const sunLight = new THREE.DirectionalLight(0xffffff, SUN_I);
  sunLight.position.copy(SUN).multiplyScalar(50);
  scene.add(sunLight);

  // ---- the sky: galaxy band and stars (shared with the whole site), following the camera so it sits at infinity ----
  const skyObj = createSky();
  const sky = skyObj.group;
  scene.add(sky);

  // ---- the planets ----
  type Body = { spec: Spec; group: THREE.Group; surface: THREE.Mesh; mat: THREE.ShaderMaterial; belt?: THREE.Group };
  const bodies: Body[] = SPECS.map((spec) => {
    const group = new THREE.Group();
    group.scale.setScalar(spec.R);
    group.rotation.set(spec.tilt[0], 0, spec.tilt[1]);
    scene.add(group);
    const mat = new THREE.ShaderMaterial({
      vertexShader: PLANET_VERT,
      fragmentShader: PLANET_FRAG,
      defines: { KIND: spec.kind },
      uniforms: {
        uSunW: { value: SUN },
        uTime: { value: 0 },
        uSunI: { value: SUN_I },
        uAtmo: { value: new THREE.Color(spec.atmo) },
        uHaze: { value: spec.haze },
        uFade: { value: 1 },
        uRing: { value: new THREE.Vector2(1.32, 2.25) },
      },
    });
    const surface = new THREE.Mesh(new THREE.SphereGeometry(1, spec.seg, spec.seg / 2), mat);
    group.add(surface);
    if (spec.glow > 0) {
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(spec.kind === 4 ? 1.025 : 1.04, 96, 48),
        new THREE.ShaderMaterial({
          vertexShader: ATMO_VERT,
          fragmentShader: ATMO_FRAG,
          uniforms: { uSunW: { value: SUN }, uColor: { value: new THREE.Color(spec.atmo) }, uDusk: { value: new THREE.Color(spec.dusk) }, uStrength: { value: spec.glow } },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      group.add(shell);
    }
    const body: Body = { spec, group, surface, mat };
    if (spec.kind === 4) {
      const rg = new THREE.RingGeometry(1.32, 2.25, 256, 1);
      rg.rotateX(-Math.PI / 2);
      const ring = new THREE.Mesh(
        rg,
        new THREE.ShaderMaterial({
          vertexShader: RING_VERT,
          fragmentShader: RING_FRAG,
          uniforms: { uSunW: { value: SUN }, uSunI: { value: SUN_I }, uRing: { value: new THREE.Vector2(1.32, 2.25) } },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      group.add(ring);
    }
    if (spec.kind === 1) {
      // the belt of rocks around the rust world
      const belt = new THREE.Group();
      const r = rng(7);
      const rockMat = new THREE.MeshStandardMaterial({ color: "#8a4a30", roughness: 0.95, metalness: 0, flatShading: true });
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      const s = new THREE.Vector3();
      const t = new THREE.Vector3();
      for (let k = 0; k < 3; k++) {
        const n = 150;
        const inst = new THREE.InstancedMesh(rockGeometry(k * 13 + 3), rockMat, n);
        for (let i = 0; i < n; i++) {
          const a = r() * Math.PI * 2;
          const rad = 1.55 + Math.pow(r(), 0.8) * 0.8;
          t.set(Math.cos(a) * rad, (r() - 0.5) * 0.06, Math.sin(a) * rad);
          e.set(r() * 6.3, r() * 6.3, r() * 6.3);
          q.setFromEuler(e);
          s.setScalar(0.008 + Math.pow(r(), 3) * 0.05);
          m.compose(t, q, s);
          inst.setMatrixAt(i, m);
        }
        belt.add(inst);
      }
      group.add(belt);
      body.belt = belt;
    }
    return body;
  });

  // ---- layout: the planets hang at fixed angles from the landing spot; narrow screens pull them in ----
  let W = 1, H = 1;
  let baseFov = 40;
  const place = () => {
    const aspect = W / H;
    const squeeze = Math.min(1, Math.max(0.5, aspect / 1.45));
    for (const b of bodies) {
      const s = b.spec;
      if (!s.dist) continue;
      const az = THREE.MathUtils.degToRad(s.az * squeeze);
      const el = THREE.MathUtils.degToRad(s.el);
      b.group.position.set(LAND.x + s.dist * Math.sin(az) * Math.cos(el), LAND.y + s.dist * Math.sin(el), LAND.z - s.dist * Math.cos(az) * Math.cos(el));
    }
    baseFov = aspect < 1 ? 56 : 40;
    camera.fov = baseFov;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  };
  const resize = () => {
    W = Math.max(1, canvas.clientWidth);
    H = Math.max(1, canvas.clientHeight);
    const pr = Math.min(window.devicePixelRatio || 1, 1.25);
    renderer.setPixelRatio(pr);
    renderer.setSize(W, H, false);
    skyObj.setPixelRatio(pr);
    place();
  };
  resize();

  // ---- the tour: a view close in on each planet, each from its own angle, and a flight between each two that pulls
  // back, then zooms in ----
  type View = { pos: THREE.Vector3; look: THREE.Vector3; up: THREE.Vector3; face: THREE.Vector3 };
  const UP = new THREE.Vector3(0, 1, 0);
  // the base view looks from a little off the sun, so a planet shows mostly day with its terminator toward one edge
  const BASE = new THREE.Vector3().copy(SUN).multiplyScalar(0.32).add(new THREE.Vector3(0, 0.12, 0.9)).normalize();
  // each planet's own angle on top of that: degrees around (yaw), above or below (pitch), and a tilt of the camera
  // (roll). The belted world is seen from above so its belt opens out; the lava world from its night side, where
  // its cracks glow; the giant from under its rings
  const ANGLES = [
    { yaw: -20, pitch: 12, roll: -7 },
    { yaw: 28, pitch: -14, roll: 9 },
    { yaw: -12, pitch: 30, roll: -10 },
    { yaw: -55, pitch: 6, roll: 6 },
    { yaw: 22, pitch: -22, roll: -8 },
  ];
  const STOPS = ANGLES.map((a) => {
    const face = BASE.clone().applyAxisAngle(UP, THREE.MathUtils.degToRad(a.yaw));
    const side = new THREE.Vector3().crossVectors(face, UP).normalize();
    face.applyAxisAngle(side, THREE.MathUtils.degToRad(-a.pitch)).normalize();
    const right = new THREE.Vector3().crossVectors(face.clone().negate(), UP).normalize();
    const up = UP.clone().applyAxisAngle(face, THREE.MathUtils.degToRad(a.roll)).normalize();
    return { face, right, up };
  });
  const mkView = (): View => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), up: new THREE.Vector3(), face: new THREE.Vector3() });
  const A = mkView();
  const B = mkView();
  const P = mkView();
  const mid = new THREE.Vector3();
  const look = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const viewOf = (i: number, creep: number, out: View) => {
    if (i < 0) {
      out.pos.copy(START);
      out.look.copy(START_LOOK);
      out.up.copy(UP);
      out.face.copy(BASE);
      return out;
    }
    const b = bodies[i];
    const C = b.group.position;
    const R = b.spec.R;
    const s = STOPS[i];
    const tall = W / H < 1;
    out.face.copy(s.face);
    out.up.copy(s.up);
    out.pos.copy(C).addScaledVector(s.face, R * CLOSE[i] * (tall ? 1.55 : 1) * (1 - 0.1 * creep));
    // the planet sits to one side, leaving the other for its words (left, right, left...); on tall screens, up top
    if (tall) out.look.copy(C).addScaledVector(s.up, -R * 0.95);
    else out.look.copy(C).addScaledVector(s.right, (i % 2 === 0 ? 1 : -1) * R * 0.9);
    return out;
  };
  const easeIO = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  let flight = 0;
  const setCamera = (pos: number, creep: number, sx: number, sy: number) => {
    const p = Math.min(4, Math.max(-1, pos));
    const i = Math.min(3, Math.floor(p));
    const f = p - i;
    flight = Math.sin(Math.PI * Math.max(0, Math.min(1, f)));
    // a flight leaves where the last hold ended (crept all the way in) and arrives where the next hold starts
    viewOf(i, f === 0 ? creep : 1, A);
    if (f <= 0) {
      camera.position.copy(A.pos);
      look.copy(A.look);
      camera.up.copy(A.up);
    } else {
      viewOf(i + 1, f >= 1 ? creep : 0, B);
      const e = easeIO(f);
      // a curve that swings out toward the viewer between the two planets: it reads as pulling back, then zooming in
      tmp.addVectors(A.face, B.face).normalize();
      mid.addVectors(A.pos, B.pos).multiplyScalar(0.5).addScaledVector(tmp, A.pos.distanceTo(B.pos) * 0.45);
      const u = 1 - e;
      camera.position.copy(A.pos).multiplyScalar(u * u).addScaledVector(mid, 2 * u * e).addScaledVector(B.pos, e * e);
      look.lerpVectors(A.look, B.look, easeIO(Math.min(1, f * 1.2)));
      // the camera banks from one planet's tilt to the next, a little past it mid-flight
      camera.up.lerpVectors(A.up, B.up, e).addScaledVector(tmp.crossVectors(A.face, B.face), 0.6 * flight).normalize();
    }
    // the lens widens a little in flight
    const fov = baseFov + 9 * flight;
    if (Math.abs(camera.fov - fov) > 1e-4) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    // the pointer sways the camera a little
    const amp = camera.position.distanceTo(look) * 0.02;
    tmp.crossVectors(tmp.subVectors(look, camera.position).normalize(), camera.up).normalize();
    camera.position.addScaledVector(tmp, sx * amp * 1.6).addScaledVector(camera.up, -sy * amp);
    // never inside a planet
    for (const b of bodies) {
      tmp.subVectors(camera.position, b.group.position);
      const min = b.spec.R * 1.2;
      if (tmp.length() < min) camera.position.copy(b.group.position).addScaledVector(tmp.normalize(), min);
    }
    camera.lookAt(look);
    sky.position.copy(camera.position);
  };
  setCamera(-1, 0, 0, 0);

  // ---- a light that rides with the camera: fills the packs (and the belt's rocks) on whatever side we see ----
  const fill = new THREE.DirectionalLight(0xffffff, 1.3);
  scene.add(fill, fill.target);
  scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x1a1410, 0.35));

  // ---- the products: each one's pack floats in front of its planet while the camera holds there ----
  type Pack = { group: THREE.Group; tilt: THREE.Group };
  const packs: Pack[] = [];
  // the real pack: a stand-up pouch (the user's packaging video, 3 Dec 2026), with the product's face on its front.
  // Matte and outside the film curve, so it shows its printed colours (the user: too much light, colours washed out)
  const setPacks = (faces: PouchFace[]) => {
    faces.forEach((f, k) => {
      const group = new THREE.Group();
      const tilt = new THREE.Group();
      group.add(tilt);
      const body = makePouch(f);
      body.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined;
        if (!m) return;
        m.toneMapped = false;
        if ("clearcoat" in m) {
          m.clearcoat = 0;
          m.roughness = 0.62;
        }
      });
      tilt.add(body);
      group.visible = false;
      scene.add(group);
      packs[k] = { group, tilt };
    });
    // their shaders are prepared now, in idle moments, not the first time a pack comes into view (that froze the tour)
    for (const pk of packs) if (pk) void precompile(renderer, pk.group, camera, () => !gone, scene);
  };
  const packAt = (k: number, t: number, pos: number) => {
    const pk = packs[k];
    if (!pk) return;
    const vis = Math.max(0, 1 - Math.abs(pos - k) * 1.8);
    pk.group.visible = vis > 0.001;
    if (!pk.group.visible) return;
    // where it hangs: part of the way from the hold's camera to the planet, in front of the planet's edge
    viewOf(k, 0.5, P);
    const tall = W / H < 1;
    tmp.subVectors(P.look, P.pos).normalize();
    const d = P.pos.distanceTo(bodies[k].group.position) * (tall ? 0.5 : 0.55);
    const right = tmp.clone().cross(P.up).normalize();
    pk.group.position.copy(P.pos).addScaledVector(tmp, d).addScaledVector(P.up, d * (tall ? -0.02 : 0.06) + Math.sin(t * 0.9 + k) * d * 0.012);
    if (tall) pk.group.position.addScaledVector(right, d * 0.2);
    pk.group.up.copy(P.up);
    pk.group.lookAt(P.pos);
    const e = easeIO(vis);
    pk.group.scale.setScalar(d * (tall ? 0.17 : 0.19) * (0.35 + 0.65 * e));
    // it swings in, then sways
    pk.tilt.rotation.set(Math.sin(t * 0.45 + k) * 0.12 - 0.08, (1 - e) * 2.4 + Math.sin(t * 0.6 + k) * 0.28 + (k % 2 === 0 ? -0.22 : 0.22), Math.sin(t * 0.5 + k) * 0.06);
  };

  // ---- streaks of passing dust in flight: what makes the scroll feel like speed ----
  const STREAKS = 900;
  const BOX = 30;
  const sPos = new Float32Array(STREAKS * 6);
  const sEnd = new Float32Array(STREAKS * 2);
  {
    const r = rng(99);
    for (let k = 0; k < STREAKS; k++) {
      const x = (r() - 0.5) * BOX, y = (r() - 0.5) * BOX, z = (r() - 0.5) * BOX;
      sPos.set([x, y, z, x, y, z], k * 6);
      sEnd.set([0, 1], k * 2);
    }
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute("aEnd", new THREE.BufferAttribute(sEnd, 1));
  const sMat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      uniform vec3 uCam;
      uniform vec3 uVel;
      uniform float uBox;
      uniform float uAlpha;
      attribute float aEnd;
      varying float vA;
      void main() {
        vec3 p = mod(position - uCam + 0.5 * uBox, uBox) - 0.5 * uBox;
        float d = length(p);
        vA = uAlpha * (1.0 - aEnd) * smoothstep(0.5 * uBox, 0.2 * uBox, d) * smoothstep(0.2, 1.2, d);
        gl_Position = projectionMatrix * viewMatrix * vec4(uCam + p - uVel * aEnd, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        gl_FragColor = vec4(vec3(0.75, 0.85, 1.0) * vA, 1.0);
      }`,
    uniforms: { uCam: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uBox: { value: BOX }, uAlpha: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const streaks = new THREE.LineSegments(sGeo, sMat);
  streaks.frustumCulled = false;
  scene.add(streaks);
  const lastCam = new THREE.Vector3().copy(camera.position);
  const vel = new THREE.Vector3();
  let lastT = -1;

  const ready = renderer.compileAsync(scene, camera).then(() => undefined);

  const frame = (t: number, pos: number, creep: number, sx: number, sy: number) => {
    setCamera(pos, creep, sx, sy);
    for (const b of bodies) {
      b.surface.rotation.y = t * b.spec.spin;
      b.mat.uniforms.uTime.value = t;
      if (b.belt) b.belt.rotation.y = -t * 0.02;
    }
    for (let k = 0; k < packs.length; k++) packAt(k, t, pos);
    fill.position.copy(camera.position);
    fill.target.position.copy(look);
    // the camera's speed draws the streaks: their length follows it, and they only show in flight
    const dt = lastT < 0 ? 0.016 : Math.min(0.1, Math.max(0.001, t - lastT));
    lastT = t;
    tmp.subVectors(camera.position, lastCam).divideScalar(dt);
    lastCam.copy(camera.position);
    vel.lerp(tmp, 0.25);
    const speed = vel.length();
    sMat.uniforms.uCam.value.copy(camera.position);
    sMat.uniforms.uVel.value.copy(vel).multiplyScalar(0.07);
    sMat.uniforms.uAlpha.value = Math.min(1, Math.max(0, (speed - 1.5) / 10)) * flight;
    streaks.visible = sMat.uniforms.uAlpha.value > 0.002;
    renderer.render(scene, camera);
  };

  const project = (i: number) => {
    const b = bodies[i];
    b.group.getWorldPosition(tmp);
    const dist = tmp.distanceTo(camera.position);
    const r = (Math.asin(Math.min(1, b.spec.R / dist)) / THREE.MathUtils.degToRad(camera.fov / 2)) * (H / 2);
    const out = projectPoint(tmp);
    return { ...out, r };
  };
  const pt = new THREE.Vector3();
  const projectPoint = (p: { x: number; y: number; z: number }) => {
    pt.set(p.x, p.y, p.z);
    tmp.copy(pt).applyMatrix4(camera.matrixWorldInverse);
    const front = tmp.z < 0;
    tmp.copy(pt).project(camera);
    return { x: ((tmp.x + 1) / 2) * W, y: ((1 - tmp.y) / 2) * H, on: front && Math.abs(tmp.x) < 1.2 && Math.abs(tmp.y) < 1.2 };
  };

  let gone = false;
  const dispose = () => {
    gone = true;
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
      for (const x of mats) x.dispose();
    });
    renderer.dispose();
  };

  return { frame, project, projectPoint, setPacks, ready, resize, dispose };
}
