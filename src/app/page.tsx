import { Intro } from "@/components/Intro";
import { Stage } from "@/components/Stage";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { Manifesto, Range } from "@/components/Chapters";
import { Closing } from "@/components/Closing";
import { Story } from "@/components/Story";
import { Microdosing } from "@/components/Microdosing";
import { Contact } from "@/components/Contact";
import { Orbit } from "@/components/orbit/Orbit";
import { SHOW_CONTACT, SHOW_GAZE, SHOW_MICRODOSING, SHOW_ORBIT, SHOW_RANGE, SHOW_STORY } from "@/lib/sections";
import { Gaze } from "@/components/Gaze";
import { SmoothScroll } from "@/components/SmoothScroll";
import { SpaceSky } from "@/components/SpaceSky";
import { SiteFooter } from "@/components/SiteFooter";

// The home page in the brief's seven sections, as one continuous story: a single 3D scene (Stage) runs
// behind every chapter, driven by the scroll.
export default function Home() {
  return (
    <main id="top">
      <SmoothScroll />
      {/* the range's night sky, behind every section (the user's request, 2 Dec 2026) */}
      <SpaceSky />
      <Stage />
      <Intro />
      <Header />
      <Hero />
      {/* the gaze: into her eye and out into space (the user's reference video, 3 Dec 2026) */}
      {SHOW_GAZE && <Gaze />}
      <Manifesto />
      {/* Cannabis in India: drawn in 2D over the scene, which waits behind it (its words are a draft) */}
      {SHOW_STORY && <Story />}
      {SHOW_RANGE && <Range />}
      {/* The Art of Microdosing: the client's education section, in pictures */}
      {SHOW_MICRODOSING && <Microdosing />}
      {/* Contact: the white page where the figure takes the leaf (the user's motionsites prompt) */}
      {SHOW_CONTACT && <Contact />}
      {/* The range as a fly-in over a floating moss island (the user's Mossline prompt), in the contact page's place */}
      {SHOW_ORBIT && <Orbit />}
      {/* hidden for now (client's call, 26 Nov 2026): Science, Numbers and Dosing from Chapters, and the
          journal in Closing. Put them back here, in this order, to bring them back. */}
      <Closing />
      {/* the footer: one full screen after the user's reference landing page (3 Dec 2026) */}
      <SiteFooter />
    </main>
  );
}
