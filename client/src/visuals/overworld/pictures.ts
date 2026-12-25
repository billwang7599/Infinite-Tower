/**
 * Someone's pictures, one for each view: the first shown is painted as it's asked for, the rest one by one after, so
 * nobody coming into sight makes a frame wait for views they aren't seen from.
 */
import { SPRITE_VIEWS, type SpriteView } from "../../gfx/views.js";

/** About a frame between two pictures painted ahead. */
export const PAINT_AHEAD_GAP_MS = 16;

const ahead: (() => void)[] = [];
let next: ReturnType<typeof setTimeout> | undefined;

function paintNext(): void {
  next = undefined;
  ahead.shift()?.();
  if (ahead.length > 0) next = setTimeout(paintNext, PAINT_AHEAD_GAP_MS);
}

/** How each view is painted, the turned ones turned to the right. */
export type Paints<T> = Partial<Record<SpriteView, () => T>>;

export class Pictures<T> {
  private readonly painted = new Map<() => T, T>();
  private readonly awaited = new Set<() => T>();
  private asked = false;
  private gone = false;

  /** A view without its own shows the side; one with a picture in `left` isn't mirrored to turn left. */
  constructor(private readonly paints: { side: () => T } & Paints<T>, private readonly left: Paints<T> = {}) {}

  /**
   * For a view and the side it's turned to (0 neither), the picture and how it's drawn: 1 as it is, -1 mirrored, 0 for a
   * side view in the place of the front or back, which may stay as it was.
   */
  of(view: SpriteView, side: 1 | -1 | 0): { picture: T; mirror: 1 | -1 | 0 } {
    if (!this.asked) this.askForRest();
    const left = side === -1 && this.left[view];
    if (left) return { picture: this.made(left), mirror: 1 };
    const own = this.paints[view];
    return { picture: this.made(own ?? this.paints.side), mirror: side === 0 && own ? 1 : side };
  }

  /**
   * As `of`, for pictures there's another to show instead of: never painted in the frame that asks, but first in turn
   * after it. Null until then, and only the views asked for are ever painted; `ask` false only looks.
   */
  ready(view: SpriteView, side: 1 | -1 | 0, ask = true): { picture: T; mirror: 1 | -1 | 0 } | null {
    const left = side === -1 && this.left[view], paint = left || (this.paints[view] ?? this.paints.side);
    const picture = this.painted.get(paint);
    if (picture !== undefined) return { picture, mirror: left ? 1 : side === 0 && this.paints[view] ? 1 : side };
    if (ask && !this.awaited.has(paint)) {
      this.awaited.add(paint);
      ahead.unshift(() => { if (!this.gone) this.made(paint); });
      next ??= setTimeout(paintNext, PAINT_AHEAD_GAP_MS);
    }
    return null;
  }

  /** Whether turned to this side they're shown the other's picture, mirrored. */
  mirrors(view: SpriteView, side: 1 | -1 | 0): boolean {
    return side === -1 && !this.left[view];
  }

  /** What was painted is dropped, and the rest never is. */
  dispose(drop: (picture: T) => void): void {
    this.gone = true;
    for (const picture of this.painted.values()) drop(picture);
    this.painted.clear();
  }

  private made(paint: () => T): T {
    let picture = this.painted.get(paint);
    if (picture === undefined) this.painted.set(paint, picture = paint());
    return picture;
  }

  private askForRest(): void {
    this.asked = true;
    for (const paints of [this.paints, this.left]) {
      for (const view of SPRITE_VIEWS) {
        const paint = paints[view];
        if (paint) ahead.push(() => { if (!this.gone) this.made(paint); });
      }
    }
    next ??= setTimeout(paintNext, PAINT_AHEAD_GAP_MS);
  }
}
