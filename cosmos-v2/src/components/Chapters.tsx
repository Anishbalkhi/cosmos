"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { inr, products } from "@/lib/data";

gsap.registerPlugin(ScrollTrigger);

/**
 * The home page chapters after the hero (project brief, "Home page sections"), as text over the shared
 * scene. Each is a tall section with a sticky screen; its copy rises in as the chapter starts and fades as
 * it ends, while the scene keeps moving underneath. No effect or medical claims: wellness language only.
 */
function useChapter(ref: React.RefObject<HTMLElement | null>, onProgress?: (p: number) => void) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = gsap.context(() => {
      if (!reduced) {
        gsap.fromTo(gsap.utils.toArray<HTMLElement>(".ch-in", el), { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, ease: "expo.out", stagger: 0.08, scrollTrigger: { trigger: el, start: "top 60%" } });
        el.querySelectorAll(".ch-out").forEach((o) =>
          gsap.to(o, { opacity: 0, y: -30, ease: "none", scrollTrigger: { trigger: el, start: "bottom 130%", end: "bottom 95%", scrub: true } }),
        );
      }
      if (onProgress) ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onUpdate: (st) => onProgress(st.progress) });
    }, el);
    return () => ctx.revert();
  }, [ref, onProgress]);
}

/**
 * 2. Manifesto, "grown under the stars": statement screens in the Noomo Labs manner. Each statement takes
 * the screen on one side while the glass fan leaf from the hero swims to the other (the shared scene moves it;
 * on phones it sits above or below), over the valley of star-shaped botanicals (Fernhollow).
 */
const STATEMENTS: { line: string; side: "left" | "right" }[] = [
  { line: "Grown under the stars.", side: "left" },
  { line: "Spoken about in the open.", side: "right" },
  { line: "Made with a pharmacy’s care.", side: "left" },
];
export function Manifesto() {
  const ref = useRef<HTMLElement>(null);
  const [p, setP] = useState(0);
  useChapter(ref, setP);
  const COUNT = STATEMENTS.length + 1;
  const at = Math.min(COUNT - 1, Math.floor(p * COUNT * 1.02));
  const shown = (i: number) => ({
    opacity: i === at ? 1 : 0,
    transform: `translateY(${i === at ? 0 : i < at ? -40 : 40}px)`,
    filter: i === at ? "none" : "blur(8px)",
  });
  return (
    <section ref={ref} id="manifesto" data-stage="1" className="relative z-10 h-[400vh]">
      <div className="ch-out sticky top-0 h-svh overflow-hidden">
        <div className="ch-in relative mx-auto h-full max-w-7xl px-5 sm:px-10">
          {STATEMENTS.map((st, i) => (
            <div
              key={st.line}
              className={`absolute inset-0 flex flex-col justify-center px-5 text-center transition-[opacity,transform,filter] duration-700 ease-cosmic sm:px-10 ${
                st.side === "left" ? "sm:items-start sm:text-left" : "sm:items-end sm:text-right"
              }`}
              style={shown(i)}
              aria-hidden={i !== at}
            >
              <p className="label text-flare">
                Our manifesto · {String(i + 1).padStart(2, "0")}
              </p>
              <h2 className="mega mt-5 max-w-[11ch] text-[13vw] leading-[0.95] font-semibold [text-shadow:0_4px_40px_rgb(5_8_22/0.85)] max-sm:mx-auto sm:text-[6.4vw]">
                {st.line}
              </h2>
            </div>
          ))}
          <div
            className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center transition-[opacity,transform,filter] duration-700 ease-cosmic pt-[22vh] sm:pt-[18vh]"
            style={shown(STATEMENTS.length)}
            aria-hidden={at !== STATEMENTS.length}
          >
            <p className="label text-flare">Our manifesto · 04</p>
            <p className="display mt-6 max-w-3xl text-3xl leading-tight text-star [text-shadow:0_2px_24px_rgb(5_8_22/0.9)] sm:text-5xl">
              Cosmos is for a life beyond the everyday: clear the junk from mind and body, and build, enlighten and grow.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/** 3. The range: each gummy gets a step; its botanicals fall into its pouch (Emberleaf). */
export function Range() {
  const ref = useRef<HTMLElement>(null);
  const [p, setP] = useState(0);
  useChapter(ref, setP);
  const active = Math.min(2, Math.max(0, Math.round(p * 3 - 0.5)));
  return (
    <section ref={ref} id="range" data-stage="2" className="relative z-10 h-[380vh]">
      <div className="ch-out sticky top-0 h-svh overflow-hidden">
        <div className="relative mx-auto flex h-full max-w-6xl flex-col justify-end px-5 pb-20 sm:justify-center sm:px-8 sm:pb-0">
          <p className="ch-in label text-flare">
            The range · {active + 1} of {products.length}
          </p>
          <div className="relative mt-4 min-h-[19rem] max-w-md sm:min-h-[22rem]">
            {products.map((pr, i) => (
              <article
                key={pr.slug}
                className="absolute inset-0 transition-[opacity,transform] duration-700 ease-cosmic"
                style={{ opacity: i === active ? 1 : 0, transform: `translateY(${i === active ? 0 : i < active ? -24 : 24}px)` }}
                aria-hidden={i !== active}
              >
                <p className="label" style={{ color: pr.glow }}>
                  For {pr.need.toLowerCase()} · {pr.flavour}
                </p>
                <h2 className="display mt-3 text-5xl sm:text-7xl">{pr.name}</h2>
                <p className="mt-3 text-base text-star/80">{pr.line}</p>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {pr.actives.map((a) => (
                    <li key={a.name} className="glass label flex items-center gap-2 rounded-full px-3 py-1.5 text-[0.62rem] text-star/90">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: a.hue }} />
                      {a.name} {a.amount}
                    </li>
                  ))}
                  <li className="glass label rounded-full px-3 py-1.5 text-[0.62rem] text-star/90">Leaf extract {pr.mg} mg</li>
                </ul>
                <div className="mt-6 flex items-center gap-5">
                  <p className="text-2xl font-semibold tabular-nums">
                    {inr(pr.price)} <span className="text-sm font-normal text-dust">· {pr.count} gummies</span>
                  </p>
                  <a href="#launch" className="label inline-flex h-11 items-center rounded-full bg-flare px-5 text-space hover:bg-flare-soft">
                    Notify me
                  </a>
                </div>
              </article>
            ))}
          </div>
          <p className="ch-in mt-2 text-xs text-dust">Coming soon: Asteroid Belt, for ease.</p>
        </div>
      </div>
    </section>
  );
}

const STANDARDS = [
  { k: "01", name: "Sourcing", note: "Sativa leaf only, from licensed growers. No flower or resin." },
  { k: "02", name: "Extraction", note: "A clean extraction, measured into every gummy." },
  { k: "03", name: "Third-party testing", note: "Every batch checked by an independent lab before release." },
  { k: "04", name: "Dosing", note: "The same measured amount in every gummy, clearly labelled." },
  { k: "05", name: "Licensing", note: "Made under an AYUSH licence. Number published at launch." },
];
const CHIPS = [
  { k: "Batch", v: "CC-001" },
  { k: "Potency", v: "Tested" },
  { k: "Heavy metals", v: "Screened" },
  { k: "Microbial", v: "Screened" },
];

/** 4. Science and standards: fog layers, batch data chips and a numbered list (Mossline). */
export function Science() {
  const ref = useRef<HTMLElement>(null);
  useChapter(ref);
  return (
    <section ref={ref} id="science" data-stage="3" className="relative z-10 h-[240vh]">
      <div className="ch-out sticky top-0 h-svh overflow-hidden">
        {/* fog drifting across the screen */}
        <div className="fog pointer-events-none absolute -inset-[20%] opacity-70 [--d:46s]" aria-hidden style={{ background: "radial-gradient(ellipse 40% 18% at 30% 72%, rgb(150 165 230 / 0.16), transparent 70%), radial-gradient(ellipse 35% 16% at 72% 30%, rgb(190 180 255 / 0.12), transparent 70%)" }} />
        <div className="fog pointer-events-none absolute -inset-[20%] opacity-80 [--d:62s]" aria-hidden style={{ background: "radial-gradient(ellipse 55% 18% at 50% 96%, rgb(170 185 240 / 0.18), transparent 70%)" }} />
        <div className="relative mx-auto flex h-full max-w-6xl flex-col justify-end px-5 pb-16 sm:justify-center sm:px-8 sm:pb-0">
          <div className="max-w-lg">
            <span className="ch-in label inline-block rounded-full bg-flare px-3 py-1 text-space">The science and standards</span>
            <h2 className="ch-in display mt-5 text-4xl text-balance sm:text-6xl">Lab-tested, batch by batch.</h2>
            <div className="ch-in mt-5 flex flex-wrap gap-2">
              {CHIPS.map((c) => (
                <span key={c.k} className="glass rounded-xl px-3 py-2 font-mono text-[0.7rem] tracking-wider text-star/90">
                  <span className="text-dust uppercase">{c.k}</span> {c.v}
                </span>
              ))}
            </div>
            <ol className="ch-in glass mt-5 divide-y divide-white/10 rounded-3xl px-5 py-1 sm:px-6">
              {STANDARDS.map((t) => (
                <li key={t.k} className="flex items-baseline gap-4 py-2.5">
                  <span className="label text-flare">{t.k}</span>
                  <span>
                    <span className="block font-semibold">{t.name}</span>
                    <span className="block text-sm text-star/65">{t.note}</span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="ch-in mt-4 text-sm text-star/70">
              Lab reports for every batch are published with the first shipment.{" "}
              <a href="#launch" className="text-star underline decoration-flare underline-offset-4">
                Get notified
              </a>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

const STATS = [
  { n: 5, unit: "mg", label: "Leaf extract in every gummy" },
  { n: 30, unit: "", label: "Gummies in every pouch" },
  { n: 3, unit: "", label: "Formulas, one need each" },
  { n: 100, unit: "%", label: "Batches tested by an independent lab" },
];

function Count({ to, unit }: { to: number; unit: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [v, setV] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const o = { v: 0 };
      gsap.to(o, { v: to, duration: 1.8, ease: "power3.out", onUpdate: () => setV(Math.round(o.v)) });
    });
    io.observe(el);
    return () => io.disconnect();
  }, [to]);
  return (
    <span ref={ref} className="tabular-nums">
      {v}
      {unit && <span className="ml-1 text-[0.45em] text-star/70">{unit}</span>}
    </span>
  );
}

/** 5. Numbers that count up (Mossline), with the light huge behind them (Klick). */
export function Numbers() {
  const ref = useRef<HTMLElement>(null);
  useChapter(ref);
  return (
    <section ref={ref} id="numbers" data-stage="4" className="relative z-10 h-[200vh]">
      <div className="ch-out sticky top-0 flex h-svh items-center px-5 sm:px-8">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-x-8 gap-y-12 md:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="ch-in border-t border-star/25 pt-6">
              <p className="display text-6xl [text-shadow:0_2px_30px_rgb(5_8_22/0.6)] sm:text-8xl">
                <Count to={s.n} unit={s.unit} />
              </p>
              <p className="label mt-4 leading-relaxed text-star/80">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { n: "01", title: "Take one gummy", body: "With or after food. Start with one, even if you have tried gummies before." },
  { n: "02", title: "Give it time", body: "It usually takes 45 to 90 minutes. Wait a full two hours before thinking about another." },
  { n: "03", title: "Note how you feel", body: "Your own notes become your dosing guide. Never drive after use." },
];

/** 6. How to take it: "Start low, go slow" in three steps; the light keeps time (Emberleaf steps). */
export function Dosing() {
  const ref = useRef<HTMLElement>(null);
  const [p, setP] = useState(0);
  useChapter(ref, setP);
  const at = Math.min(2, Math.floor(p * 1.1 * 3));
  return (
    <section ref={ref} id="dosing" data-stage="5" className="relative z-10 h-[300vh]">
      <div className="ch-out sticky top-0 mx-auto flex h-svh max-w-6xl flex-col justify-end px-5 pb-20 sm:justify-center sm:px-8 sm:pb-0">
        <p className="ch-in label text-flare">How to take it</p>
        <h2 className="ch-in display mt-4 text-4xl sm:text-6xl">Start low, go slow.</h2>
        <ol className="ch-in mt-8 max-w-md space-y-5">
          {STEPS.map((st, i) => (
            <li key={st.n} className="border-l-2 pl-5 transition-[opacity,border-color] duration-500" style={{ opacity: i === at ? 1 : 0.35, borderColor: i === at ? "var(--color-flare)" : "rgb(245 245 240 / 0.15)" }}>
              <p className="label text-flare">{st.n}</p>
              <p className="mt-1 text-xl font-semibold">{st.title}</p>
              <p className={`mt-1 text-sm leading-relaxed text-star/75 ${i === at ? "block" : "hidden sm:block"}`}>{st.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
