export type Product = {
  slug: string;
  name: string;
  need: "Rest" | "Balance" | "Focus";
  line: string;
  price: number;
  count: number;
  mg: number;
  color: string;
  glow: string;
  with: string[];
  flavour: string;
  actives: { name: string; amount: string; hue: string }[];
};

// Plain, factual lines only: what each is for and what is in it, no effect claims.
export const products: Product[] = [
  {
    slug: "event-horizon",
    name: "Event Horizon",
    need: "Rest",
    line: "Named for the edge of a black hole, where the day falls away.",
    price: 1499,
    count: 30,
    mg: 5,
    color: "#7b5cff",
    glow: "#b79cff",
    with: ["Ashwagandha", "Chamomile"],
    flavour: "Blackcurrant",
    actives: [
      { name: "Ashwagandha", amount: "50 mg", hue: "#d9b27a" },
      { name: "Chamomile", amount: "25 mg", hue: "#f6e7a6" },
    ],
  },
  {
    slug: "nirvana",
    name: "Nirvana",
    need: "Balance",
    line: "Named for a steady climb above the noise, no rockets needed.",
    price: 1399,
    count: 30,
    mg: 5,
    color: "#19b9a8",
    glow: "#7fe6da",
    with: ["L-theanine", "Brahmi"],
    flavour: "Mango",
    actives: [
      { name: "L-theanine", amount: "100 mg", hue: "#bfefe6" },
      { name: "Brahmi", amount: "50 mg", hue: "#8fd18a" },
    ],
  },
  {
    slug: "moonwalk-bytes",
    name: "Moonwalk Bytes",
    need: "Focus",
    line: "Named for the zone that is just right: not too wired, not too slow.",
    price: 1399,
    count: 30,
    mg: 5,
    color: "#e8a92e",
    glow: "#f6d27a",
    with: ["Lion’s mane", "Shankhpushpi"],
    flavour: "Orange",
    actives: [
      { name: "Lion’s mane", amount: "100 mg", hue: "#f2e6d0" },
      { name: "Shankhpushpi", amount: "50 mg", hue: "#8fb7ff" },
    ],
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
