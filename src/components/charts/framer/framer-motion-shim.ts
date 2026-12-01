/**
 * Minimal stand-in for the one `framer-motion` export the vendored
 * CrumpledPaperReveal module uses: `animate(from, to, options)`.
 *
 * The module drives its unfold/crumple progress with a numeric tween and only
 * needs: a tween from `from` to `to`, `delay`, `onUpdate(value)` per frame,
 * `onComplete()` at the end, and a returned handle with `.stop()`.
 */

export type Easing = [number, number, number, number] | ((t: number) => number);

export type AnimateOptions = {
  type?: "tween" | "spring" | "inertia";
  duration?: number;
  delay?: number;
  ease?: Easing | string;
  onUpdate?: (value: number) => void;
  onComplete?: () => void;
  onStart?: () => void;
};

export type AnimationHandle = {
  stop: () => void;
  isStopped: () => boolean;
};

const DEFAULT_DURATION = 0.3;

function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const sampleDX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;

  return (x: number): number => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i += 1) {
      const dx = sampleX(t) - x;
      if (Math.abs(dx) < 1e-6) return sampleY(t);
      const d = sampleDX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= dx / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 20; i += 1) {
      const v = sampleX(t);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return sampleY(t);
  };
}

function resolveEase(ease: Easing | string | undefined): (t: number) => number {
  if (typeof ease === "function") return ease;
  if (Array.isArray(ease) && ease.length === 4) {
    return cubicBezier(ease[0], ease[1], ease[2], ease[3]);
  }
  switch (ease) {
    case "linear":
      return (t) => t;
    case "easeIn":
      return cubicBezier(0.42, 0, 1, 1);
    case "easeOut":
      return cubicBezier(0, 0, 0.58, 1);
    case "easeInOut":
      return cubicBezier(0.42, 0, 0.58, 1);
    case "circIn":
      return (t) => 1 - Math.sqrt(1 - t * t);
    case "circOut":
      return (t) => Math.sqrt(1 - (t - 1) * (t - 1));
    case "backOut":
      return (t) => {
        const c = 1.70158;
        const u = t - 1;
        return 1 + (c + 1) * u * u * u + c * u * u;
      };
    default:
      return cubicBezier(0.25, 0.1, 0.25, 1);
  }
}

export function animate(
  from: number,
  to: number,
  options: AnimateOptions = {},
): AnimationHandle {
  const { duration = DEFAULT_DURATION, delay = 0, ease, onUpdate, onComplete, onStart } = options;

  let stopped = false;
  let frame = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const handle: AnimationHandle = {
    stop() {
      if (stopped) return;
      stopped = true;
      if (frame) cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
    },
    isStopped: () => stopped,
  };

  if (typeof window === "undefined" || typeof requestAnimationFrame === "undefined") {
    onUpdate?.(to);
    onComplete?.();
    return handle;
  }

  const easing = resolveEase(ease);
  const totalMs = Math.max(0, duration * 1000);

  const run = () => {
    if (stopped) return;
    onStart?.();

    if (totalMs === 0) {
      onUpdate?.(to);
      if (!stopped) onComplete?.();
      return;
    }

    const start = performance.now();
    const tick = (now: number) => {
      if (stopped) return;
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / totalMs);
      const eased = easing(progress);
      onUpdate?.(from + (to - from) * eased);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else if (!stopped) {
        onComplete?.();
      }
    };
    frame = requestAnimationFrame(tick);
  };

  if (delay > 0) {
    timer = setTimeout(run, delay * 1000);
  } else {
    run();
  }

  return handle;
}

const framerMotionShim = { animate };

export default framerMotionShim;
