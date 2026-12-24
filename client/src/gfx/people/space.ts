/**
 * The space a sprite's body is posed in, measured in the sprite's own pixels: +x the person's left, +y up from the
 * ground between their feet, +z the way they face. A frame is a joint: where it is and which way it's turned.
 */
export type V3 = readonly [x: number, y: number, z: number];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const times = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V3): V3 => times(a, 1 / (length(a) || 1));
export const mix = (a: V3, b: V3, t: number): V3 =>
  [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export interface Frame { at: V3; x: V3; y: V3; z: V3 }

export const WORLD: Frame = { at: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

export const turned = (f: Frame, v: V3): V3 => add(add(times(f.x, v[0]), times(f.y, v[1])), times(f.z, v[2]));
export const placed = (f: Frame, p: V3): V3 => add(f.at, turned(f, p));

/** A joint under `f`: nodded forward by `pitch`, turned to its left by `yaw`, leaned to its left by `roll` (radians). */
export function joint(f: Frame, at: V3, pitch = 0, yaw = 0, roll = 0): Frame {
  const [cp, sp] = [Math.cos(pitch), Math.sin(pitch)], [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
  const [cr, sr] = [Math.cos(roll), Math.sin(roll)];
  const spin = ([x0, y0, z0]: V3): V3 => {
    const x1 = x0 * cr + y0 * sr, y1 = y0 * cr - x0 * sr;
    const y2 = y1 * cp - z0 * sp, z2 = y1 * sp + z0 * cp;
    return [x1 * cy + z2 * sy, y2, z2 * cy - x1 * sy];
  };
  return {
    at: placed(f, at), x: turned(f, spin([1, 0, 0])), y: turned(f, spin([0, 1, 0])), z: turned(f, spin([0, 0, 1])),
  };
}

/** A frame at `at` whose y runs toward `to`, its z kept as near `ahead` as it goes. */
export function aimed(at: V3, to: V3, ahead: V3): Frame {
  const y = unit(sub(to, at)), x = unit(cross(y, ahead));
  return { at, x, y, z: cross(x, y) };
}

/** The middle joint of a two-boned limb from `a` reaching for `b`, bent toward `way`; and where its end gets to. */
export function reach(a: V3, b: V3, upper: number, lower: number, way: V3): { mid: V3; end: V3 } {
  const line = sub(b, a), far = length(line), along = unit(line);
  const d = Math.min(far, (upper + lower) * 0.999);
  const t = (upper * upper - lower * lower + d * d) / (2 * d);
  const out = unit(sub(way, times(along, dot(way, along))));
  return {
    mid: add(add(a, times(along, t)), times(out, Math.sqrt(Math.max(0, upper * upper - t * t)))),
    end: add(a, times(along, d)),
  };
}
