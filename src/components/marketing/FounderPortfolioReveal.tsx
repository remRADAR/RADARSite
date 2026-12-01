"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./FounderPortfolioReveal.module.css";

// Both assets are referenced from the founder's own delivery URLs rather than
// vendored into the repo: the infographic is a 1080x1920 sheet and the
// portfolio is a 344KB standalone HTML document, so bundling them would add
// half a megabyte of binaries to every build for two files that change
// independently of the site. Swap these for local paths if they ever need to
// be served from our own origin.
const PORTFOLIO_URL =
  "https://imserver.teamily.ai/im_api/object/5250041296965348/msg_file_1a231e2787984dff3c49b56c9de1919e_1/CZA%20OF%20REM%20-%20PORTFOLIO.html";
const INFOGRAPHIC =
  "https://teamily-storage.becdn.net/im/images/5250041296965348/a35e2903-1f24-4c60-8492-5dabe1cd9d6a.msg_picture_1a231e2787984dff3c49b56c9de1919e_0.jpg";

type FounderPortfolioRevealProps = {
  /** Rendered inside the trigger; the pass itself is the button face. */
  children: React.ReactNode;
  label?: string;
};

/**
 * Wraps the founder pass so activating it reveals the portfolio infographic.
 *
 * The reveal is a zoom-open / zoom-close: the panel scales up from the pass
 * and back down into it, so the motion reads as the card opening rather than
 * a generic modal fading in. Escape, the backdrop and the close button all
 * dismiss it; focus is trapped while open and returned to the pass on close.
 */
export function FounderPortfolioReveal({
  children,
  label = "Open the CZA OF REM portfolio",
}: FounderPortfolioRevealProps) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const close = useCallback(() => {
    setClosing(true);
    // Match the CSS close duration so the zoom-out is seen before unmount.
    window.setTimeout(() => {
      setOpen(false);
      setClosing(false);
      triggerRef.current?.focus();
    }, 260);
  }, []);

  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab") return;

      // Keep focus inside the panel while it is open.
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = panel.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, close]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={styles.trigger}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label}
      >
        {children}
      </button>

      {open ? (
        <div
          className={`${styles.backdrop} ${closing ? styles.backdropClosing : ""}`}
          onClick={close}
          role="presentation"
        >
          <div
            ref={panelRef}
            className={`${styles.panel} ${closing ? styles.panelClosing : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label="CZA OF REM — founder portfolio"
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.bar}>
              <p className={styles.barLabel}>CZA OF REM <span aria-hidden="true">/</span> Portfolio</p>
              <div className={styles.barActions}>
                <a
                  className={styles.visit}
                  href={PORTFOLIO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Visit portfolio <span aria-hidden="true">↗</span>
                </a>
                <button
                  ref={closeRef}
                  type="button"
                  className={styles.close}
                  onClick={close}
                  aria-label="Close portfolio"
                >
                  <span className={styles.closeIcon} aria-hidden="true">
                    <span className={styles.closeLine} />
                    <span className={`${styles.closeLine} ${styles.closeLineAlt}`} />
                  </span>
                </button>
              </div>
            </div>

            <div className={styles.scroll}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className={styles.infographic}
                src={INFOGRAPHIC}
                alt="CZA OF REM portfolio infographic: founder profile, REM's artist-support model, and the RADARCharts ecosystem."
                width={1080}
                height={1920}
                decoding="async"
              />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
