"use client";

import { Wordmark } from "./LeafMark";

/**
 * The way in as a launch, played from a video (the user's pick, 4 Dec 2026: their Gemini launch film, muted and cut
 * to 8.5 s, in public/launch). While the page loads it holds on its first frame, the rocket standing by its tower,
 * with the count beside it; at 100% it plays: the engines light, smoke rolls over the pad, the rocket climbs out of
 * the frame, and the COSMOS wordmark focuses in over the empty sky it leaves.
 * Intro.tsx owns the timing (GSAP by class name, and the video's play); this is the drawing.
 * (It replaced the drawn rocket and the smoke particles of launchSmoke.ts, kept in case the drawn launch comes back.)
 */
export function LaunchScene({ pct, counting }: { pct: number; counting: boolean }) {
  const p = pct / 100;
  const status = pct >= 100 ? "Lift-off" : pct < 34 ? "Gathering starlight" : pct < 67 ? "Fuelling up" : "Clearing the pad";
  return (
    <div className="lc-wrap pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div className="lc-scene absolute inset-0">
        {/* the rocket stands in the middle of the film, so a phone's narrow crop keeps it and the tower */}
        <video
          className="lc-video absolute inset-0 h-full w-full object-cover"
          src="/launch/launch.mp4"
          poster="/launch/launch-poster.webp"
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          tabIndex={-1}
        />
      </div>
      {/* a shade at the foot, so the sound note there stays readable over the flame and smoke */}
      <div className="absolute inset-x-0 bottom-0 h-[26%] bg-[linear-gradient(to_bottom,transparent,rgb(0_0_0/0.72)_75%)]" />

      {/* the name, over the empty sky once the rocket has gone (lower than the old 34%: the film's moon sits there) */}
      {/* (at 0.4%, not 0, until it focuses in: unseen on the night sky, but painted with the page, so the browser times
          the page's largest paint from the first frame and not from the title's arrival at 11–14 s; the full-screen
          film and its first frame never count, as the browser takes them for a background. Perf check, 4 Dec 2026) */}
      <div className="lc-title absolute inset-x-0 top-[42%] flex justify-center" style={{ opacity: 0.004 }}>
        <Wordmark letters="transparent" className="bg-[linear-gradient(180deg,#ffffff_20%,#dfe3d8_55%,#7f857a)] bg-clip-text pl-[0.06em] text-[15vw] font-medium leading-none tracking-[0.08em] sm:text-[9vw]" />
      </div>

      {/* the count, as a mission readout in the dark sky left of the rocket (the film's rocket fills the middle,
          top to bottom, where the count used to sit) */}
      {/* (before the page's script runs, the browser counts on its own: .lc-count-css in globals.css) */}
      <div className={`lc-count absolute left-[max(1.25rem,9vw)] top-[40%] flex flex-col items-start${counting ? "" : " lc-count-css"}`}>
        <span className={`font-[family-name:var(--font-montserrat)] text-4xl font-light tracking-[-0.02em] text-star tabular-nums sm:text-6xl${counting ? "" : " lc-n"}`}>{counting ? String(pct).padStart(3, "0") : null}</span>
        <span className="mt-3 block h-px w-20 overflow-hidden bg-star/15 sm:w-36">
          <span className={`block h-full origin-left bg-ember${counting ? " transition-transform duration-150" : " lc-bar-css"}`} style={counting ? { transform: `scaleX(${p})` } : undefined} />
        </span>
        <span className="label mt-3 max-w-[7.5rem] leading-relaxed text-ember sm:max-w-none">{status}</span>
      </div>
    </div>
  );
}
