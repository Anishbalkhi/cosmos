"use client";

import { useEffect, useRef } from "react";

/**
 * A fern frond unfurling (the "Planta" reference): it starts as a tight fiddlehead at the bottom, the stem
 * climbs (slowly, then quickly, then settling), and the coil unrolls from the bottom up; each leaflet opens
 * as the unrolling passes it, the lowest first, and the very tip uncurls last and keeps a small hook. Lit from
 * the upper left, the leaflets' edges catch a warm light, with a soft bloom around the whole frond.
 *
 * `grow` (0..1) comes from the scroll; the frond eases toward it and sways a little while it is on screen.
 * Drawn in 2D on a canvas, so it costs nothing while it is off screen.
 */
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// leaf colours: deep shade, lit green, and the warm edge light
const DEEP = [20, 74, 46];
const LIT = [96, 184, 98];
const WARM = [226, 212, 112];
const mix3 = (a: number[], b: number[], k: number) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

function drawFern(ctx: CanvasRenderingContext2D, W: number, H: number, u: number, t: number) {
  ctx.clearRect(0, 0, W, H);
  const S = Math.min(H, W * 1.5);
  const bx = W * 0.5;
  const by = H * 0.985;

  // the stem climbs: slowly, then quickly, then settling (as the tip's height does in the reference)
  const rise = 1 - Math.pow(1 - clamp(u / 0.88), 2.2);
  const L = S * 0.88 * (0.09 + 0.91 * rise);
  // the unrolling front climbs the stem a little behind it, and stops short so the tip keeps a hook
  const front = 0.94 * easeInOut(clamp((u - 0.12) / 0.8));
  // the coil is a widening spiral: its radius grows with the length still rolled up behind the tip
  const rmin = S * 0.008;

  // ---- the stem (rachis): a curve built segment by segment ----
  const NS = 72;
  const seg = L / NS;
  const px: number[] = [bx];
  const py: number[] = [by];
  const ang: number[] = [];
  let a0 = -Math.PI / 2 + 0.05 + Math.sin(t * 0.5) * 0.02;
  let x = bx;
  let y = by;
  for (let i = 0; i < NS; i++) {
    const a = (i + 0.5) / NS;
    // a gentle lean along its length, and the coil above the unrolling front, tighter toward the tip
    const lean = -0.18 / NS + Math.sin(t * 0.7 + a * 3) * 0.004;
    const toTip = (1 - a) * L;
    const coil = a > front ? sstep(front, front + 0.05, a) * (seg / (0.2 * toTip + rmin)) : 0;
    a0 += lean + coil;
    ang.push(a0);
    x += Math.cos(a0) * seg;
    y += Math.sin(a0) * seg;
    px.push(x);
    py.push(y);
  }

  // ---- the leaflets (pinnae), in pairs up the stem, each with its own small leaflets (pinnules) ----
  const NP = 17;
  const light = -2.2; // the light comes from the upper left
  for (let j = 0; j < NP; j++) {
    for (const side of [-1, 1]) {
      const a = 0.2 + 0.78 * (j + (side > 0 ? 0.5 : 0)) / NP;
      const idx = Math.min(NS - 1, Math.floor(a * NS));
      if (a > 0.995) continue;
      // open once the unrolling has passed it; the ones still in the coil stay small and tightly curled
      const open = sstep(a - 0.04, a + 0.16, front + 0.02);
      const prof = (0.55 + 0.45 * sstep(0.18, 0.4, a)) * Math.pow(1 - a, 0.7) * 1.3;
      const len = Math.min(W * 0.44, S * 0.27 * prof * (0.32 + 0.68 * open) * (0.35 + 0.65 * rise));
      if (len < 1.5) continue;
      // it leaves the stem angled up and out, and curls in toward the stem while it is closed
      let b = ang[idx] + side * (0.95 - 0.3 * a);
      const curl = side * (0.35 * open - 5.5 * (1 - open)) / 9;
      const NQ = 9;
      const st = len / NQ;
      let qx = px[idx];
      let qy = py[idx];
      const lit = 0.5 + 0.5 * Math.cos(b - light);
      // the leaflet's midrib
      ctx.strokeStyle = `rgba(${mix3(DEEP, LIT, 0.4 + 0.5 * lit).map(Math.round).join(",")},0.9)`;
      ctx.lineWidth = Math.max(0.6, S * 0.0022);
      ctx.beginPath();
      ctx.moveTo(qx, qy);
      const pts: [number, number, number][] = [];
      for (let k = 0; k < NQ; k++) {
        b += curl + Math.sin(t * 0.9 + j + k * 0.3) * 0.004;
        qx += Math.cos(b) * st;
        qy += Math.sin(b) * st;
        ctx.lineTo(qx, qy);
        pts.push([qx, qy, b]);
      }
      ctx.stroke();
      // its small leaflets, both sides, smaller toward its tip
      for (let k = 0; k < NQ - 1; k++) {
        const [cx, cy, cb] = pts[k];
        const q = len * 0.19 * Math.pow(1 - k / NQ, 0.6) * (0.25 + 0.75 * open);
        if (q < 1) continue;
        for (const sd of [-1, 1]) {
          const d = cb + sd * (0.95 - 0.25 * (1 - open));
          const lk = 0.5 + 0.5 * Math.cos(d - light);
          // the edge light: the upper-left facing leaflets, and more of them near the tips, turn warm
          const warm = clamp((lk - 0.72) * 3) * (0.5 + 0.5 * (k / NQ));
          const c = mix3(mix3(DEEP, LIT, 0.35 + 0.65 * lk * (0.45 + 0.55 * open)), WARM, warm * 0.8);
          ctx.fillStyle = `rgba(${c.map(Math.round).join(",")},0.92)`;
          const dx = Math.cos(d);
          const dy = Math.sin(d);
          const nx = -dy * q * 0.26;
          const ny = dx * q * 0.26;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.quadraticCurveTo(cx + dx * q * 0.5 + nx, cy + dy * q * 0.5 + ny, cx + dx * q, cy + dy * q);
          ctx.quadraticCurveTo(cx + dx * q * 0.5 - nx, cy + dy * q * 0.5 - ny, cx, cy);
          ctx.fill();
        }
      }
    }
  }

  // the stem on top, tapering to the tip
  for (let i = 0; i < NS; i++) {
    const a = i / NS;
    ctx.strokeStyle = `rgba(${mix3(LIT, WARM, 0.25 * (1 - a)).map(Math.round).join(",")},0.95)`;
    ctx.lineWidth = Math.max(0.7, S * (0.0085 - 0.0065 * a));
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(px[i], py[i]);
    ctx.lineTo(px[i + 1], py[i + 1]);
    ctx.stroke();
  }
}

export function Fern({ grow, className = "" }: { grow: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef(grow);
  useEffect(() => {
    target.current = grow;
  }, [grow]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // the frond is drawn into a buffer, then laid over a small blurred copy of itself for the bloom
    const buf = document.createElement("canvas");
    const bctx = buf.getContext("2d")!;
    const bloom = document.createElement("canvas");
    const gctx = bloom.getContext("2d")!;
    let W = 0;
    let H = 0;
    let dpr = 1;
    const size = () => {
      const r = el.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = Math.max(1, Math.round(r.width * dpr));
      H = Math.max(1, Math.round(r.height * dpr));
      el.width = buf.width = W;
      el.height = buf.height = H;
      bloom.width = Math.max(1, Math.round(W / 8));
      bloom.height = Math.max(1, Math.round(H / 8));
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);

    let u = target.current;
    let raf = 0;
    let visible = false;
    let last = -1;
    const t0 = performance.now();
    const frame = () => {
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      u += (target.current - u) * (reduced ? 1 : 0.1);
      const t = reduced ? 0 : (performance.now() - t0) / 1000;
      if (reduced && Math.abs(u - last) < 0.0005) return;
      last = u;
      drawFern(bctx, W, H, u, t);
      ctx.clearRect(0, 0, W, H);
      gctx.clearRect(0, 0, bloom.width, bloom.height);
      gctx.drawImage(buf, 0, 0, bloom.width, bloom.height);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.7;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(bloom, 0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(buf, 0, 0);
    };
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  return <canvas ref={canvas} className={className} aria-hidden />;
}
