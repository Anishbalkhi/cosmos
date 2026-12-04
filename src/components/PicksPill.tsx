"use client";

import { useEffect, useRef, useState } from "react";
import { picks, usePicks } from "@/lib/picks";

/** "My picks" in the header: the count of saved formulas, opening a list of them; each opens its pouch on the shelf. */
export function PicksPill() {
  const list = usePicks((s) => s.picks);
  const bump = usePicks((s) => s.bump);
  const info = usePicks((s) => s.info);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => picks.load(), []);

  // closes on Escape or a click elsewhere
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <div ref={box} className="picks-h">
      <button type="button" data-picks-pill className="pill" aria-expanded={open} aria-controls="picks-list" onClick={() => setOpen((o) => !o)}>
        My picks <b key={bump}>{list.length}</b>
      </button>
      {open && (
        <div id="picks-list" className="drop">
          {list.length === 0 && <p>Open a pouch in the range and save it here.</p>}
          {list.map((slug) => {
            const it = info[slug];
            if (!it) return null;
            return (
              <button
                key={slug}
                type="button"
                onClick={() => {
                  setOpen(false);
                  picks.open(slug);
                }}
              >
                {it.thumb && <img src={it.thumb} alt="" />}
                <span>{it.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
