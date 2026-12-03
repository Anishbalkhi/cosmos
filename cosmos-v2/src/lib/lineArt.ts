/**
 * Glowing line drawings for the Cannabis in India story, in the manner of Google Arts & Culture's Meroë chapters
 * (the user's pick, 30 Nov 2026): objects drawn as lit outlines on the night, over a faint wireframe mesh, that
 * draw themselves in as you scroll. Everything is built once as polylines in its own unit space, then drawn
 * partly (0..1) onto a 2D canvas. Each line knows when it starts and how long it takes, so a drawing grows in
 * order: the stem first, then each leaf from the bottom up, then the flowering top.
 */

export type Line = { pts: number[]; len: number; at: number; dur: number; tone: number };

/** the tones a drawing uses: leaf green, the flowering top (ember), the stem, and a cool star white */
export const TONES = ["159,198,87", "255,138,64", "120,170,80", "200,215,255"];

function mk(pts: number[], at: number, dur: number, tone: number): Line {
  let len = 0;
  for (let i = 2; i < pts.length; i += 2) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  return { pts, len, at, dur, tone };
}

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** one leaflet as a closed, finely toothed outline, and its midrib (y up) */
function leaflet(x: number, y: number, len: number, a: number, droop: number) {
  const steps = 16;
  const w = len * 0.085;
  const nx = -Math.sin(a);
  const ny = Math.cos(a);
  const axis = (t: number): [number, number] => [x + Math.cos(a) * len * t, y + Math.sin(a) * len * t - droop * len * t * t * 0.3];
  const left: number[] = [];
  const right: number[] = [];
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const [ax, ay] = axis(t);
    const body = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.9);
    const tooth = s > 1 && s < steps - 1 ? (s % 2 ? 1.18 : 0.86) : 1;
    left.push(ax + nx * w * body * tooth, ay + ny * w * body * tooth);
    right.push(ax - nx * w * body * tooth, ay - ny * w * body * tooth);
  }
  const outline = [...left];
  for (let s = steps; s >= 0; s--) outline.push(right[s * 2], right[s * 2 + 1]);
  const rib: number[] = [];
  for (let s = 0; s <= steps; s += 2) rib.push(...axis(s / steps));
  return { outline, rib };
}

/**
 * A sativa plant as lines, its root at (0, 0) and its top near (0, 1.18), y up: a slender stem, fan leaves of 7
 * or 9 toothed leaflets on stalks (opposite pairs low down, then alternating), and a flowering top of calyxes
 * with fine pistils.
 */
export function plantLines(seed = 7): Line[] {
  const r = rng(seed);
  const out: Line[] = [];
  const curve = (r() - 0.5) * 0.08;
  const stemAt = (t: number): [number, number] => [curve * Math.sin(t * Math.PI * 0.9), t];
  const stem: number[] = [];
  for (let s = 0; s <= 40; s++) stem.push(...stemAt(s / 40));
  out.push(mk(stem, 0, 0.32, 2));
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
  const flip = r() < 0.5 ? 1 : -1;
  nodes.forEach(([t, side], i) => {
    const [x, y] = stemAt(t);
    const size = (0.33 - i * 0.03) * (0.9 + r() * 0.2);
    const start = 0.04 + t * 0.3;
    for (const sd of side === 0 ? [-1, 1] : [side * flip]) {
      const reach = size * 0.42;
      const hx = x + sd * reach;
      const hy = y + size * 0.12;
      // the leaf stalk
      const stalk: number[] = [];
      for (let s = 0; s <= 8; s++) {
        const u = s / 8;
        stalk.push(x + (hx - x) * u, y + (hy - y) * u + Math.sin(u * Math.PI) * size * 0.08);
      }
      out.push(mk(stalk, start, 0.06, 2));
      const n = r() < 0.5 ? 7 : 9;
      const spread = n === 9 ? 2.9 : 2.6;
      const lean = Math.PI / 2 - sd * (0.75 - t * 0.45);
      for (let k = 0; k < n; k++) {
        const u = k / (n - 1) - 0.5;
        const a = lean + u * spread + (r() - 0.5) * 0.06;
        const len = size * 0.78 * (1 - Math.pow(Math.abs(u) * 2, 1.5) * 0.66);
        const { outline, rib } = leaflet(hx, hy, len, a, 0.35 + Math.abs(u) * 0.6);
        const at = start + 0.05 + Math.abs(u) * 0.04;
        out.push(mk(outline, at, 0.16, 0), mk(rib, at + 0.03, 0.12, 0));
      }
    }
  });
  // the flowering top: calyxes packed in a cone, and pistils
  const [tx, ty] = stemAt(1);
  for (let k = 0; k < 22; k++) {
    const t = r();
    const cr = (0.024 - 0.012 * t) * (0.8 + r() * 0.4);
    const cx = tx + (r() - 0.5) * 0.07 * (1 - t * 0.7);
    const cy = ty + t * 0.17;
    const loop: number[] = [];
    for (let s = 0; s <= 12; s++) {
      const a = (s / 12) * Math.PI * 2;
      loop.push(cx + Math.cos(a) * cr, cy + Math.sin(a) * cr * 1.3);
    }
    out.push(mk(loop, 0.7 + t * 0.16, 0.1, 1));
  }
  for (let k = 0; k < 12; k++) {
    const x = tx + (r() - 0.5) * 0.08;
    const y = ty + r() * 0.17;
    const dx = (r() - 0.5) * 0.04;
    out.push(mk([x, y, x + dx * 0.5, y + 0.02, x + dx, y + 0.035], 0.86 + r() * 0.08, 0.06, 1));
  }
  return out;
}

/**
 * A faint low-poly mesh of foothills, in screen shares (x 0..1, y 0..1 down): three ridgelines joined into
 * triangles, and a ground grid running away to the horizon below them. Meroë's chambers have the same web.
 */
export function hillMesh(seed = 3) {
  const r = rng(seed);
  const ridges: number[][] = [];
  const N = 26;
  [0.5, 0.6, 0.7].forEach((base, ri) => {
    const pts: number[] = [];
    for (let i = 0; i <= N; i++) {
      const x = -0.06 + (i / N) * 1.12;
      const amp = [0.16, 0.1, 0.06][ri];
      const h = Math.sin(x * 6 + ri * 1.7) * 0.5 + Math.sin(x * 13 + ri * 3.1) * 0.3 + (r() - 0.5) * 0.35;
      pts.push(x, base - amp * Math.max(0.15, 0.55 + h * 0.6));
    }
    ridges.push(pts);
  });
  const lines: number[][] = ridges.map((p) => p);
  for (let ri = 0; ri < ridges.length - 1; ri++) {
    const a = ridges[ri];
    const b = ridges[ri + 1];
    for (let i = 0; i <= N; i++) {
      lines.push([a[i * 2], a[i * 2 + 1], b[i * 2], b[i * 2 + 1]]);
      if (i < N) lines.push([a[i * 2], a[i * 2 + 1], b[i * 2 + 2], b[i * 2 + 3]]);
    }
  }
  // the ground: lines across, closer together towards the horizon, and lines running to a point on it
  for (let k = 1; k <= 7; k++) {
    const y = 0.7 + Math.pow(k / 7, 1.7) * 0.3;
    lines.push([-0.05, y, 1.05, y]);
  }
  for (let k = -9; k <= 9; k++) lines.push([0.5 + k * 0.02, 0.7, 0.5 + k * 0.16, 1.02]);
  const dots: number[] = [];
  for (const p of ridges) for (let i = 0; i < p.length; i += 2) dots.push(p[i], p[i + 1]);
  return { lines, dots };
}

/** orthographic globe lines (unit circle, y down): parallels and meridians, turned to face India */
export function globeLines(lon0 = 80, lat0 = 20): Line[] {
  const out: Line[] = [];
  const p0 = (lat0 * Math.PI) / 180;
  const proj = (la: number, lo: number): [number, number, number] => {
    const p = (la * Math.PI) / 180;
    const l = ((lo - lon0) * Math.PI) / 180;
    const x = Math.cos(p) * Math.sin(l);
    const y = Math.sin(p) * Math.cos(p0) - Math.cos(p) * Math.cos(l) * Math.sin(p0);
    const z = Math.sin(p) * Math.sin(p0) + Math.cos(p) * Math.cos(l) * Math.cos(p0);
    return [x, -y, z];
  };
  const trace = (fn: (u: number) => [number, number], at: number, tone: number) => {
    let run: number[] = [];
    for (let s = 0; s <= 90; s++) {
      const [la, lo] = fn(s / 90);
      const [x, y, z] = proj(la, lo);
      if (z >= 0) run.push(x, y);
      else if (run.length > 2) {
        out.push(mk(run, at, 0.3, tone));
        run = [];
      }
    }
    if (run.length > 2) out.push(mk(run, at, 0.3, tone));
  };
  const rim: number[] = [];
  for (let s = 0; s <= 72; s++) rim.push(Math.cos((s / 72) * Math.PI * 2), Math.sin((s / 72) * Math.PI * 2));
  out.push(mk(rim, 0, 0.35, 3));
  for (let la = -60; la <= 60; la += 30) trace((u) => [la, -180 + u * 360], 0.15 + (la + 60) / 600, 3);
  for (let lo = -180; lo < 180; lo += 30) trace((u) => [-90 + u * 180, lo], 0.25 + ((lo + 180) / 360) * 0.25, 3);
  return out;
}

/** a polygon of (longitude, latitude) points as a line on the same globe */
export function globePoly(poly: [number, number][], lon0 = 80, lat0 = 20, at = 0.55): Line {
  const p0 = (lat0 * Math.PI) / 180;
  const pts: number[] = [];
  for (const [lo, la] of [...poly, poly[0]]) {
    const p = (la * Math.PI) / 180;
    const l = ((lo - lon0) * Math.PI) / 180;
    pts.push(Math.cos(p) * Math.sin(l), -(Math.sin(p) * Math.cos(p0) - Math.cos(p) * Math.cos(l) * Math.sin(p0)));
  }
  return mk(pts, at, 0.35, 0);
}

/** a polygon of (longitude, latitude) points flat, fitted into a unit box (0..1, y down) */
export function flatPoly(poly: [number, number][], at = 0, dur = 0.6): Line {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = Math.max(x1 - x0, y1 - y0);
  const pts: number[] = [];
  for (const [lo, la] of [...poly, poly[0]]) pts.push(0.5 + (lo - (x0 + x1) / 2) / s, 0.5 - (la - (y0 + y1) / 2) / s);
  return mk(pts, at, dur, 0);
}

/**
 * Draws lines as far as `k` (0..1) has reached, with a soft glow: a wide faint stroke under a thin bright one,
 * added onto what is there. `map` turns a line's own coordinates into canvas pixels.
 */
export function drawLines(ctx: CanvasRenderingContext2D, lines: Line[], k: number, map: (x: number, y: number) => [number, number], width: number, alpha = 1, tones = TONES) {
  const paths = tones.map(() => new Path2D());
  const used = tones.map(() => false);
  for (const ln of lines) {
    const f = Math.min(1, Math.max(0, (k - ln.at) / ln.dur));
    if (f <= 0) continue;
    const want = ln.len * f;
    const path = paths[ln.tone];
    used[ln.tone] = true;
    let [px, py] = map(ln.pts[0], ln.pts[1]);
    path.moveTo(px, py);
    let got = 0;
    for (let i = 2; i < ln.pts.length; i += 2) {
      const seg = Math.hypot(ln.pts[i] - ln.pts[i - 2], ln.pts[i + 1] - ln.pts[i - 1]);
      if (got + seg >= want) {
        const u = seg > 0 ? (want - got) / seg : 0;
        [px, py] = map(ln.pts[i - 2] + (ln.pts[i] - ln.pts[i - 2]) * u, ln.pts[i - 1] + (ln.pts[i + 1] - ln.pts[i - 1]) * u);
        path.lineTo(px, py);
        break;
      }
      got += seg;
      [px, py] = map(ln.pts[i], ln.pts[i + 1]);
      path.lineTo(px, py);
    }
  }
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  tones.forEach((c, t) => {
    if (!used[t]) return;
    ctx.strokeStyle = `rgba(${c},${0.1 * alpha})`;
    ctx.lineWidth = width * 5;
    ctx.stroke(paths[t]);
    ctx.strokeStyle = `rgba(${c},${0.22 * alpha})`;
    ctx.lineWidth = width * 2.2;
    ctx.stroke(paths[t]);
    ctx.strokeStyle = `rgba(${c},${0.95 * alpha})`;
    ctx.lineWidth = width;
    ctx.stroke(paths[t]);
  });
  ctx.restore();
}
