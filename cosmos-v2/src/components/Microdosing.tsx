"use client";

import { useEffect, useRef } from "react";
import { products } from "@/lib/data";

/**
 * The Art of Microdosing: the education section the client marked "very important" (2 Dec 2026), after Kiva
 * Confections' edibles guide in spirit, told in pictures so it is quick to take in. Three habits, each with its own
 * drawing (one gummy; a clock rail from 0 minutes to 2 hours with a light travelling along it; a notebook), then
 * the client's strength scale as a ladder to climb slowly, then the two rules. The words are the site's own dosing
 * steps and the client's product lines; no figures beyond those are given until Cosmos confirms them.
 */
const HABITS = [
  { n: "01", title: "Start with one", body: "With or after food. Start with one, even if you have tried gummies before." },
  { n: "02", title: "Give it time", body: "It usually takes 45 to 90 minutes. Wait a full two hours before thinking about another." },
  { n: "03", title: "Note how you feel", body: "Your own notes become your dosing guide." },
];
const MARKS = [
  { at: 0, label: "0 min" },
  { at: 45, label: "45" },
  { at: 90, label: "90" },
  { at: 120, label: "2 h" },
];

function GummyArt() {
  return (
    <svg viewBox="0 0 120 90" className="h-full w-full" aria-hidden>
      <defs>
        <radialGradient id="mdg" cx="38%" cy="30%" r="75%">
          <stop offset="0" stopColor="#e3f0c8" />
          <stop offset="0.55" stopColor="#9fc657" />
          <stop offset="1" stopColor="#c8460f" />
        </radialGradient>
      </defs>
      <rect x="38" y="18" width="44" height="42" rx="15" fill="url(#mdg)" />
      <ellipse cx="52" cy="28" rx="9" ry="4.5" fill="#fff" opacity="0.4" transform="rotate(-18 52 28)" />
      {[[48, 44], [60, 38], [70, 48], [56, 52], [66, 28]].map(([x, y]) => (
        <rect key={`${x}${y}`} x={x} y={y} width="2.4" height="2.4" rx="0.6" fill="#fff" opacity="0.6" />
      ))}
      <ellipse cx="60" cy="74" rx="26" ry="4" fill="#000" opacity="0.35" />
      <text x="96" y="44" fill="#f5f5f0" fontSize="20" fontFamily="var(--font-montserrat)" fontWeight="300">
        ×1
      </text>
    </svg>
  );
}

function ClockArt({ k }: { k: number }) {
  // a rail from 0 to 120 minutes; the light sits where the scroll has carried it
  const x = (m: number) => 10 + (m / 120) * 180;
  return (
    <svg viewBox="0 0 200 90" className="h-full w-full overflow-visible" aria-hidden>
      <line x1="10" y1="45" x2="190" y2="45" stroke="rgb(245 245 240 / 0.18)" strokeWidth="3" strokeLinecap="round" />
      <rect x={x(45)} y="40" width={x(90) - x(45)} height="10" rx="5" fill="rgb(159 198 87 / 0.22)" />
      <line x1="10" y1="45" x2={x(120 * k)} y2="45" stroke="#9fc657" strokeWidth="3" strokeLinecap="round" />
      <circle cx={x(120 * k)} cy="45" r="6" fill="#fff" style={{ filter: "drop-shadow(0 0 6px #9fc657)" }} />
      {MARKS.map((m) => (
        <g key={m.at}>
          <line x1={x(m.at)} y1="54" x2={x(m.at)} y2="60" stroke="rgb(245 245 240 / 0.45)" strokeWidth="1.5" />
          <text x={x(m.at)} y="74" textAnchor="middle" fill="rgb(245 245 240 / 0.7)" fontSize="10" fontFamily="var(--font-geist)">
            {m.label}
          </text>
        </g>
      ))}
      <text x={(x(45) + x(90)) / 2} y="30" textAnchor="middle" fill="#cfe3a0" fontSize="9" fontFamily="var(--font-geist)" letterSpacing="1">
        USUALLY HERE
      </text>
    </svg>
  );
}

function NotesArt() {
  return (
    <svg viewBox="0 0 120 90" className="h-full w-full" aria-hidden>
      <rect x="34" y="10" width="52" height="68" rx="6" fill="rgb(245 245 240 / 0.08)" stroke="rgb(245 245 240 / 0.4)" strokeWidth="1.5" />
      {[24, 34, 44, 54, 64].map((y, i) => (
        <line key={y} x1="42" y1={y} x2={i === 4 ? 62 : 78} y2={y} stroke="rgb(245 245 240 / 0.35)" strokeWidth="1.5" strokeLinecap="round" />
      ))}
      <circle cx="44" cy="24" r="2.2" fill="#9fc657" />
      <circle cx="44" cy="44" r="2.2" fill="#9fc657" />
      <path d="M78 60 96 42l5 5-18 18-7 2z" fill="#f5f5f0" opacity="0.85" />
    </svg>
  );
}

export function Microdosing() {
  const ref = useRef<HTMLElement>(null);
  const clockRef = useRef<HTMLDivElement>(null);

  // the clock's light travels from 0 minutes to 2 hours as its card crosses the screen
  useEffect(() => {
    const el = clockRef.current;
    if (!el) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const svg = () => el.querySelector("svg");
    const on = () => {
      const r = el.getBoundingClientRect();
      const k = reduced ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.9 - r.top) / (innerHeight * 0.6)));
      el.style.setProperty("--k", String(k));
      const s = svg();
      if (!s) return;
      const x = 10 + k * 180;
      s.querySelector("circle")?.setAttribute("cx", String(x));
      s.querySelectorAll("line")[1]?.setAttribute("x2", String(x));
    };
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);

  // each part rises in once it is on screen
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("md-in");
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.3 },
    );
    el.querySelectorAll(".md-up").forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, []);

  const gummies = products.filter((p) => p.strength).sort((a, b) => (a.strength ?? 0) - (b.strength ?? 0));
  const bites = products.find((p) => !p.strength);
  return (
    <section ref={ref} id="microdosing" className="relative z-10 bg-space" aria-labelledby="md-h">
      <div className="ld-stars pointer-events-none absolute inset-0 opacity-60" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-5 pt-28 pb-20 sm:px-8 sm:pt-36">
        <header className="md-up max-w-2xl">
          <p className="label text-ember">The art of microdosing</p>
          <h2 id="md-h" className="display mt-4 text-5xl leading-[0.98] [text-wrap:balance] sm:text-7xl">
            Start low.
            <br />
            Go slow.
          </h2>
          <p className="mt-5 max-w-lg text-base text-star/80 sm:text-lg">Edibles take their time. Three simple habits make the first one a good one.</p>
        </header>

        {/* three habits, each with its picture */}
        <ol className="mt-14 grid gap-5 sm:mt-20 md:grid-cols-3">
          {HABITS.map((h, i) => (
            <li key={h.n} className="md-up liquid-glass flex flex-col rounded-[24px] p-6" style={{ transitionDelay: `${i * 0.12}s` }}>
              <div ref={i === 1 ? clockRef : undefined} className="h-28">
                {i === 0 ? <GummyArt /> : i === 1 ? <ClockArt k={0} /> : <NotesArt />}
              </div>
              <p className="label mt-5 text-ember">{h.n}</p>
              <h3 className="display mt-2 text-2xl">{h.title}</h3>
              <p className="mt-2 text-sm text-star/80 sm:text-base">{h.body}</p>
            </li>
          ))}
        </ol>

        {/* the client's strength scale, as a ladder to climb one step at a time */}
        <div className="md-up mt-20 grid gap-10 sm:mt-28 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-end">
          <div>
            <p className="label text-ember">Find your step</p>
            <h3 className="display mt-3 text-4xl leading-tight [text-wrap:balance] sm:text-5xl">Climb the scale one step at a time.</h3>
            <p className="mt-4 max-w-md text-base text-star/80">Begin at the first step. Move up only after a few calm evenings on the one before.</p>
          </div>
          <ol className="flex flex-col-reverse gap-3" aria-label="From mildest to strongest">
            {gummies.map((p, i) => (
              <li key={p.slug} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
                <span className="flex w-20 gap-1 sm:w-24" aria-label={`Strength ${p.strength} of 4`}>
                  {[1, 2, 3, 4].map((n) => (
                    <i key={n} className={`h-2 flex-1 rounded-full ${n <= (p.strength ?? 0) ? "bg-ember" : "bg-star/12"}`} style={{ opacity: n <= (p.strength ?? 0) ? 0.55 + n * 0.11 : 1 }} />
                  ))}
                </span>
                <span className="liquid-glass flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-2xl px-5 py-3" style={{ marginLeft: `${i * 6}%` }}>
                  <b className="display text-lg font-normal sm:text-xl">{p.name}</b>
                  <span className="text-sm text-star/70">
                    {i === 0 ? "Start here · " : ""}
                    {p.tagline}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>
        {bites && (
          <p className="md-up mt-6 text-sm text-dust lg:ml-[40%]">
            Off the scale: <span className="text-star">{bites.name}</span>, {bites.description.charAt(0).toLowerCase() + bites.description.slice(1, -1)}. {bites.tagline}
          </p>
        )}

        {/* the two rules */}
        <div className="md-up mt-20 flex flex-wrap gap-3 sm:mt-24">
          {["For adults, 18 and over", "Never drive after use"].map((r) => (
            <span key={r} className="label rounded-full border border-ember/50 px-4 py-2.5 text-star">
              {r}
            </span>
          ))}
        </div>
        <p className="label mt-16 text-[0.64rem] text-dust">© 2026 Cosmos · For adults 18+</p>
      </div>
    </section>
  );
}
