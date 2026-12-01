"use client";

import { useEffect, useState, type ComponentType } from "react";
import { SiDiscord, SiFacebook, SiInstagram, SiThreads, SiTiktok, SiYoutube } from "react-icons/si";
import { COMMUNITY_CHANNEL_URL } from "@/types/site-config";

/**
 * Social Media Banner (https://framer.com/m/Social-Media-Banner-Y82vUE.js@fIgtNeECCyGagW8yVK6b)
 * reimplemented without the Framer runtime.
 *
 * Cross-lined community landings: every destination the RADAR community lives
 * on is stacked in the same cell and cross-fades through one at a time, rather
 * than scrolling a single strip of labels. Only the active landing is
 * focusable and clickable, so keyboard and pointer users never land on an
 * invisible copy.
 */
const DISCORD_INVITE_URL = "https://discord.gg/remradar";

type Landing = {
  label: string;
  handle: string;
  href: string;
  Icon: ComponentType<{ size?: number | string; className?: string; "aria-hidden"?: boolean }>;
};

const LANDINGS: Landing[] = [
  { label: "Instagram channel", handle: "@remradar", href: COMMUNITY_CHANNEL_URL, Icon: SiInstagram },
  { label: "Facebook page", handle: "/radarcharts", href: "https://www.facebook.com/radarcharts/", Icon: SiFacebook },
  { label: "Discord server", handle: "remradar", href: DISCORD_INVITE_URL, Icon: SiDiscord },
  { label: "Threads", handle: "@remradar", href: "https://www.threads.com/@remradar", Icon: SiThreads },
  { label: "YouTube", handle: "@remradar", href: "https://www.youtube.com/@remradar", Icon: SiYoutube },
  { label: "TikTok", handle: "@radarcharts", href: "https://www.tiktok.com/@radarcharts", Icon: SiTiktok },
];

const ROTATE_MS = 3400;
const FADE = "opacity 700ms cubic-bezier(.7,.2,.2,1), transform 700ms cubic-bezier(.7,.2,.2,1)";

export function SocialMediaBanner({ className }: { className?: string }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    // Cross-fading is decoration: under reduced motion the first landing simply
    // stays put, so nothing moves and nothing is hidden.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      setActive((index) => (index + 1) % LANDINGS.length);
    }, ROTATE_MS);
    return () => window.clearInterval(id);
  }, []);

  return (
    <section
      aria-label="RADAR community"
      data-testid="community-banner"
      className={`relative grid w-full place-items-center ${className ?? ""}`}
      style={{ minHeight: "clamp(7rem, 18vw, 12rem)" }}
    >
      {LANDINGS.map(({ label, handle, href, Icon }, index) => {
        const isActive = index === active;
        return (
          <a
            key={label}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={isActive ? undefined : -1}
            aria-hidden={isActive ? undefined : true}
            aria-label={`Join the RADAR community on ${label}`}
            data-community-landing={label}
            data-active={isActive || undefined}
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-paper no-underline"
            style={{
              opacity: isActive ? 1 : 0,
              transform: isActive ? "translateY(0) scale(1)" : "translateY(10px) scale(0.98)",
              transition: FADE,
              pointerEvents: isActive ? "auto" : "none",
              gridArea: "1 / 1",
            }}
          >
            <Icon aria-hidden size={44} className="shrink-0 opacity-75" />
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.34em] text-paper/60">
              {label}
            </span>
            <span className="display text-[clamp(1.5rem,4.2vw,2.75rem)] leading-none">{handle}</span>
          </a>
        );
      })}
    </section>
  );
}
