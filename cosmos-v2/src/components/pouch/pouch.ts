import * as THREE from "three";

/**
 * Cosmos's pack as it really is (the user's video of the packaging, 3 Dec 2026): a stand-up flat-bottom pouch.
 * Front and back puff out from a crimped, sealed top with rounded corners and a tear notch; the side gussets open
 * towards a flat oval base, and the base gusset is silver. The front carries the product's own pack face.
 *
 * One model, used everywhere a pack appears: by the planets in the range's tour and in the range's orbit.
 * Width 1, height H, centred on its middle; it stands on y = -H / 2.
 */
export const POUCH_H = 1.28;
const W = 1;
const DEPTH = 0.46; // across the base, front to back
const R = 0.085; // the top corners
const SEAL = 0.1; // the crimped seal along the top, as a share of the height

export type PouchFace = { canvas: HTMLCanvasElement; bg: string; ink: string };

// half the thickness at height v (0 base .. 1 top): wide at the base, pressed flat into the seal
const half = (v: number) => (v > 1 - SEAL ? 0.006 : 0.006 + (DEPTH / 2 - 0.006) * Math.pow(1 - v / (1 - SEAL), 1.25));
// how far the front stands out at u (0..1 across): fullest in the middle, meeting the gussets at the sides
const puff = (u: number) => 0.8 + 0.2 * Math.pow(Math.sin(Math.PI * u), 0.5);
// rounded top corners: a point outside a corner's arc is pulled onto it
function corner(x: number, y: number): [number, number] {
  const cx = W / 2 - R, cy = POUCH_H / 2 - R;
  const dx = Math.abs(x) - cx, dy = y - cy;
  if (dx > 0 && dy > 0) {
    const d = Math.hypot(dx, dy);
    if (d > R) return [Math.sign(x) * (cx + (dx / d) * R), cy + (dy / d) * R];
  }
  return [x, y];
}

function grid(nu: number, nv: number, at: (u: number, v: number) => [number, number, number], uvAt: (u: number, v: number) => [number, number], flip = false) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv;
      pos.push(...at(u, v));
      uv.push(...uvAt(u, v));
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      if (flip) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

let shared: { front: THREE.BufferGeometry; back: THREE.BufferGeometry; sideL: THREE.BufferGeometry; sideR: THREE.BufferGeometry; base: THREE.BufferGeometry } | null = null;
/** the pouch's five parts, built once and shared by every pouch */
export function pouchGeometry() {
  if (shared) return shared;
  const panel = (sign: number) =>
    grid(
      44,
      70,
      (u, v) => {
        const [x, y] = corner((u - 0.5) * W, -POUCH_H / 2 + v * POUCH_H);
        // the seal's crimp: a fine ripple across the top band
        const crimp = v > 1 - SEAL ? 0.0015 * Math.sin(u * 220) : 0;
        return [x, y, sign * (half(v) * puff(u) + crimp)];
      },
      (u, v) => [sign > 0 ? u : 1 - u, v],
      sign < 0,
    );
  const side = (sx: number) =>
    grid(
      12,
      50,
      (s, v) => {
        const y = -POUCH_H / 2 + v * (POUCH_H - R);
        const vv = v * (1 - R / POUCH_H);
        // the gusset folds in under the seal and opens out towards the base
        const fold = 0.06 * Math.pow(vv, 1.4) * Math.sin(Math.PI * s);
        return [sx * (W / 2 - fold), y, half(vv) * puff(sx > 0 ? 1 : 0) * (1 - 2 * s)];
      },
      (s, v) => [s, v],
      sx < 0,
    );
  const base = grid(
    44,
    12,
    (u, s) => [(u - 0.5) * W, -POUCH_H / 2, half(0) * puff(u) * (1 - 2 * s)],
    (u, s) => [u, s],
    true,
  );
  shared = { front: panel(1), back: panel(-1), sideL: side(-1), sideR: side(1), base };
  return shared;
}

/** the front: the pack face under a crimped seal band with tear notches, on the pack's own colour */
function frontCanvas(f: PouchFace) {
  const w = 768, h = Math.round(768 * POUCH_H);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.fillStyle = f.bg;
  g.fillRect(0, 0, w, h);
  const side = Math.round(w * 0.94);
  const top = Math.round(h * (SEAL + 0.025));
  g.drawImage(f.canvas, (w - side) / 2, top, side, side);
  seal(g, w, h, f.ink);
  return c;
}
/** the back: the pack's colour, the wordmark and the small print */
function backCanvas(f: PouchFace) {
  const w = 512, h = Math.round(512 * POUCH_H);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.fillStyle = f.bg;
  g.fillRect(0, 0, w, h);
  seal(g, w, h, f.ink);
  const fam = getComputedStyle(document.documentElement).getPropertyValue("--font-montserrat").trim() || "sans-serif";
  g.fillStyle = f.ink;
  g.textAlign = "center";
  g.font = `700 40px ${fam}`;
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "10px";
  g.fillText("COSMOS", w / 2, h * 0.36);
  (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "2px";
  g.font = `500 15px ${fam}`;
  g.globalAlpha = 0.75;
  ["MADE FROM THE SATIVA LEAF ALONE", "FOR ADULTS, 18+", "NEVER DRIVE AFTER USE", "START WITH ONE AND WAIT TWO HOURS"].forEach((t, i) => g.fillText(t, w / 2, h * 0.6 + i * 28));
  g.globalAlpha = 1;
  return c;
}
function seal(g: CanvasRenderingContext2D, w: number, h: number, ink: string) {
  const sh = h * SEAL;
  g.fillStyle = "rgba(0,0,0,0.08)";
  g.fillRect(0, 0, w, sh);
  // the crimp's fine vertical ribs
  g.strokeStyle = "rgba(255,255,255,0.12)";
  g.lineWidth = 1;
  for (let x = 2; x < w; x += 5) {
    g.beginPath();
    g.moveTo(x, h * 0.012);
    g.lineTo(x, sh * 0.9);
    g.stroke();
  }
  g.fillStyle = "rgba(0,0,0,0.18)";
  g.fillRect(0, sh * 0.9, w, Math.max(2, h * 0.004));
  // tear notches near both edges
  g.fillStyle = ink;
  g.globalAlpha = 0.35;
  for (const x of [0, w]) {
    g.beginPath();
    g.moveTo(x, sh * 0.55);
    g.lineTo(x + (x ? -1 : 1) * w * 0.022, sh * 0.62);
    g.lineTo(x, sh * 0.69);
    g.fill();
  }
  g.globalAlpha = 1;
}

const tex = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** a pouch for one product: satin laminate front and back, its colour on the gussets, a silver base */
export function makePouch(f: PouchFace): THREE.Group {
  const geo = pouchGeometry();
  const col = new THREE.Color(f.bg);
  const satin = (map: THREE.Texture) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.46, metalness: 0.02, clearcoat: 0.35, clearcoatRoughness: 0.45 });
  const sideMat = new THREE.MeshPhysicalMaterial({ color: col.clone().multiplyScalar(0.88), roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.5 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x9da0a6, roughness: 0.32, metalness: 0.75 });
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(geo.front, satin(tex(frontCanvas(f)))),
    new THREE.Mesh(geo.back, satin(tex(backCanvas(f)))),
    new THREE.Mesh(geo.sideL, sideMat),
    new THREE.Mesh(geo.sideR, sideMat),
    new THREE.Mesh(geo.base, baseMat),
  );
  return g;
}

/** frees one pouch's materials and textures (the shared geometry stays) */
export function disposePouch(g: THREE.Group) {
  g.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m) return;
    m.map?.dispose();
    m.dispose();
  });
}
