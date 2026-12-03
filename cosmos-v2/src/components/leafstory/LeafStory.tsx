"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { stage, useStage } from "@/lib/stage";
import { products } from "@/lib/data";
import { Wordmark } from "../LeafMark";
import { SoundPill } from "../SoundPill";
import { createLeafScene, type LeafScene } from "./scene";

/**
 * The leaf story. First, the hero from the home page (the user's reference, 2 Dec 2026): COSMOS across the screen
 * with the 3D leaf in its second O, "Are you ready to go beyond the everyday?" and a long bar that fills as you
 * scroll. Then the leaf leaves the O and moves as the tin does in motionsites' "Cookie Tin" prompt, turning and
 * gliding to the right of the second section's words, over a curved band of stars (the old manifesto valley, remade
 * in space). Two sections only, at the user's request (2 Dec 2026).
 * The leaf and the stars are drawn by ./scene in a fixed canvas behind the words. Black and white, with orange
 * kept to about a tenth.
 */
// the story's facts: the site's own dosing steps (approved copy) and the client's products, in her words
const EXPECT = [
  { k: "Dose", v: "Start with one, with or after food, even if you have tried gummies before.", icon: "M12 3c3.5 4.2 6 7.4 6 10.4A6 6 0 0 1 6 13.4C6 10.4 8.5 7.2 12 3Z" },
  { k: "Onset", v: "It usually takes 45 to 90 minutes.", icon: "M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9" },
  { k: "Wait", v: "A full two hours before thinking about another. Your own notes become your guide.", icon: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" },
];
const WHY = [
  { k: "Familiar", v: "A small gummy, easy to take and easy to understand.", icon: "M8 7h8a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3Z" },
  { k: "Discreet", v: "No smoke, nothing to light, nothing to carry but the pouch.", icon: "M6 4h12l-1 16H7L6 4Zm0 4h12" },
  { k: "Measured", v: "The same measured amount in every piece, so each step on the scale stays a step.", icon: "M4 18h16M7 18V9m5 9V5m5 13v-7" },
];
const GUMMIES = products.filter((p) => p.strength).sort((a, b) => (a.strength ?? 0) - (b.strength ?? 0));
const BITES = products.find((p) => !p.strength);

export function LeafStory() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const slot = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const sceneRef = useRef<LeafScene | null>(null);
  const introDone = useStage((s) => s.introDone);

  // the 3D leaf and stars; the way in (its age check) waits for their first frame
  useEffect(() => {
    const c = canvas.current;
    const el = root.current;
    if (!c || !el) return;
    let s: LeafScene | null = null;
    try {
      s = createLeafScene(
        c,
        () => Array.from(el.querySelectorAll<HTMLElement>("[data-ls]")),
        () => slot.current?.getBoundingClientRect() ?? null,
        () => stage.set({ heroReady: true }),
      );
    } catch {
      // no WebGL: the page still opens, without the leaf
      stage.set({ heroReady: true });
    }
    sceneRef.current = s;
    return () => {
      s?.dispose();
      sceneRef.current = null;
    };
  }, []);

  // the opening plays once the way in has opened: the word clears from a blur and the leaf rises into its O
  useEffect(() => {
    if (!introDone) return;
    root.current?.classList.add("go");
    sceneRef.current?.start();
  }, [introDone]);

  // the bar fills as you scroll through the first section
  useEffect(() => {
    const b = bar.current;
    const hero = root.current?.querySelector<HTMLElement>("#hero");
    if (!b || !hero) return;
    const on = () => {
      const k = Math.min(1, Math.max(0, scrollY / Math.max(1, hero.offsetHeight * 0.85)));
      b.style.transform = `scaleX(${k})`;
    };
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);

  // each section's words rise in from a blur once most of them are on screen
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.45 },
    );
    el.querySelectorAll(".ls-copy").forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, []);

  return (
    <div ref={root} className="ls">
      <canvas ref={canvas} className="ls-gl" aria-hidden />

      {/* 1. the hero: COSMOS, the leaf in its second O */}
      <section id="hero" data-ls className="ls-sec ls-hero" aria-label="Cosmos">
        <div className="ld-stars pointer-events-none absolute inset-0" aria-hidden />
        <Link href="/" className="ls-logo ls-ui" aria-label="Cosmos home">
          <Wordmark />
        </Link>
        <h1 className="ls-word stagefade" aria-label="Cosmos">
          <span aria-hidden>COSM</span>
          <span ref={slot} className="ls-slot" aria-hidden />
          <span aria-hidden>S</span>
        </h1>
        <div className="ls-ask ls-ui">
          <p className="disp">Are you ready to go beyond the everyday?</p>
          <span className="ls-bar" aria-hidden>
            <span ref={bar} className="ls-bar-fill" />
          </span>
        </div>
        <div className="ls-sound ls-ui">
          <SoundPill />
        </div>
      </section>

      {/* 2. the story: the leaf leaves the O and travels from side to side, one screen at a time, while the words
          tell the client's story on the other side (her products and the art of microdosing, 2 Dec 2026) */}
      <section id="s2" data-ls className="ls-sec" aria-labelledby="s2h">
        <div className="ls-copy left">
          <p className="ls-label">Our manifesto · 01</p>
          <h2 id="s2h" className="disp">
            Grown under
            <br />
            the stars.
          </h2>
          <p>Sativa leaf, made under licence from the leaf alone. Four gummies from mildest to strongest, and Nirvana Bites for slow evenings.</p>
        </div>
      </section>

      <section data-ls className="ls-sec" aria-labelledby="s3h">
        <div className="ls-copy right">
          <p className="ls-label">The art of microdosing</p>
          <h2 id="s3h" className="disp">
            Start low.
            <br />
            Go slow.
          </h2>
          <p>Microdosing means small, measured amounts, taken with care. Begin with one, and let the evening tell you whether you need more.</p>
        </div>
      </section>

      <section data-ls className="ls-sec" aria-labelledby="s4h">
        <div className="ls-copy left">
          <p className="ls-label">What to expect</p>
          <h2 id="s4h" className="disp">
            Give it
            <br />
            time.
          </h2>
          <ul className="ls-expect">
            {EXPECT.map((e) => (
              <li key={e.k}>
                <span className="ls-ico" aria-hidden>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                    <path d={e.icon} />
                  </svg>
                </span>
                <span>
                  <b>{e.k}</b>
                  {e.v}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section data-ls className="ls-sec" aria-labelledby="s5h">
        <div className="ls-copy right">
          <p className="ls-label">Find your step</p>
          <h2 id="s5h" className="disp">
            Climb the
            <br />
            scale slowly.
          </h2>
          <ol className="ls-ladder" aria-label="From mildest to strongest">
            {GUMMIES.map((g) => (
              <li key={g.slug}>
                <span className="ls-meter" aria-label={`Strength ${g.strength} of 4`}>
                  {[1, 2, 3, 4].map((n) => (
                    <i key={n} className={n <= (g.strength ?? 0) ? "on" : ""} />
                  ))}
                </span>
                <span>
                  <b>{g.name}</b> <em>{g.tagline}</em>
                  <small>{g.description}</small>
                </span>
              </li>
            ))}
          </ol>
          {BITES && (
            <p className="ls-off">
              Off the scale: <b>{BITES.name}</b>. {BITES.tagline}
            </p>
          )}
        </div>
      </section>

      <section data-ls className="ls-sec" aria-labelledby="s6h">
        <div className="ls-copy left">
          <p className="ls-label">Why a gummy</p>
          <h2 id="s6h" className="disp">
            Simple,
            <br />
            measured, yours.
          </h2>
          <ul className="ls-expect">
            {WHY.map((e) => (
              <li key={e.k}>
                <span className="ls-ico" aria-hidden>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                    <path d={e.icon} />
                  </svg>
                </span>
                <span>
                  <b>{e.k}</b>
                  {e.v}
                </span>
              </li>
            ))}
          </ul>
          <div className="ls-actions">
            <Link href="/#range" className="ls-btn orange disp">
              See the range
            </Link>
            <span className="ls-rule">18+ · Never drive after use</span>
          </div>
        </div>
      </section>

    </div>
  );
}
