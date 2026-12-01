"use client";

import { useEffect, useRef } from "react";
import { SiDiscord, SiFacebook, SiInstagram } from "react-icons/si";
import { COMMUNITY_CHANNEL_URL } from "@/types/site-config";

/**
 * Social Media Banner (https://framer.com/m/Social-Media-Banner-Y82vUE.js@fIgtNeECCyGagW8yVK6b)
 * reimplemented without the Framer runtime: an endless icon + label strip
 * that pauses on hover and focus and holds still under reduced motion.
 *
 * Points at the Instagram channel, the Facebook page and the Discord server.
 */
const DISCORD_INVITE_URL = "https://discord.gg/remradar";

const ITEMS = [
  { label: "Join the Instagram channel", href: COMMUNITY_CHANNEL_URL, Icon: SiInstagram },
  { label: "Follow on Facebook", href: "https://www.facebook.com/radarcharts/", Icon: SiFacebook },
  { label: "Join the Discord", href: DISCORD_INVITE_URL, Icon: SiDiscord },
];

const GAP = 48;
const SPEED = 70;

export function SocialMediaBanner({ className }: { className?: string }) {
  const containerRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);

  useEffect(() => {
    const container = containerRef.current;
    const track = trackRef.current;
    const group = groupRef.current;
    if (!container || !track || !group) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let cycle = group.offsetWidth;
    let offset = 0;
    let velocity = 0;
    let raf = 0;
    let last = 0;

    const resizeObserver = new ResizeObserver(() => {
      cycle = group.offsetWidth;
    });
    resizeObserver.observe(group);

    const frame = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      const pause = pausedRef.current || reducedMotion.matches;
      const target = pause ? 0 : SPEED;
      velocity += (target - velocity) * Math.min(1, dt * 6);
      if (cycle > 0) {
        offset = (offset + velocity * dt) % cycle;
        track.style.transform = `translate3d(${-offset.toFixed(2)}px, 0, 0)`;
      }
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (raf) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      if (!raf) return;
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) start();
      else stop();
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      resizeObserver.disconnect();
      stop();
    };
  }, []);

  const group = (copy: number) => (
    <div
      ref={copy === 0 ? groupRef : undefined}
      aria-hidden={copy > 0 || undefined}
      className="flex shrink-0 items-center"
      style={{ gap: GAP, paddingRight: GAP }}
    >
      {ITEMS.map(({ label, href, Icon }) => (
        <a
          key={`${copy}-${label}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={copy > 0 ? -1 : undefined}
          className="inline-flex shrink-0 items-center gap-3 whitespace-nowrap font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-paper transition-opacity hover:opacity-60"
        >
          <Icon aria-hidden size={18} className="shrink-0" />
          {label}
        </a>
      ))}
    </div>
  );

  return (
    <section
      ref={containerRef}
      aria-label="RADAR community"
      data-testid="community-banner"
      className={`overflow-hidden border-t-2 border-paper py-4 ${className ?? ""}`}
      onPointerEnter={() => {
        pausedRef.current = true;
      }}
      onPointerLeave={() => {
        pausedRef.current = false;
      }}
      onFocus={() => {
        pausedRef.current = true;
      }}
      onBlur={() => {
        pausedRef.current = false;
      }}
    >
      <div ref={trackRef} className="flex w-max items-center will-change-transform">
        {group(0)}
        {group(1)}
      </div>
    </section>
  );
}
