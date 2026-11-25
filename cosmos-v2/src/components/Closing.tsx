"use client";

import { useState } from "react";
import { Wordmark } from "./LeafMark";

const ARTICLES = [
  { tag: "Rest", title: "Why evenings matter", body: "Small rituals that help the day end on time.", min: 4 },
  { tag: "Focus", title: "Working in long stretches", body: "Breaks, light and other unglamorous habits.", min: 5 },
  { tag: "Mindful use", title: "Start low, go slow", body: "Timing, food and what to expect the first time.", min: 4 },
];

/**
 * 7. Journal teaser and launch list (Fernhollow and Mossline footers), closing on a large COSMOS wordmark
 * with the gold light resting behind it (drawn by the shared scene).
 */
export function Closing() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  return (
    <div data-stage="6" className="relative z-10">
      <section id="journal" className="px-5 pt-24 sm:px-8 sm:pt-32">
        <div className="mx-auto max-w-6xl">
          <p className="label text-flare">Journal</p>
          <h2 className="display mt-3 max-w-2xl text-4xl text-balance sm:text-6xl">Notes on rest, focus and mindful use.</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {ARTICLES.map((a) => (
              <article key={a.title} className="glass flex min-h-56 flex-col rounded-[24px] p-6">
                <p className="label text-dust">
                  {a.tag} · {a.min} min read
                </p>
                <h3 className="display mt-auto pt-10 text-2xl">{a.title}</h3>
                <p className="mt-2 text-sm text-star/75">{a.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="launch" className="px-5 pt-28 pb-10 text-center sm:px-8 sm:pt-36">
        <p className="label text-flare">The launch list</p>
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
            <button className="label h-11 shrink-0 rounded-full bg-flare px-5 text-space hover:bg-flare-soft">Join the list</button>
          </form>
        )}
      </section>

      <footer className="px-5 pt-[18vh] pb-10 sm:px-8">
        <div className="flex justify-center">
          <Wordmark className="text-[17vw] text-star sm:text-[15vw]" />
        </div>
        <div className="mx-auto mt-10 flex max-w-6xl flex-col gap-4 text-xs text-dust md:flex-row md:items-end md:justify-between">
          <p className="max-w-xl leading-relaxed">
            For adults 18+. Made from Cannabis sativa leaf extract under an AYUSH licence (number at launch) in Bangalore. Not intended to diagnose,
            treat, cure or prevent any disease. info@cosmoscannabis.in
          </p>
          <p>© 2026 Cosmos Cannabis Cure</p>
        </div>
      </footer>
    </div>
  );
}
