/**
 * RADARSite — TV spatial navigation engine (v2).
 *
 * Replaces the v1 `TVNavigation.tsx` heuristic, which had four defects that made
 * a remote unusable on the real site:
 *
 *   1. It scored candidates by `primary + secondary * 2` over the WHOLE document,
 *      so "right" on the last card of a row jumped diagonally into the next
 *      section instead of stopping at the row edge.
 *   2. It had no notion of a row/rail, so a horizontal pass through the charts
 *      grid drifted vertically.
 *   3. It never restored focus, so Back from a chart page dumped the user at the
 *      top of the document.
 *   4. It called `element.click()` on Enter for every match, which double-fired
 *      on links (click + navigation) and could not activate the paper cards,
 *      whose activation is a pointer event.
 *
 * Design (leanback semantics):
 *   - Focus is spatial, not DOM order.
 *   - A `[data-tv-rail]` is a horizontal band: left/right stay inside it.
 *   - A `[data-tv-container]` groups focus; it does not trap it. Only
 *     `[data-tv-trap]` (a modal) traps.
 *   - Vertical moves pick the nearest band, then the column remembered for that
 *     band, so a pass down a grid returns to the same column.
 *   - Every move scrolls only the nearest scrollable ancestor.
 *   - Focus is restored per history entry, so Back returns to the card you left.
 */

export type Direction = "up" | "down" | "left" | "right";

export interface TvNavOptions {
  focusableAttr?: string;
  containerAttr?: string;
  railAttr?: string;
  trapAttr?: string;
  repeatThrottleMs?: number;
  onFocusChange?: (el: HTMLElement, dir: Direction | "init" | "restore") => void;
  onEdge?: (dir: Direction) => void;
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
  cx: number;
  cy: number;
  width: number;
  height: number;
}

const KEY_MAP: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  Up: "up",
  Down: "down",
  Left: "left",
  Right: "right",
};

/** OEM remotes that emit raw Android key codes instead of named keys. */
const KEYCODE_MAP: Record<number, Direction> = {
  19: "up",
  20: "down",
  21: "left",
  22: "right",
};

const FOCUS_MEMORY_KEY = "radar-tv-focus";

export class TvNav {
  private opts: Required<Omit<TvNavOptions, "onFocusChange" | "onEdge">> &
    Pick<TvNavOptions, "onFocusChange" | "onEdge">;
  private current: HTMLElement | null = null;
  private lastMoveAt = 0;
  private heldKey: string | null = null;
  private rowMemory = new Map<string, HTMLElement>();
  private bound = false;
  private readonly onKeyDown: (e: KeyboardEvent) => void;
  private readonly onFocusIn: (e: FocusEvent) => void;

  constructor(opts: TvNavOptions = {}) {
    this.opts = {
      focusableAttr: opts.focusableAttr ?? "data-tv-focusable",
      containerAttr: opts.containerAttr ?? "data-tv-container",
      railAttr: opts.railAttr ?? "data-tv-rail",
      trapAttr: opts.trapAttr ?? "data-tv-trap",
      repeatThrottleMs: opts.repeatThrottleMs ?? 90,
      onFocusChange: opts.onFocusChange,
      onEdge: opts.onEdge,
    };

    this.onKeyDown = (e: KeyboardEvent) => this.handleKey(e);
    this.onFocusIn = (e: FocusEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && t.hasAttribute(this.opts.focusableAttr)) this.current = t;
    };
  }

  start(root: ParentNode = document): void {
    if (this.bound) return;
    this.bound = true;
    document.addEventListener("keydown", this.onKeyDown, true);
    document.addEventListener("focusin", this.onFocusIn, true);

    if (this.restoreFocus()) return;

    // Nothing remembered yet, or the remembered element has not mounted. Try
    // again for a short window (the charts grid resolves live covers after the
    // first commit), then fall back to the first focusable.
    this.retryRestore(0, root);
  }

  private retryRestore(attempt: number, root: ParentNode): void {
    if (attempt >= 12) {
      const first = this.focusables(root)[0];
      if (first) this.focus(first, "init");
      return;
    }
    window.setTimeout(() => {
      if (this.restoreFocus()) return;
      this.retryRestore(attempt + 1, root);
    }, 150);
  }

  stop(): void {
    if (!this.bound) return;
    this.bound = false;
    document.removeEventListener("keydown", this.onKeyDown, true);
    document.removeEventListener("focusin", this.onFocusIn, true);
  }

  focusables(root: ParentNode = document): HTMLElement[] {
    const nodes = Array.from(root.querySelectorAll<HTMLElement>(`[${this.opts.focusableAttr}]`));
    return nodes.filter((el) => this.isVisible(el) && !this.isDisabled(el));
  }

  get focused(): HTMLElement | null {
    return this.current;
  }

  focus(el: HTMLElement, dir: Direction | "init" | "restore" = "init"): void {
    if (!el) return;
    this.current = el;
    el.focus({ preventScroll: true });
    el.setAttribute("data-tv-focused", "true");
    this.scrollIntoView(el);
    this.opts.onFocusChange?.(el, dir);
  }

  move(dir: Direction): boolean {
    const from = this.current ?? this.focusables()[0];
    if (!from) return false;

    const candidates = this.candidatesFor(from, dir);
    if (candidates.length === 0) {
      this.opts.onEdge?.(dir);
      return false;
    }

    const next = this.pickBest(from, candidates, dir);
    if (!next || next === from) {
      this.opts.onEdge?.(dir);
      return false;
    }

    if (dir === "up" || dir === "down") {
      this.rowMemory.set(this.bandKey(from), from);
    }

    from.removeAttribute("data-tv-focused");
    this.focus(next, dir);
    this.rememberFocus(next);
    return true;
  }

  /** Activate the focused element the way a remote's OK button should. */
  activate(): boolean {
    const el = this.current;
    if (!el) return false;

    // A link: follow it once. Calling .click() on an <a> is correct and does not
    // double-fire, but we must not also dispatch a synthetic pointer event.
    if (el instanceof HTMLAnchorElement && el.href) {
      el.click();
      return true;
    }

    // The paper cards listen for pointer events, not click, because their
    // activation is a WebGL sheet. Dispatch the pointer pair they expect.
    if (el.hasAttribute("data-tv-pointer-activate")) {
      const rect = el.getBoundingClientRect();
      const init: PointerEventInit = {
        bubbles: true,
        cancelable: true,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
        pointerType: "mouse",
      };
      el.dispatchEvent(new PointerEvent("pointerdown", init));
      el.dispatchEvent(new PointerEvent("pointerup", init));
      el.dispatchEvent(new MouseEvent("click", init));
      return true;
    }

    el.click();
    return true;
  }

  // ---------------------------------------------------------------- internals

  private handleKey(e: KeyboardEvent): void {
    const dir = KEY_MAP[e.key] ?? KEYCODE_MAP[e.keyCode];
    if (!dir) return;

    e.preventDefault();
    e.stopPropagation();

    const now = Date.now();
    const isRepeat = this.heldKey === e.key && e.repeat;
    if (isRepeat && now - this.lastMoveAt < this.opts.repeatThrottleMs) return;
    this.heldKey = e.key;
    this.lastMoveAt = now;

    this.move(dir);
  }

  private candidatesFor(from: HTMLElement, dir: Direction): HTMLElement[] {
    const fromBox = this.box(from);
    const all = this.focusables().filter((el) => el !== from);
    const vertical = dir === "up" || dir === "down";

    const inDirection = all.filter((el) => {
      const r = this.box(el);
      switch (dir) {
        case "left":
          return r.right <= fromBox.left + 1;
        case "right":
          return r.left >= fromBox.right - 1;
        case "up":
          return r.bottom <= fromBox.top + 1;
        case "down":
          return r.top >= fromBox.bottom - 1;
      }
    });

    // A modal traps in every direction.
    const trap = from.closest<HTMLElement>(`[${this.opts.trapAttr}]`);
    if (trap) return inDirection.filter((el) => trap.contains(el));

    // A horizontal rail owns left/right.
    const rail = from.closest<HTMLElement>(`[${this.opts.railAttr}]`);
    if (rail && !vertical) {
      const inRail = inDirection.filter((el) => rail.contains(el));
      if (inRail.length) return inRail;
    }

    const container = from.closest<HTMLElement>(`[${this.opts.containerAttr}]`);
    if (container) {
      const inContainer = inDirection.filter((el) => container.contains(el));
      if (inContainer.length) return inContainer;
    }

    if (vertical) return inDirection;

    // Horizontal escape is band-limited: same visual row only.
    return inDirection.filter((el) => {
      const r = this.box(el);
      return this.overlap(fromBox.top, fromBox.bottom, r.top, r.bottom) > 0;
    });
  }

  private pickBest(from: HTMLElement, candidates: HTMLElement[], dir: Direction): HTMLElement | null {
    const f = this.box(from);
    const vertical = dir === "up" || dir === "down";

    if (vertical) {
      const bands = new Map<string, HTMLElement[]>();
      for (const el of candidates) {
        const key = this.bandKey(el);
        const list = bands.get(key);
        if (list) list.push(el);
        else bands.set(key, [el]);
      }

      let bestBand: string | null = null;
      let bestGap = Infinity;
      for (const [key, list] of bands) {
        let gap = Infinity;
        for (const el of list) {
          const r = this.box(el);
          const g = dir === "down" ? r.top - f.bottom : f.top - r.bottom;
          if (g < gap) gap = g;
        }
        if (gap < bestGap) {
          bestGap = gap;
          bestBand = key;
        }
      }
      if (bestBand === null) return null;

      const band = bands.get(bestBand) as HTMLElement[];
      const remembered = this.rowMemory.get(bestBand);
      const hasMemory = !!remembered && this.isVisible(remembered) && band.includes(remembered);

      if (!hasMemory) return band[0];

      const refCx = this.box(remembered as HTMLElement).cx;
      let best: HTMLElement | null = null;
      let bestScore = Infinity;
      for (const el of band) {
        const r = this.box(el);
        const score = Math.abs(r.cx - refCx) * 4 + Math.abs(r.cy - f.cy);
        if (score < bestScore) {
          bestScore = score;
          best = el;
        }
      }
      return best;
    }

    let best: HTMLElement | null = null;
    let bestScore = Infinity;
    for (const el of candidates) {
      const r = this.box(el);
      const primary = Math.abs(r.cx - f.cx);
      const secondary = Math.abs(r.cy - f.cy);
      const overlap = this.overlap(f.top, f.bottom, r.top, r.bottom);
      const score = primary + secondary * 3 + (overlap > 0 ? 0 : 40);
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }
    return best;
  }

  private bandKey(el: HTMLElement): string {
    const c = el.closest<HTMLElement>(`[${this.opts.containerAttr}]`);
    if (c) return "c:" + (c.id || c.getAttribute(this.opts.containerAttr) || "");
    return "e:" + (el.id || el.textContent || "");
  }

  private overlap(a1: number, a2: number, b1: number, b2: number): number {
    return Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));
  }

  private box(el: HTMLElement): Box {
    const r = el.getBoundingClientRect();
    return {
      left: r.left,
      top: r.top,
      right: r.right,
      bottom: r.bottom,
      cx: r.left + r.width / 2,
      cy: r.top + r.height / 2,
      width: r.width,
      height: r.height,
    };
  }

  private isVisible(el: HTMLElement): boolean {
    if (el.hidden) return false;
    if (el.closest("[inert], [aria-hidden='true']")) return false;
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  private isDisabled(el: HTMLElement): boolean {
    return el.getAttribute("aria-disabled") === "true" || el.hasAttribute("disabled");
  }

  private scrollIntoView(el: HTMLElement): void {
    el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" as ScrollBehavior });
  }

  // ------------------------------------------------------- focus restoration

  /**
   * Remember the focused element for the current history entry. The key is the
   * pathname, so Back to /charts restores the card you left, not the top of the
   * page. Stored in sessionStorage: it must survive a full navigation but not a
   * new session.
   */
  private rememberFocus(el: HTMLElement): void {
    try {
      const key = el.getAttribute(this.opts.focusableAttr) || el.id;
      if (!key) return;
      const store = JSON.parse(sessionStorage.getItem(FOCUS_MEMORY_KEY) || "{}") as Record<string, string>;
      store[location.pathname] = key;
      sessionStorage.setItem(FOCUS_MEMORY_KEY, JSON.stringify(store));
    } catch {
      // Private mode / quota: focus restoration is a nicety, never a failure.
    }
  }

  private restoreFocus(): boolean {
    try {
      const store = JSON.parse(sessionStorage.getItem(FOCUS_MEMORY_KEY) || "{}") as Record<string, string>;
      const key = store[location.pathname];
      if (!key) return false;
      const el = document.querySelector<HTMLElement>(
        `[${this.opts.focusableAttr}="${CSS.escape(key)}"]`,
      );
      if (!el || !this.isVisible(el)) return false;
      this.focus(el, "restore");
      return true;
    } catch {
      return false;
    }
  }
}

export function createTvNav(opts?: TvNavOptions): TvNav {
  return new TvNav(opts);
}
