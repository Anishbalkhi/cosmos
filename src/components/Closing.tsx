"use client";

import { useEffect, useRef, useState } from "react";
import { Wordmark } from "./LeafMark";
import { stage } from "@/lib/stage";
import { ambient } from "@/lib/ambient";
import { RANGE_IS_LAST, SHOW_FOOTER, SHOW_JOURNAL, SHOW_LAUNCH_LIST } from "@/lib/sections";

/** the meadow's flower heads lift off and scatter, and the ambient sound muffles, while this is on */
function scatter(on: boolean) {
  stage.set({ disperse: on });
  ambient.muffle(on);
}

const ARTICLES = [
  { tag: "Rest", title: "Why evenings matter", min: 4, icon: "moon", sky: "rgb(123 92 255 / 0.32)", note: "Light, screens and routine at the end of the day, and simple ways to wind down." },
  { tag: "Focus", title: "Working in long stretches", min: 5, icon: "hourglass", sky: "rgb(232 169 46 / 0.3)", note: "Notes on pacing, breaks and keeping a steady rhythm through a long day." },
  { tag: "Mindful use", title: "Your first time, step by step", min: 4, icon: "sprout", sky: "rgb(25 185 168 / 0.3)", note: "What to expect, why we suggest starting low, and how to keep simple notes." },
] as const;

/** a small gold line drawing for each journal card */
function JournalIcon({ name }: { name: "moon" | "hourglass" | "sprout" }) {
  return (
    <svg viewBox="0 0 48 48" className="h-14 w-14 fill-none stroke-flare-soft" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {name === "moon" && (
        <>
          <path d="M30 9a15 15 0 1 0 9 26A13 13 0 0 1 30 9Z" />
          <path d="M37 11v4M35 13h4M40 21v2M39 22h2" />
        </>
      )}
      {name === "hourglass" && (
        <>
          <path d="M15 8h18M15 40h18M17 8c0 9 14 9 14 16S17 31 17 40M31 8c0 9-14 9-14 16s14 7 14 16" />
          <path d="M20 37c1-3 7-3 8 0" />
        </>
      )}
      {name === "sprout" && (
        <>
          <path d="M24 40V22" />
          <path d="M24 26c-1-7-7-10-13-9 0 6 5 10 13 9ZM24 22c1-7 7-10 13-9 0 6-5 10-13 9Z" />
          <path d="M16 40h16" />
        </>
      )}
    </svg>
  );
}

/**
 * One journal card in DotDNA's floating-panel manner: the outer two are turned toward the middle one, as if
 * standing on a curve around you; the set swings round into place as it comes into view (the reference's
 * carousel); each card tilts toward the pointer, comes forward on hover, and opens a line about the article.
 */
function JournalCard({ a, i, shown }: { a: (typeof ARTICLES)[number]; i: number; shown: boolean }) {
  const el = useRef<HTMLAnchorElement>(null);
  // the turn each card rests at on wide screens: the outer two face the middle
  const base = i === 0 ? 14 : i === 2 ? -14 : 0;
  const move = (e: React.PointerEvent) => {
    const c = el.current;
    if (!c || e.pointerType !== "mouse") return;
    const r = c.getBoundingClientRect();
    c.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 10}deg`);
    c.style.setProperty("--rx", `${-((e.clientY - r.top) / r.height - 0.5) * 8}deg`);
  };
  const leave = () => {
    el.current?.style.setProperty("--ry", "0deg");
    el.current?.style.setProperty("--rx", "0deg");
  };
  return (
    <a
      ref={el}
      href="#launch"
      onPointerMove={move}
      onPointerLeave={leave}
      className="journal-card liquid-glass group relative flex flex-col overflow-hidden rounded-[24px] p-6"
      style={
        {
          "--base": `${base}deg`,
          "--swing": `${i === 0 ? 55 : i === 2 ? -55 : 0}deg`,
          "--z": i === 1 ? "30px" : "-10px",
          opacity: shown ? 1 : 0,
          transitionDelay: shown ? `${i * 120}ms` : "0ms",
        } as React.CSSProperties
      }
      data-shown={shown}
      // once it has swung in, hovering and tilting respond at once
      onTransitionEnd={(e) => (e.currentTarget.style.transitionDelay = "0ms")}
    >
      <span className="pointer-events-none absolute -top-12 left-1/2 h-36 w-64 -translate-x-1/2" style={{ background: `radial-gradient(ellipse 50% 55% at 50% 0%, ${a.sky}, transparent 72%)` }} aria-hidden />
      <p className="label relative flex justify-between text-dust">
        <span>
          {a.tag} · {a.min} min read
        </span>
        <span className="hidden text-star/40 lg:inline">[ 0{i + 1} ]</span>
      </p>
      {/* a night-sky thumbnail with the card's drawing; its stars drift slowly */}
      <span
        className="relative mt-4 mb-6 grid h-36 place-items-center overflow-hidden rounded-2xl border border-white/10"
        style={{ background: `radial-gradient(circle at 50% 60%, ${a.sky}, transparent 70%), linear-gradient(180deg, #0b0f26, #060918)` }}
      >
        <span
          className="star-drift absolute -inset-[20%] opacity-70"
          style={{
            backgroundImage:
              "radial-gradient(1px 1px at 18% 24%, #fff, transparent), radial-gradient(1px 1px at 72% 18%, #fff, transparent), radial-gradient(1.5px 1.5px at 84% 64%, #f3d9a8, transparent), radial-gradient(1px 1px at 30% 78%, #fff, transparent), radial-gradient(1px 1px at 58% 40%, #cfd8ff, transparent), radial-gradient(1px 1px at 8% 60%, #fff, transparent), radial-gradient(1px 1px at 44% 88%, #f3d9a8, transparent)",
          }}
          aria-hidden
        />
        <span className="relative transition-transform duration-500 [filter:drop-shadow(0_0_10px_rgb(243_217_168/0.45))] group-hover:scale-110">
          <JournalIcon name={a.icon} />
        </span>
      </span>
      <h3 className="display relative text-2xl">{a.title}</h3>
      {/* the line about the article opens on hover (always shown on touch screens) */}
      <p className="relative mt-0 max-h-24 overflow-hidden text-sm leading-relaxed text-star/70 transition-[max-height,margin,opacity] duration-500 md:max-h-0 md:opacity-0 md:group-hover:mt-3 md:group-hover:max-h-24 md:group-hover:opacity-100">
        {a.note}
      </p>
      <span className="label relative mt-5 inline-flex items-center gap-2 text-star/60 transition-colors group-hover:text-ember">
        Read at launch <span className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden>→</span>
      </span>
    </a>
  );
}

/**
 * 7. Journal teaser and launch list (Fernhollow and Mossline footers), closing on a large COSMOS wordmark
 * with the gold light resting behind it. The shared scene grows a night meadow up around the launch list
 * and the wordmark; hovering "Join the list" scatters its flower heads like seeds, and joining sends them up
 * once more.
 */

export function Closing() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  // the journal cards swing into place once they are well into view
  const cardsRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = cardsRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) setShown(true);
    }, { rootMargin: "0px 0px -20% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!sent) return;
    scatter(true);
    const id = window.setTimeout(() => scatter(false), 2600);
    return () => window.clearTimeout(id);
  }, [sent]);
  // everything in the closing is hidden for now (see lib/sections.ts)
  if (RANGE_IS_LAST || (!SHOW_JOURNAL && !SHOW_LAUNCH_LIST && !SHOW_FOOTER)) return null;
  return (
    // starts rising into view while the dosing chapter is still fading out, so there is no blank screen between
    <div data-stage="6" className={`relative z-10 ${SHOW_JOURNAL ? "-mt-[45svh]" : "-mt-[20svh]"}`}>
      {SHOW_JOURNAL && (
      <section id="journal" className="px-5 pt-24 sm:px-8 sm:pt-32">
        <div className="mx-auto max-w-6xl">
          <p className="label text-ember">Journal</p>
          <h2 className="display mt-3 max-w-2xl text-4xl text-balance sm:text-6xl">Notes on rest, focus and mindful use.</h2>
          <div ref={cardsRef} className="mt-10 grid gap-5 md:grid-cols-3 md:[perspective:1600px]">
            {ARTICLES.map((a, i) => (
              <JournalCard key={a.title} a={a} i={i} shown={shown} />
            ))}
          </div>
        </div>
      </section>
      )}

      {SHOW_LAUNCH_LIST && (
      <section id="launch" className={`px-5 pt-28 text-center sm:px-8 sm:pt-36 ${SHOW_FOOTER ? "pb-10" : "pb-[38svh]"}`}>
        <p className="label text-ember">The launch list</p>
        <h2 className="display mx-auto mt-3 max-w-3xl text-4xl text-balance sm:text-6xl">The first batch ships the week of 11 December.</h2>
        {sent ? (
          <p className="mt-10 text-star/85">Thank you. We&rsquo;ll email you the day it&rsquo;s ready.</p>
        ) : (
          <form
            className="glass mx-auto mt-10 flex max-w-lg items-center gap-2 rounded-full p-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (/\S+@\S+\.\S+/.test(email)) setSent(true);
            }}
          >
            <label htmlFor="em" className="sr-only">
              Your email
            </label>
            <input
              id="em"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email"
              className="min-w-0 flex-1 bg-transparent px-4 text-star placeholder:text-dust focus:outline-none"
            />
            <button
              className="label h-11 shrink-0 rounded-full bg-flare px-5 text-space hover:bg-flare-soft"
              onPointerEnter={() => scatter(true)}
              onPointerLeave={() => scatter(false)}
              onFocus={() => scatter(true)}
              onBlur={() => scatter(false)}
            >
              Join the list
            </button>
          </form>
        )}
      </section>
      )}

      {/* extra room at the bottom on phones, so the fixed sound button never covers the last line */}
      {SHOW_FOOTER && (
      <footer id="site-footer" className="px-5 pt-[18vh] pb-24 sm:px-8 sm:pb-10">
        <div className="flex justify-center">
          <Wordmark className="text-[17vw] text-star sm:text-[15vw]" />
        </div>
        {/* the small print sits on a soft dark panel, so it stays readable over the eclipse behind the wordmark */}
        <div className="relative mx-auto mt-10 flex max-w-6xl flex-col gap-4 rounded-2xl bg-space/75 p-4 text-xs text-dust backdrop-blur-sm md:flex-row md:items-end md:justify-between md:bg-transparent md:p-0 md:backdrop-blur-none">
          <p className="max-w-xl leading-relaxed">
            For adults 18+. Made from Cannabis sativa leaf extract under an AYUSH licence (number at launch) in Bangalore. Not intended to diagnose,
            treat, cure or prevent any disease. info@cosmoscannabis.in
          </p>
          <p>© 2026 Cosmos Cannabis</p>
        </div>
      </footer>
      )}
    </div>
  );
}
