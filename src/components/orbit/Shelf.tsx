"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Product } from "@/lib/data";
import { FACES } from "@/components/PackFace";
import type { PouchFace } from "../pouch/pouch";
import type { Shelf as ShelfScene } from "./shelfScene";

/**
 * The range, as a row of the real pouches (the user's pick from two prompts, 3 Dec 2026: "Folio Room", its books
 * made Cosmos's stand-up pouches; the orbit layout dropped the same day at the user's ask). Drag one and throw it,
 * click one to open it beside its details, or filter gummies from bites. The scene is in shelfScene.ts; this is its
 * words and buttons.
 */
const PICKS_KEY = "cosmos-picks";

export function Shelf({ items, faces }: { items: Product[]; faces: PouchFace[] | null }) {
  const host = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLButtonElement>(null);
  const scene = useRef<ShelfScene | null>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const [focus, setFocus] = useState<number | null>(null);
  const [turned, setTurned] = useState(false);
  const [picks, setPicks] = useState<string[]>([]);
  const [picksOpen, setPicksOpen] = useState(false);
  const [bump, setBump] = useState(0);
  const [toast, setToast] = useState<{ msg: string; k: number } | null>(null);
  const [mini, setMini] = useState(0);
  const [seen, setSeen] = useState(false);

  // the headline rises in the first time the section comes into view
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setSeen(true);
        io.disconnect();
      }
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // the saved picks (this browser only), read once the page is up
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const v = JSON.parse(localStorage.getItem(PICKS_KEY) ?? "[]");
        if (Array.isArray(v)) setPicks(v.filter((s) => typeof s === "string"));
      } catch {
        // nothing saved
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);
  const savePicks = (next: string[]) => {
    setPicks(next);
    try {
      localStorage.setItem(PICKS_KEY, JSON.stringify(next));
    } catch {
      // private window: they last until the page closes
    }
  };

  // the toast leaves on its own
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(id);
  }, [toast]);

  // the little pouch in the headline turns to the next face every 2.6 s
  const thumbs = useMemo(() => (faces ? faces.map((f) => f.canvas.toDataURL("image/png")) : []), [faces]);
  useEffect(() => {
    if (!faces) return;
    const id = setInterval(() => setMini((m) => m + 1), 2600);
    return () => clearInterval(id);
  }, [faces]);

  // the scene, once the pack faces are drawn
  useEffect(() => {
    if (!faces || !host.current || !cv.current) return;
    let alive = true;
    let made: ShelfScene | null = null;
    void import("./shelfScene").then(({ createShelf }) => {
      if (!alive || !host.current || !cv.current) return;
      try {
        made = createShelf(
          host.current,
          cv.current,
          items.map((p, i) => ({ face: faces[i], kind: p.kind, name: p.name })),
          {
            hover(i, x, y) {
              const t = tip.current;
              if (!t) return;
              if (i === null) {
                t.style.opacity = "0";
                return;
              }
              t.textContent = `${items[i].name} · ${items[i].strength ? `Strength ${items[i].strength} of 4` : "Off the scale"}`;
              t.style.opacity = "1";
              t.style.transform = `translate3d(${x + 16}px, ${y + 18}px, 0)`;
            },
            focus(i) {
              setFocus(i);
              setTurned(false);
            },
            toast(msg) {
              setToast({ msg, k: Date.now() });
            },
          },
        );
        scene.current = made;
      } catch (err) {
        // no WebGL: the range's words and the stats below still stand
        console.warn("shelf scene failed", err);
      }
    });
    return () => {
      alive = false;
      made?.dispose();
      scene.current = null;
    };
  }, [faces, items]);

  const sc = () => scene.current;
  const p = focus !== null ? items[focus] : null;
  const face = p ? FACES[p.slug] : null;
  const picked = p ? picks.includes(p.slug) : false;
  const count = (k: string) => items.filter((it) => it.kind === k).length;

  // a copy of the pack flies along an arc into the picks pill
  const addPick = () => {
    if (!p || focus === null) return;
    if (picked) {
      savePicks(picks.filter((x) => x !== p.slug));
      return;
    }
    savePicks([...picks, p.slug]);
    const from = sc()?.rectOf(focus);
    const to = pill.current?.getBoundingClientRect();
    if (from && to && thumbs[focus] && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const img = document.createElement("img");
      img.src = thumbs[focus];
      img.alt = "";
      Object.assign(img.style, { position: "fixed", left: `${from.x}px`, top: `${from.y + (from.h - from.w) / 2}px`, width: `${from.w}px`, height: `${from.w}px`, zIndex: "80", borderRadius: "10px", pointerEvents: "none" });
      document.body.appendChild(img);
      const dx = to.left + to.width / 2 - (from.x + from.w / 2), dy = to.top + to.height / 2 - (from.y + from.h / 2);
      const a = img.animate(
        [
          { transform: "translate(0,0) rotate(0) scale(1)" },
          { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 160}px) rotate(-120deg) scale(.45)`, offset: 0.5 },
          { transform: `translate(${dx}px, ${dy}px) rotate(-260deg) scale(.08)`, opacity: 0.6 },
        ],
        { duration: 900, easing: "cubic-bezier(.16,1,.3,1)" },
      );
      a.onfinish = () => {
        img.remove();
        setBump((b) => b + 1);
      };
    } else setBump((b) => b + 1);
  };

  const pickFilter = (k: string) => {
    const next = filter === k ? null : k;
    setFilter(next);
    sc()?.setFilter(next);
  };
  const stop = (e: React.PointerEvent) => e.stopPropagation();

  return (
    <div ref={host} className={`shelf${seen ? " in" : ""}${focus !== null ? " focus" : ""}`}>
      <canvas ref={cv} className="shelf-cv" aria-hidden />
      <div className="shelf-copy">
        <span className="chip">Our formulas</span>
        <h2>
          <span className="ln">
            <span>Pick your evening,</span>
          </span>
          <span className="ln">
            <span>
              then your{" "}
              <button
                type="button"
                className="mini"
                aria-label="Shuffle the range"
                onPointerDown={stop}
                onClick={() => sc()?.shuffle()}
              >
                {thumbs.length > 0 && <img key={mini} src={thumbs[mini % thumbs.length]} alt="" />}
              </button>{" "}
              formula.
            </span>
          </span>
        </h2>
        <p className="sub">Four gummies on one strength scale and a bite of dried fruit with crushed leaf, each made from the sativa leaf alone, for adults only.</p>
        <div className="acts" onPointerDown={stop}>
          <div className="chips" role="group" aria-label="Filter the range">
            {["Gummies", "Bites"].map((k) => (
              <button key={k} type="button" aria-pressed={filter === k} onClick={() => pickFilter(k)}>
                {k} <em>{count(k)}</em>
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="hint" aria-hidden>
        Click a pouch to open it · Drag to throw
      </p>

      <div className="picks" onPointerDown={stop}>
        <button ref={pill} type="button" className="pill" aria-expanded={picksOpen} onClick={() => setPicksOpen((o) => !o)}>
          My picks <b key={bump}>{picks.length}</b>
        </button>
        {picksOpen && (
          <div className="drop">
            {picks.length === 0 && <p>Open a pouch and save it here.</p>}
            {picks.map((slug) => {
              const i = items.findIndex((it) => it.slug === slug);
              if (i < 0) return null;
              return (
                <button
                  key={slug}
                  type="button"
                  onClick={() => {
                    setPicksOpen(false);
                    sc()?.open(i);
                  }}
                >
                  {thumbs[i] && <img src={thumbs[i]} alt="" />}
                  <span>{items[i].name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* the open pouch's details */}
      <div className="panel" aria-live="polite" onPointerDown={stop}>
        {p && face && (
          <div key={p.slug}>
            <p className="kick" style={{ color: "#9fc657" }}>
              {p.kind} · {p.strength ? `Strength ${p.strength} of 4` : "Off the scale"}
            </p>
            <h3>{p.name}</h3>
            <p className="by">{p.tagline}</p>
            <dl className="meta">
              <div>
                <dt>Dose</dt>
                <dd>[XX] mg</dd>
              </div>
              <div>
                <dt>In a pouch</dt>
                <dd>[XX] ct</dd>
              </div>
              <div>
                <dt>Made from</dt>
                <dd>Sativa leaf</dd>
              </div>
            </dl>
            <p className="note">{p.description}</p>
            <p className="for">For {p.purpose.replace(/\.$/, "").toLowerCase()}</p>
            <div className="btns">
              <button
                type="button"
                className="dark"
                onClick={() => {
                  setTurned((t) => !t);
                  sc()?.turn();
                }}
              >
                {turned ? "Show the front" : "Turn it round"}
              </button>
              <button type="button" className={`line${picked ? " on" : ""}`} onClick={addPick}>
                {picked ? "In your picks ✓" : "Save to my picks"}
              </button>
            </div>
          </div>
        )}
      </div>
      <button type="button" className="close" aria-label="Close" onPointerDown={stop} onClick={() => sc()?.close()}>
        <svg viewBox="0 0 16 16" aria-hidden>
          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>
      <div className="arrows" onPointerDown={stop}>
        <button type="button" aria-label="Previous formula" onClick={() => sc()?.step(-1)}>
          ←
        </button>
        <button type="button" aria-label="Next formula" onClick={() => sc()?.step(1)}>
          →
        </button>
      </div>

      <div ref={tip} className="tip" aria-hidden />
      {toast && (
        <p key={toast.k} className="toast" role="status">
          {toast.msg}
        </p>
      )}
    </div>
  );
}
