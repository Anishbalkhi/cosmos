"use client";

import clsx from "clsx";
import { stage, useStage } from "@/lib/stage";
import { ambient } from "@/lib/ambient";

/** Waveform pill: SOUND ON / OFF. */
export function SoundPill({ className }: { className?: string }) {
  const on = useStage((s) => s.sound);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? "Turn sound off" : "Turn sound on"}
      onClick={() => {
        stage.set({ sound: !on });
        ambient.set(!on);
      }}
      className={clsx(
        "label inline-flex h-10 items-center gap-3 rounded-full border border-white/15 bg-black/40 px-4 backdrop-blur transition-colors hover:border-white/40",
        className,
      )}
    >
      <span className="flex h-4 items-end gap-[3px]" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className="w-[2px] rounded-full bg-star transition-[height] duration-300"
            style={{ height: on ? `${6 + ((i * 7) % 10)}px` : "3px", animation: on ? `pulse ${0.8 + i * 0.13}s ease-in-out infinite alternate` : undefined }}
          />
        ))}
      </span>
      {on ? "Sound on" : "Sound off"}
    </button>
  );
}
