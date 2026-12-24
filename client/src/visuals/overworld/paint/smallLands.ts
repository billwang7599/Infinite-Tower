import { blendRamp, hexOf, RAMPS, scaleRgb, tone, toneHex, type Ramp } from "../../regions/palette.js";
import type { PropKind } from "../scenery.js";

/**
 * The wild places' small pictures in the smooth look: the quarry's stone chips and its dry scrub, soft round shapes
 * in the palette's ramps (smallArt.ts paints them at the same scale).
 */
type Paint = (ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, variant?: number) => void;

/** How many ways chips are drawn: from a lone flake to a small heap. */
export const CHIP_PICTURES = 3;
/** The floor's own share of its ramp (quarry/smooth.ts): chips are unlit pictures, so in the ramp's full colour they
 * shone out of the floor as white specks. */
const CHIP_SHARE = 0.86;

/** Flakes of cut stone, from the floor's own warm greys: angular bits of different sizes and tones, each on a
 * soft foot of shade, its top a step lighter, so they lie on the dust as broken stone, not specks. */
const chips: Paint = (ctx, w, h, rand, variant = 0) => {
  const n = 1 + (variant % CHIP_PICTURES) * 2;
  const stones = Array.from({ length: n }, (_, i) => {
    const r = w * (i === 0 ? 0.13 + rand() * 0.05 : 0.04 + rand() * 0.06);
    const far = i === 0 ? 0 : 0.14 + rand() * 0.2, turn = rand() * Math.PI * 2;
    return { x: w * (0.5 + Math.cos(turn) * far), y: h * (0.66 + Math.sin(turn) * far * 0.7), r, ramp: rand() < 0.75 ? RAMPS.wildStone : RAMPS.paleStone,
      t: -0.45 + rand() * 0.75 };
  }).sort((p, q) => p.y - q.y);
  for (const { x, y, r, ramp, t } of stones) {
    const tall = Math.min(r * 0.62, h * 0.28), colour = (k: number) => hexOf(scaleRgb(tone(ramp, k), CHIP_SHARE));
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = colour(-1);
    ctx.beginPath(); ctx.ellipse(x + r * 0.12, y + tall * 0.55, r * 1.12, tall * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    // A squat, uneven five-sided block, and its top face.
    const edge = Array.from({ length: 5 }, (_, k) => {
      const a = (k / 5) * Math.PI * 2 + rand() * 0.7, d = 0.8 + rand() * 0.25;
      return [x + Math.cos(a) * r * d, y + Math.sin(a) * tall * d] as const;
    });
    const face = (dy: number, k: number, fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      edge.forEach(([ex, ey], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, x + (ex - x) * k, y + (ey - y) * k + dy));
      ctx.closePath();
      ctx.fill();
    };
    face(0, 1, colour(t - 0.6));
    face(-tall * 0.32, 0.86, colour(t + 0.25));
  }
};

function stalk(ctx: CanvasRenderingContext2D, x: number, foot: number, tall: number, lean: number, width: number, ramp: Ramp, t: number): void {
  const g = ctx.createLinearGradient(0, foot, 0, foot - tall);
  g.addColorStop(0, toneHex(ramp, t - 0.7));
  g.addColorStop(1, toneHex(ramp, t + 0.5));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - width / 2, foot);
  ctx.quadraticCurveTo(x - width / 2 + lean * 0.3, foot - tall * 0.6, x + lean, foot - tall);
  ctx.quadraticCurveTo(x + width / 2 + lean * 0.3, foot - tall * 0.6, x + width / 2, foot);
  ctx.closePath();
  ctx.fill();
}

/** Straw with the sun bleached into it, as the standing blades among it (wildBlades.ts): pure autumn gold turned mustard
 * by moonlight, whose blue it swallows. */
const STRAW = blendRamp(RAMPS.autumn, RAMPS.plaster, 0.42);

/** Dry scrub: a fan of muted straw stalks over a darker foot. */
const scrub: Paint = (ctx, w, h, rand) => {
  for (let i = 0; i < 8; i++) {
    const x = w * (0.15 + rand() * 0.7), tall = h * (0.5 + rand() * 0.45);
    stalk(ctx, x, h, tall, (rand() - 0.5) * w * 0.35, w * 0.07, STRAW, -0.7 + (i / 8) * 0.6);
  }
};

export const LANDS_SMALL: Partial<Record<PropKind, Paint>> = { chips, scrub };
