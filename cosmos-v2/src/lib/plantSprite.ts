/**
 * A cannabis sativa plant drawn once onto a 2D canvas, for the parts of the page that are not in the 3D scene
 * (the Cannabis in India story). Drawn to look like the scene's plants: a slender curving stem; fan leaves of 7 or
 * 9 long, narrow, finely serrated leaflets on stalks (opposite pairs low down, then alternating), each folded
 * along a pale midrib with one half in light and one in shade, drooping a little; the lower leaves yellowing; and
 * a dense cola of small calyxes with sugar leaves, fine pistils and a frost of trichomes. The sprite's shape is
 * 260 x 340 (drawn at twice that for sharpness), its root at the bottom centre.
 */
const GREENS = ["#3f7a2d", "#467f33", "#4f8b38", "#5a973f"];
export const SPRITE_W = 260;
export const SPRITE_H = 340;
const RES = 2;

type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const css = (c: RGB, k = 1, a = 1) => `rgba(${c.map((v) => Math.round(Math.min(255, v * k))).join(",")},${a})`;
const mixRGB = (a: RGB, b: RGB, k: number): RGB => a.map((v, i) => v + (b[i] - v) * k) as RGB;

function leaflet(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, a: number, droop: number, col: RGB, rnd: () => number) {
  const steps = 26;
  const w = len * 0.085;
  const nx = -Math.sin(a);
  const ny = Math.cos(a);
  const axis = (t: number): [number, number] => [x + Math.cos(a) * len * t, y + Math.sin(a) * len * t + droop * len * t * t * 0.3];
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const [ax, ay] = axis(t);
    // long and narrow, widest a third of the way out, with fine forward-pointing teeth
    const body = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.9);
    const tooth = s > 1 && s < steps - 1 ? (s % 2 ? 1.12 : 0.9) : 1;
    const half = w * body * tooth;
    left.push([ax + nx * half, ay + ny * half]);
    right.push([ax - nx * half, ay - ny * half]);
  }
  // the two halves: one catching the light, one in shade
  const half = (pts: [number, number][], k: number) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (const [px, py] of pts) ctx.lineTo(px, py);
    for (let s = steps; s >= 0; s--) {
      const [ax, ay] = axis(s / steps);
      ctx.lineTo(ax, ay);
    }
    ctx.closePath();
    const [tx, ty] = axis(1);
    const g = ctx.createLinearGradient(x, y, tx, ty);
    g.addColorStop(0, css(col, 0.62 * k));
    g.addColorStop(0.5, css(col, 1.0 * k));
    g.addColorStop(1, css(mixRGB(col, [190, 214, 120], 0.25), 1.05 * k));
    ctx.fillStyle = g;
    ctx.fill();
  };
  const lit = Math.cos(a + 2.2) > 0;
  half(left, lit ? 1.12 : 0.82);
  half(right, lit ? 0.82 : 1.12);
  // the midrib
  ctx.strokeStyle = css(mixRGB(col, [225, 240, 190], 0.6), 1, 0.55);
  ctx.lineWidth = Math.max(0.6, len * 0.012);
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let s = 1; s <= steps; s++) {
    const [ax, ay] = axis(s / steps);
    ctx.lineTo(ax, ay);
  }
  ctx.stroke();
  void rnd;
}

function fanLeaf(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, ang: number, n: number, col: RGB, droop: number, rnd: () => number) {
  const spread = n === 9 ? 2.9 : 2.6;
  // the side leaflets first, the long middle one last, on top
  const order = [...Array(n).keys()].sort((p, q) => Math.abs(q - (n - 1) / 2) - Math.abs(p - (n - 1) / 2));
  for (const i of order) {
    const u = i / (n - 1) - 0.5;
    const a = ang + u * spread + (rnd() - 0.5) * 0.06;
    const len = size * (1 - Math.pow(Math.abs(u) * 2, 1.5) * 0.66);
    leaflet(ctx, x, y, len, a, droop * (0.6 + Math.abs(u)), col, rnd);
  }
}

function cola(ctx: CanvasRenderingContext2D, bx: number, by: number, s: number, rnd: () => number) {
  const H = 56 * s;
  const W = 15 * s;
  // calyxes, packed in a long cone from the base up
  for (let k = 0; k < 70; k++) {
    const t = rnd();
    const r = (4.2 - 2.2 * t) * s * (0.8 + rnd() * 0.4);
    const x = bx + (rnd() - 0.5) * W * (1 - t * 0.7) * 2;
    const y = by - t * H;
    const c = mixRGB(hex("#8fae5a"), hex("#c7d394"), rnd() * 0.7);
    ctx.fillStyle = css(c, 0.85 + 0.25 * (x < bx ? 1 : 0));
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 1.25, (rnd() - 0.5) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // small sugar leaves poking out
  for (let k = 0; k < 7; k++) {
    const t = 0.15 + rnd() * 0.7;
    const sd = rnd() < 0.5 ? -1 : 1;
    leaflet(ctx, bx + sd * W * 0.5, by - t * H, 14 * s, -Math.PI / 2 + sd * (0.7 + rnd() * 0.5), 0.2, hex("#5d8f3e"), rnd);
  }
  // fine pistils, short and few
  ctx.lineCap = "round";
  for (let k = 0; k < 26; k++) {
    const x = bx + (rnd() - 0.5) * W * 1.8;
    const y = by - rnd() * H;
    ctx.strokeStyle = `rgba(214,128,58,${0.55 + rnd() * 0.3})`;
    ctx.lineWidth = 0.7 * s;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (rnd() - 0.5) * 4 * s, y - 2 * s, x + (rnd() - 0.5) * 6 * s, y - (3 + rnd() * 3) * s);
    ctx.stroke();
  }
  // trichome frost
  for (let k = 0; k < 90; k++) {
    ctx.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.4})`;
    ctx.beginPath();
    ctx.arc(bx + (rnd() - 0.5) * W * 1.8, by - rnd() * H, 0.5 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** variant picks the plant's shape; tint, if given, washes it top to bottom (a cooler top, a warmer underside) */
export function plantSprite(variant: number, tint?: [string, string]) {
  let seed = 100 + variant * 31;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const W = SPRITE_W;
  const H = SPRITE_H;
  const c = document.createElement("canvas");
  c.width = W * RES;
  c.height = H * RES;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  ctx.scale(RES, RES);
  const base = H - 4;
  const top = 58;
  const cx = W / 2;
  const curve = (rnd() - 0.5) * 22;
  const stemAt = (t: number): [number, number] => [cx + curve * Math.sin(t * Math.PI * 0.9), base - (base - top) * t];
  const nodes: [number, number][] = [
    [0.12, 0],
    [0.25, 0],
    [0.38, 1],
    [0.5, -1],
    [0.61, 1],
    [0.71, -1],
    [0.8, 1],
    [0.87, -1],
  ];
  const flip = rnd() < 0.5 ? 1 : -1;
  // leaves behind the stem first
  const leaves: (() => void)[] = [];
  nodes.forEach(([t, side], i) => {
    const [x, y] = stemAt(t);
    const size = (96 - i * 9) * (0.9 + rnd() * 0.2);
    const old = t < 0.3;
    const col = old ? mixRGB(hex(GREENS[i % 4]), hex("#a39b45"), 0.3) : hex(GREENS[(i + variant) % 4]);
    const sides = side === 0 ? [-1, 1] : [side * flip];
    for (const sd of sides) {
      const reach = size * 0.42;
      const px = x + sd * reach;
      const py = y - size * 0.12;
      leaves.push(() => {
        ctx.strokeStyle = "#4b7a33";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + sd * reach * 0.5, y - size * 0.24, px, py);
        ctx.stroke();
        const lean = -Math.PI / 2 + sd * (0.75 - t * 0.45);
        fanLeaf(ctx, px, py, size * 0.78, lean, rnd() < 0.5 ? 7 : 9, col, 0.55 + rnd() * 0.4, rnd);
      });
    }
  });
  leaves.forEach((draw, i) => i % 2 === 0 && draw());
  // the stem: slender, shaded round
  ctx.lineCap = "round";
  for (let s = 0; s < 60; s++) {
    const [x, y] = stemAt(s / 60);
    const [x2, y2] = stemAt((s + 1) / 60);
    const w = 5.2 - (s / 60) * 3.4;
    ctx.strokeStyle = "#3f6a2b";
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(170,205,120,.55)";
    ctx.lineWidth = w * 0.3;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.22, y);
    ctx.lineTo(x2 - w * 0.22, y2);
    ctx.stroke();
  }
  leaves.forEach((draw, i) => i % 2 === 1 && draw());
  const [bx, by] = stemAt(1);
  cola(ctx, bx, by + 6, 1, rnd);
  if (tint) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-atop";
    const g = ctx.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0, tint[0]);
    g.addColorStop(1, tint[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.globalCompositeOperation = "source-over";
  }
  return c;
}

/** a soft warm-to-green glow to set behind a plant */
export function glowSprite() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  if (!g) return c;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,150,70,.5)");
  r.addColorStop(0.4, "rgba(159,198,87,.16)");
  r.addColorStop(1, "rgba(159,198,87,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return c;
}

/**
 * One big fan leaf on its stalk, for the leaves that sway in front of the manifesto's words (V2 of the Pinterest
 * references: the word sits behind the plant). Drawn at night: a darker green, with the moonlight caught on its
 * upper edges. The stalk's foot is at the bottom centre of the canvas (size x size * 1.25 CSS pixels).
 */
export function fanLeafSprite(variant: number, size = 420, n = 7) {
  let seed = 300 + variant * 47;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const W = size;
  const H = size * 1.25;
  const c = document.createElement("canvas");
  c.width = W * RES;
  c.height = H * RES;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  ctx.scale(RES, RES);
  // the stalk, from the foot up to the leaf's hub
  const hx = W / 2;
  const hy = H * 0.52;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#2c4a22";
  ctx.lineWidth = size * 0.016;
  ctx.beginPath();
  ctx.moveTo(W / 2, H);
  ctx.quadraticCurveTo(W / 2 + size * 0.04, H * 0.78, hx, hy);
  ctx.stroke();
  fanLeaf(ctx, hx, hy, size * 0.47, -Math.PI / 2, n, hex(GREENS[variant % 4]), 0.35 + rnd() * 0.2, rnd);
  // night: darken it, cooler at the top, and let the moon catch its upper edges
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-atop";
  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, "rgba(8,12,38,.42)");
  g.addColorStop(1, "rgba(5,8,22,.62)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = "source-over";
  return c;
}
