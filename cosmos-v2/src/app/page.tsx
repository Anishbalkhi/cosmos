import { Intro } from "@/components/Intro";
import { Stage } from "@/components/Stage";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { Manifesto, Range, Science, Numbers, Dosing } from "@/components/Chapters";
import { Closing } from "@/components/Closing";
import { SmoothScroll } from "@/components/SmoothScroll";

// The home page in the brief's seven sections, as one continuous story: a single 3D scene (Stage) runs
// behind every chapter, driven by the scroll.
export default function Home() {
  return (
    <main id="top">
      <SmoothScroll />
      <Stage />
      <Intro />
      <Header />
      <Hero />
      <Manifesto />
      <Range />
      <Science />
      <Numbers />
      <Dosing />
      <Closing />
    </main>
  );
}
