"use client";

import { useStage } from "@/lib/stage";
import { Wordmark } from "./LeafMark";
import { SoundPill } from "./SoundPill";

/** The page chrome: fixed, above the scene, the same on every screen of the scroll. */
export function Header() {
  const open = useStage((s) => s.introDone);
  return (
    <div className={`transition-opacity duration-700 ${open ? "opacity-100" : "opacity-0"}`}>
      <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between px-5 pt-5 sm:px-8 sm:pt-6">
        <a href="#top" className="text-xl text-star sm:text-2xl" aria-label="Cosmos, back to the top">
          <Wordmark />
        </a>
        <nav className="label hidden items-center gap-8 text-star/80 sm:flex">
          <a href="#manifesto" className="hover:text-star">
            Story
          </a>
          <a href="#range" className="hover:text-star">
            The range
          </a>
          <a href="#science" className="hover:text-star">
            Science
          </a>
          <a href="#dosing" className="hover:text-star">
            How to take it
          </a>
          <a href="#launch" className="rounded-full bg-flare px-4 py-2 text-space hover:bg-flare-soft">
            Launch list
          </a>
        </nav>
      </header>
      <div className="fixed bottom-5 left-5 z-30 sm:left-8">
        <SoundPill />
      </div>
    </div>
  );
}
