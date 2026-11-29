"use client";

import { useEffect, useRef } from "react";
import { FadeIn } from "@/components/motion/FadeIn";
import { BrandTicker } from "@/components/marketing/BrandTicker";
import { homepageContent } from "@/lib/radar-content";

export function ClientProof() {
  const { proof } = homepageContent;
  const sectionRef = useRef<HTMLElement>(null);
  const impressionSent = useRef(false);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || impressionSent.current) return;
        impressionSent.current = true;
        window.gtag?.("event", "homepage_proof_view", {
          section: "homepage-proof",
          ticker_set: "partners",
          partner_count: 5,
        });
        observer.disconnect();
      },
      { threshold: 0.4 },
    );

    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={sectionRef} data-analytics-section="homepage-proof" className="bg-paper">
      <div className="flex items-center justify-between px-4 py-6 md:px-8">
        <p className="font-mono text-xs font-bold uppercase tracking-widest">(04) Proof</p>
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">In the ecosystem</p>
      </div>
      <div className="brut-border-t brut-border-b px-4 py-16 md:px-8 md:py-24">
        <FadeIn>
          <blockquote className="max-w-5xl display text-[clamp(1.75rem,4.5vw,4rem)] leading-[0.98]">&ldquo;{proof.quote}&rdquo;</blockquote>
          <p className="mt-8 font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">{proof.attribution}</p>
        </FadeIn>
      </div>
      <BrandTicker set="partners" surface="paper" className="border-b border-ink/30" />
    </section>
  );
}
