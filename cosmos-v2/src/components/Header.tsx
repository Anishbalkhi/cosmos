"use client";

import { useEffect, useState } from "react";
import { useStage } from "@/lib/stage";
import { Wordmark } from "./LeafMark";
import { SoundPill } from "./SoundPill";
import { PicksPill } from "./PicksPill";
import { SHOW_CONTACT, SHOW_ORBIT, SHOW_LAUNCH_LIST, SHOW_MICRODOSING, SHOW_RANGE, SHOW_STORY } from "@/lib/sections";

// the manifesto is called the manifesto, so "story" only ever means the Cannabis in India story
const LINKS = [
  { id: "manifesto", label: "Manifesto" },
  ...(SHOW_STORY ? [{ id: "india", label: "Cannabis in India" }] : []),
  ...(SHOW_RANGE ? [{ id: "range", label: "The range" }] : []),
  ...(SHOW_MICRODOSING ? [{ id: "microdosing", label: "Microdosing" }] : []),
  ...(SHOW_ORBIT ? [{ id: "formulas", label: "The range" }] : []),
  ...(SHOW_CONTACT ? [{ id: "contact", label: "Contact" }] : []),
];

/**
 * The page chrome: fixed, above the scene, the same on every screen of the scroll. Wide screens show the links,
 * with the section you are in marked; phones and tablets get a menu button that opens them in a glass panel.
 */
export function Header() {
  const open = useStage((s) => s.introDone);
  const [menu, setMenu] = useState(false);
  const [here, setHere] = useState<string | null>(null);
  // over a light section (marked data-light: the range's misty sky and white panel) the header turns dark
  const [light, setLight] = useState(false);
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-light]"));
    if (!els.length) return;
    const check = () => {
      setLight(
        els.some((c) => {
          const r = c.getBoundingClientRect();
          return r.top < 48 && r.bottom > 48;
        }),
      );
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, []);

  // which section is on screen: the one covering the middle of the screen
  useEffect(() => {
    const els = LINKS.map((l) => document.getElementById(l.id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setHere(e.target.id);
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    els.forEach((e) => io.observe(e));
    const top = () => window.scrollY < window.innerHeight * 0.5 && setHere(null);
    window.addEventListener("scroll", top, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", top);
    };
  }, []);

  // the menu closes with Escape
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);

  return (
    <div className={`transition-opacity duration-700 ${light ? "on-light " : ""}${open ? "opacity-100" : "pointer-events-none opacity-0"}`}>
      <div
        className={`pointer-events-none fixed inset-x-0 top-0 z-20 h-20 bg-gradient-to-b to-transparent transition-colors duration-500 sm:h-24 ${light ? "from-white via-white/70" : "from-space via-space/70"}`}
        aria-hidden
      />
      <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between px-5 pt-5 sm:px-8 sm:pt-6">
        <a href="#top" className="text-xl text-star sm:text-2xl" aria-label="Cosmos, back to the top">
          <Wordmark />
        </a>
        <nav className="label flex items-center gap-3 text-star/80 lg:gap-8" aria-label="Sections">
          {LINKS.map((l) => (
            <a
              key={l.id}
              href={`#${l.id}`}
              aria-current={here === l.id ? "location" : undefined}
              className={`hidden border-b pb-1 transition-colors hover:text-star lg:inline ${here === l.id ? "border-leaf text-star" : "border-transparent"}`}
            >
              {l.label}
            </a>
          ))}
          {SHOW_LAUNCH_LIST && (
            <a href="#launch" className="whitespace-nowrap rounded-full bg-flare px-3 py-1.5 text-space hover:bg-flare-soft sm:px-4 sm:py-2">
              Launch list
            </a>
          )}
          {SHOW_ORBIT && <PicksPill />}
          {/* phones and tablets: the same links, behind a menu button */}
          <button
            type="button"
            className="liquid-glass grid h-11 w-11 place-items-center rounded-full text-star lg:hidden"
            aria-expanded={menu}
            aria-controls="site-menu"
            aria-label={menu ? "Close menu" : "Open menu"}
            onClick={() => setMenu((m) => !m)}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth={1.6} strokeLinecap="round" aria-hidden>
              {menu ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 8h16M4 16h16" />}
            </svg>
          </button>
        </nav>
      </header>
      {menu && (
        <div id="site-menu" className="liquid-glass-strong fixed inset-x-4 top-20 z-30 rounded-3xl p-3 sm:inset-x-auto sm:right-8 sm:w-80 lg:hidden">
          {LINKS.map((l) => (
            <a
              key={l.id}
              href={`#${l.id}`}
              onClick={() => setMenu(false)}
              aria-current={here === l.id ? "location" : undefined}
              className={`display flex min-h-12 items-center rounded-2xl px-4 text-2xl transition-colors hover:bg-star/10 ${here === l.id ? "text-leaf" : "text-star"}`}
            >
              {l.label}
            </a>
          ))}
        </div>
      )}
      <div className="fixed bottom-5 left-5 z-30 sm:left-8">
        <SoundPill />
      </div>
    </div>
  );
}
