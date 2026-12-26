/**
 * People's pictures, drawn once for each look: everyone alike shares them. Ones nobody wears any more are kept for a
 * while (someone walking back into view, gear taken off and on), but only so many, or a busy server would fill the memory.
 */
import type { Pictures } from "./pictures.js";

const KEPT_UNUSED = 24;

export class LookCache<T> {
  /** The longest unused first among those with no users. */
  private readonly looks = new Map<string, { pictures: Pictures<T>; users: number }>();

  constructor(private readonly drop: (picture: T) => void, private readonly keepUnused = KEPT_UNUSED) {}

  /** Each `take` is let go with one `release`. */
  take(key: string, make: () => Pictures<T>): Pictures<T> {
    let look = this.looks.get(key);
    if (!look) this.looks.set(key, look = { pictures: make(), users: 0 });
    look.users++;
    return look.pictures;
  }

  release(key: string): void {
    const look = this.looks.get(key);
    if (!look || --look.users > 0) return;
    this.looks.delete(key);
    this.looks.set(key, look);
    const unused = [...this.looks].filter(([, { users }]) => users === 0);
    for (const [old, { pictures }] of unused.slice(0, Math.max(0, unused.length - this.keepUnused))) {
      this.looks.delete(old);
      pictures.dispose(this.drop);
    }
  }
}
