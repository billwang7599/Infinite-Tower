/** The walkers the water rings round: the nearest few to the eye, each with how hard it's wading. */
export const MAX_WADERS = 8;
/** A wake comes up over about this long of walking and dies down as slowly once stopped. */
const WAKE_RATE = 6;
/** Faster than this (tiles a second) is full wake. */
const FULL_WAKE_SPEED = 2;

export interface Wader { id: number; x: number; z: number }

interface Track { x: number; z: number; wake: number; seen: number }

export class Waders {
  /** Per slot: x, z, wake (0 standing, 1 walking), strength (0 for an empty slot). */
  readonly data = new Float32Array(MAX_WADERS * 4);
  count = 0;
  private readonly tracks = new Map<number, Track>();
  private readonly order: number[] = [];
  private readonly dist: number[] = [];
  private frame = 0;

  update(walkers: readonly Wader[], eye: { x: number; z: number }, dt: number): void {
    this.frame++;
    const { order, dist, tracks, data } = this;
    order.length = 0;
    dist.length = walkers.length;
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i]!;
      dist[i] = (w.x - eye.x) ** 2 + (w.z - eye.z) ** 2;
      order.push(i);
    }
    order.sort((a, b) => dist[a]! - dist[b]!);
    const k = 1 - Math.exp(-WAKE_RATE * dt);
    for (const w of walkers) {
      const t = tracks.get(w.id);
      if (!t) {
        tracks.set(w.id, { x: w.x, z: w.z, wake: 0, seen: this.frame });
        continue;
      }
      const speed = dt > 0 ? Math.hypot(w.x - t.x, w.z - t.z) / dt : 0;
      t.wake += (Math.min(1, speed / FULL_WAKE_SPEED) - t.wake) * k;
      if (t.wake < 1e-3) t.wake = 0;
      t.x = w.x;
      t.z = w.z;
      t.seen = this.frame;
    }
    for (const [id, t] of tracks) if (t.seen !== this.frame) tracks.delete(id);
    this.count = Math.min(MAX_WADERS, order.length);
    data.fill(0);
    for (let s = 0; s < this.count; s++) {
      const w = walkers[order[s]!]!, t = tracks.get(w.id)!;
      data[s * 4] = w.x;
      data[s * 4 + 1] = w.z;
      data[s * 4 + 2] = t.wake;
      data[s * 4 + 3] = 1;
    }
  }
}

/** The one the overworld fills each frame and the water reads. */
export const WADERS = new Waders();
