"use client";

import { Fragment, useEffect, useRef } from "react";
import { drawInk } from "@/lib/ink";
import { drawLines, flatPoly, globeLines, globePoly, hillMesh, plantLines } from "@/lib/lineArt";
import { plantSprite, SPRITE_H, SPRITE_W } from "@/lib/plantSprite";
import { STORY } from "@/lib/story";

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const sm = (a: number, b: number, x: number) => {
  const k = clamp01((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// where each part of the story sits in the section's scroll (0..1): its night sky fades in first, then the six
// beats; at the end the beats leave first and the sky last, so nothing of the story shows over the range. The last
// beat holds until just before the range takes the screen, so there is no empty screen between the two.
const IN = [0, 0.03];
const BEATS = [0.04, 0.84];
const CONTENT_OUT = [0.9, 0.955];
const OUT = [0.93, 0.995];

// the continents as rough outlines (longitude, latitude), enough for a globe drawn in dots; India is picked out
type Poly = [number, number][];
const LAND: Poly[] = [
  // North America
  [[-168, 66], [-162, 70], [-140, 70], [-125, 70], [-95, 72], [-80, 73], [-62, 60], [-56, 52], [-66, 45], [-70, 42], [-76, 35], [-81, 31], [-80, 25], [-82, 28], [-90, 30], [-97, 26], [-97, 21], [-94, 18], [-87, 21], [-88, 16], [-83, 9], [-78, 8], [-85, 11], [-92, 15], [-105, 20], [-110, 24], [-115, 30], [-118, 34], [-124, 40], [-124, 48], [-130, 55], [-140, 60], [-152, 58], [-160, 58], [-165, 62]],
  // Greenland
  [[-55, 60], [-44, 60], [-20, 70], [-20, 82], [-60, 82], [-73, 78], [-55, 70]],
  // South America
  [[-78, 8], [-72, 12], [-62, 11], [-52, 5], [-35, -5], [-38, -13], [-40, -22], [-48, -26], [-53, -34], [-58, -38], [-65, -41], [-68, -50], [-70, -55], [-75, -50], [-73, -40], [-71, -30], [-70, -18], [-76, -14], [-81, -5], [-80, 0], [-77, 5]],
  // Europe
  [[-10, 36], [-9, 43], [-2, 43], [-1, 46], [-4, 48], [2, 51], [5, 53], [8, 57], [5, 62], [10, 64], [15, 69], [25, 71], [30, 70], [40, 67], [45, 68], [60, 68], [60, 55], [50, 45], [40, 41], [28, 41], [26, 38], [23, 36], [20, 40], [15, 40], [16, 38], [10, 44], [3, 43], [0, 39], [-5, 36]],
  // Britain
  [[-6, 50], [2, 51], [0, 53], [-2, 56], [-3, 58], [-6, 58], [-5, 55], [-3, 54], [-5, 52]],
  // Africa
  [[-17, 21], [-13, 28], [-6, 36], [10, 37], [20, 32], [32, 31], [34, 28], [43, 12], [51, 12], [51, 2], [40, -10], [40, -15], [35, -24], [32, -29], [26, -34], [19, -35], [15, -27], [12, -18], [13, -6], [9, 0], [9, 4], [4, 6], [-8, 4], [-13, 8], [-17, 14]],
  // Madagascar
  [[44, -25], [47, -25], [50, -15], [49, -12], [44, -17]],
  // Asia, Arabia and India
  [[60, 55], [60, 68], [70, 73], [80, 73], [100, 77], [110, 76], [130, 71], [150, 71], [170, 70], [180, 68], [180, 64], [170, 60], [162, 56], [156, 51], [143, 59], [140, 53], [135, 43], [128, 39], [126, 35], [121, 31], [122, 25], [117, 23], [110, 21], [108, 16], [109, 12], [106, 9], [103, 10], [100, 13], [99, 8], [103, 1], [100, 4], [98, 10], [97, 16], [92, 21], [89, 22], [87, 21], [80, 15], [77, 8], [72, 20], [67, 24], [60, 25], [57, 26], [52, 27], [48, 30], [50, 25], [56, 23], [59, 22], [55, 17], [44, 12], [43, 15], [39, 22], [35, 28], [34, 31], [36, 36], [28, 37], [27, 41], [40, 41], [50, 45]],
  // Japan
  [[130, 31], [132, 34], [136, 35], [140, 36], [142, 40], [141, 45], [140, 42], [137, 37], [132, 35], [130, 33]],
  // Borneo, Sumatra, New Guinea
  [[109, 1], [111, -3], [116, -4], [119, 1], [117, 7], [113, 3]],
  [[95, 5], [98, 4], [106, -6], [102, -4], [97, 1]],
  [[131, -1], [141, -3], [150, -10], [142, -9], [136, -4]],
  // Australia
  [[114, -22], [114, -34], [118, -35], [124, -34], [131, -31], [138, -35], [141, -38], [147, -38], [150, -37], [153, -31], [153, -25], [146, -19], [143, -11], [141, -13], [136, -12], [130, -12], [126, -14], [122, -18]],
];
const INDIA: Poly = [[68, 23], [72, 21], [73, 16], [77, 8], [80, 13], [80, 16], [87, 21], [89, 22], [92, 22], [97, 28], [94, 29], [88, 27], [81, 30], [78, 35], [74, 35], [73, 32], [70, 28], [68, 25]];
// a finer outline of India (longitude, latitude), for the line drawings: the mainland, the north-east beyond the
// narrow Siliguri corridor, and the coast round to Kutch
const INDIA_LINE: Poly = [
  [68.2, 23.6], [69.5, 24.3], [70.8, 25.6], [70.1, 27.8], [71.9, 27.9], [73.4, 29.9], [74.6, 31.0], [74.6, 32.5], [75.7, 32.9],
  [74.3, 34.0], [73.9, 34.6], [75.0, 35.6], [77.8, 35.5], [78.9, 34.3], [78.8, 32.8], [78.4, 32.5], [79.2, 31.3], [80.3, 30.4],
  [81.1, 30.0], [82.0, 28.6], [84.0, 27.5], [85.3, 27.0], [86.7, 26.4], [88.1, 26.5], [88.8, 27.1], [89.8, 26.8], [92.0, 26.9],
  [92.1, 27.8], [94.0, 28.3], [95.4, 29.1], [96.6, 28.6], [97.3, 28.1], [96.2, 27.2], [95.2, 26.6], [94.6, 25.4], [94.2, 23.9],
  [93.4, 22.9], [92.6, 21.9], [92.3, 23.8], [91.7, 23.0], [91.4, 24.1], [92.2, 24.6], [92.4, 25.0], [90.0, 25.2], [89.8, 25.7],
  [89.0, 26.2], [88.5, 26.4], [88.0, 25.6], [88.5, 25.2], [88.9, 24.2], [88.6, 23.6], [89.0, 22.1], [88.9, 21.6], [88.0, 21.6],
  [86.9, 21.2], [86.5, 20.0], [85.0, 19.3], [84.1, 18.3], [82.3, 16.6], [81.2, 16.0], [80.3, 15.5], [80.2, 13.4], [79.9, 11.9],
  [79.8, 10.3], [78.9, 9.4], [77.5, 8.1], [76.6, 8.9], [76.1, 10.3], [75.4, 11.8], [74.7, 13.0], [74.2, 14.8], [73.5, 15.9],
  [72.9, 17.6], [72.8, 19.3], [72.7, 20.7], [72.6, 21.4], [72.2, 21.6], [71.2, 20.8], [70.4, 20.9], [69.1, 22.3], [68.9, 22.8],
];
const inside = (poly: Poly, lo: number, la: number) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > la !== yj > la && lo < ((xj - xi) * (la - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
let DOTS: [number, number, boolean][] | null = null;
const dots = () => {
  if (DOTS) return DOTS;
  DOTS = [];
  for (let la = -58; la <= 80; la += 2.2)
    for (let lo = -180; lo < 180; lo += 2.2 / Math.max(0.3, Math.cos((la * Math.PI) / 180))) {
      const ind = inside(INDIA, lo, la);
      if (ind || LAND.some((p) => inside(p, lo, la))) DOTS.push([la, lo, ind]);
    }
  return DOTS;
};

function fit(cv: HTMLCanvasElement) {
  const d = Math.min(window.devicePixelRatio || 1, 1.5);
  const r = cv.getBoundingClientRect();
  const W = Math.round(r.width * d);
  const H = Math.round(r.height * d);
  if (cv.width !== W || cv.height !== H) {
    cv.width = W;
    cv.height = H;
  }
  return { ctx: cv.getContext("2d"), W, H, d };
}

const ICON = {
  drop: "M12 3c3.5 4.2 6 7.4 6 10.4A6 6 0 0 1 6 13.4C6 10.4 8.5 7.2 12 3Z",
  root: "M12 3v8m0 0c-3 0-5 2-5 5m5-5c3 0 5 2 5 5m-5-5v9",
} as const;

// the field-guide tags in beat 6: where each sits (share of the screen), on wide and on tall screens, and how long
// its leader line is, so the line ends on the part of the plant it names (the bud, the leaves, the stem)
const TAGS = {
  // the third points at the bare foot of the stem, below the lowest leaves, so its line and label stay clear of them
  wide: { left: [60.6, 61.4, 60.3], top: [19, 45, 87], line: ["7vw", "9vw", "9vw"] },
  tall: { left: [42.6, 43.5, 42.3], top: [17, 33, 57.5], line: ["13vw", "16vw", "20vw"] },
};

/**
 * Cannabis in India (the client's request, 29 Nov 2026, after an Instagram reel they loved): about 30 seconds of
 * scrolling between the manifesto and the range, in six beats. It starts in space on a globe drawn in dots and
 * turns to India. The plant then draws itself in glowing lines over a wireframe of the foothills (Google Arts &
 * Culture's Meroë chapters, the user's pick, 30 Nov 2026). The years follow on a track that slides sideways as you
 * scroll (Spyker's heritage page, the same pick): 1961, 1985 and today, each a giant year beside a framed line
 * drawing. Ink floods in for the taboo, and clears onto the plant, labelled like a field guide, for where Cosmos
 * stands. Drawn in 2D on its own night background, above the 3D scene, which waits behind it. A bar on the right
 * shows how far through you are, and a link skips to the range. The words live in lib/story.ts and are a draft
 * until Cosmos confirms them.
 */
// which part of the page shows in each of the six beats: the years take two beats' worth of scrolling
const SLOT_NODE = [0, 1, 2, 2, 3, 4];

export function Story() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pick = <T extends Element>(s: string) => el.querySelector<T>(s);
    const pin = pick<HTMLElement>("[data-pin]");
    const content = pick<HTMLElement>("[data-content]");
    const beats = Array.from(el.querySelectorAll<HTMLElement>("[data-beat]"));
    const bars = Array.from(el.querySelectorAll<HTMLElement>("[data-bar]"));
    const tags = Array.from(el.querySelectorAll<HTMLElement>("[data-tag]"));
    const lines = Array.from(el.querySelectorAll<HTMLElement>("[data-tag-line]"));
    const globe = pick<HTMLCanvasElement>("[data-globe]");
    const lineCv = pick<HTMLCanvasElement>("[data-line]");
    const track = pick<HTMLElement>("[data-track]");
    const arts = Array.from(el.querySelectorAll<HTMLCanvasElement>("[data-art]"));
    const spec = pick<HTMLCanvasElement>("[data-spec]");
    const ink = pick<HTMLCanvasElement>("[data-ink]");
    const firstCopy = pick<HTMLElement>("[data-first]");
    const tabooCopy = pick<HTMLElement>("[data-taboo]");
    const stanceCopy = pick<HTMLElement>("[data-stance]");
    if (!pin || !content || !globe || !lineCv || !track || !spec || !ink || !firstCopy || !tabooCopy || !stanceCopy) return;
    // the grown plant for where Cosmos stands; the line drawings for the foothills and the years
    const grown = plantSprite(8, ["rgba(10,10,40,.12)", "rgba(10,10,40,.04)"]);
    const plant = plantLines(7);
    const mesh = hillMesh(3);
    const plant1985 = plantLines(11);
    const globeArt = [...globeLines(80, 20), globePoly(INDIA_LINE, 80, 20)];
    const indiaLine = flatPoly(INDIA_LINE, 0, 0.65);
    // India filled with a fine grid of dots, in the same box as its outline
    const indiaDots: number[] = (() => {
      const xs = INDIA_LINE.map((p) => p[0]);
      const ys = INDIA_LINE.map((p) => p[1]);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const s = Math.max(x1 - x0, y1 - y0);
      const out: number[] = [];
      for (let la = y0; la <= y1; la += 0.75)
        for (let lo = x0; lo <= x1; lo += 0.75) if (inside(INDIA_LINE, lo, la)) out.push(0.5 + (lo - (x0 + x1) / 2) / s, 0.5 - (la - (y0 + y1) / 2) / s);
      return out;
    })();
    const small = () => innerWidth / innerHeight < 0.85 || innerWidth < 700;

    const drawGlobe = (k: number, now: number) => {
      const { ctx, W, H, d } = fit(globe);
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);
      const tall = small();
      // it turns India to face you first, then draws a little nearer; on wide screens it stays right of the title
      const zoom = lerp(1, tall ? 1.6 : 1.45, sm(0.4, 1, k));
      const R = Math.min(W, H) * (tall ? 0.36 : 0.32) * zoom;
      const cx = tall ? W * 0.5 : W * 0.66;
      const cy = tall ? H * 0.36 : H * 0.44;
      const lon0 = lerp(10, 80, sm(0, 0.55, k)) + (reduced ? 0 : now * 0.0015 * (1 - sm(0, 0.55, k)));
      const lat0 = lerp(8, 20, sm(0, 0.55, k));
      const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
      g.addColorStop(0, "#1e1e1e");
      g.addColorStop(1, "#070707");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.3)";
      ctx.lineWidth = 1.2 * d;
      ctx.stroke();
      const p0 = (lat0 * Math.PI) / 180;
      const cp = Math.cos(p0);
      const sp = Math.sin(p0);
      const dot = 1.5 * d * Math.max(1, zoom * 0.8);
      for (const [la, lo, ind] of dots()) {
        const p = (la * Math.PI) / 180;
        const l = ((lo - lon0) * Math.PI) / 180;
        const x = Math.cos(p) * Math.sin(l);
        const y = Math.sin(p) * cp - Math.cos(p) * Math.cos(l) * sp;
        const z = Math.sin(p) * sp + Math.cos(p) * Math.cos(l) * cp;
        if (z < 0) continue;
        ctx.fillStyle = ind ? `rgba(255,140,60,${0.7 + 0.3 * sm(0.3, 0.8, k)})` : `rgba(235,235,230,${0.3 + 0.5 * z})`;
        ctx.shadowColor = "rgba(159,198,87,.9)";
        ctx.shadowBlur = ind ? 6 * d : 0;
        ctx.beginPath();
        ctx.arc(cx + x * R, cy - y * R, dot * (ind ? 1.25 : 1) * (0.6 + 0.4 * z), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      const a = ctx.createRadialGradient(cx, cy, R * 0.95, cx, cy, R * 1.18);
      a.addColorStop(0, "rgba(255,255,255,.12)");
      a.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.2, 0, Math.PI * 2);
      ctx.fill();
    };

    // beat 2: the foothills as a faint wireframe web, and the plant drawing itself in glowing lines over them
    const drawLine = (k: number, now: number) => {
      const { ctx, W, H, d } = fit(lineCv);
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);
      const tall = small();
      const show = sm(0, 0.25, k);
      const drift = (k - 0.5) * 0.04 * W;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = `rgba(181,214,120,${0.2 * show})`;
      ctx.lineWidth = 0.8 * d;
      ctx.beginPath();
      for (const l of mesh.lines) {
        ctx.moveTo(l[0] * W + drift, l[1] * H);
        for (let i = 2; i < l.length; i += 2) ctx.lineTo(l[i] * W + drift, l[i + 1] * H);
      }
      ctx.stroke();
      ctx.fillStyle = `rgba(255,170,110,${0.6 * show})`;
      for (let i = 0; i < mesh.dots.length; i += 2) {
        ctx.beginPath();
        ctx.arc(mesh.dots[i] * W + drift, mesh.dots[i + 1] * H, 1.3 * d, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      // a soft light where the plant stands
      const px = W * (tall ? 0.5 : 0.68);
      const base = H * (tall ? 0.6 : 0.9);
      const h = H * (tall ? 0.36 : 0.62);
      const glow = ctx.createRadialGradient(px, base - h * 0.45, 0, px, base - h * 0.45, h * 0.8);
      glow.addColorStop(0, `rgba(159,198,87,${0.1 * show})`);
      glow.addColorStop(1, "rgba(159,198,87,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
      // once drawn, it breathes a little
      const breathe = reduced ? 1 : 0.85 + 0.15 * Math.sin(now / 900);
      drawLines(ctx, plant, reduced ? 1 : sm(0.04, 0.8, k), (x, y) => [px + x * h, base - y * h], 1.25 * d, k > 0.8 ? breathe : 1);
    };

    // the framed drawings beside the years, each drawn in as its frame slides onto the screen
    const drawArt = (cv: HTMLCanvasElement, f: number) => {
      const { ctx, W, H, d } = fit(cv);
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);
      const kind = cv.dataset.art;
      if (kind === "globe") {
        const R = Math.min(W, H) * 0.36;
        drawLines(ctx, globeArt, f, (x, y) => [W / 2 + x * R, H * 0.46 + y * R], 1.1 * d);
      } else if (kind === "plant") {
        // lower and a little smaller, so its flowering top stays clear of the key at the top of the frame
        const h = H * 0.54;
        drawLines(ctx, plant1985, f, (x, y) => [W / 2 + x * h, H * 0.86 - y * h], 1.15 * d);
      } else {
        const S = Math.min(W, H) * 0.74;
        const ox = W / 2 - S / 2;
        const oy = H * 0.46 - S / 2;
        drawLines(ctx, [indiaLine], f, (x, y) => [ox + x * S, oy + y * S], 1.4 * d);
        ctx.fillStyle = `rgba(159,198,87,${0.4 * sm(0.55, 1, f)})`;
        for (let i = 0; i < indiaDots.length; i += 2) {
          ctx.beginPath();
          ctx.arc(ox + indiaDots[i] * S, oy + indiaDots[i + 1] * S, 1.1 * d, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    // the specimen's place, shared by the drawing and the tags
    const specAt = () => (small() ? { x: 0.42, base: 0.6, h: 0.46 } : { x: 0.6, base: 0.92, h: 0.78 });
    const drawSpec = (now: number) => {
      const { ctx, W, H } = fit(spec);
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);
      const g = ctx.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.5);
      g.addColorStop(0, "rgba(96,80,200,.16)");
      g.addColorStop(1, "rgba(96,80,200,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      const at = specAt();
      const ph = H * at.h;
      const pw = (ph * SPRITE_W) / SPRITE_H;
      const x = W * at.x;
      const y = H * at.base;
      ctx.fillStyle = "rgba(0,0,0,.45)";
      ctx.beginPath();
      ctx.ellipse(x, y, pw * 0.4, ph * 0.03, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(x, y);
      // it turns slowly on the spot, like a specimen on a stand
      ctx.scale(reduced ? 1 : 0.94 + 0.06 * Math.cos(now / 1600), 1);
      ctx.drawImage(grown, -pw / 2, -ph, pw, ph);
      ctx.restore();
    };

    let inked = false;
    const render = (p: number, now: number) => {
      pin.style.opacity = String(sm(IN[0], IN[1], p) * (1 - sm(OUT[0], OUT[1], p)));
      content.style.opacity = String(1 - sm(CONTENT_OUT[0], CONTENT_OUT[1], p));
      const b = Math.min(5.999, Math.max(0, ((p - BEATS[0]) / (BEATS[1] - BEATS[0])) * 6));
      const i = Math.floor(b);
      const k = b - i;
      beats.forEach((node, n) => {
        let o = 0;
        if (SLOT_NODE[i] === n) {
          if (n === 0) o = 1 - sm(0.88, 1, k);
          else if (n === 1) o = sm(0, 0.12, k) * (1 - sm(0.88, 1, k));
          else if (n === 2) o = i === 2 ? sm(0, 0.12, k) : 1;
          else o = 1;
        }
        // the years leave before the ink comes in, so it never cuts through them
        if (n === 2 && i === 4) o = 1 - sm(0, 0.12, k);
        node.style.opacity = String(o);
        node.style.visibility = o > 0.001 ? "visible" : "hidden";
      });
      // the first words and the globe wait until the night sky is in, so they never show over the valley
      firstCopy.style.opacity = String(sm(0.025, 0.045, p));
      globe.style.opacity = String(sm(0.02, 0.04, p));
      // how far through: a bar on the right fills as you go
      bars.forEach((bar, j) => (bar.style.transform = `scaleY(${j < i ? 1 : j === i ? k : 0})`));
      if (i === 0) drawGlobe(k, now);
      if (i === 1) drawLine(k, now);
      if (i === 2 || i === 3 || (i === 4 && k < 0.15)) {
        // the track slides sideways across the two beats it has, with a short hold at each end
        const kk = i === 4 ? 1 : (b - 2) / 2;
        const room = Math.max(0, track.scrollWidth - pin.clientWidth);
        track.style.transform = `translate3d(${-clamp01((kk - 0.04) / 0.9) * room}px,0,0)`;
        for (const cv of arts) {
          const r = cv.getBoundingClientRect();
          const f = reduced ? 1 : clamp01((innerWidth - r.left) / (r.width * 1.25));
          if (r.right > 0 && r.left < innerWidth) drawArt(cv, f);
        }
      }
      if (i === 5) {
        drawSpec(now);
        const tall = small();
        const pos = tall ? TAGS.tall : TAGS.wide;
        tags.forEach((t, j) => {
          t.style.left = `${pos.left[j]}%`;
          t.style.top = `${pos.top[j]}%`;
          lines[j].style.width = pos.line[j];
          const v = sm(0.38 + j * 0.1, 0.55 + j * 0.1, k);
          t.style.opacity = String(v);
          t.style.transform = `translateX(${(1 - v) * 16}px)`;
        });
      }
      // the ink floods in for the taboo (after the years have gone), then opens from the middle onto the plant
      const r = ink.getBoundingClientRect();
      const diag = Math.hypot(r.width, r.height);
      if (i === 4) {
        drawInk(ink, 1, r.width / 2, r.height / 2, sm(0.08, 0.4, k) * diag * 0.8, now / 1000, 0.7);
        inked = true;
      } else if (i === 5 && k < 0.4) {
        drawInk(ink, 2, r.width / 2, r.height / 2, (0.12 + sm(0, 0.4, k) * 0.56) * diag, now / 1000, 2.6);
        inked = true;
      } else if (inked) {
        drawInk(ink, 0);
        inked = false;
      }
      tabooCopy.style.opacity = String(i === 4 ? sm(0.3, 0.45, k) : 0);
      stanceCopy.style.opacity = String(i === 5 ? sm(0.25, 0.42, k) : 0);
    };

    // drawn only while the section is on screen
    let raf = 0;
    let visible = false;
    let sp = 0;
    const progress = () => {
      const box = el.getBoundingClientRect();
      return clamp01(-box.top / Math.max(1, el.offsetHeight - innerHeight));
    };
    const frame = (now: number) => {
      raf = 0;
      if (!visible) return;
      const target = progress();
      sp = reduced ? target : lerp(sp, target, 0.15);
      render(sp, now);
      raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) {
        sp = progress();
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(el);
    render(progress(), performance.now());
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  const copy = "absolute inset-x-0 bottom-[12%] mx-auto max-w-7xl px-5 sm:px-8";
  const label = "label text-ember [text-shadow:0_1px_12px_rgb(5_8_22/0.95)]";
  const h2 = "display mt-4 text-4xl [text-shadow:0_2px_24px_rgb(5_8_22/0.9)] [text-wrap:balance] sm:text-6xl";
  const body = "mt-4 max-w-lg text-base text-star/85 [text-shadow:0_2px_18px_rgb(5_8_22/0.9)] sm:text-lg";

  return (
    <section ref={ref} id="india" className="relative z-10 -mt-[100svh] h-[800vh]" aria-label="Cannabis in India">
      {/* its own night sky, opaque, so the scene waiting behind does not show through */}
      <div
        data-pin
        className="sticky top-0 h-svh overflow-hidden opacity-0"
        style={{ background: "radial-gradient(ellipse 70% 50% at 50% 60%, rgb(255 255 255 / 0.05), transparent 70%), #050505" }}
      >
        <div className="ld-stars pointer-events-none absolute inset-0" aria-hidden />
        <div data-content className="absolute inset-0">
          {/* 1. from space */}
          <div data-beat className="invisible absolute inset-0">
            <canvas data-globe className="absolute inset-0 h-full w-full" aria-hidden />
            <div data-first className={`${copy} opacity-0`}>
              <div className="max-w-xl">
                <p className={label}>{STORY.globe.label}</p>
                <h2 className={h2}>{STORY.globe.title}</h2>
                <p className={body}>{STORY.globe.body}</p>
              </div>
            </div>
          </div>

          {/* 2. an old plant: drawn in glowing lines over a wireframe of the foothills */}
          <div data-beat className="invisible absolute inset-0 bg-[#03040c]">
            <canvas data-line className="absolute inset-0 h-full w-full" aria-hidden />
            <div className={copy}>
              <div className="max-w-xl">
                <p className={label}>{STORY.hills.label}</p>
                <h2 className={h2}>{STORY.hills.title}</h2>
                <p className={body}>{STORY.hills.body}</p>
              </div>
            </div>
          </div>

          {/* 3–4. the years, on a track that slides sideways: a giant year, then its framed drawing */}
          <div data-beat className="invisible absolute inset-0">
            <div data-track className="absolute inset-y-0 left-0 flex will-change-transform">
              {STORY.years.map((y) => (
                <Fragment key={y.year}>
                  <div className="flex h-full w-screen shrink-0 flex-col justify-center px-5 pt-16 sm:px-10 wide:w-[58vw] wide:pl-[max(2.5rem,calc((100vw-80rem)/2+2.5rem))]">
                    <p className={label}>{y.label}</p>
                    <p className="display mt-3 text-[min(36vh,30vw)] leading-[0.8] tracking-[-0.05em] text-star tabular-nums wide:text-[min(34vh,15vw)]" aria-hidden>
                      {y.year}
                    </p>
                    <h2 className="mt-6 font-[family-name:var(--font-montserrat)] text-lg font-medium tracking-[0.16em] text-star uppercase sm:text-2xl">
                      <span className="sr-only">{y.year}: </span>
                      {y.title}
                    </h2>
                    {y.body && <p className="mt-3 max-w-md text-base text-star/80 sm:text-lg">{y.body}</p>}
                    {y.art === "india" && (
                      <ul className="mt-4 grid max-w-md gap-3">
                        {STORY.today.map((t, n) => (
                          <li key={t.title} className="grid grid-cols-[auto_1fr] items-start gap-3">
                            <span className="mt-0.5 grid h-8 w-8 place-items-center rounded-full bg-leaf/15 text-leaf" aria-hidden>
                              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth={1.6} strokeLinecap="round">
                                <path d={n === 0 ? ICON.drop : ICON.root} />
                              </svg>
                            </span>
                            <span>
                              <b className="block font-[family-name:var(--font-montserrat)] text-base font-semibold text-star sm:text-lg">{t.title}</b>
                              <span className="text-sm text-star/75 sm:text-base">{t.body}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="grid h-full w-screen shrink-0 place-items-center px-5 pt-14 wide:w-[42vw] wide:px-0">
                    <figure className="relative h-[58vh] w-full max-w-[30rem] overflow-hidden rounded-[28px] border border-star/10 bg-[#03040c] wide:h-[66vh] wide:w-[34vw] wide:max-w-none">
                      <canvas data-art={y.art} className="absolute inset-0 h-full w-full" aria-hidden />
                      {y.art === "plant" && (
                        <ul className="absolute inset-x-5 top-5 grid gap-2">
                          {STORY.covered.map((c) => (
                            <li key={c.text} className="label flex items-center gap-2 text-star/85">
                              <span className={`h-2 w-2 shrink-0 rounded-full ${c.tone === "ember" ? "bg-ember shadow-[0_0_10px_rgb(159_198_87/0.9)]" : "bg-leaf shadow-[0_0_10px_rgb(159_198_87/0.9)]"}`} />
                              {c.text}
                            </li>
                          ))}
                        </ul>
                      )}
                      <figcaption className="label absolute bottom-5 left-5 text-dust">{y.caption}</figcaption>
                    </figure>
                  </div>
                </Fragment>
              ))}
            </div>
          </div>

          {/* 5. the taboo: the ink floods in */}
          <div data-beat className="invisible absolute inset-0 z-[3]">
            <div data-taboo className="absolute inset-0 grid place-items-center px-5 text-center opacity-0">
              <div className="max-w-3xl">
                <p className={label}>{STORY.taboo.label}</p>
                <h2 className={h2}>{STORY.taboo.line}</h2>
              </div>
            </div>
          </div>

          {/* 6. where Cosmos stands */}
          <div data-beat className="invisible absolute inset-0">
            <canvas data-spec className="absolute inset-0 h-full w-full" aria-hidden />
            <div className="pointer-events-none absolute inset-0" aria-hidden>
              {STORY.stance.tags.map((t) => (
                // a leader line from the plant to the label (placed each frame for the screen's shape)
                <div key={t} data-tag className="absolute flex -translate-y-1/2 items-center whitespace-nowrap opacity-0">
                  <span data-tag-line className="h-px bg-gradient-to-r from-leaf/30 to-leaf/80" />
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-leaf shadow-[0_0_0_5px_rgb(159_198_87/0.18),0_0_16px_rgb(159_198_87/0.8)]" />
                  <span className="liquid-glass label ml-2.5 rounded-full px-3.5 py-2">{t}</span>
                </div>
              ))}
            </div>
            <div data-stance className={`${copy} opacity-0`}>
              <div className="max-w-xl">
                <p className={label}>{STORY.stance.label}</p>
                <h2 className={h2}>{STORY.stance.title}</h2>
                <p className={body}>{STORY.stance.body}</p>
              </div>
            </div>
          </div>

          <canvas data-ink className="pointer-events-none absolute inset-0 z-[2] h-full w-full" aria-hidden />

          {/* how far through the story: six segments down the right edge, and a way past it */}
          <div className="absolute top-1/2 right-4 z-[4] flex -translate-y-1/2 flex-col gap-1.5 sm:right-6" aria-hidden>
            {Array.from({ length: 6 }, (_, j) => (
              <i key={j} className="relative h-7 w-[3px] overflow-hidden rounded-full bg-star/25">
                <b data-bar className="absolute inset-0 origin-top scale-y-0 bg-leaf" />
              </i>
            ))}
          </div>
          <a href="#range" className="label absolute right-5 bottom-6 z-[4] inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-star/75 transition-colors hover:text-star sm:right-8">
            <span className="sm:hidden">{STORY.skipShort}</span>
            <span className="hidden sm:inline">{STORY.skip}</span>
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-none stroke-current" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 5v14m-6-6 6 6 6-6" />
            </svg>
          </a>
        </div>
      </div>
    </section>
  );
}
