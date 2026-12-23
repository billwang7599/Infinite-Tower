/**
 * The 3D head's face, drawn as smooth shapes (not the sprite's pixels scaled up): anime eyes of the look's type and
 * colour, its mouth, a nose dot and blush, on skin. Coordinates are the chibi face's 32 grid (head.ts's FACE), drawn
 * `scale`× with 3×3 samples a texel, so every edge is clean at any size.
 */
import type { Look } from "@infinite-tower/shared";
import type { Picture } from "../../../gfx/look/art.js";
import { colorsOf } from "../../../gfx/look/look.js";
import { BASE, DEEP, LIGHT, OUTLINE, SHADOW } from "../../../gfx/look/pixels.js";

type P = readonly [number, number];
interface EyeShape {
  /** The upper lash, inner corner to outer, x outward from the eye's middle; its thickness at the middle. */
  lash: readonly P[]; lashR: number;
  /** The iris: its middle, half-sizes; the lash hides what's above `top`. */
  iris: { at: P; rx: number; ry: number; top: number };
  pupil: { rx: number; ry: number };
  lower: readonly P[];
}

const EYES: Record<Look["eyes"], EyeShape> = {
  round: {
    lash: [[-1.9, -1.3], [-0.6, -1.85], [0.8, -1.8], [1.9, -1.25], [2.35, -1.55]], lashR: 0.42,
    iris: { at: [0, 0.15], rx: 1.3, ry: 1.6, top: -1.5 }, pupil: { rx: 0.55, ry: 0.85 }, lower: [[0.2, 1.6], [1.5, 1.3]],
  },
  sharp: {
    lash: [[-1.9, -0.85], [-0.5, -1.3], [1.0, -1.35], [2.1, -1.0], [2.5, -1.45]], lashR: 0.42,
    iris: { at: [0, 0.3], rx: 1.2, ry: 1.3, top: -1.05 }, pupil: { rx: 0.5, ry: 0.7 }, lower: [[0.4, 1.4], [1.7, 1.0]],
  },
  sleepy: {
    lash: [[-1.9, -0.2], [-0.5, -0.55], [1.0, -0.55], [2.0, -0.2]], lashR: 0.46,
    iris: { at: [0, 0.45], rx: 1.25, ry: 1.2, top: -0.4 }, pupil: { rx: 0.5, ry: 0.6 }, lower: [[-0.2, 1.5], [1.3, 1.35]],
  },
  cat: {
    lash: [[-1.9, -1.1], [-0.5, -1.6], [1.0, -1.6], [2.0, -1.4], [2.9, -2.2]], lashR: 0.42,
    iris: { at: [0, 0.2], rx: 1.35, ry: 1.6, top: -1.35 }, pupil: { rx: 0.22, ry: 1.05 }, lower: [[0.3, 1.6], [1.6, 1.25]],
  },
};
/** Each mouth, about its middle: strokes (with a thickness) and filled ellipses. */
const MOUTHS: Record<Look["mouth"], { strokes?: { pts: readonly P[]; r: number; tone: "deep" | "line" }[];
  fill?: { at: P; rx: number; ry: number; below?: number } }> = {
  smile: { strokes: [{ pts: [[-1.0, -0.2], [0, 0.25], [1.0, -0.2]], r: 0.22, tone: "deep" }] },
  flat: { strokes: [{ pts: [[-0.8, 0], [0.8, 0]], r: 0.17, tone: "line" }] },
  grin: { fill: { at: [0, -0.25], rx: 1.1, ry: 0.8, below: -0.25 } },
  cat: { strokes: [{ pts: [[-1.3, -0.3], [-0.65, 0.25], [0, -0.1], [0.65, 0.25], [1.3, -0.3]], r: 0.18, tone: "deep" }] },
  pout: { fill: { at: [0, 0], rx: 0.45, ry: 0.36 } },
};
const EYE_MIDDLES = [{ x: 12.5, way: -1 }, { x: 19.5, way: 1 }] as const, EYE_Y = 13.5;
const MOUTH_AT: P = [16, 16.6], NOSE_AT: P = [16, 15.1], BLUSH_AT = [[10.7, 15.5], [21.3, 15.5]] as const;

const hex = (h: string): [number, number, number] =>
  [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const toHex = (c: readonly number[]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

/** How far (u, v) is from the polyline, and the share along it there. */
function toLine(pts: readonly P[], u: number, v: number): { d: number; t: number } {
  let best = { d: Infinity, t: 0 }, run = 0, total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]!, [bx, by] = pts[i]!, dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    const s = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / (len * len)));
    const d = Math.hypot(u - ax - dx * s, v - ay - dy * s);
    if (d < best.d) best = { d, t: (run + s * len) / total };
    run += len;
  }
  return best;
}
const inEllipse = (u: number, v: number, [x, y]: P, rx: number, ry: number) => ((u - x) / rx) ** 2 + ((v - y) / ry) ** 2 <= 1;

export function drawFace(look: Look, size: number, scale: number): Picture {
  const r = colorsOf(look), skin = r.skin![BASE]!;
  const blush = toHex(hex(skin).map((c, i) => (c + hex(r.blush![SHADOW]!)[i]!) / 2));
  const eye = EYES[look.eyes], mouth = MOUTHS[look.mouth];

  /** The colour at a point of the 32 grid. */
  const at = (u: number, v: number): string => {
    for (const { x, way } of EYE_MIDDLES) {
      const ex = (u - x) * way, ey = v - EYE_Y;
      if (Math.abs(ex) > 3.2 || Math.abs(ey) > 2.6) continue;
      const { iris, pupil } = eye;
      if (inEllipse(ex, ey, [-0.45, -0.5], 0.45, 0.45)) return r.white![LIGHT]!;
      if (inEllipse(ex, ey, [0.5, 0.8], 0.2, 0.2)) return r.white![LIGHT]!;
      const lash = toLine(eye.lash, ex, ey);
      if (lash.d <= eye.lashR * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, lash.t * 1.15)))) return r.line![OUTLINE]!;
      if (toLine(eye.lower, ex, ey).d <= 0.15) return r.line![SHADOW]!;
      if (ey > iris.top && inEllipse(ex, ey, iris.at, iris.rx, iris.ry)) {
        if (inEllipse(ex, ey, [iris.at[0], iris.at[1] - 0.05], pupil.rx, pupil.ry)) return r.iris![OUTLINE]!;
        const down = (ey - iris.top) / (iris.at[1] + iris.ry - iris.top);
        return r.iris![down < 0.3 ? DEEP : down < 0.72 ? BASE : LIGHT]!;
      }
    }
    const mu = u - MOUTH_AT[0], mv = v - MOUTH_AT[1];
    for (const s of mouth.strokes ?? []) {
      if (toLine(s.pts, mu, mv).d <= s.r) return s.tone === "deep" ? r.mouth![DEEP]! : r.skin![SHADOW]!;
    }
    const f = mouth.fill;
    if (f && mv >= (f.below ?? -Infinity) && inEllipse(mu, mv, f.at, f.rx, f.ry)) return r.mouth![f.below === undefined ? DEEP : BASE]!;
    if (inEllipse(u, v, NOSE_AT, 0.22, 0.2)) return r.skin![SHADOW]!;
    for (const b of BLUSH_AT) if (inEllipse(u, v, b, 1.3, 0.55)) return blush;
    return skin;
  };

  const W = size * scale, rgba = new Uint8ClampedArray(W * W * 4), S = 3;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const sum = [0, 0, 0];
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const c = hex(at((x + (sx + 0.5) / S) / scale, (y + (sy + 0.5) / S) / scale));
      for (let i = 0; i < 3; i++) sum[i] = sum[i]! + c[i]!;
    }
    rgba.set([sum[0]! / (S * S), sum[1]! / (S * S), sum[2]! / (S * S), 255].map(Math.round), (y * W + x) * 4);
  }
  return { width: W, height: W, rgba };
}
