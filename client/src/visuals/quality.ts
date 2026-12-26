/**
 * The graphics quality tier every visual effect scales by: low (today's game, no dearer), medium, high, ultra.
 *
 * Read it with `quality.tier()` (or `quality.pick({ low, medium, high, ultra })` for a constants table) and hear of a
 * change with `quality.onChange(fn)`. The Graphics setting chooses a tier or auto; auto starts from the machine and
 * steps down a tier when frames stay long, and never back up, so it can't flap. `?quality=<tier>` overrides both, for
 * dev and pictures.
 */
import { QUALITY_TIERS, type QualityChoice, type QualityTier } from "@infinite-tower/shared";

export { QUALITY_TIERS, type QualityTier };

/** Index into QUALITY_TIERS: higher is dearer. */
export const tierRank = (tier: QualityTier): number => QUALITY_TIERS.indexOf(tier);

export function stepDown(tier: QualityTier): QualityTier {
  return QUALITY_TIERS[Math.max(0, tierRank(tier) - 1)]!;
}

/** One entry per tier, so hooking an effect up is one line. */
export type ByTier<T> = Readonly<Record<QualityTier, T>>;

export function byTier<T>(table: ByTier<T>, tier: QualityTier): T {
  return table[tier];
}

export function parseQualityParam(search: string): QualityTier | null {
  const value = new URLSearchParams(search).get("quality");
  return QUALITY_TIERS.find((tier) => tier === value) ?? null;
}

/** Auto's first guess. Never ultra: that one is chosen on purpose. */
export function startTier(machine: { cores: number | undefined; mobile: boolean }): QualityTier {
  const cores = machine.cores ?? 8;
  if (cores <= 2) return "low";
  if (machine.mobile || cores <= 4) return "medium";
  return "high";
}

/** How auto judges frames (seconds, and frame ms). */
export const AUTO_STEP = {
  /** After a start or a step, frames aren't judged for this long (shaders compiling, the scene settling). */
  warmupTime: 2,
  /** Frames are averaged over windows this long. */
  windowTime: 3,
  /** A window averaging longer frames than this steps down: about 45 fps. */
  slowFrameMs: 22,
  /** Longer frames are hitches (a load, a hidden tab, a GC), not the tier's cost: left out. */
  hitchMs: 250,
} as const;

/** The stepping-down half of auto, fed one frame's length at a time. */
export class AutoQuality {
  private settleMs = AUTO_STEP.warmupTime * 1000;
  private windowMs = 0;
  private frames = 0;

  constructor(public tier: QualityTier) {}

  /** True when this frame stepped the tier down. */
  frame(ms: number): boolean {
    if (!(ms > 0) || ms > AUTO_STEP.hitchMs) return false;
    if (this.settleMs > 0) {
      this.settleMs -= ms;
      return false;
    }
    this.windowMs += ms;
    this.frames++;
    if (this.windowMs < AUTO_STEP.windowTime * 1000) return false;
    const slow = this.windowMs / this.frames > AUTO_STEP.slowFrameMs;
    this.windowMs = this.frames = 0;
    if (!slow || this.tier === "low") return false;
    this.tier = stepDown(this.tier);
    this.settleMs = AUTO_STEP.warmupTime * 1000;
    return true;
  }
}

/** The tier in force: the dev override, else the chosen tier, else auto's. */
export class Quality {
  private choice: QualityChoice = "auto";
  private readonly auto: AutoQuality;
  private readonly override: QualityTier | null;
  private readonly listeners = new Set<(tier: QualityTier) => void>();
  private current: QualityTier;

  constructor(opts: { start: QualityTier; override?: QualityTier | null }) {
    this.auto = new AutoQuality(opts.start);
    this.override = opts.override ?? null;
    this.current = this.resolve();
  }

  tier(): QualityTier {
    return this.current;
  }

  pick<T>(table: ByTier<T>): T {
    return table[this.current];
  }

  /** From the Graphics setting. */
  choose(choice: QualityChoice): void {
    this.choice = choice;
    this.update();
  }

  /** Every rendered frame's length in ms; only auto listens. Leave out loading and fades with `busy`. */
  frame(ms: number, busy = false): void {
    if (busy || this.override || this.choice !== "auto") return;
    if (this.auto.frame(ms)) this.update();
  }

  /** Returns the unsubscribe. */
  onChange(listener: (tier: QualityTier) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private resolve(): QualityTier {
    return this.override ?? (this.choice === "auto" ? this.auto.tier : this.choice);
  }

  private update(): void {
    const next = this.resolve();
    if (next === this.current) return;
    this.current = next;
    for (const listener of this.listeners) listener(next);
  }
}

function machine(): { cores: number | undefined; mobile: boolean } {
  if (typeof navigator === "undefined") return { cores: undefined, mobile: false };
  return {
    cores: navigator.hardwareConcurrency || undefined,
    mobile: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent),
  };
}

/** The one the game uses. */
export const quality = new Quality({
  start: startTier(machine()),
  // Dev servers only: `?quality=` pins the tier for pictures; a player's own setting always wins in production.
  override: typeof location === "undefined" || !import.meta.env?.DEV ? null : parseQualityParam(location.search),
});
