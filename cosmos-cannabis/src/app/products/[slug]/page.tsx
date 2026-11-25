import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProduct, inr, needOf, products, site, tone } from "@/lib/data";
import { Container } from "@/components/ui/Section";
import { GlyphBadge } from "@/components/product/Pouch";
import { PouchScene } from "@/components/product/PouchScene";
import { IngredientOrbit } from "@/components/product/IngredientOrbit";
import { DoseClock } from "@/components/ui/DoseClock";
import { UniverseStage } from "@/components/journey/UniverseStage";
import { NIGHT_SKY } from "@/lib/journey";
import { LabCertificate } from "@/components/product/LabCertificate";
import { ShaderCanvas } from "@/components/gl/ShaderCanvas";
import { binaryFrag, whirlpoolFrag } from "@/components/gl/sectionShaders";
import { Planet } from "@/components/space/Planet";
import { BuyBox } from "@/components/product/AddToCart";
import { StickyBuyBar } from "@/components/product/StickyBuyBar";
import { Accordion } from "@/components/ui/Accordion";
import { ProductCard } from "@/components/product/ProductCard";
import { Reveal } from "@/components/ui/Reveal";

export function generateStaticParams() {
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata(props: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const p = getProduct(slug);
  if (!p) return {};
  return { title: p.name, description: `${p.tagline} ${p.count} cannabis leaf gummies, ${p.mgPerGummy} mg each. Lab-tested.` };
}

export default function ProductPage(props: PageProps<"/products/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <ProductPageContent params={props.params} />
    </Suspense>
  );
}

async function ProductPageContent({ params }: { params: PageProps<"/products/[slug]">["params"] }) {
  const { slug } = await params;
  const p = getProduct(slug);
  if (!p) notFound();
  const need = needOf(p.need);
  const others = products.filter((o) => o.slug !== p.slug);
  const perGummy = Math.round(p.price / p.count);

  const [lead, rest] = p.name.includes(" – ") ? p.name.split(" – ") : [null, p.name];
  const notes = p.howTo.slice(0, -1);
  const warning = p.howTo[p.howTo.length - 1];

  return (
    <>
      {/* one night sky behind the whole page, as on every other page: the scenes float in it */}
      <UniverseStage sky={NIGHT_SKY} />
      {/* main block */}
      <section className="relative">
        <Container className="grid gap-8 pt-6 pb-12 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:pt-12 lg:pb-16">
          <div className="relative">
            {/* the pouch faces you and sways; drag to see the back. Its scene fades into the sky (no box) */}
            <div className="relative aspect-square [mask-image:radial-gradient(closest-side,#000_72%,transparent)]">
              <PouchScene slug={p.slug} turntable />
            </div>
            <span className="pointer-events-none absolute top-3 left-3 rounded-full border border-white/20 bg-black/50 px-3 py-1 font-mono text-[11px] tracking-[0.16em] uppercase backdrop-blur sm:top-6 sm:left-6">
              For {need.name}
            </span>
            <span className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-black/60 px-3 py-1 font-mono text-[11px] tracking-[0.16em] text-star/80 uppercase backdrop-blur sm:right-6 sm:bottom-6">
              Drag to turn
            </span>
          </div>

          <div className="flex flex-col justify-center">
            <nav aria-label="Breadcrumb" className="font-mono text-[11px] tracking-[0.14em] text-dust uppercase">
              <Link href="/shop" className="hover:text-star">
                Shop
              </Link>{" "}
              / <span className="text-star">{p.short}</span>
            </nav>
            {/* the short name large; a two-part name ("Space Elevator – Nirvana") keeps its first part on its own
                line above, instead of wrapping with a dash at the start of a line */}
            <h1 className="mt-5">
              {lead && <span className="eyebrow block text-star/70">{lead}</span>}
              <span className="display mt-2 block text-5xl text-balance sm:text-6xl">{rest}</span>
            </h1>
            <p className="mt-4 text-lg text-star/75">{p.tagline}</p>

            <div className="mt-8 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <p className="text-3xl font-semibold tabular-nums">{inr(p.price)}</p>
              <p className="text-sm text-dust">
                {p.count} gummies · {p.mgPerGummy} mg each · {inr(perGummy)} per gummy · incl. GST
              </p>
            </div>
            {/* the two things people check first, right under the price on a phone (the full list is further down) */}
            <p className="mt-3 text-sm text-star/70 lg:hidden">
              Free shipping over {inr(site.freeShippingOver)} · Lab report for every batch
            </p>

            <div className="mt-8">
              <BuyBox slug={p.slug} price={inr(p.price)} />
            </div>

            <ul className="mt-10 grid gap-3 border-t border-line pt-8 text-sm text-star/85 sm:grid-cols-2">
              {[
                `Free shipping over ${inr(site.freeShippingOver)}`,
                "Discreet, plain outer box",
                `Lab report for batch ${p.batch}`,
                "Leaf extract only, made under licence",
              ].map((t) => (
                <li key={t} className="flex items-center gap-3">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: p.color }} /> {t}
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      {/* story of the name */}
      <section className="py-16 sm:py-24">
        <Container className="grid items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <p className="eyebrow mb-5" style={{ color: tone(p.color) }}>
              The story of the name
            </p>
            <h2 className="display text-4xl text-balance sm:text-5xl">Where the name comes from.</h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-star/85">{p.story}</p>
          </Reveal>
          <Reveal delay={150} className="mx-auto w-full max-w-sm">
            {/* just the world, glowing in the product's colour (the dashed ring and its dot read as stray decoration) */}
            <div className="relative aspect-square [contain:layout]">
              <div className="absolute inset-[10%] rounded-full" style={{ boxShadow: `0 0 120px ${p.color}55` }}>
                {p.glyph === "moon" ? (
                  <Planet name="moon" shade="soft" glow="rgba(246,220,174,0.3)" className="h-full w-full" />
                ) : p.glyph === "elevator" ? (
                  // balance: two black holes held in a gold embrace (reference pin 880313058437018041)
                  <div className="h-full w-full overflow-hidden rounded-full">
                    <ShaderCanvas frag={binaryFrag} scale={0.8} maxDpr={2} />
                  </div>
                ) : p.glyph === "blackhole" ? (
                  // rest: a silky whirlpool slowly drawing into a dark eye (reference pin 1098456165362003502)
                  <div className="h-full w-full overflow-hidden rounded-full">
                    <ShaderCanvas frag={whirlpoolFrag} scale={0.8} maxDpr={2} />
                  </div>
                ) : (
                  <GlyphBadge glyph={p.glyph} className="h-full w-full" />
                )}
              </div>
            </div>
          </Reveal>
        </Container>
      </section>

      {/* what's inside: the gummy in 3D, its actives on orbit rings */}
      <section className="py-16 sm:py-24">
        <Container>
          <p className="eyebrow mb-5">What&rsquo;s inside</p>
          <h2 className="display max-w-2xl text-4xl sm:text-5xl">What&rsquo;s in each gummy.</h2>
          <div className="mt-12">
            <IngredientOrbit slug={p.slug} />
          </div>
        </Container>
      </section>

      {/* how to take it: the dose clock */}
      {/* the same two-hour clock as the home and Science pages, then the guidance as a plain list */}
      <section className="py-16 sm:py-24">
        <Container>
          <p className="eyebrow mb-5">How to take it</p>
          <h2 className="display max-w-2xl text-4xl sm:text-5xl">Start low, go slow.</h2>
          <DoseClock className="mt-12 sm:mt-14" />
          <ul className="mt-12 grid gap-x-10 gap-y-4 border-t border-line pt-8 text-star/85 md:grid-cols-3">
            {notes.map((n) => (
              <li key={n} className="leading-relaxed">
                {n}
              </li>
            ))}
          </ul>
          <p className="mt-8 rounded-2xl border border-[rgb(var(--accent-rgb)/0.35)] bg-[rgb(var(--accent-rgb)/0.06)] px-5 py-4 text-sm leading-relaxed text-star/90">
            {warning}
          </p>
        </Container>
      </section>

      {/* lab report */}
      <section className="pt-8 pb-16 sm:pb-24">
        <Container>
          <LabCertificate batch={p.batch} coaUrl={p.coaUrl} color={p.color} />
        </Container>
      </section>

      {/* FAQ */}
      <section className="py-16 sm:py-24">
        <Container className="grid gap-10 lg:grid-cols-[1fr_2fr]">
          <div>
            <p className="eyebrow mb-5">Questions</p>
            <h2 className="display text-4xl">About {p.short}</h2>
            <Link href="/faq" className="mt-6 inline-block text-sm text-dust underline decoration-flare underline-offset-4 hover:text-star">
              All FAQs
            </Link>
          </div>
          <Accordion items={p.faqs} openFirst />
        </Container>
      </section>

      {/* others */}
      {/* the same card size as the Shop page, with a third tile to compare all three */}
      <section className="pt-16 pb-36 sm:pt-24 md:pb-24">
        <Container>
          <p className="eyebrow mb-5">The range</p>
          <h2 className="display text-4xl sm:text-5xl">Explore the other two.</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {others.map((o, i) => (
              <ProductCard key={o.slug} product={o} index={i} />
            ))}
            <Link
              href="/shop#compare"
              className="group hidden flex-col justify-end rounded-[28px] border border-line p-8 transition-colors hover:border-white/25 lg:flex"
            >
              <p className="eyebrow text-star/60">Not sure?</p>
              <p className="display mt-3 text-3xl">Compare all three side by side</p>
              <p className="mt-6 text-sm font-semibold text-star">
                See the comparison <span aria-hidden className="inline-block transition-transform group-hover:translate-x-1">→</span>
              </p>
            </Link>
          </div>
        </Container>
      </section>

      <StickyBuyBar slug={p.slug} name={p.name} price={inr(p.price)} />
    </>
  );
}
