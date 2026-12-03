/**
 * "Cannabis in India": the words of the scroll story between the manifesto and the range.
 * DRAFT (29–30 Nov 2026): every fact here must be confirmed by Cosmos before it goes live. Plain facts only, and no
 * health or effect claims.
 */
export const STORY = {
  globe: { label: "Cannabis in India · 01", title: "Cannabis and India", body: "An old plant, a long story, and a conversation that is only now opening up." },
  hills: {
    label: "Cannabis in India · 02",
    title: "An old plant",
    body: "It has grown wild in the Himalayan foothills for thousands of years. Bhang is still part of Holi and Mahashivratri.",
  },
  // the years, one after another on a track that slides sideways (Spyker's heritage page, the user's pick)
  years: [
    {
      year: "1961",
      label: "Cannabis in India · 03",
      title: "A worldwide list",
      body: "The UN’s Single Convention on Narcotic Drugs listed cannabis. India was given 25 years to end its non-medical use.",
      art: "globe",
      caption: "1961 · The Single Convention",
    },
    {
      year: "1985",
      label: "Cannabis in India · 03",
      title: "The NDPS Act",
      body: "The NDPS Act banned ganja (the flowering tops) and charas (the resin). The leaves and seeds were left out.",
      art: "plant",
      caption: "1985 · What the Act covers",
    },
    {
      year: "Today",
      label: "Cannabis in India · 04",
      title: "Where things stand",
      body: "",
      art: "india",
      caption: "India, today",
    },
  ],
  // the key under the 1985 drawing
  covered: [
    { tone: "ember", text: "Flowering tops and resin · banned" },
    { tone: "leaf", text: "Leaves and seeds · left out" },
  ],
  today: [
    { title: "Leaf-based Ayurvedic products", body: "Made under licence, from the leaf only." },
    { title: "Industrial hemp", body: "Allowed in some states, for fibre and seed." },
  ],
  skip: "Skip to the range",
  skipShort: "Skip",
  taboo: { label: "Cannabis in India · 05", line: "Most people still only know the plant as something to hide." },
  stance: {
    label: "Cannabis in India · 06",
    title: "Where Cosmos stands",
    body: "Leaf only. Lab-tested, batch by batch. Made for adults.",
    tags: ["Leaf only", "Lab-tested", "For adults"],
  },
} as const;
