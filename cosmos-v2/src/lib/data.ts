/**
 * The range, as the client sent it for production (2 Dec 2026): four gummies from mildest to strongest, and
 * Nirvana Bites (dried fruit with earthy crushed leaves). Names, descriptions, purposes and taglines are her words.
 * Prices, flavours, doses and the colour scheme are not in yet: the colours below are placeholders in the brand's
 * orange family, to be swapped when she sends the scheme.
 */
export type Product = {
  slug: string;
  name: string;
  kind: "Gummies" | "Bites";
  /** 1 mildest .. 4 strongest; null for the bites, which sit outside the scale */
  strength: number | null;
  description: string;
  purpose: string;
  tagline: string;
  color: string;
  glow: string;
};

export const products: Product[] = [
  {
    slug: "space-elevator",
    name: "Space Elevator",
    kind: "Gummies",
    strength: 1,
    description: "A light, smooth lift for first-timers or low-dose fans.",
    purpose: "Easing in, social evenings, micro-dosing.",
    tagline: "Rise slowly.",
    // colours from the pack faces (2 Dec 2026)
    color: "#3a66d4",
    glow: "#a9bcf2",
  },
  {
    slug: "lunar-landing",
    name: "Lunar Landing",
    kind: "Gummies",
    strength: 2,
    description: "A balanced, gentle step up that stays comfortable and clear.",
    purpose: "Relaxed weekends, creative time, winding down.",
    tagline: "One small step.",
    color: "#d8d2c2",
    glow: "#f0a63a",
  },
  {
    slug: "asteroid-belt",
    name: "Asteroid Belt",
    kind: "Gummies",
    strength: 3,
    description: "A bold, dense experience for regular users.",
    purpose: "Deep unwind, movies, music, late nights at home.",
    tagline: "Dense. Steady. Unmissable.",
    color: "#a94b2b",
    glow: "#d9774a",
  },
  {
    slug: "event-horizon",
    name: "Event Horizon",
    kind: "Gummies",
    strength: 4,
    description: "Maximum strength for experienced users only.",
    purpose: "Full evening relaxation at home.",
    tagline: "Know your limit. Then pass it.",
    color: "#18181c",
    glow: "#ff8a3c",
  },
  {
    slug: "nirvana-bites",
    name: "Nirvana Bites",
    kind: "Bites",
    strength: null,
    description: "A natural, earthy blend with real dried-fruit texture and a grounded flavor.",
    purpose: "Mindful evenings, slow-down rituals, wellness-minded customers.",
    tagline: "Find your calm.",
    color: "#5b7b46",
    glow: "#f2c95c",
  },
];

export const ingredients = [
  { name: "Sativa leaf extract", note: "5 mg in every gummy", hue: "#9fc657" },
  { name: "Ashwagandha", note: "In Event Horizon", hue: "#b79cff" },
  { name: "Chamomile", note: "In Event Horizon", hue: "#f3d9a8" },
  { name: "L-theanine", note: "In Nirvana", hue: "#7fe6da" },
  { name: "Brahmi", note: "In Nirvana", hue: "#8fb7ff" },
  { name: "Lion’s mane", note: "In Moonwalk Bytes", hue: "#f6d27a" },
];

export const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
