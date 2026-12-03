"use client";

import { useEffect, useRef } from "react";

/**
 * Grass moving in the wind along the rim of the age check's planet (the client's "misty glass" age check, with
 * Kohit's "moving grass", 1 Dec 2026). Thin dark blades stand along the planet's top edge, lit at their tips by its
 * glow, and sway in slow gusts that roll along the horizon. The planet's size and place are the same as its CSS
 * (a circle max(150vw, 150vh) across, its top at 64% of the screen, or 71% on wide screens).
 */
type Blade = { x: number; h: number; w: number; lean: number; seed: number; tone: number };

export function GateGrass({ className = "" }: { className?: string }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let blades: Blade[] = [];
    let W = 0;
    let H = 0;
    let seed = 9;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const build = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = innerWidth;
      H = innerHeight;
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      c.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed = 9;
      const n = Math.round(W / 2.2);
      blades = Array.from({ length: n }, () => ({
        x: rnd() * W,
        h: 10 + Math.pow(rnd(), 1.8) * (W < 640 ? 34 : 56),
        w: 1.2 + rnd() * 2.2,
        lean: (rnd() - 0.5) * 0.5,
        seed: rnd() * 100,
        tone: rnd(),
      })).sort((a, b) => a.h - b.h);
    };
    build();
    addEventListener("resize", build);
    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const g = c.getContext("2d");
      if (!g) return;
      const t = reduced ? 2 : now / 1000;
      g.clearRect(0, 0, W, H);
      const wide = W >= 640 && W / H >= 0.85;
      const D = Math.max(1.5 * W, 1.5 * H);
      const R = D / 2;
      const cx = W / 2;
      const cy = (wide ? 0.71 : 0.64) * H + R;
      for (const b of blades) {
        const dx = b.x - cx;
        if (Math.abs(dx) >= R) continue;
        const by = cy - Math.sqrt(R * R - dx * dx) + 2;
        // the ground's own slope, so each blade stands out from the curve
        const tilt = Math.asin(dx / R);
        // gusts rolling along the horizon, and each blade's own flutter
        const gust = Math.sin(t * 0.9 - b.x * 0.006) * 0.5 + 0.5;
        const sway = b.lean + (reduced ? 0 : Math.sin(t * 2.1 + b.seed) * 0.08 + gust * gust * 0.42);
        const a = tilt + sway;
        const tx = b.x + Math.sin(a) * b.h;
        const ty = by - Math.cos(a) * b.h;
        const mx = b.x + Math.sin(tilt + sway * 0.4) * b.h * 0.55;
        const my = by - Math.cos(tilt + sway * 0.4) * b.h * 0.55;
        const grad = g.createLinearGradient(b.x, by, tx, ty);
        grad.addColorStop(0, "#05070a");
        grad.addColorStop(0.65, b.tone > 0.75 ? "#1d2a14" : "#0c1209");
        grad.addColorStop(1, b.tone > 0.9 ? "rgba(255,150,80,0.9)" : b.tone > 0.6 ? "rgba(235,235,230,0.5)" : "rgba(60,80,40,0.8)");
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(b.x - b.w, by);
        g.quadraticCurveTo(mx - b.w * 0.4, my, tx, ty);
        g.quadraticCurveTo(mx + b.w * 0.4, my, b.x + b.w, by);
        g.closePath();
        g.fill();
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", build);
    };
  }, []);
  return <canvas ref={cv} className={className} aria-hidden />;
}
