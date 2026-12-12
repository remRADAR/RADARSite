import { MoonLanding } from "@/components/marketing/MoonLanding";
import type { MoonSignal } from "@/components/marketing/MoonLanding";
import styles from "./RadarMusicSky.module.css";

const SIGNALS: MoonSignal[] = [
  { label: "Charts", href: "/charts", x: 16, y: 27 },
  { label: "Podcast", href: "/radarmusic/podcast", x: 84, y: 27 },
  { label: "Editorials", href: "/radarmusic/artists", x: 12, y: 48 },
  { label: "Curated", href: "/radarmusic/releases", x: 88, y: 48 },
  { label: "remRADAR", href: "/remradar", x: 50, y: 66 },
  { label: "Legacies", href: "/radarmusic/legacies", x: 50, y: 90 },
];

export function RadarMusicSky() {
  return (
    <div className={styles.page}>
      <div className={styles.stage}>
        <div className={styles.skyLayer}>
          <MoonLanding signals={SIGNALS} variant="stage" className={styles.skyScene} />
        </div>
        <div className={styles.header}>
          <p className={styles.kicker}>(01 / RADARMusic)</p>
          <p className={styles.intro}>The charts, editorial playlists, releases, and the podcast.</p>
        </div>
      </div>
    </div>
  );
}
