/**
 * The modelled head's face, after the player's portrait (gfx/portraits): low, wide eyes under one short heavy lash, their
 * iris cut off by the lid, a warm line below; no brow, as the fringe covers it; a hint of a nose and a small pink mouth.
 * Drawn as shapes seen straight on over the unit head ([-1, 1] across and up), so it's sharp at any size.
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
  const past = pts.findIndex((p) => p[0] >= x), i = past < 0 ? pts.length - 1 : Math.max(1, past), [a, b] = [pts[i - 1]!, pts[i]!];
  return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
};
const inside = (u: number, v: number, x: number, y: number, rx: number, ry: number) => ((u - x) / rx) ** 2 + ((v - y) / ry) ** 2 <= 1;

/** One eye about its middle, x outward: open between the upper lid, with the lash lying on it, and the lower lid. */
interface Eye { top: P[]; low: P[]; iris: { rx: number; ry: number; y: number }; pupil: { rx: number; ry: number } }
const OPEN = { inner: -0.185, outer: 0.2 } as const;
const eye = (up: number, cornerY: number, pupil = { rx: 0.04, ry: 0.06 }): Eye => ({
  top: curve([OPEN.inner, -0.005], [-0.14, 0.092 * up], [0.1, 0.108 * up], [OPEN.outer, cornerY]),
  low: curve([OPEN.inner, -0.005], [-0.1, -0.145], [0.12, -0.16], [OPEN.outer, cornerY]),
  iris: { rx: 0.128, ry: 0.165, y: 0.03 }, pupil,
});
const EYES: Record<Look["eyes"], Eye> = {
  round: eye(1, 0.025), sharp: eye(0.76, 0.04), sleepy: eye(0.5, 0), cat: eye(0.95, 0.055, { rx: 0.018, ry: 0.095 }),
};
const EYE_AT = { x: 0.335, y: -0.2 } as const, MOUTH_Y = -0.635;
/** How deep the lash is at `x` across: thin by the nose, heaviest past the middle, closing to a point just outside. */
const LASH_END = 0.265;
const lashDepth = (x: number): number => x < OPEN.inner - 0.014 || x > LASH_END ? 0
  : (0.022 + 0.056 * Math.min(1, Math.max(0, (x + 0.18) / 0.22)) ** 0.8) * Math.min(1, (LASH_END - x) / 0.075);

const MOUTHS: Record<Look["mouth"], { lines: P[][]; open?: { rx: number; ry: number } }> = {
  smile: { lines: [curve([-0.088, 0.006], [-0.035, -0.02], [0.035, -0.02], [0.088, 0.012])] },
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
  const whiteShade = tone("white", SHADOW), warm = tone("skin", DEEP), inner = tone("mouth", DEEP);
  const lip = tone("mouth", LIGHT), lipEnd = tone("mouth", BASE);
  const iris = [OUTLINE, DEEP, SHADOW, BASE].map((t) => tone("iris", t));
  const e = EYES[look.eyes], mouth = MOUTHS[look.mouth];

  const eyeAt = (x: number, y: number, glint: number): Rgb | null => {
    const { iris: i, pupil } = e, lid = heightAt(e.top, Math.min(x, OPEN.outer)) - Math.max(0, x - OPEN.outer) * 0.35, over = y - lid, lash = lashDepth(x);
    if (x > OPEN.inner && x < OPEN.outer && over < 0 && y > heightAt(e.low, x)) {
      if (inside(x, y, glint, 0.04, 0.034, 0.034)) return tone("white", LIGHT);
      if (!inside(x, y, 0.005, i.y, i.rx, i.ry)) return over > -0.04 ? whiteShade : white;
      if (inside(x, y, 0.005, i.y, pupil.rx, pupil.ry)) return iris[0]!;
      return iris[over > -0.045 ? 0 : y > -0.01 ? 1 : y > -0.085 ? 2 : 3]!;
    }
    // By the outer corner the lash drops a little, and stops.
    if (lash && over >= (x > OPEN.outer - 0.03 ? -0.35 * lash : 0) && over < lash) return line;
    if (lash && over >= lash && over < lash + 0.022 && x > -0.13) return shade;
    const under = toCurve(e.low, x, y);
    return under.d < 0.0115 && under.t > 0.3 && under.t < 0.86 ? warm : null;
  };

  const at = (u: number, v: number): Rgb => {
    const x = Math.abs(u) - EYE_AT.x, y = v - EYE_AT.y;
    if (Math.abs(x) < 0.29 && Math.abs(y) < 0.22) {
      const seen = eyeAt(x, y, u < 0 ? 0.045 : -0.045);
      if (seen) return seen;
    }
    const my = v - MOUTH_Y;
    if (Math.abs(u) < 0.16 && Math.abs(my) < 0.12) {
      for (const l of mouth.lines) {
        const { d, t } = toCurve(l, u, my), end = Math.abs(2 * t - 1);
        if (d < 0.019 - 0.008 * end) return end > 0.72 ? lipEnd : lip;
      }
      if (mouth.open && my < 0 && inside(u, my, 0, 0, mouth.open.rx, mouth.open.ry)) return inner;
      if (inside(u, my, 0.01, -0.058, 0.035, 0.01)) return shade;
    }
    return inside(u, v, 0.012, -0.435, 0.032, 0.013) ? shade : skin;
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
