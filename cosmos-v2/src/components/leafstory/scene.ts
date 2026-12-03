import * as THREE from "three";
import { createRealLeaf, REAL_LEAF_BOTTOM, REAL_LEAF_TOP } from "./realLeaf";
import { createBackdropPlanet } from "../space/backdropPlanet";

/**
 * The leaf story's 3D, in one fixed full-screen transparent canvas behind the words: the sativa fan leaf from the
 * previous Cosmos site (./realLeaf), lit from behind by a star, and from the second section on a curved band of stars
 * (./band).
 *
 * In the first section the leaf sits in the second O of COSMOS, facing you and swaying a little. From there it moves
 * as the tin does in motionsites' "Cookie Tin" prompt (the user's pick, 2 Dec 2026): it starts turning like a
 * turntable and glides between one pose per section as the page scrolls (the same anchors, easing and damping),
 * scrolling away with the page after the last.
 */

// x, y: the leaf's centre as a share of the viewport; h: its height as a share of the viewport's height;
// roll and pitch in degrees (positive pitch tips the top toward you). The first pose is the O, measured live.
type Pose = [number, number, number, number, number];
// one pose per screen of the story, the leaf on the side away from that screen's words: right, left, right, ...
const WIDE: Pose[] = [
  [0.5, 0.47, 0.5, 0, 0],
  [0.73, 0.6, 0.74, 12, 10],
  [0.27, 0.5, 0.56, -5, -4],
  [0.7, 0.55, 0.66, 20, -14],
  [0.27, 0.54, 0.6, -12, 6],
  [0.72, 0.52, 0.62, 8, -8],
];
const TALL: Pose[] = [
  [0.6, 0.33, 0.27, 0, 0],
  [0.6, 0.78, 0.3, 12, 10],
  [0.4, 0.8, 0.26, -5, -4],
  [0.62, 0.82, 0.26, 20, -14],
  [0.38, 0.84, 0.22, -12, 6],
  [0.62, 0.82, 0.26, 8, -8],
];
// the leaf from the tip of its top leaflet down to the cut end of its stalk; its blades alone span about 1.35
// units, centred 0.3 above the model's middle
const MODEL_H = REAL_LEAF_TOP - REAL_LEAF_BOTTOM;
const MODEL_MID = (REAL_LEAF_TOP + REAL_LEAF_BOTTOM) / 2;
const BLADES_H = 1.35;
const BLADES_UP = 0.305;
// the star behind the leaf, in the leaf's own units from its centre (as in the old leaf: up a little, well behind)
const STAR = new THREE.Vector3(0.05, 0.54, -1.4);
const KEY = new THREE.Vector3(0.5, 0.55, 0.9);
const FOV = 28;
const DIST = 10;
const TURN = (Math.PI * 2) / 4;

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeInOutCubic = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const easeOutCubic = (k: number) => 1 - Math.pow(1 - k, 3);

export const isTall = () => innerWidth < 820 || innerWidth / innerHeight < 4 / 5;

function starTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,248,235,1)");
  r.addColorStop(0.08, "rgba(255,236,205,0.85)");
  r.addColorStop(0.3, "rgba(255,190,130,0.22)");
  r.addColorStop(1, "rgba(255,160,90,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export type LeafScene = {
  /** play the opening: the leaf rises into the O, already lit */
  start: () => void;
  dispose: () => void;
};

/**
 * sections: the page's sections in order (their tops are the scroll anchors); slot: the O the leaf sits in, as a
 * screen rectangle.
 */
export function createLeafScene(canvas: HTMLCanvasElement, sections: () => HTMLElement[], slot: () => DOMRect | null, onFirstFrame?: () => void): LeafScene {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.set(0, 0, DIST);

  // a realistic planet behind the leaf, in place of the swept ring of stars (the user's request, 2 Dec 2026)
  const band = createBackdropPlanet(isTall());
  scene.add(band.object);

  const leaf = createRealLeaf(isTall());
  const model = new THREE.Group();
  model.position.y = -MODEL_MID;
  model.add(leaf.group);
  const spin = new THREE.Group();
  spin.add(model);
  const place = new THREE.Group();
  place.add(spin);
  scene.add(place);
  const starTex = starTexture();
  const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.3 }));
  scene.add(star);
  const starAt = new THREE.Vector3();

  const resize = () => {
    const w = canvas.clientWidth || innerWidth;
    const h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    band.setPx(h * renderer.getPixelRatio() * 1.1);
  };
  resize();
  addEventListener("resize", resize);

  // the pose in the O: the blades centred on the letter, as tall as it and a little more
  const oPose = (fallback: Pose): Pose => {
    const r = slot();
    if (!r || !r.height) return [...fallback];
    const h = ((r.height * 1.12) / innerHeight) * (MODEL_H / BLADES_H);
    const y = (r.top + r.height / 2) / innerHeight + h * (BLADES_UP / MODEL_H);
    return [(r.left + r.width / 2) / innerWidth, y, h, 0, 0];
  };

  const cur: Pose = [0.5, 0.5, 0.2, 0, 0];
  let first = true;
  let started = reduced ? 0 : -1;
  let speed = 0;
  let last = performance.now();
  let frames = 0;
  let raf = 0;

  // where the scroll is: which step between sections, how far through it, and how far the leaf has left the O
  const read = () => {
    const base = isTall() ? TALL : WIDE;
    const n = sections().length;
    // any screens beyond the list repeat its last two poses, so the leaf keeps crossing from side to side
    const poses = Array.from({ length: Math.max(n, 2) }, (_, j) => [...base[j < base.length ? j : base.length - 2 + ((j - base.length) % 2)]] as Pose);
    poses[0] = oPose(poses[0]);
    const tops = sections().map((e) => e.offsetTop);
    const y = scrollY;
    if (tops.length < 2) return { goal: poses[0], away: 0, scroll: 0, bandIn: 0 };
    let i = 0;
    while (i < tops.length - 2 && y >= tops[i + 1]) i++;
    const u = clamp((y - tops[i]) / Math.max(1, tops[i + 1] - tops[i]));
    // the leaf finishes its move in the first ~70% of each step, before the next section's words settle
    const k = easeInOutCubic(clamp((u - 0.04) / 0.68));
    const a = poses[i];
    const b = poses[Math.min(poses.length - 1, i + 1)];
    const goal = a.map((v, j) => v + (b[j] - v) * k) as Pose;
    const lastTop = tops[tops.length - 1];
    if (y > lastTop) goal[1] -= (y - lastTop) / innerHeight;
    const away = i > 0 ? 1 : k;
    const scroll = i + u;
    const bandIn = clamp((y - tops[1] * 0.35) / (tops[1] * 0.5));
    return { goal, away, scroll, bandIn };
  };

  const frame = () => {
    raf = requestAnimationFrame(frame);
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    const { goal, away, scroll, bandIn } = read();
    // the opening: it rises into the O
    if (started > 0) goal[1] += 0.95 * (1 - easeOutCubic(clamp((t - started - 0.3) / 0.75)));
    else if (started < 0) goal[1] += 0.95;
    const damp = first || reduced ? 1 : 1 - Math.exp(-dt * 7.5);
    first = false;
    for (let j = 0; j < 5; j++) cur[j] += (goal[j] - cur[j]) * damp;

    // in the O it faces you and sways; as it leaves it starts to turn like the tin, and settles back to face you
    // when it returns
    if (!reduced) {
      speed += (TURN * away - speed) * (1 - Math.exp(-dt * 2.2));
      spin.rotation.y += speed * dt;
      if (away < 0.05) {
        const home = Math.round(spin.rotation.y / (Math.PI * 2)) * Math.PI * 2 + Math.sin(t * 0.6) * 0.18;
        spin.rotation.y += (home - spin.rotation.y) * (1 - Math.exp(-dt * 3));
      }
    }

    const vh = 2 * Math.tan(((FOV / 2) * Math.PI) / 180) * DIST;
    const vw = vh * camera.aspect;
    place.position.set((cur[0] - 0.5) * vw, -(cur[1] - 0.5) * vh, 0);
    const sc = (cur[2] * vh) / MODEL_H;
    place.scale.setScalar(sc);
    place.rotation.set((cur[4] * Math.PI) / 180, 0, (cur[3] * Math.PI) / 180);

    // the star stays behind the leaf as seen from the camera, so the light comes through the blade facing you
    starAt.set(place.position.x + STAR.x * sc, place.position.y + STAR.y * sc, place.position.z + STAR.z * sc);
    star.position.set(place.position.x, place.position.y + 0.12 * sc, place.position.z - 1.4 * sc);
    star.scale.setScalar(sc * (1.3 + (reduced ? 0 : 0.06 * Math.sin(t * 1.3))));
    leaf.update(starAt, KEY, 1);
    band.update(reduced ? 4 : t, scroll, bandIn);
    renderer.render(scene, camera);
    if (++frames === 2) onFirstFrame?.();
  };
  raf = requestAnimationFrame(frame);

  return {
    start() {
      if (started < 0) started = performance.now() / 1000;
    },
    dispose() {
      cancelAnimationFrame(raf);
      removeEventListener("resize", resize);
      leaf.dispose();
      band.dispose();
      starTex.dispose();
      star.material.dispose();
      renderer.dispose();
    },
  };
}
