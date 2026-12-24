import { RAMPS, toneHex, type Ramp } from "../../regions/palette.js";
import type { PropKind } from "../scenery.js";

/**
 * The wild places' small pictures in the smooth look: the quarry's stone chips and its dry scrub, soft round shapes
 * in the palette's ramps (smallArt.ts paints them at the same scale).
 */
type Paint = (ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number) => void;

/** Flakes of cut stone: two or three small soft pebbles, close to the floor's own pale grey, a faint shade at the
 * foot (darker, they read as a sprinkle of dark specks over the floor). */
const chips: Paint = (ctx, w, h, rand) => {
  const n = 2 + Math.floor(rand() * 2);
  for (let i = 0; i < n; i++) {
    const x = w * (0.2 + (i / n) * 0.65 + rand() * 0.12), y = h * (0.55 + rand() * 0.3);
    const rx = w * (0.05 + rand() * 0.05), ry = h * (0.1 + rand() * 0.06);
    ctx.fillStyle = toneHex(RAMPS.wildStone, -0.3);
    ctx.globalAlpha = 0.25;
    ctx.beginPath(); ctx.ellipse(x, y + ry * 0.45, rx * 1.05, ry * 0.75, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = toneHex(RAMPS.castleStone, 0.15 + rand() * 0.3);
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = toneHex(RAMPS.castleStone, 0.5);
    ctx.beginPath(); ctx.ellipse(x - rx * 0.15, y - ry * 0.3, rx * 0.55, ry * 0.4, 0, 0, Math.PI * 2); ctx.fill();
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

/** Dry scrub: a fan of muted straw stalks over a darker foot. */
const scrub: Paint = (ctx, w, h, rand) => {
  for (let i = 0; i < 8; i++) {
    const x = w * (0.15 + rand() * 0.7), tall = h * (0.5 + rand() * 0.45);
    stalk(ctx, x, h, tall, (rand() - 0.5) * w * 0.35, w * 0.07, RAMPS.autumn, -0.55 + (i / 8) * 0.6);
  }
};

export const LANDS_SMALL: Partial<Record<PropKind, Paint>> = { chips, scrub };
