import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { NOISE } from "../space/noise";
import { PLANET_FRAG, PLANET_VERT } from "../space/planetShaders";

/**
 * The five things the range is named after, for the fly-in, made realistic (the user's request, 2 Dec 2026): a
 * panelled ring station with lit windows, solar wings and a space elevator's tether running down; the range's own
 * moon shader with an astronaut in a white suit and gold visor beside a cloth flag; real cratered asteroids; a black
 * hole ray-traced so its glowing disc bends up over the top and under the shadow; and dried orange and apple slices
 * among flakes of leaf.
 *
 * Lit like space: one hard warm sun, a faint cool fill, a rim from behind, and a dim studio reflection for the metal.
 *
 * One small renderer draws all five, each into its own square cell of one canvas, and copies each cell onto the
 * page's own canvas for that object, so the page can move, scale and blur each one like the prompt's rock sprites.
 */

export const OBJECT_SLUGS = ["space-elevator", "lunar-landing", "asteroid-belt", "event-horizon", "nirvana-bites"] as const;
export type ObjectSlug = (typeof OBJECT_SLUGS)[number];

const CELL = 512;
// the sun, in every object's scene
const SUN_DIR = new THREE.Vector3(-3, 3, 4).normalize();

// ---- noise on the CPU, for the rocks' shapes and the fruit's wrinkles ----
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
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v),
    l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v),
    w,
  );
}
function fbm(x: number, y: number, z: number, oct = 4) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x * f, y * f, z * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s;
}

/** a seeded random, so every visit builds the same shapes */
function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** a texture drawn on a canvas */
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, color = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** space light: a hard warm sun, a faint cool fill from all round, and a cool rim from behind */
function lit(scene: THREE.Scene, env: THREE.Texture) {
  scene.environment = env;
  scene.environmentIntensity = 0.28;
  scene.add(new THREE.HemisphereLight(0xa9b8d8, 0x241c16, 0.35));
  const key = new THREE.DirectionalLight(0xfff3e4, 3.4);
  key.position.copy(SUN_DIR).multiplyScalar(8);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfd2ff, 1.3);
  rim.position.set(4, 1.5, -4);
  scene.add(rim);
}

type Thing = { scene: THREE.Scene; camera: THREE.Camera; tick: (t: number) => void };

function frame(scene: THREE.Scene, env: THREE.Texture, fit = 1.35): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  cam.position.set(0, 0, fit / Math.tan((15 * Math.PI) / 180));
  cam.lookAt(0, 0, 0);
  lit(scene, env);
  return cam;
}

const std = (color: THREE.ColorRepresentation, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, ...o });

// ---------------------------------------------------------------------------------------------------------------
// 1. Space Elevator: a ring station at the top of a tether that runs down out of sight
// ---------------------------------------------------------------------------------------------------------------
function hullTextures() {
  // the ring's skin: u runs round the ring, v round its tube (0 is the outer equator)
  const W = 1024, H = 128;
  const r = rng(11);
  const panels: [number, number, number, number, number][] = [];
  for (let x = 0; x < W; x += 21) for (let y = 0; y < H; y += 16) panels.push([x, y, 21, 16, r()]);
  const map = canvasTex(W, H, (g) => {
    g.fillStyle = "#c3c6cb";
    g.fillRect(0, 0, W, H);
    for (const [x, y, w, h, k] of panels) {
      const v = 178 + Math.floor(k * 40);
      g.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
      g.fillRect(x + 1, y + 1, w - 2, h - 2);
    }
    // seams, and darker service bands
    g.fillStyle = "rgba(40,44,52,0.55)";
    for (let x = 0; x < W; x += 84) g.fillRect(x, 0, 3, H);
    g.fillStyle = "#5b6068";
    g.fillRect(0, 30, W, 3);
    g.fillRect(0, H - 33, W, 3);
    // window rows on the outer face, dark glass in the daylight
    g.fillStyle = "#1b2230";
    for (let x = 4; x < W; x += 12) {
      if (x % 84 < 8) continue;
      g.fillRect(x, 2, 6, 7);
      g.fillRect(x, H - 9, 6, 7);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const glow = canvasTex(W, H, (g) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, W, H);
    for (let x = 4; x < W; x += 12) {
      if (x % 84 < 8) continue;
      const on = r() > 0.28;
      if (!on) continue;
      g.fillStyle = r() > 0.15 ? "#ffd59a" : "#bcd4ff";
      g.fillRect(x + 1, 3, 4, 5);
      g.fillRect(x + 1, H - 8, 4, 5);
    }
  });
  glow.wrapS = glow.wrapT = THREE.RepeatWrapping;
  return { map, glow };
}
function solarTexture() {
  return canvasTex(256, 512, (g) => {
    g.fillStyle = "#0d1630";
    g.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 512; y += 32)
      for (let x = 0; x < 256; x += 32) {
        const k = Math.floor(18 + Math.random() * 10);
        g.fillStyle = `rgb(${k},${k + 14},${k + 52})`;
        g.fillRect(x + 2, y + 2, 28, 28);
        g.strokeStyle = "rgba(150,170,210,0.35)";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x + 16, y + 3);
        g.lineTo(x + 16, y + 29);
        g.stroke();
      }
    g.strokeStyle = "#a9adb4";
    g.lineWidth = 6;
    g.strokeRect(3, 3, 250, 506);
  });
}
function spaceElevator(env: THREE.Texture): Thing {
  const scene = new THREE.Scene();
  const camera = frame(scene, env, 1.45);
  const hull = hullTextures();
  const skin = std(0xffffff, { map: hull.map, emissiveMap: hull.glow, emissive: 0xffffff, emissiveIntensity: 1.4, roughness: 0.42, metalness: 0.55 });
  const metal = std(0xb9bdc4, { roughness: 0.35, metalness: 0.85 });
  const white = std(0xe9ebee, { roughness: 0.5, metalness: 0.25 });
  const dark = std(0x3b3f46, { roughness: 0.45, metalness: 0.7 });

  const station = new THREE.Group();
  // the habitat ring, spinning for gravity
  const habitat = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.075, 28, 180), skin);
  ring.rotation.x = Math.PI / 2;
  habitat.add(ring);
  // six truss spokes, each two rails with cross ties
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spoke = new THREE.Group();
    for (const o of [-0.018, 0.018]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.58, 6), metal);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(0.47, o, 0);
      spoke.add(rail);
    }
    for (let k = 0; k < 7; k++) {
      const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.05, 4), metal);
      tie.position.set(0.2 + k * 0.08, 0, 0);
      tie.rotation.z = k % 2 ? 0.6 : -0.6;
      spoke.add(tie);
    }
    // an elevator car on every second spoke
    if (i % 2 === 0) {
      const car = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), white);
      car.position.set(0.36, 0, 0.035);
      spoke.add(car);
    }
    spoke.rotation.y = -a;
    habitat.add(spoke);
  }
  // red and green running lights on the rim
  const navs: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const m = std(0x000000, { emissive: i % 2 ? 0xff3b30 : 0x34ff7a, emissiveIntensity: 3 });
    navs.push(m);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), m);
    l.position.set(Math.cos(a) * 0.78, 0.08, Math.sin(a) * 0.78);
    habitat.add(l);
  }
  station.add(habitat);

  // the hub and spine, which do not spin
  const core = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.22, 40), skin);
  core.add(hub);
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 16), metal);
  spine.position.y = 0.4;
  core.add(spine);
  for (const y of [-0.13, 0.13]) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.025, 40), dark);
    collar.position.y = y;
    core.add(collar);
  }
  // a docking module and its port
  const dock = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 24), white);
  dock.position.set(0, 0.06, 0.2);
  dock.rotation.x = Math.PI / 2;
  const port = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 10, 28), metal);
  port.position.set(0, 0.06, 0.29);
  core.add(dock, port);
  // two solar wings at the top of the spine, and white radiators below them
  const solar = std(0xffffff, { map: solarTexture(), roughness: 0.22, metalness: 0.65 });
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), metal);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(s * 0.1, 0.78, 0);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.006, 0.2), solar);
    wing.position.set(s * 0.5, 0.78, 0);
    wing.rotation.x = 0.35;
    const rad = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.004, 0.11), white);
    rad.position.set(s * 0.24, 0.55, 0);
    rad.rotation.z = s * 0.1;
    core.add(arm, wing, rad);
  }
  station.add(core);

  // the tether: a thin cable running down out of sight, with a climber on its way up
  const fade = canvasTex(4, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "#000");
    gr.addColorStop(0.75, "#fff");
    gr.addColorStop(1, "#fff");
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 256);
  }, false);
  const tether = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 4.2, 8, 1, true), std(0xd9dce2, { alphaMap: fade, transparent: true, roughness: 0.4, metalness: 0.6, depthWrite: false }));
  tether.position.y = -2.2;
  station.add(tether);
  const climber = new THREE.Group();
  const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 20), white);
  const podLight = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), std(0x000000, { emissive: 0xffd59a, emissiveIntensity: 3 }));
  podLight.position.set(0, 0.045, 0.03);
  climber.add(pod, podLight);
  station.add(climber);

  station.position.y = 0.1;
  station.scale.setScalar(1.3);
  scene.add(station);
  scene.rotation.set(0.38, -0.3, 0.06);
  return {
    scene,
    camera,
    tick(t) {
      habitat.rotation.y = t * 0.22;
      station.rotation.y = Math.sin(t * 0.15) * 0.25;
      station.position.y = 0.1 + Math.sin(t * 0.6) * 0.03;
      climber.position.y = -1.6 + ((t * 0.08) % 1) * 1.35;
      navs.forEach((m, i) => (m.emissiveIntensity = Math.sin(t * 3 + i * 1.7) > 0.6 ? 4 : 0.2));
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 2. Lunar Landing: the range's moon, with an astronaut beside an orange flag
// ---------------------------------------------------------------------------------------------------------------
function lunarLanding(env: THREE.Texture): Thing {
  const scene = new THREE.Scene();
  const camera = frame(scene, env, 1.5);
  const moon = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    vertexShader: PLANET_VERT,
    fragmentShader: PLANET_FRAG,
    defines: { KIND: 0 },
    uniforms: {
      uSunW: { value: SUN_DIR },
      uTime: { value: 0 },
      uSunI: { value: 2.6 },
      uAtmo: { value: new THREE.Color(0, 0, 0) },
      uHaze: { value: 0 },
      uFade: { value: 1 },
      uRing: { value: new THREE.Vector2(0, 0) },
    },
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 80), mat);
  moon.add(body);

  // the astronaut: white fabric suit, glossy helmet with a gold visor, life-support pack, grey boots and gloves
  const man = new THREE.Group();
  const suit = new THREE.MeshPhysicalMaterial({ color: 0xeeede8, roughness: 0.88, sheen: 0.6, sheenRoughness: 0.8, sheenColor: new THREE.Color(0xffffff) });
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f2, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 });
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xd8ae52, metalness: 1, roughness: 0.08, envMapIntensity: 2.4 });
  const grey = std(0x6f7075, { roughness: 0.8 });
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.085, 32, 24), shell);
  helmet.position.y = 0.37;
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.087, 32, 24, -1.0, 2.0, 0.95, 1.0), gold);
  visor.position.y = 0.37;
  const ringN = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 10, 28), grey);
  ringN.rotation.x = Math.PI / 2;
  ringN.position.y = 0.295;
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.1, 8, 20), suit);
  torso.position.y = 0.2;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.03), std(0xd7d5cf, { roughness: 0.6 }));
  chest.position.set(0, 0.21, 0.075);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.17, 0.08), std(0xe4e2dc, { roughness: 0.7 }));
  pack.position.set(0, 0.23, -0.095);
  const packTop = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.06), std(0xc9c6bf, { roughness: 0.7 }));
  packTop.position.set(0, 0.33, -0.095);
  man.add(helmet, visor, ringN, torso, chest, pack, packTop);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.11, 6, 12), suit);
    leg.position.set(s * 0.048, 0.07, 0);
    leg.rotation.z = s * 0.12;
    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.03, 4, 10), grey);
    boot.rotation.x = Math.PI / 2;
    boot.position.set(s * 0.056, 0.0, 0.015);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.11, 6, 12), suit);
    arm.position.set(s * 0.11, 0.2, 0.01);
    arm.rotation.z = s * 0.35;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), grey);
    glove.position.set(s * 0.135, 0.12, 0.02);
    man.add(leg, boot, arm, glove);
  }
  // the flag, on a pole with a crossbar along its top, its cloth rippling a little
  const poleM = std(0xd9d7d0, { metalness: 0.8, roughness: 0.3 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.46, 8), poleM);
  pole.position.set(0.24, 0.22, -0.02);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 6), poleM);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0.32, 0.445, -0.02);
  const clothG = new THREE.PlaneGeometry(0.16, 0.1, 16, 8);
  const rest = Float32Array.from(clothG.attributes.position.array as Float32Array);
  const cloth = new THREE.Mesh(clothG, new THREE.MeshPhysicalMaterial({ color: 0xf0a63a, roughness: 0.92, sheen: 0.8, sheenColor: new THREE.Color(0xffd08a), side: THREE.DoubleSide }));
  cloth.position.set(0.32, 0.39, -0.02);
  man.add(pole, bar, cloth);
  man.position.y = 0.985;
  man.scale.setScalar(1.25);
  moon.add(man);
  moon.rotation.set(0.22, 0, -0.18);
  scene.add(moon);
  return {
    scene,
    camera,
    tick(t) {
      mat.uniforms.uTime.value = t;
      body.rotation.y = t * 0.02;
      moon.rotation.y = Math.sin(t * 0.2) * 0.5;
      const p = clothG.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = rest[i * 3], y = rest[i * 3 + 1];
        const k = (x + 0.08) / 0.16;
        p.setZ(i, Math.sin(k * 7 - t * 1.4 + y * 6) * 0.008 * k);
      }
      p.needsUpdate = true;
      clothG.computeVertexNormals();
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 3. Asteroid Belt: real asteroids, lumpy and cratered, tumbling along a belt
// ---------------------------------------------------------------------------------------------------------------
function asteroid(o: { detail: number; seed: number; stretch: [number, number, number]; craters: number }) {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, o.detail);
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  g = mergeVertices(g);
  const r = rng(o.seed * 7919 + 13);
  const pits = Array.from({ length: o.craters }, () => ({
    c: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
    rad: 0.08 + Math.pow(r(), 2) * 0.42,
    depth: 0.5,
  }));
  const p = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  const dark = new THREE.Color("#2e2620"), mid = new THREE.Color("#6a4a38"), rust = new THREE.Color("#a5623f"), tmp = new THREE.Color();
  const n = new THREE.Vector3();
  const s = o.seed * 3.1;
  for (let i = 0; i < p.count; i++) {
    n.fromBufferAttribute(p, i).normalize();
    const big = fbm(n.x * 1.2 + s, n.y * 1.2, n.z * 1.2, 3);
    const ridge = 1 - Math.abs(vnoise(n.x * 4 + s, n.y * 4, n.z * 4) * 2 - 1);
    const fine = fbm(n.x * 11 + s, n.y * 11, n.z * 11, 3);
    const grit = vnoise(n.x * 26 + s, n.y * 26, n.z * 26);
    let d = 0.72 + big * 0.5 + ridge * 0.07 + fine * 0.06 + grit * 0.018;
    let shade = 0.45 + (fine - 0.45) * 1.4;
    for (const pit of pits) {
      const t = Math.acos(THREE.MathUtils.clamp(n.dot(pit.c), -1, 1)) / pit.rad;
      if (t < 1) {
        d -= pit.rad * 0.22 * (1 - t * t);
        shade -= 0.18 * (1 - t);
      } else if (t < 1.4) {
        d += pit.rad * 0.07 * (1 - (t - 1) / 0.4);
        shade += 0.08;
      }
    }
    p.setXYZ(i, n.x * d * o.stretch[0], n.y * d * o.stretch[1], n.z * d * o.stretch[2]);
    const k = THREE.MathUtils.clamp(shade, 0, 1);
    tmp.copy(dark).lerp(mid, Math.min(1, k * 1.6));
    tmp.lerp(rust, THREE.MathUtils.clamp(fbm(n.x * 2.5 + 9, n.y * 2.5, n.z * 2.5, 3) * 1.6 - 0.55, 0, 0.7));
    tmp.multiplyScalar(0.85 + hash(i, s, 1) * 0.3);
    col.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
function asteroidBelt(env: THREE.Texture): Thing {
  const scene = new THREE.Scene();
  const camera = frame(scene, env, 1.45);
  const rocks: { m: THREE.Mesh; a: number; r: number; y: number; spin: THREE.Vector3 }[] = [];
  const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 });
  const sizes = [0.52, 0.27, 0.22, 0.17, 0.13, 0.1, 0.08, 0.06];
  sizes.forEach((s, i) => {
    const m = new THREE.Mesh(
      asteroid({ detail: i === 0 ? 6 : i < 3 ? 5 : 4, seed: i + 2, stretch: [1.25 - (i % 3) * 0.1, 0.78 + (i % 2) * 0.1, 0.92], craters: i === 0 ? 34 : 14 }),
      rockMat,
    );
    m.scale.setScalar(s);
    rocks.push({ m, a: i * 0.82, r: i === 0 ? 0 : 0.95 + (i % 3) * 0.14, y: (hash(i, 2, 3) - 0.5) * 0.12, spin: new THREE.Vector3(0.12 + i * 0.05, 0.2 - i * 0.015, 0.07) });
    scene.add(m);
  });
  // gravel and dust along the belt
  const gravel = new THREE.InstancedMesh(asteroid({ detail: 1, seed: 40, stretch: [1.2, 0.8, 1], craters: 0 }), rockMat, 70);
  const r = rng(5);
  const grav: { a: number; r: number; y: number; s: number }[] = [];
  for (let i = 0; i < 70; i++) grav.push({ a: r() * Math.PI * 2, r: 0.75 + r() * 0.55, y: (r() - 0.5) * 0.1, s: 0.008 + Math.pow(r(), 3) * 0.03 });
  scene.add(gravel);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sv = new THREE.Vector3(), tv = new THREE.Vector3();
  const belt = (a: number, rad: number, y: number, out: THREE.Vector3) => out.set(Math.cos(a) * rad * 1.15, Math.sin(a) * rad * 0.3 + y, Math.sin(a) * rad * 0.55);
  return {
    scene,
    camera,
    tick(t) {
      for (const k of rocks) {
        belt(k.a + t * 0.1, k.r, k.y, k.m.position);
        k.m.rotation.set(0.6 + t * k.spin.x, t * k.spin.y, t * k.spin.z);
      }
      grav.forEach((g, i) => {
        belt(g.a + t * 0.1, g.r, g.y, tv);
        e.set(t * 0.5 + i, t * 0.3 + i * 2, i);
        q.setFromEuler(e);
        sv.setScalar(g.s);
        m4.compose(tv, q, sv);
        gravel.setMatrixAt(i, m4);
      });
      gravel.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 4. Event Horizon: a black hole, ray-traced. Each pixel's ray bends round the hole (Schwarzschild, in units of its
// radius); where it crosses the disc it picks up the disc's light, and where it falls in it is black. So the far side
// of the disc shows up over the top of the shadow and under it, with a thin bright ring at the edge.
// ---------------------------------------------------------------------------------------------------------------
const HOLE_VS = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const HOLE_FS = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 uv = vUv * 2.0 - 1.0;
  float cr = cos(-0.2), sr = sin(-0.2);
  uv = mat2(cr, -sr, sr, cr) * uv;
  vec3 ro = vec3(0.0, 2.3, -10.6);
  vec3 fw = normalize(-ro);
  vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
  vec3 up = cross(fw, rt);
  vec3 v = normalize(fw * 1.45 + uv.x * rt + uv.y * up);
  vec3 p = ro;
  float h2 = dot(cross(p, v), cross(p, v));
  vec3 col = vec3(0.0);
  float a = 0.0;
  const float R0 = 2.6;
  const float R1 = 6.2;
  for (int i = 0; i < 220; i++) {
    float r = length(p);
    if (r < 1.0) { a = 1.0; break; }
    float dt = clamp(0.05 * r, 0.015, 0.5);
    vec3 pp = p;
    v += -1.5 * h2 * p / pow(r, 5.0) * dt;
    p += v * dt;
    // a thin glowing haze round the disc, so it has some depth
    float pr = length(p.xz);
    float haze = exp(-abs(p.y) * 7.0) * smoothstep(R1 + 0.5, R0 + 0.6, pr) * smoothstep(R0 * 0.75, R0, pr);
    col += (1.0 - a) * vec3(1.0, 0.5, 0.18) * haze * dt * 0.22;
    if (pp.y * p.y < 0.0) {
      vec3 q = mix(pp, p, pp.y / (pp.y - p.y));
      float qr = length(q.xz);
      if (qr > R0 && qr < R1) {
        float t = (qr - R0) / (R1 - R0);
        // the gas turns faster near the hole; its streaks wind round with it
        float ang = atan(q.z, q.x) + uTime * 1.6 / pow(qr, 1.5);
        vec3 np = vec3(cos(ang) * qr, sin(ang) * qr, qr * 0.6);
        float turb = 0.35 + 0.65 * clamp(0.5 + fbm(np * vec3(0.9, 0.9, 2.6), 5), 0.0, 1.0);
        float lanes = 0.75 + 0.25 * sin(qr * 9.0 + 2.0 * snoise(np * 0.7));
        float dens = smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.55, 1.0, t)) * turb * lanes;
        // the side coming towards us is brighter and whiter (Doppler beaming)
        vec3 vel = normalize(vec3(q.z, 0.0, -q.x));
        float dop = clamp(1.0 + 0.6 * dot(vel, -normalize(v)), 0.3, 1.8);
        vec3 hot = vec3(1.0, 0.92, 0.78) * 3.2;
        vec3 mid = vec3(1.0, 0.46, 0.12) * 1.7;
        vec3 cool = vec3(0.45, 0.08, 0.02) * 0.9;
        vec3 dc = mix(hot, mid, smoothstep(0.0, 0.3, t));
        dc = mix(dc, cool, smoothstep(0.3, 1.0, t));
        dc *= pow(dop, 3.0);
        float da = clamp(dens * 1.15, 0.0, 1.0);
        col += (1.0 - a) * dc * da;
        a += (1.0 - a) * da;
        if (a > 0.985) break;
      }
    }
    if (r > 13.0 && dot(p, v) > 0.0) break;
  }
  gl_FragColor = vec4(col, max(a, clamp(dot(col, vec3(0.33)) * 1.5, 0.0, 1.0)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
function eventHorizon(): Thing {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uTime = { value: 0 };
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ uniforms: { uTime }, vertexShader: HOLE_VS, fragmentShader: HOLE_FS, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false }),
  );
  quad.frustumCulled = false;
  scene.add(quad);
  return {
    scene,
    camera,
    tick(t) {
      uTime.value = t;
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 5. Nirvana Bites: dried orange slices and a dried apple ring among flakes of leaf
// ---------------------------------------------------------------------------------------------------------------
function orangeTextures() {
  const S = 512, m = S / 2, SEG = 11;
  const r = rng(23);
  const draw = (g: CanvasRenderingContext2D, bump: boolean) => {
    // rind, then the thin white pith
    const rind = g.createRadialGradient(m, m, m * 0.8, m, m, m);
    rind.addColorStop(0, bump ? "#bbb" : "#d9731f");
    rind.addColorStop(1, bump ? "#888" : "#7e330c");
    g.fillStyle = rind;
    g.beginPath();
    g.arc(m, m, m, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = bump ? "#ccc" : "#efc98a";
    g.beginPath();
    g.arc(m, m, m * 0.88, 0, Math.PI * 2);
    g.fill();
    // the segments: translucent flesh full of little juice cells, a little darker where it dried thin
    for (let i = 0; i < SEG; i++) {
      const a0 = (i / SEG) * Math.PI * 2 + 0.035, a1 = ((i + 1) / SEG) * Math.PI * 2 - 0.035;
      g.save();
      g.beginPath();
      g.moveTo(m + Math.cos((a0 + a1) / 2) * m * 0.1, m + Math.sin((a0 + a1) / 2) * m * 0.1);
      g.arc(m, m, m * 0.84, a0, a1);
      g.closePath();
      g.clip();
      const fl = g.createRadialGradient(m, m, m * 0.1, m, m, m * 0.84);
      fl.addColorStop(0, bump ? "#777" : "#f7a640");
      fl.addColorStop(0.6, bump ? "#666" : "#ea7d1c");
      fl.addColorStop(1, bump ? "#888" : "#c95c12");
      g.fillStyle = fl;
      g.fillRect(0, 0, S, S);
      for (let k = 0; k < 260; k++) {
        const a = a0 + r() * (a1 - a0), rr = m * (0.14 + r() * 0.7), len = 6 + r() * 14;
        const x = m + Math.cos(a) * rr, y = m + Math.sin(a) * rr;
        g.strokeStyle = bump ? `rgba(255,255,255,${0.15 + r() * 0.3})` : r() > 0.5 ? `rgba(255,214,140,${0.25 + r() * 0.35})` : `rgba(150,50,8,${0.15 + r() * 0.25})`;
        g.lineWidth = 1.5 + r() * 2.5;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
        g.stroke();
      }
      g.restore();
    }
    // the membranes between the segments, and the pale centre
    g.strokeStyle = bump ? "#eee" : "#f4cf92";
    g.lineWidth = 5;
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      g.beginPath();
      g.moveTo(m + Math.cos(a) * m * 0.08, m + Math.sin(a) * m * 0.08);
      g.lineTo(m + Math.cos(a) * m * 0.86, m + Math.sin(a) * m * 0.86);
      g.stroke();
    }
    g.fillStyle = bump ? "#ddd" : "#f2d6a2";
    g.beginPath();
    g.arc(m, m, m * 0.09, 0, Math.PI * 2);
    g.fill();
    // caramelised patches and a few sugar crystals
    for (let k = 0; k < 90; k++) {
      const x = r() * S, y = r() * S;
      g.fillStyle = bump ? `rgba(0,0,0,${r() * 0.12})` : `rgba(90,30,5,${r() * 0.12})`;
      g.beginPath();
      g.arc(x, y, 6 + r() * 26, 0, Math.PI * 2);
      g.fill();
    }
    for (let k = 0; k < 260; k++) {
      g.fillStyle = bump ? "rgba(255,255,255,0.6)" : `rgba(255,246,226,${0.35 + r() * 0.5})`;
      g.fillRect(r() * S, r() * S, 1.5, 1.5);
    }
  };
  return { map: canvasTex(S, S, (g) => draw(g, false)), bump: canvasTex(S, S, (g) => draw(g, true), false) };
}
function appleTextures() {
  const S = 512, m = S / 2;
  const r = rng(31);
  const draw = (g: CanvasRenderingContext2D, bump: boolean) => {
    g.fillStyle = bump ? "#999" : "#e6cc95";
    g.fillRect(0, 0, S, S);
    // fibrous flesh, browned towards the edge
    for (let k = 0; k < 1400; k++) {
      const a = r() * Math.PI * 2, rr = m * (0.2 + r() * 0.75);
      const x = m + Math.cos(a) * rr, y = m + Math.sin(a) * rr;
      g.strokeStyle = bump ? `rgba(${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},0.12)` : `rgba(${150 + r() * 80},${105 + r() * 70},${50 + r() * 40},0.18)`;
      g.lineWidth = 1 + r() * 2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a + 1.57) * (4 + r() * 10), y + Math.sin(a + 1.57) * (4 + r() * 10));
      g.stroke();
    }
    const brown = g.createRadialGradient(m, m, m * 0.55, m, m, m * 0.95);
    brown.addColorStop(0, "rgba(0,0,0,0)");
    brown.addColorStop(1, bump ? "rgba(0,0,0,0.2)" : "rgba(140,80,30,0.55)");
    g.fillStyle = brown;
    g.fillRect(0, 0, S, S);
    // the faint star of the core round the hole
    g.strokeStyle = bump ? "rgba(255,255,255,0.3)" : "rgba(170,120,60,0.45)";
    g.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      g.beginPath();
      g.ellipse(m + Math.cos(a) * m * 0.3, m + Math.sin(a) * m * 0.3, m * 0.13, m * 0.05, a, 0, Math.PI * 2);
      g.stroke();
    }
    // the red skin round the edge
    g.strokeStyle = bump ? "#bbb" : "#8f2219";
    g.lineWidth = m * 0.06;
    g.beginPath();
    g.arc(m, m, m * 0.97, 0, Math.PI * 2);
    g.stroke();
  };
  return { map: canvasTex(S, S, (g) => draw(g, false)), bump: canvasTex(S, S, (g) => draw(g, true), false) };
}
function leafTexture() {
  const S = 256, m = S / 2;
  return canvasTex(S, S, (g) => {
    const r = rng(41);
    g.fillStyle = "#3f6a2b";
    g.fillRect(0, 0, S, S);
    for (let k = 0; k < 400; k++) {
      g.fillStyle = `rgba(${40 + r() * 50},${80 + r() * 60},${25 + r() * 30},0.25)`;
      g.fillRect(r() * S, r() * S, 3, 3);
    }
    // the midrib and veins
    g.strokeStyle = "rgba(170,205,120,0.7)";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, m);
    g.lineTo(S, m);
    g.stroke();
    g.lineWidth = 1.5;
    g.strokeStyle = "rgba(150,190,100,0.5)";
    for (let x = 10; x < S; x += 22)
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(x, m);
        g.quadraticCurveTo(x + 18, m + s * 30, x + 34, m + s * 110);
        g.stroke();
      }
  });
}
/** a disc or ring with rings of vertices, so it can be wrinkled and curled */
function slice(o: { inner: number; segs: number; rings: number; thick: number; curl: number; relief: (a: number, r: number) => number; wobble: number; seed: number }) {
  const top = new THREE.RingGeometry(o.inner, 1, o.segs, o.rings);
  const side = new THREE.CylinderGeometry(1, 1, 1, o.segs, 1, true);
  const shape = (g: THREE.BufferGeometry, face: number) => {
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      let x: number, y: number, z: number;
      if (face === 0) {
        // the side: its top edge up, its bottom edge down
        x = p.getX(i);
        z = p.getZ(i);
        y = p.getY(i) > 0 ? o.thick / 2 : -o.thick / 2;
      } else {
        x = p.getX(i);
        z = -p.getY(i);
        y = face * o.thick / 2;
      }
      const a = Math.atan2(z, x), rr = Math.hypot(x, z);
      const edge = 1 + o.wobble * (fbm(Math.cos(a) * 2 + o.seed, Math.sin(a) * 2, 0, 3) - 0.5);
      const k = rr >= 0.999 ? edge : 1 + (edge - 1) * rr;
      x *= k;
      z *= k;
      const rel = face === 0 ? 0 : o.relief(a, rr) * face;
      y += rel + o.curl * (x * x) + 0.03 * (fbm(x * 3 + o.seed, z * 3, 1, 3) - 0.5);
      p.setXYZ(i, x, y, z);
    }
  };
  shape(top, 1);
  shape(side, 0);
  // the bottom: the same ring pushed down through the slice's thickness, its faces turned to look down
  const bt = new THREE.RingGeometry(o.inner, 1, o.segs, o.rings);
  shape(bt, -1);
  if (bt.index) bt.setIndex(Array.from(bt.index.array).reverse());
  top.computeVertexNormals();
  bt.computeVertexNormals();
  side.computeVertexNormals();
  return { top, bottom: bt, side };
}
function nirvanaBites(env: THREE.Texture): Thing {
  const scene = new THREE.Scene();
  const camera = frame(scene, env, 1.3);
  const group = new THREE.Group();
  const orange = orangeTextures();
  const apple = appleTextures();
  const make = (tex: { map: THREE.Texture; bump: THREE.Texture }, rimColor: number, s: ReturnType<typeof slice>, gloss: number) => {
    const face = new THREE.MeshPhysicalMaterial({ map: tex.map, bumpMap: tex.bump, bumpScale: 2.2, roughness: 0.55, clearcoat: gloss, clearcoatRoughness: 0.35, sheen: 0.4, sheenColor: new THREE.Color(0xffc070), side: THREE.DoubleSide });
    const rim = new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.75, side: THREE.DoubleSide });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(s.top, face), new THREE.Mesh(s.bottom, face), new THREE.Mesh(s.side, rim));
    return g;
  };
  const SEG = 11;
  const orangeRelief = (a: number, r: number) => {
    // flesh shrinks between the raised membranes as it dries; the rind stands up at the edge
    const segA = ((a / (Math.PI * 2)) * SEG + 100) % 1;
    const membrane = Math.exp(-Math.pow((Math.min(segA, 1 - segA)) * 14, 2));
    return (r > 0.86 ? 0.03 : -0.03 * Math.sin(Math.PI * Math.min(1, r / 0.86)) + 0.02 * membrane) + 0.006 * vnoise(Math.cos(a) * r * 30, Math.sin(a) * r * 30, 2);
  };
  const appleRelief = (a: number, r: number) => 0.045 * (1 - Math.abs(vnoise(Math.cos(a) * r * 6, Math.sin(a) * r * 6, 4) * 2 - 1)) - 0.02 + 0.01 * vnoise(Math.cos(a) * r * 25, Math.sin(a) * r * 25, 1);
  const pieces: [THREE.Group, number, number, number, number, number, number, number][] = [
    [make(orange, 0x8a3a10, slice({ inner: 0, segs: 132, rings: 28, thick: 0.07, curl: 0.06, relief: orangeRelief, wobble: 0.08, seed: 1 }), 0.5), 0.5, -0.4, 0.06, 0.04, 1.2, 0.2, 0.3],
    [make(apple, 0x9a6a38, slice({ inner: 0.14, segs: 132, rings: 22, thick: 0.05, curl: -0.08, relief: appleRelief, wobble: 0.16, seed: 4 }), 0.15), 0.38, 0.12, 0.42, -0.12, 1.05, -0.35, 1.4],
    [make(orange, 0x8a3a10, slice({ inner: 0, segs: 132, rings: 28, thick: 0.07, curl: 0.09, relief: orangeRelief, wobble: 0.1, seed: 7 }), 0.5), 0.46, 0.45, -0.2, 0.12, 1.4, -0.15, 2.2],
  ];
  for (const [m, s, x, y, z, rx, rz, ry] of pieces) {
    m.scale.setScalar(s);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    group.add(m);
  }
  // flakes of crushed leaf: torn, curled, with their veins
  const r = rng(77);
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTexture(), roughness: 0.7, side: THREE.DoubleSide });
  for (let i = 0; i < 18; i++) {
    const shape = new THREE.Shape();
    const n = 6 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, rr = 0.5 + r() * 0.5;
      const px = Math.cos(a) * rr * 1.6, py = Math.sin(a) * rr * 0.7;
      if (k === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    const geo = new THREE.ShapeGeometry(shape, 4);
    const p = geo.attributes.position as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k);
      p.setZ(k, 0.25 * x * x * 0.3 + 0.1 * y * y);
      uv.setXY(k, x / 3.2 + 0.5, y / 3.2 + 0.5);
    }
    geo.computeVertexNormals();
    const f = new THREE.Mesh(geo, leafMat);
    f.scale.setScalar(0.04 + r() * 0.04);
    const a = r() * Math.PI * 2;
    const rad = 0.5 + r() * 0.5;
    f.position.set(Math.cos(a) * rad, Math.sin(a) * rad * 0.8, (r() - 0.5) * 0.5 + 0.15);
    f.rotation.set(r() * 1.4, r() * 1.4, r() * 6);
    group.add(f);
  }
  scene.add(group);
  return {
    scene,
    camera,
    tick(t) {
      group.rotation.y = Math.sin(t * 0.3) * 0.5;
      group.rotation.x = Math.sin(t * 0.25) * 0.15;
    },
  };
}

const BUILD: Record<ObjectSlug, (env: THREE.Texture) => Thing> = {
  "space-elevator": spaceElevator,
  "lunar-landing": lunarLanding,
  "asteroid-belt": asteroidBelt,
  "event-horizon": eventHorizon,
  "nirvana-bites": nirvanaBites,
};

export type ProductObjects = {
  /** draw every object at time t and copy each onto its canvas (null skips it) */
  draw: (t: number, targets: (HTMLCanvasElement | null)[]) => void;
  /** a still of each object, as image URLs, for the cards further down */
  stills: () => string[];
  dispose: () => void;
};

export function createProductObjects(): ProductObjects {
  const atlas = document.createElement("canvas");
  const renderer = new THREE.WebGLRenderer({ canvas: atlas, alpha: true, antialias: true });
  renderer.setPixelRatio(1);
  renderer.setSize(CELL * OBJECT_SLUGS.length, CELL, false);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setScissorTest(true);
  // a dim studio to reflect in the metal and the visor
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  pmrem.dispose();
  const things = OBJECT_SLUGS.map((s) => BUILD[s](env));

  const render = (t: number) => {
    things.forEach((th, i) => {
      th.tick(t);
      renderer.setViewport(i * CELL, 0, CELL, CELL);
      renderer.setScissor(i * CELL, 0, CELL, CELL);
      renderer.render(th.scene, th.camera);
    });
  };

  return {
    draw(t, targets) {
      render(t);
      targets.forEach((c, i) => {
        if (!c) return;
        const g = c.getContext("2d");
        if (!g) return;
        g.clearRect(0, 0, c.width, c.height);
        g.drawImage(atlas, i * CELL, 0, CELL, CELL, 0, 0, c.width, c.height);
      });
    },
    stills() {
      render(4);
      return OBJECT_SLUGS.map((_, i) => {
        const c = document.createElement("canvas");
        c.width = c.height = CELL;
        c.getContext("2d")?.drawImage(atlas, i * CELL, 0, CELL, CELL, 0, 0, CELL, CELL);
        return c.toDataURL("image/png");
      });
    },
    dispose() {
      for (const th of things)
        th.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          m.geometry?.dispose();
          const mat = m.material as THREE.Material | THREE.Material[] | undefined;
          const each = Array.isArray(mat) ? mat : mat ? [mat] : [];
          for (const x of each) {
            for (const v of Object.values(x)) if (v instanceof THREE.Texture) v.dispose();
            x.dispose();
          }
        });
      env.dispose();
      renderer.dispose();
    },
  };
}
