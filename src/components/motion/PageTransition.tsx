"use client";

import Image from "next/image";
import styles from "./PageTransition.module.css";

/**
 * Framer LogoPreloader adaptation
 * (https://framer.com/m/LogoPreloader-LQx6.js@GZIcrs0EE9lUY3jQTNPV).
 *
 * The Framer component centres a logo on a solid background, holds it, then
 * lifts it out while the background fades. We keep that structure and add the
 * requested quick, smooth spin: the mark settles in with a short rotation,
 * holds, then spins out and fades as the page is revealed.
 *
 * The animation is pure CSS (PageTransition.module.css) rather than a JS
 * timeline, so the curtain always clears — even if hydration is slow or fails,
 * the page can never be trapped behind the overlay. The `data-preloader-top` /
 * `data-preloader-bottom` hooks are retained because the visual-regression
 * suite waits on them to know the curtain has cleared.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div aria-hidden="true" className={styles.overlay} data-preloader-overlay>
        <div data-preloader-top className={styles.curtainTop} />
        <div data-preloader-bottom className={styles.curtainBottom} />
        <Image
          src="/assets/tickers/brands/logos/remRADAR.PNG"
          alt=""
          width={1408}
          height={480}
          priority
          draggable={false}
          className={styles.logo}
        />
      </div>
      {children}
    </>
  );
}
