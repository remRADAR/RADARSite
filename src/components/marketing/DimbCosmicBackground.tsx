"use client";

import NeuralBrain from "./neural-brain/NeuralBrainCore";
import styles from "./DimbCosmicBackground.module.css";

/**
 * One page-level NeuralBrain renderer for the DuMb route.
 *
 * It is intentionally fixed and non-interactive: the canvas remains visually
 * continuous while the podcast content scrolls over it, and the opener does
 * not need a second animation loop of its own.
 */
export function DimbCosmicBackground() {
  return (
    <div className={`${styles.background} podcastUniverseBackground`} aria-hidden="true">
      <NeuralBrain
        brainScale={1.35}
        nodeBrightness={0.9}
        lineBrightness={0.46}
        lineWidth={0.56}
        meshOpacity={0.045}
        edgeGlow={0.68}
        connectionDensity={0.82}
        dissolveAmount={0.48}
        densifyAmount={0.28}
        autoRotation
        autoRotationSpeed={0.018}
        pulseEnabled
        pulseInterval={5.8}
        pulseBrightness={0.72}
        backgroundParticleCount={88}
        backgroundColor="#050505"
        particleColor="#D9DEE8"
      />
    </div>
  );
}
