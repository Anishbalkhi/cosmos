"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { useCart } from "@/lib/cart";

/**
 * Mobile-only bar so "Add to cart" is always one tap away, but only once the page's own buy box (#buybox)
 * has scrolled off screen: showing both at once put two "Add to cart" buttons on the first screen.
 */
export function StickyBuyBar({ slug, name, price }: { slug: string; name: string; price: string }) {
  const add = useCart((s) => s.add);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const box = document.getElementById("buybox");
    if (!box) return;
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(box);
    return () => io.disconnect();
  }, []);
  return (
    <div
      className={clsx(
        "fixed inset-x-0 bottom-0 z-30 border-t border-line bg-space/90 px-5 py-3 backdrop-blur-xl transition-transform duration-500 ease-cosmic md:hidden",
        show ? "translate-y-0" : "translate-y-full",
      )}
      aria-hidden={!show}
    >
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{name}</p>
          <p className="text-xs text-dust">{price}</p>
        </div>
        <button onClick={() => add(slug)} tabIndex={show ? 0 : -1} className="h-11 shrink-0 rounded-full bg-flare px-6 text-sm font-semibold text-space">
          Add to cart
        </button>
      </div>
    </div>
  );
}
