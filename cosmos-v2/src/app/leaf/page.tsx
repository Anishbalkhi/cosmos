import type { Metadata } from "next";
import { Intro } from "@/components/Intro";
import { SmoothScroll } from "@/components/SmoothScroll";
import { SpaceSky } from "@/components/SpaceSky";
import { LeafStory } from "@/components/leafstory/LeafStory";
import "./leaf.css";

export const metadata: Metadata = {
  title: "The Leaf · Cosmos Cannabis",
  description: "The Cosmos leaf, turning through four screens: what is in every gummy, and why only the leaf.",
};

// the leaf story: its own page, behind the same way in (loader and age check) as the home page
export default function LeafPage() {
  return (
    <main>
      <SmoothScroll />
      <SpaceSky />
      <Intro />
      <LeafStory />
    </main>
  );
}
