"use client";

import styles from "./DimbBrainOpener.module.css";

/**
 * Frame 1 of the DuMb podcast opener.
 *
 * The NeuralBrain renderer now lives once in the podcast page shell. This
 * opener keeps the original composition and lets that shared field show
 * through, so the first frame reads as the entrance to the same universe rather
 * than as a bounded card.
 */
export function DimbBrainOpener() {
  return (
    <section className={styles.intro} aria-label="DuMb podcast opening" tabIndex={0}>
      <p className={styles.kicker}>(02 / DuMb)</p>

      <div className={styles.composition}>
        <div className={styles.stage}>
          <div aria-hidden="true" className={styles.floorShadow} />
          {/* Reserve the original composition space; the page-level NeuralBrain
              is now the only renderer and shows through this transparent stage. */}
          <div aria-hidden="true" className={styles.brain} />
        </div>

        <p className={styles.statement}>REMEMBER, DON&apos;T STAY DUMB ON THE RADAR</p>

        <p className={styles.captionLine}>
          Deep in my bones, the records that never left us.
        </p>
      </div>

      <p className={styles.scrollCue}>
        <span>Scroll</span>
        <span aria-hidden="true" className={styles.scrollArrow}>
          ↓
        </span>
      </p>
    </section>
  );
}
