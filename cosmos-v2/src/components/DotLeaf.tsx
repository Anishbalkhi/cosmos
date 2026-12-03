"use client";

import { useEffect, useRef } from "react";

/**
 * The loader's O, after motionsites' "Dot Portrait" (the user's pick, 2 Dec 2026), rebuilt with the Cosmos leaf:
 * the O is a ring of 96 dots that light one by one as the page loads (clockwise from 12 o'clock, a dot lit while
 * its share of the ring is below the progress). At 100% every dot of the leaf leaves the ring and arcs into place,
 * a little out of step with the others, so you watch the logo's leaf assemble itself. As the last ones land, one
 * diagonal band of light sweeps down the leaf once, then the leaf breathes softly.
 *
 * `progress` is 0..1. `assemble` starts the flight; `onDone` fires once the shine has passed.
 */
const LEAFLETS: [number, number][] = [
  [90, 1],
  [42, 0.88],
  [138, 0.88],
  [-10, 0.7],
  [190, 0.7],
  [-45, 0.48],
  [225, 0.48],
];
const RING = 96;
const FLY = 0.95; // seconds for one dot's flight
const SPREAD = 0.4; // how far apart the dots set off
const SHINE_AT = FLY + SPREAD - 0.15;
const SHINE = 1.0;

type Dot = { tx: number; ty: number; a: number; d: number; b: number };

// the leaf's dots, in the leaf's own units (hub at 0,0; the top leaflet's tip at 0,-1), sampled from the logo's
// shape drawn once on a small canvas
function leafDots(): Dot[] {
  const S = 200;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const x = c.getContext("2d");
  if (!x) return [];
  const cx = S / 2;
  const cy = S * 0.62;
  const L = S * 0.52;
  x.fillStyle = "#fff";
  for (const [deg, l] of LEAFLETS) {
    const r = (deg * Math.PI) / 180;
    const tx = Math.cos(r) * l * L;
    const ty = -Math.sin(r) * l * L;
    const w = l * L * 0.1;
    const nx = -Math.sin(r) * w;
    const ny = -Math.cos(r) * w;
    x.beginPath();
    x.moveTo(cx, cy);
    x.quadraticCurveTo(cx + tx / 2 + nx, cy + ty / 2 + ny, cx + tx, cy + ty);
    x.quadraticCurveTo(cx + tx / 2 - nx, cy + ty / 2 - ny, cx, cy);
    x.fill();
  }
  const px = x.getImageData(0, 0, S, S).data;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out: Dot[] = [];
  for (let y = 0; y < S; y += 2.4)
    for (let X = 0; X < S; X += 2.4) {
      const jx = X + (rnd() - 0.5) * 1.6;
      const jy = y + (rnd() - 0.5) * 1.6;
      if (px[(Math.round(jy) * S + Math.round(jx)) * 4 + 3] > 120) out.push({ tx: (jx - cx) / L, ty: (jy - cy) / L, a: rnd() * Math.PI * 2, d: rnd() * SPREAD, b: rnd() });
    }
  return out;
}

export function DotLeaf({ progress, assemble, onDone, className = "" }: { progress: number; assemble: boolean; onDone?: () => void; className?: string }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const prog = useRef(progress);
  const start = useRef<number | null>(null);
  const done = useRef(onDone);
  useEffect(() => {
    prog.current = progress;
  }, [progress]);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);
  useEffect(() => {
    if (assemble && start.current === null) start.current = performance.now();
  }, [assemble]);

  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dots = leafDots();
    let raf = 0;
    let fired = false;
    const ease = (k: number) => 1 - Math.pow(1 - k, 3);
    const frame = () => {
      raf = requestAnimationFrame(frame);
      // one clock for both the start and now (a frame's own timestamp can run on another)
      const now = performance.now();
      const x = c.getContext("2d");
      if (!x) return;
      const r = c.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const W = Math.round(r.width * dpr);
      const H = Math.round(r.height * dpr);
      if (c.width !== W || c.height !== H) {
        c.width = W;
        c.height = H;
      }
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, r.width, r.height);
      // the canvas is twice the O's size, centred on it; the O's ring fills the middle half
      const cx = r.width / 2;
      const cy = r.height / 2;
      const R = r.width * 0.22;
      // the leaf, sized to the logo's leaf in the O: its hub a little below the centre
      const LS = r.width * 0.25;
      const hubY = cy + LS * 0.34;
      const t = start.current === null ? -1 : reduced ? 99 : (now - start.current) / 1000;
      const p = prog.current;

      // the ring: unlit dots faint, lit dots full; it fades as its dots fly off
      const ringA = t < 0 ? 1 : 1 - Math.min(1, t / 0.35);
      if (ringA > 0) {
        for (let i = 0; i < RING; i++) {
          const a = (i / RING) * Math.PI * 2 - Math.PI / 2;
          const on = i / RING < p;
          x.fillStyle = on ? `rgba(245,240,220,${ringA})` : `rgba(245,240,220,${0.18 * ringA})`;
          x.beginPath();
          x.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, on ? 1.6 : 1.15, 0, Math.PI * 2);
          x.fill();
        }
      }
      if (t < 0) return;

      // the flight: each dot leaves its place on the ring and arcs, bulging outward, into the leaf
      const shine = Math.min(1, Math.max(0, (t - SHINE_AT) / SHINE));
      // the band runs diagonally from above the top leaflet to below the hub (an ease-out, once)
      const band = 1.8 - (1 - Math.pow(1 - shine, 2)) * 3.8;
      const breathe = reduced ? 1 : 0.88 + 0.12 * Math.sin(now / 700);
      x.globalCompositeOperation = "lighter";
      for (const d of dots) {
        const k = reduced ? 1 : ease(Math.min(1, Math.max(0, (t - d.d) / FLY)));
        const sx = cx + Math.cos(d.a) * R;
        const sy = cy + Math.sin(d.a) * R;
        const ex = cx + d.tx * LS;
        const ey = hubY + d.ty * LS;
        // the control point pushes the path out from the centre, so each dot arcs rather than slides
        const mx = (sx + ex) / 2 + Math.cos(d.a) * R * 0.9;
        const my = (sy + ey) / 2 + Math.sin(d.a) * R * 0.9;
        const u = 1 - k;
        const X = u * u * sx + 2 * u * k * mx + k * k * ex;
        const Y = u * u * sy + 2 * u * k * my + k * k * ey;
        // the shine: dots near the band (measured along the diagonal) light up cream
        const along = (d.tx - d.ty) * 0.7;
        const lit = shine > 0 && shine < 1 ? Math.max(0, 1 - Math.abs(along - band) / 0.35) : 0;
        const g = 0.55 + 0.45 * d.b;
        x.fillStyle =
          lit > 0
            ? `rgba(${Math.round(159 + 86 * lit)},${Math.round(198 + 42 * lit)},${Math.round(87 + 133 * lit)},${Math.min(1, g + lit)})`
            : `rgba(159,198,87,${(k < 1 ? 0.5 + 0.5 * k : g * (t > SHINE_AT + SHINE ? breathe : 1)).toFixed(3)})`;
        x.fillRect(X - 0.8, Y - 0.8, 1.6 + lit, 1.6 + lit);
      }
      x.globalCompositeOperation = "source-over";
      if (!fired && t > SHINE_AT + SHINE * 0.85) {
        fired = true;
        done.current?.();
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={cv} className={className} aria-hidden />;
}
