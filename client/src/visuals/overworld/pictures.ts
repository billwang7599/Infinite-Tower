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

export class Pictures<T> {
  private readonly painted = new Map<SpriteView, T>();
  private asked = false;

  /** How each view is painted; one without its own shows the side. */
  constructor(private readonly paint: { side: () => T } & Partial<Record<SpriteView, () => T>>) {}

  has(view: SpriteView): boolean {
    return this.paint[view] !== undefined;
  }

  of(view: SpriteView): T {
    if (!this.asked) this.askForRest();
    return this.made(this.has(view) ? view : "side");
  }

  private made(view: SpriteView): T {
    let picture = this.painted.get(view);
    if (picture === undefined) this.painted.set(view, picture = this.paint[view]!());
    return picture;
  }

  private askForRest(): void {
    this.asked = true;
    for (const view of SPRITE_VIEWS) if (this.has(view)) ahead.push(() => this.made(view));
    next ??= setTimeout(paintNext, PAINT_AHEAD_GAP_MS);
  }
}
