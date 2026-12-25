/**
 * The modelled head's face, after the player's portrait (gfx/portraits): dark swept lashes, a tall iris, a thin brow, a
 * small nose and a slight smile. Drawn as shapes seen straight on over the unit head ([-1, 1] across and up), so it's
 * sharp at any size.
 */
import type { Look } from "@infinite-tower/shared";
import type { Picture } from "../../../gfx/look/art.js";
import { colorsOf } from "../../../gfx/look/look.js";
import { BASE, DEEP, LIGHT, OUTLINE, SHADOW } from "../../../gfx/look/pixels.js";

type P = readonly [number, number];
type Rgb = readonly [number, number, number];
export const FACE_PX = 256;
const SAMPLES = 3;

const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as unknown as Rgb;

/** A cubic from `a` to `d`, as a run of points left to right. */
const curve = (a: P, b: P, c: P, d: P, steps = 14): P[] => Array.from({ length: steps + 1 }, (_, i) => {
  const t = i / steps, u = 1 - t, k = [u ** 3, 3 * t * u * u, 3 * t * t * u, t ** 3];
  return [0, 1].map((axis) => [a, b, c, d].reduce((sum, p, j) => sum + p[axis]! * k[j]!, 0)) as unknown as P;
});

/** How far (u, v) is from a run of points, and the share along it there. */
function toCurve(pts: readonly P[], u: number, v: number): { d: number; t: number } {
  let d = Infinity, t = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]!, dx = pts[i]![0] - ax, dy = pts[i]![1] - ay;
    const s = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy)));
    const e = Math.hypot(u - ax - dx * s, v - ay - dy * s);
    if (e < d) [d, t] = [e, (i - 1 + s) / (pts.length - 1)];
  }
  return { d, t };
}
const heightAt = (pts: readonly P[], x: number): number => {
  const i = Math.max(1, pts.findIndex((p) => p[0] >= x)), [a, b] = [pts[i - 1]!, pts[i]!];
  return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
};
const inside = (u: number, v: number, x: number, y: number, rx: number, ry: number) => ((u - x) / rx) ** 2 + ((v - y) / ry) ** 2 <= 1;

/** One eye about its middle, x outward: open between the lash and the lower lid. */
interface Eye { top: P[]; low: P[]; lashEnd: P[]; fold: P[]; brow: P[]; iris: { rx: number; ry: number; y: number }; pupil: { rx: number; ry: number } }
const eye = (up: number, cornerY: number, pupil = { rx: 0.042, ry: 0.075 }, brow = 0): Eye => ({
  top: curve([-0.17, -0.045], [-0.11, 0.17 * up], [0.08, 0.2 * up], [0.2, cornerY]),
  low: curve([-0.17, -0.045], [-0.08, -0.17], [0.1, -0.175], [0.2, cornerY]),
  lashEnd: curve([0.13, cornerY + 0.07 * up], [0.19, cornerY + 0.03], [0.225, cornerY], [0.27, cornerY + 0.035]),
  fold: curve([-0.12, 0.15 * up + 0.01], [-0.02, 0.215 * up + 0.01], [0.1, 0.205 * up + 0.01], [0.2, 0.12 * up + 0.01]),
  brow: curve([-0.18, 0.3 - brow], [-0.05, 0.345], [0.1, 0.345], [0.25, 0.26 + brow]),
  iris: { rx: 0.112, ry: 0.165, y: -0.02 }, pupil,
});
const EYES: Record<Look["eyes"], Eye> = {
  round: eye(1, 0.03), sharp: eye(0.72, 0.045, undefined, 0.03), sleepy: eye(0.42, 0.0, undefined, -0.02),
  cat: eye(0.95, 0.075, { rx: 0.018, ry: 0.11 }, 0.02),
};
/** The eyes are drawn `size` × the shapes above, so they read from the fight camera. */
const EYE_AT = { x: 0.365, y: -0.18, size: 1.16 } as const, MOUTH_Y = -0.635;

const MOUTHS: Record<Look["mouth"], { lines: P[][]; open?: { rx: number; ry: number } }> = {
  smile: { lines: [curve([-0.09, 0], [-0.03, -0.035], [0.04, -0.035], [0.1, 0.012])] },
  flat: { lines: [curve([-0.085, 0], [-0.03, -0.004], [0.03, -0.004], [0.085, 0])] },
  grin: { lines: [curve([-0.11, 0.01], [-0.04, 0], [0.04, 0], [0.11, 0.01])], open: { rx: 0.095, ry: 0.07 } },
  cat: { lines: [curve([-0.11, 0.015], [-0.08, -0.035], [-0.02, -0.035], [0, 0.005]), curve([0, 0.005], [0.02, -0.035], [0.08, -0.035], [0.11, 0.015])] },
  pout: { lines: [curve([-0.045, -0.005], [-0.02, 0.015], [0.02, 0.015], [0.045, -0.005])] },
};

const drawn = new Map<string, Picture>();

export function portraitFace(look: Look): Picture {
  const key = [look.skin, look.eyes, look.eyeColor, look.mouth, look.hairColor].join();
  let pic = drawn.get(key);
  if (!pic) drawn.set(key, pic = drawPortraitFace(look));
  return pic;
}

function drawPortraitFace(look: Look): Picture {
  const r = colorsOf(look), tone = (ramp: string, t: number): Rgb => hex(r[ramp]![t]!);
  const skin = tone("skin", BASE), shade = tone("skin", SHADOW), line = tone("line", OUTLINE), white = tone("white", BASE);
  const whiteShade = tone("white", SHADOW), brow = tone("line", SHADOW), lip = tone("mouth", SHADOW), inner = tone("mouth", DEEP);
  const iris = [OUTLINE, DEEP, BASE, LIGHT].map((t) => tone("iris", t));
  const e = EYES[look.eyes], mouth = MOUTHS[look.mouth];

  const eyeAt = (x: number, y: number, glint: number): Rgb | null => {
    const { iris: i, pupil } = e, open = x > -0.17 && x < 0.2 && y < heightAt(e.top, x) && y > heightAt(e.low, x);
    if (open && (inside(x, y, glint, 0.045, 0.038, 0.05) || inside(x, y, -glint, -0.095, 0.02, 0.024))) return tone("white", LIGHT);
    const lash = toCurve(e.top, x, y);
    if (lash.d < 0.016 + 0.034 * Math.sin(Math.PI * Math.min(1, 0.04 + lash.t * 0.82))) return line;
    const end = toCurve(e.lashEnd, x, y);
    if (end.d < 0.03 * (1 - end.t * 0.8)) return line;
    if (open) {
      if (!inside(x, y, 0.005, i.y, i.rx, i.ry)) return y > heightAt(e.top, x) - 0.07 ? whiteShade : white;
      if (inside(x, y, 0.005, i.y, pupil.rx, pupil.ry) || !inside(x, y, 0.005, i.y, i.rx - 0.014, i.ry - 0.014)) return iris[0]!;
      return iris[y > -0.03 ? 1 : y > -0.12 ? 2 : 3]!;
    }
    const lid = toCurve(e.low, x, y);
    if (lid.d < 0.008 && lid.t > 0.4) return brow;
    if (toCurve(e.fold, x, y).d < 0.007) return shade;
    const b = toCurve(e.brow, x, y);
    return b.d < 0.014 + 0.015 * Math.sin(Math.PI * (0.2 + b.t * 0.75)) ? brow : null;
  };

  const at = (u: number, v: number): Rgb => {
    const x = (Math.abs(u) - EYE_AT.x) / EYE_AT.size, y = (v - EYE_AT.y) / EYE_AT.size;
    if (Math.abs(x) < 0.32 && y > -0.24 && y < 0.42) {
      const seen = eyeAt(x, y, u < 0 ? 0.05 : -0.05);
      if (seen) return seen;
    }
    const my = v - MOUTH_Y;
    if (Math.abs(u) < 0.16 && Math.abs(my) < 0.12) {
      if (mouth.lines.some((l) => toCurve(l, u, my).d < 0.0125)) return lip;
      if (mouth.open && my < 0 && inside(u, my, 0, 0, mouth.open.rx, mouth.open.ry)) return inner;
    }
    return inside(u, v, 0.016, -0.43, 0.02, 0.011) ? shade : skin;
  };

  const n = FACE_PX, rgba = new Uint8ClampedArray(n * n * 4);
  for (let py = 0; py < n; py++) {
    for (let px = 0; px < n; px++) {
      const sum = [0, 0, 0], v0 = 1 - ((py + 0.5) / n) * 2, u0 = 1 - ((px + 0.5) / n) * 2;
      const plain = v0 > 0.32 || v0 < -0.8 || Math.abs(u0) > 0.74;
      for (let s = 0; s < (plain ? 1 : SAMPLES * SAMPLES); s++) {
        const [i, j] = [s % SAMPLES, Math.floor(s / SAMPLES)];
        const c = plain ? skin : at(1 - ((px + (i + 0.5) / SAMPLES) / n) * 2, 1 - ((py + (j + 0.5) / SAMPLES) / n) * 2);
        for (let k = 0; k < 3; k++) sum[k]! += c[k]!;
      }
      const k = plain ? 1 : SAMPLES * SAMPLES;
      rgba.set([sum[0]! / k, sum[1]! / k, sum[2]! / k, 255], (py * n + px) * 4);
    }
  }
  return { width: n, height: n, rgba };
}
