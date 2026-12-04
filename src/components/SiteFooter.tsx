"use client";

import { useEffect, useRef, useState } from "react";
import "./footer.css";
import { LeafMark } from "./LeafMark";
import { DotGlyph, type Glyph } from "./orbit/DotGlyph";

/**
 * The page's footer: one full screen built on the user's reference landing page (3 Dec 2026, "make this as
 * footer"): a row of overlapping rings with a pill, a dot-matrix headline, a line, a glowing button, four counting
 * stats with dot-matrix pictures, and a nav bar of a round logo, a white pill of links and a dark pill. Cosmos's own
 * words and facts throughout; the reference's video, font and brand logos are not used: the background is a field of
 * dots drawn here, and the headline is drawn in dots from the site's own Montserrat.
 */
const STATS: { v: number; d: number; unit: string; label: string; glyph: Glyph }[] = [
  { v: 5, d: 0, unit: "", label: "Formulas", glyph: "pouch" },
  { v: 4, d: 0, unit: "", label: "Strengths on one scale", glyph: "steps" },
  { v: 100, d: 0, unit: "%", label: "Sativa leaf", glyph: "leaf" },
  { v: 18, d: 0, unit: "+", label: "Adults only", glyph: "plus" },
];

const css = (vars: Record<string, string>) => vars as React.CSSProperties;

/** One line of the headline, drawn as dots: the text is set in Montserrat, then sampled on a grid. */
function DotLine({ text, d }: { text: string; d: number }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current;
    const box = c?.parentElement;
    if (!c || !box) return;
    let alive = true;
    const draw = () => {
      if (!alive) return;
      const maxW = box.clientWidth * 0.98;
      const fam = getComputedStyle(c).fontFamily;
      const font = (s: number) => `600 ${s}px ${fam}`;
      const m = document.createElement("canvas").getContext("2d")!;
      let fs = Math.min(88, Math.max(34, innerWidth * 0.13));
      m.font = font(fs);
      let w = m.measureText(text).width;
      if (w > maxW) {
        fs *= maxW / w;
        m.font = font(fs);
        w = m.measureText(text).width;
      }
      const pitch = Math.max(3, fs / 13);
      const H = fs * 1.12;
      const cols = Math.ceil(w / pitch) + 2;
      const rows = Math.ceil(H / pitch);
      // the text at four samples a dot, then each dot lit by how much of its cell the letters cover
      const k = 4;
      const off = document.createElement("canvas");
      off.width = cols * k;
      off.height = rows * k;
      const g = off.getContext("2d", { willReadFrequently: true })!;
      g.scale(k / pitch, k / pitch);
      g.font = font(fs);
      g.textBaseline = "middle";
      g.fillStyle = "#fff";
      g.fillText(text, pitch, H / 2 + fs * 0.04);
      const px = g.getImageData(0, 0, off.width, off.height).data;
      const dpr = Math.min(2, devicePixelRatio || 1);
      c.width = Math.round(cols * pitch * dpr);
      c.height = Math.round(rows * pitch * dpr);
      c.style.width = `${cols * pitch}px`;
      c.style.height = `${rows * pitch}px`;
      const x = c.getContext("2d")!;
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, cols * pitch, rows * pitch);
      x.fillStyle = "#fff";
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          let a = 0;
          for (let v = 0; v < k; v++) for (let u = 0; u < k; u++) a += px[((j * k + v) * off.width + i * k + u) * 4 + 3];
          a /= k * k * 255;
          if (a < 0.2) continue;
          x.beginPath();
          x.arc((i + 0.5) * pitch, (j + 0.5) * pitch, pitch * (a > 0.5 ? 0.4 : 0.26), 0, Math.PI * 2);
          x.fill();
        }
      }
    };
    void document.fonts.ready.then(draw);
    let t = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(t);
      t = window.setTimeout(draw, 80);
    });
    ro.observe(box);
    return () => {
      alive = false;
      clearTimeout(t);
      ro.disconnect();
    };
  }, [text]);
  return <canvas ref={cv} className="dl" style={css({ "--d": `${d}s` })} aria-hidden />;
}

export function SiteFooter() {
  const root = useRef<HTMLElement>(null);
  const field = useRef<HTMLCanvasElement>(null);
  const nums = useRef<(HTMLElement | null)[]>([]);
  const [seen, setSeen] = useState(false);

  // everything rises in once the footer is a quarter on screen; the stats count up one after another
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let alive = true;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        setSeen(true);
        const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
        const t0 = performance.now();
        const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);
        const step = (now: number) => {
          let done = true;
          STATS.forEach((s, i) => {
            const b = nums.current[i];
            if (!b) return;
            const t = reduced ? 1 : Math.min(1, Math.max(0, (now - t0 - 480 - i * 90) / (1500 + i * 80)));
            if (t < 1) done = false;
            b.textContent = (s.v * outCubic(t)).toLocaleString("en-IN", { minimumFractionDigits: s.d, maximumFractionDigits: s.d }) + s.unit;
          });
          if (!done && alive) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => {
      alive = false;
      io.disconnect();
    };
  }, []);

  // the background: a field of dots, swelling in slow waves, brightest and greenest low in the middle
  useEffect(() => {
    const c = field.current;
    const el = root.current;
    if (!c || !el) return;
    const ctx = c.getContext("2d")!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, gap = 16;
    const resize = () => {
      W = c.clientWidth;
      H = c.clientHeight;
      c.width = W;
      c.height = H;
      gap = W < 720 ? 13 : 16;
    };
    const draw = (t: number) => {
      ctx.clearRect(0, 0, W, H);
      for (let y = gap / 2; y < H; y += gap) {
        const ny = y / H;
        for (let x = gap / 2; x < W; x += gap) {
          const nx = x / W;
          const wave = Math.sin(nx * 6 + t * 0.5 + Math.sin(ny * 4 - t * 0.3) * 1.5) * Math.cos(ny * 5 - t * 0.35);
          const dx = nx - 0.5, dy = ny - 1.02;
          const glow = Math.exp(-(dx * dx * 3.2 + dy * dy * 4.5));
          const a = 0.04 + 0.08 * Math.max(0, wave) + 0.42 * glow * (0.65 + 0.35 * wave);
          if (a < 0.03) continue;
          ctx.globalAlpha = Math.min(1, a);
          ctx.fillStyle = glow > 0.28 ? "#9fc657" : "#ffffff";
          const s = 1.4 + glow * 1.4;
          ctx.fillRect(x - s / 2, y - s / 2, s, s);
        }
      }
      ctx.globalAlpha = 1;
    };
    resize();
    let raf = 0, on = false, last = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 33) return; // about 30 frames a second is plenty for a slow wave
      last = now;
      draw((now - t0) / 1000);
    };
    const io = new IntersectionObserver(([e]) => {
      if (reduced) return draw(0);
      if (e.isIntersecting && !on) {
        on = true;
        raf = requestAnimationFrame(loop);
      } else if (!e.isIntersecting && on) {
        on = false;
        cancelAnimationFrame(raf);
      }
    });
    io.observe(el);
    const onResize = () => {
      resize();
      draw((performance.now() - t0) / 1000);
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <footer ref={root} id="footer" className={`sf${seen ? " in" : ""}`}>
      <canvas ref={field} className="sf-field" aria-hidden />

      <div className="sf-hero">
        <div className="sf-trust anim" style={css({ "--d": "0.05s" })}>
          <span className="av a1">
            <i>
              <LeafMark />
            </i>
          </span>
          <span className="av a2">
            <i>
              <DotGlyph name="pouch" />
            </i>
          </span>
          <span className="av a3">
            <i>
              <DotGlyph name="steps" />
            </i>
          </span>
          <span className="tp">Made from the sativa leaf alone</span>
        </div>

        <h2 className="sf-head">
          <span className="sr-only">Go beyond the everyday.</span>
          <DotLine text="Go beyond" d={0.12} />
          <DotLine text="the everyday." d={0.3} />
        </h2>

        <p className="sf-sub anim" style={css({ "--d": "0.28s" })}>
          Four gummies on one strength scale and a bite of dried fruit with crushed leaf, each made from the sativa leaf alone, for adults only.
        </p>

        <div className="sf-cta-in" style={css({ "--d": "0.4s" })}>
          <a href="#sol" className="sf-cta">
            Explore the range
          </a>
        </div>
      </div>

      <div className="sf-stats">
        {STATS.map((s, i) => (
          <div key={s.label} className="st anim" style={css({ "--d": `${0.5 + i * 0.08}s` })}>
            <DotGlyph name={s.glyph} />
            <b
              ref={(n) => {
                nums.current[i] = n;
              }}
            >
              0
            </b>
            <span>{s.label}</span>
          </div>
        ))}
      </div>

      <nav className="sf-nav anim" style={css({ "--d": "0.82s" })} aria-label="Footer">
        <a href="#top" className="sf-logo" aria-label="Cosmos, back to the top">
          <LeafMark />
        </a>
        <div className="sf-links">
          <a href="#manifesto">Manifesto</a>
          <a href="#formulas">The range</a>
          <a href="#sol">Our formulas</a>
        </div>
        <a href="#top" className="sf-top">
          Back to top
        </a>
      </nav>
      <p className="sf-fine anim" style={css({ "--d": "0.9s" })}>
        For adults, 18+ · Never drive after use · Start with one and wait two hours
      </p>
    </footer>
  );
}
