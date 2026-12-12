import Image from "next/image";
import styles from "./EventArchiveHero.module.css";

const mobileVideo = "/media/stayaktiv/minz-xcape-fest-hero-mobile.mp4";
const desktopVideo = "/media/stayaktiv/minz-xcape-fest-hero-desktop.mp4";
const poster = "/media/stayaktiv/minz-xcape-fest-hero-poster.webp";

export function EventArchiveHero() {
  return (
    <section className={styles.hero} aria-labelledby="stayaktiv-archive-title">
      <div className={styles.media}>
        <video
          className={styles.video}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster={poster}
          aria-hidden="true"
          disablePictureInPicture
          controlsList="nodownload noplaybackrate"
        >
          <source src={mobileVideo} type="video/mp4" media="(max-width: 767px)" />
          <source src={desktopVideo} type="video/mp4" />
        </video>
      </div>
      <div className={styles.scrim} aria-hidden="true" />
      <div className={styles.logoFlow} aria-hidden="true">
        <Image
          src="/stayaktiv/stayaktiv-mark.webp"
          alt=""
          width={418}
          height={445}
          sizes="(min-width: 768px) 13rem, 34vw"
          className={styles.logoBase}
          priority
        />
        <span className={styles.logoCurrentUnder} />
        <span className={styles.logoCurrent} />
      </div>
      <div className={styles.copy}>
        <p className={styles.eyebrow}>(stayAKTiV / Events)</p>
        <h1 id="stayaktiv-archive-title">stay<span>AKTiV</span>.</h1>
        <p>Live rooms, listening sessions, and the next places where culture moves.</p>
      </div>
      <p className={styles.signature}>A live events lane by RADARCharts / Abuja to the world.</p>
    </section>
  );
}
