"use client";

/**
 * A soft generated ambient pad (Web Audio, no sound files): two detuned low sines through a slow filter,
 * plus a quiet shimmer. Off until the visitor turns sound on.
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let tone: BiquadFilterNode | null = null;
let on = false;

function build() {
  if (ctx) return;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 620;
  filter.Q.value = 0.6;
  tone = filter;
  filter.connect(master);
  master.connect(ctx.destination);
  for (const [f, g] of [
    [55, 0.22],
    [55.6, 0.18],
    [82.5, 0.1],
    [220.4, 0.025],
  ] as const) {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    const gain = ctx.createGain();
    gain.gain.value = g;
    o.connect(gain).connect(filter);
    o.start();
  }
  // a slow swell on the filter, like breathing
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const depth = ctx.createGain();
  depth.gain.value = 260;
  lfo.connect(depth).connect(filter.frequency);
  lfo.start();
}

export const ambient = {
  /** a soft bell on START (only if sound is on) */
  chime() {
    if (!ctx || !master || master.gain.value < 0.01) return;
    const t = ctx.currentTime;
    for (const [f, d] of [
      [659.25, 2.4],
      [987.77, 1.8],
      [1318.5, 1.2],
    ] as const) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + d);
    }
  },
  set(next: boolean) {
    on = next;
    if (on) build();
    if (!ctx || !master) return;
    if (on && ctx.state === "suspended") void ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.linearRampToValueAtTime(on ? 0.5 : 0, ctx.currentTime + 1.2);
  },
  /** muffle the pad (a lower filter, a little quieter) while the meadow's seeds are in the air */
  muffle(m: boolean) {
    if (!ctx || !master || !tone || !on) return;
    const t = ctx.currentTime;
    tone.frequency.cancelScheduledValues(t);
    tone.frequency.setTargetAtTime(m ? 170 : 620, t, 0.35);
    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(m ? 0.32 : 0.5, t, 0.35);
  },
};
