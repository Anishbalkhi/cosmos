import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { makePouch, disposePouch, POUCH_H, type PouchFace } from "../pouch/pouch";
import { precompile } from "../three/precompile";
import { warmPmrem } from "../three/pmremWarm";

/**
 * The range's shelf (the user's "Folio Room" prompt, adapted to Cosmos, 3 Dec 2026): the five pouches stand in a row
 * under the headline (the user dropped the orbit layout, 3 Dec 2026), tilt with the cursor, lift when hovered, can be
 * dragged and thrown (they spring back home), open into a focus view and filter by kind. Every move is a spring,
 * integrated in one requestAnimationFrame loop. Lit soft and even, so each pack shows its own printed colour.
 *
 * Layout runs in the section's own pixels (like the prompt's CSS 3D); each frame maps them onto a three.js camera
 * whose z = 0 plane matches those pixels, so z still brings a pouch closer and bigger.
 */

export type ShelfItem = { face: PouchFace; kind: "Gummies" | "Bites"; name: string };
export type ShelfEvents = {
  hover: (i: number | null, x: number, y: number) => void;
  focus: (i: number | null) => void;
  toast: (msg: string) => void;
};
export type Shelf = {
  open: (i: number) => void;
  close: () => void;
  step: (d: number) => void;
  setFilter: (kind: string | null) => void;
  turn: () => void;
  shuffle: () => void;
  /** a pouch's box on screen (page coordinates), for the fly-to-picks clone */
  rectOf: (i: number) => { x: number; y: number; w: number; h: number };
  dispose: () => void;
};

const KEYS = ["x", "y", "z", "rx", "ry", "rz", "s", "o"] as const;
type Key = (typeof KEYS)[number];
type Spring = Record<Key, number>;
const K: Spring = { x: 120, y: 120, z: 140, rx: 160, ry: 160, rz: 120, s: 170, o: 90 };
const C: Spring = { x: 17, y: 17, z: 20, rx: 18, ry: 18, rz: 15, s: 21, o: 19 };
const BASE_TILT = [-14, 11, -8, 13, -11];
// light levels picked so a face turned to the camera comes out at about its printed colour (no tone mapping)
const KEY_I = 2.4, FILL_I = 0.9;
const THROW = ["Nice throw.", "It always comes back.", "Gravity: optional."];

const zero = (): Spring => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, o: 1 });

export function createShelf(host: HTMLElement, canvas: HTMLCanvasElement, items: ShelfItem[], ev: ShelfEvents): Shelf {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  // (shader compile errors are only looked for while developing: the check makes the page wait for each compile)
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  // the soft studio light on the pouches. (Made once its shaders have compiled in the background, while the shelf is
  // still off screen: made at once it held the page for 0.6 s (perf audit, 4 Dec 2026). If the shelf shows first, it is
  // made right then, as before. The light is the same either way.)
  let envMade = false;
  const makeEnv = () => {
    if (envMade) return;
    envMade = true;
    scene.environment = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
  };
  scene.environmentIntensity = 0.12;
  // a soft, nearly frontal white key (so a face lit straight on shows its printed colour), a dim fill, a faint rim
  const key = new THREE.DirectionalLight(0xffffff, KEY_I);
  key.position.set(-1.6, 2.4, 6);
  const rim = new THREE.DirectionalLight(0xdde6ff, 0.7);
  rim.position.set(5, 2, -5);
  scene.add(key, rim, new THREE.HemisphereLight(0xffffff, 0x202020, FILL_I));
  const FOV = 26;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 5000);

  const pouches = items.map((it, i) => {
    const holder = new THREE.Group();
    const body = makePouch(it.face);
    body.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined;
      if (!m) return;
      m.transparent = true;
      // matte laminate here: the satin's clear coat mirrored the room and greyed the colours out
      if ("clearcoat" in m) {
        m.clearcoat = 0;
        m.roughness = 0.62;
      }
    });
    holder.add(body);
    // an invisible box for picking
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1, POUCH_H, 0.46), new THREE.MeshBasicMaterial({ visible: false }));
    hit.userData.i = i;
    holder.add(hit);
    scene.add(holder);
    const seed = Math.sin(i * 91.7) * 0.5 + 0.5;
    return { holder, body, hit, seed, tilt: BASE_TILT[i % BASE_TILT.length], p: { ...zero(), s: 0.15, o: 0 }, v: { ...zero(), s: 0, o: 0 }, t: zero(), released: false };
  });

  // ---- the section's size, and the pouch's ----
  let W = 1, H = 1, BW = 180, BH = 230, mobile = false;
  let kpx = 1; // world units per pixel at z = 0
  const DIST = 1000;
  const resize = () => {
    W = Math.max(1, host.clientWidth);
    H = Math.max(1, host.clientHeight);
    mobile = W < 760;
    BW = mobile ? Math.min(W * 0.3, 140) : Math.min(240, Math.max(140, W * 0.13));
    BH = BW * POUCH_H;
    const pr = Math.min(devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(pr);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = FOV;
    camera.position.set(0, 0, DIST);
    camera.updateProjectionMatrix();
    kpx = (2 * DIST * Math.tan(((FOV / 2) * Math.PI) / 180)) / H;
  };
  resize();

  // ---- state ----
  let filter: string | null = null;
  let focus: number | null = null;
  let turned = false;
  let focusAt = 0;
  let mx = 0.5, my = 0.5;
  let hover: number | null = null;
  let introAt = -1;
  type Drag = { i: number; sx: number; sy: number; x: number; y: number; vx: number; vy: number; moved: boolean; px: number; py: number } | null;
  let drag: Drag = null;
  const active = () => pouches.map((_, i) => i).filter((i) => !filter || items[i].kind === filter);

  // ---- picking ----
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const local = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const pick = (x: number, y: number) => {
    ndc.set((x / W) * 2 - 1, -(y / H) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(pouches.filter((p) => p.holder.visible).map((p) => p.hit), false);
    return hits.length ? (hits[0].object.userData.i as number) : null;
  };

  const onMove = (e: PointerEvent) => {
    const { x, y } = local(e);
    mx = x / W;
    my = y / H;
    if (drag) {
      drag.vx = x - drag.px;
      drag.vy = y - drag.py;
      drag.px = x;
      drag.py = y;
      drag.x = x;
      drag.y = y;
      if (Math.hypot(x - drag.sx, y - drag.sy) > 6) drag.moved = true;
      return;
    }
    const h = focus === null ? pick(x, y) : null;
    if (h !== hover) {
      hover = h;
      host.style.cursor = h !== null ? "grab" : "";
    }
    ev.hover(hover, e.clientX, e.clientY);
  };
  const onDown = (e: PointerEvent) => {
    // the section's own buttons and panel take their clicks (this listener runs before React's)
    if ((e.target as Element | null)?.closest("button, a, .panel, .acts, .picks")) return;
    const { x, y } = local(e);
    const i = pick(x, y);
    if (focus !== null) {
      // a click outside the open pouch closes it (the panel's own buttons stop their clicks)
      if (i !== focus) close();
      return;
    }
    if (i !== null) {
      drag = { i, sx: x, sy: y, x, y, vx: 0, vy: 0, moved: false, px: x, py: y };
      host.setPointerCapture(e.pointerId);
      host.style.cursor = "grabbing";
      ev.hover(null, 0, 0);
    }
  };
  const onUp = () => {
    if (drag) {
      const d = drag;
      drag = null;
      host.style.cursor = "";
      if (!d.moved) open(d.i);
      else {
        const pk = pouches[d.i];
        pk.v.x = d.vx * 60;
        pk.v.y = d.vy * 60;
        pk.v.rz += d.vx * 40;
        if (Math.hypot(d.vx, d.vy) > 4) ev.toast(THROW[Math.floor(Math.random() * THROW.length)]);
      }
    }
  };
  const onLeave = () => {
    if (hover !== null) {
      hover = null;
      ev.hover(null, 0, 0);
    }
  };
  host.addEventListener("pointermove", onMove);
  host.addEventListener("pointerdown", onDown);
  window.addEventListener("pointerup", onUp);
  host.addEventListener("pointerleave", onLeave);
  const onKey = (e: KeyboardEvent) => {
    if (focus === null) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowRight") step(1);
    else if (e.key === "ArrowLeft") step(-1);
  };
  window.addEventListener("keydown", onKey);
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  // ---- actions ----
  const kick = (amt: number) => {
    for (const pk of pouches) {
      pk.v.rz += (Math.random() - 0.5) * 260 * amt;
      pk.v.z += (Math.random() * 0.6 + 0.4) * 500 * amt;
    }
  };
  const open = (i: number) => {
    if (focus === i) return;
    focus = i;
    turned = false;
    focusAt = performance.now();
    hover = null;
    ev.hover(null, 0, 0);
    pouches[i].v.z += 400;
    ev.focus(i);
  };
  const close = () => {
    if (focus === null) return;
    focus = null;
    turned = false;
    kick(0.5);
    ev.focus(null);
  };
  const step = (d: number) => {
    if (focus === null) return;
    const a = active();
    const at = Math.max(0, a.indexOf(focus));
    open(a[(at + d + a.length) % a.length]);
  };

  // ---- the loop ----
  let raf = 0;
  let last = performance.now();
  const DEG = Math.PI / 180;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const r = host.getBoundingClientRect();
    const visible = r.bottom > 0 && r.top < innerHeight;
    if (!visible) {
      last = now;
      if (focus !== null && (r.bottom < -innerHeight * 0.3 || r.top > innerHeight * 1.3)) close();
      return;
    }
    makeEnv();
    if (introAt < 0 && r.top < innerHeight * 0.55) introAt = now;
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    const t = now / 1000;

    const act = active();
    const na = act.length;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    pouches.forEach((pk, i) => {
      const T = pk.t;
      const on = act.indexOf(i);
      const depth = 0.6 + pk.seed * 0.8;
      if (!pk.released) {
        if (introAt >= 0 && now - introAt > (0.25 + i * 0.09) * 1000) {
          pk.released = true;
          pk.v.z += 600;
          pk.v.rz += (pk.seed - 0.5) * 300;
        }
        T.x = W / 2;
        T.y = H * 0.5;
        T.z = 0;
        T.rx = 0;
        T.ry = 0;
        T.rz = 0;
        T.s = 0.15;
        T.o = 0;
      } else if (focus !== null) {
        if (i === focus) {
          const s = Math.min(1.6, (H * (mobile ? 0.42 : 0.6)) / BH);
          T.s = s;
          T.x = mobile ? W / 2 : Math.max(BW * s * 0.75 + 30, 0.53 * W - (BW * s) / 2 - 40);
          T.y = H * (mobile ? 0.3 : 0.5);
          T.z = 120;
          T.rz = 0;
          T.rx = (my - 0.5) * -6;
          // it turns a little to show its side, and all the way round to show its back
          const sway = now - focusAt > 650 ? Math.sin(t * 0.6) * 14 : 0;
          T.ry = (turned ? 180 : -14) + sway + (mx - 0.5) * 10;
          T.o = 1;
        } else {
          // the others fly outwards along their angle and fade
          const a = Math.atan2(pk.p.y - H / 2, pk.p.x - W / 2);
          T.x = W / 2 + Math.cos(a) * W * 0.62;
          T.y = H / 2 + Math.sin(a) * H * 0.62;
          T.z = -200;
          T.s = 0.7;
          T.o = 0;
          T.rz = pk.tilt * 2;
        }
      } else if (on < 0) {
        // filtered out: falls below the screen, turning
        T.x = pk.p.x;
        T.y = H + BH * 1.2;
        T.z = 0;
        T.rz = pk.tilt * 4;
        T.rx = 30;
        T.s = 0.8;
        T.o = 0;
      } else {
        // the row (two rows of three and two on phones), each pouch bobbing a little
        const cols = mobile ? 3 : 5;
        const rows = Math.ceil(na / cols);
        const s = Math.min(mobile ? 0.9 : 1, (H * (mobile ? 0.24 : 0.36)) / BH);
        const gx = BW * s * 1.25, gy = BH * s * 1.2;
        const row = Math.floor(on / cols), col = on % cols;
        const inRow = Math.min(cols, na - row * cols);
        T.x = W / 2 + (col - (inRow - 1) / 2) * gx + (mx - 0.5) * -12 * depth;
        T.y = H * (mobile ? 0.7 : 0.68) + (row - (rows - 1) / 2) * gy + (my - 0.5) * -8 * depth + (reduced ? 0 : Math.sin(t * 0.7 + i * 1.7) * 4);
        T.z = 0;
        T.s = s;
        T.rz = pk.tilt * 0.25 + (reduced ? 0 : Math.sin(t * 0.5 + i) * 1.2);
        T.rx = (my - 0.5) * -10;
        T.ry = (mx - 0.5) * 16;
        T.o = 1;
        if (hover === i) {
          T.y -= BH * s * 0.06;
          T.z = 70;
          T.s = s * 1.07;
          T.rz *= 0.3;
        }
      }
      // in hand: it follows the pointer exactly and leans with its speed
      if (drag && drag.i === i) {
        T.x = drag.x;
        T.y = drag.y;
        T.z = 110;
        T.s = 1.1;
        T.rz = pk.tilt + drag.vx * 2.2;
        T.ry = drag.vx * 3;
        T.rx = -drag.vy * 3;
        pk.p.x = drag.x;
        pk.p.y = drag.y;
      }
      // springs, four substeps
      const h = dt / 4;
      for (let s = 0; s < 4; s++)
        for (const k of KEYS) {
          const a = K[k] * (T[k] - pk.p[k]) - C[k] * pk.v[k];
          pk.v[k] += a * h;
          pk.p[k] += pk.v[k] * h;
        }
      // onto the camera: pixels to world at z = 0
      const P = pk.p;
      const o = Math.max(0, Math.min(1, P.o));
      pk.holder.visible = o > 0.02 && P.s > 0.01;
      pk.holder.position.set((P.x - W / 2) * kpx, (H / 2 - P.y) * kpx, P.z * kpx);
      pk.holder.rotation.set(-P.rx * DEG, P.ry * DEG, -P.rz * DEG, "ZXY");
      pk.holder.scale.setScalar(Math.max(0.001, BW * P.s * kpx));
      pk.body.traverse((ob) => {
        const m = (ob as THREE.Mesh).material as THREE.Material | undefined;
        if (m && m.opacity !== o) m.opacity = o;
      });
    });
    renderer.render(scene, camera);
  };
  // the pouches' shaders are prepared now, a pouch part at a time in idle moments, long before the shelf is on screen (perf audit, 3 Dec 2026)
  let gone = false;
  void warmPmrem(renderer, pmrem, room, 0.04).then(() => {
    if (gone) return;
    makeEnv();
    return precompile(renderer, scene, camera, () => !gone);
  });
  raf = requestAnimationFrame(loop);

  return {
    open,
    close,
    step,
    setFilter(kind) {
      filter = kind;
      kick(0.6);
    },
    turn() {
      turned = !turned;
    },
    shuffle() {
      for (const pk of pouches) {
        pk.tilt = (Math.random() - 0.5) * 34;
        pk.v.rz += (Math.random() - 0.5) * 500;
        pk.v.z += 500;
      }
      ev.toast("Range shuffled");
    },
    rectOf(i) {
      const r = host.getBoundingClientRect();
      const P = pouches[i].p;
      const w = BW * P.s, h = BH * P.s;
      return { x: r.left + P.x - w / 2, y: r.top + P.y - h / 2, w, h };
    },
    dispose() {
      gone = true;
      cancelAnimationFrame(raf);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      host.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("keydown", onKey);
      ro.disconnect();
      for (const pk of pouches) {
        disposePouch(pk.body);
        pk.hit.geometry.dispose();
        (pk.hit.material as THREE.Material).dispose();
      }
      scene.environment?.dispose();
      if (!envMade) {
        room.dispose();
        pmrem.dispose();
      }
      renderer.dispose();
    },
  };
}
