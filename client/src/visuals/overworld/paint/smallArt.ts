import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { RAMPS, toneHex } from "../../regions/palette.js";
import type { PropKind } from "../scenery.js";
import { LANDS_SMALL } from "./smallLands.js";
import { SMOOTH_ANISOTROPY } from "./texture.js";

/**
 * The small upright pictures in the smooth look (flowers, grass, the campfire), painted with soft round shapes at
 * SCALE canvas pixels to each of the old picture's, then mipmapped and filtered: the same size in the world as the
 * pixel ones, with no pixels in them. Colours are the palette's.
 */
export const SCALE = 8;

type Paint = (ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number) => void;

export function smoothSprite(scene: Scene, name: string, widthPx: number, heightPx: number, paint: Paint, rand: () => number): DynamicTexture {
  const w = widthPx * SCALE, h = heightPx * SCALE;
  const tex = new DynamicTexture(name, { width: w, height: h }, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, w, h);
  paint(ctx, w, h, rand);
  tex.hasAlpha = true;
  tex.anisotropicFilteringLevel = SMOOTH_ANISOTROPY;
  tex.wrapU = tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  tex.update();
  return tex;
}

/** A soft blade: a tapered, curved leaf from (x, foot) up `tall`, leaning `lean` across, its tip lighter. */
function blade(ctx: CanvasRenderingContext2D, x: number, foot: number, tall: number, lean: number, width: number, root: string, tip: string): void {
  const g = ctx.createLinearGradient(0, foot, 0, foot - tall);
  g.addColorStop(0, root);
  g.addColorStop(1, tip);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - width / 2, foot);
  ctx.quadraticCurveTo(x - width / 2 + lean * 0.3, foot - tall * 0.6, x + lean, foot - tall);
  ctx.quadraticCurveTo(x + width / 2 + lean * 0.3, foot - tall * 0.6, x + width / 2, foot);
  ctx.closePath();
  ctx.fill();
}

function grassClump(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, count: number, ramp = RAMPS.grass, height = 0.9): void {
  for (let i = 0; i < count; i++) {
    const x = w * (0.15 + rand() * 0.7), tall = h * height * (0.5 + rand() * 0.5);
    const t = -0.4 + (i / count) * 0.8;
    blade(ctx, x, h, tall, (rand() - 0.5) * w * 0.25, w * 0.09, toneHex(ramp, t - 0.4), toneHex(ramp, t + 0.5));
  }
}

const PETALS = [RAMPS.plaster.light, RAMPS.gold.light, RAMPS.clothRed.light, RAMPS.clothBlue.light] as const;

function bloom(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string): void {
  ctx.fillStyle = colour;
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = RAMPS.gold.mid;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
}

const flowers: Paint = (ctx, w, h, rand) => {
  grassClump(ctx, w, h, rand, 6, RAMPS.grass, 0.7);
  const colour = PETALS[Math.floor(rand() * PETALS.length)]!;
  for (let i = 0; i < 3; i++) {
    const x = w * (0.22 + i * 0.28 + (rand() - 0.5) * 0.1), y = h * (0.25 + rand() * 0.25);
    ctx.strokeStyle = toneHex(RAMPS.grass, -0.3);
    ctx.lineWidth = w * 0.035;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * w * 0.05, h);
    ctx.stroke();
    bloom(ctx, x, y, h * 0.16, colour);
  }
};

const tuft: Paint = (ctx, w, h, rand) => grassClump(ctx, w, h, rand, 6);
const tallGrass: Paint = (ctx, w, h, rand) => grassClump(ctx, w, h, rand, 11, RAMPS.pine, 0.95);

const mushrooms: Paint = (ctx, w, h, rand) => {
  grassClump(ctx, w, h, rand, 3, RAMPS.grass, 0.6);
  for (let i = 0; i < 2; i++) {
    const x = w * (0.3 + i * 0.4), stem = h * (0.35 + rand() * 0.2), r = w * 0.13;
    ctx.fillStyle = RAMPS.plaster.light;
    ctx.fillRect(x - r * 0.25, h - stem, r * 0.5, stem);
    ctx.fillStyle = i === 0 ? RAMPS.clothRed.mid : RAMPS.autumn.light;
    ctx.beginPath();
    ctx.ellipse(x, h - stem, r, r * 0.7, 0, Math.PI, 0);
    ctx.fill();
  }
};

function crate(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, toneHex(RAMPS.wood, 0.5));
  g.addColorStop(1, toneHex(RAMPS.wood, -0.6));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h * 0.15);
  ctx.fill();
}

function ball(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, ramp: (typeof RAMPS)[keyof typeof RAMPS]): void {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, toneHex(ramp, 0.9));
  g.addColorStop(1, toneHex(ramp, -0.5));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Crates of fruit and greens along the counter. */
const produce: Paint = (ctx, w, h, rand) => {
  const fruit = [RAMPS.clothRed, RAMPS.autumn, RAMPS.leaves, RAMPS.gold];
  for (let k = 0; k < 2; k++) {
    const x = w * (0.04 + k * 0.5), cw = w * 0.44, top = h * 0.45;
    const ramp = fruit[Math.floor(rand() * fruit.length)]!;
    for (let i = 0; i < 4; i++) ball(ctx, x + cw * (0.15 + i * 0.23), top + h * 0.02, h * 0.15, ramp);
    crate(ctx, x, top + h * 0.08, cw, h * 0.47);
  }
};

const potions: Paint = (ctx, w, h, rand) => {
  const glass = [RAMPS.water, RAMPS.clothBlue, RAMPS.clothRed, RAMPS.leaves, RAMPS.gold];
  for (let i = 0; i < 5; i++) {
    const x = w * (0.12 + i * 0.19), r = h * (0.16 + rand() * 0.06), base = h * 0.95;
    ball(ctx, x, base - r, r, glass[i % glass.length]!);
    ctx.fillStyle = toneHex(RAMPS.wood, 0.2);
    ctx.fillRect(x - r * 0.25, base - r * 2.6, r * 0.5, r * 0.8);
  }
};

const scales: Paint = (ctx, w, h) => {
  ctx.strokeStyle = toneHex(RAMPS.gold, -0.3);
  ctx.lineWidth = h * 0.06;
  ctx.beginPath(); ctx.moveTo(w * 0.5, h); ctx.lineTo(w * 0.5, h * 0.2); ctx.moveTo(w * 0.25, h * 0.25); ctx.lineTo(w * 0.75, h * 0.25); ctx.stroke();
  for (const x of [0.25, 0.75]) {
    ctx.fillStyle = toneHex(RAMPS.gold, 0.3);
    ctx.beginPath(); ctx.ellipse(w * x, h * 0.6, w * 0.13, h * 0.1, 0, 0, Math.PI); ctx.fill();
  }
  for (let i = 0; i < 3; i++) ball(ctx, w * (0.08 + i * 0.05), h * 0.88, h * 0.08, RAMPS.gold);
};

const meat: Paint = (ctx, w, h) => {
  ctx.strokeStyle = toneHex(RAMPS.iron, 0.2);
  ctx.lineWidth = h * 0.05;
  ctx.beginPath(); ctx.moveTo(0, h * 0.08); ctx.lineTo(w, h * 0.08); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const x = w * (0.2 + i * 0.3);
    ctx.beginPath(); ctx.moveTo(x, h * 0.08); ctx.lineTo(x, h * 0.25); ctx.stroke();
    ctx.fillStyle = toneHex(RAMPS.clothRed, 0.3 - i * 0.2);
    ctx.beginPath(); ctx.ellipse(x, h * 0.55, w * 0.09, h * 0.32, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = RAMPS.plaster.light;
    ctx.beginPath(); ctx.ellipse(x, h * 0.4, w * 0.04, h * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  }
};

/** Smooth pictures for the small plants and the stalls' goods; the rest keep the pixel ones. */
export const SMOOTH_SMALL: Partial<Record<PropKind, Paint>> = {
  flowers, tuft, tallGrass, mushrooms, reeds: tallGrass, produce, potions, scales, meat, ...LANDS_SMALL,
};

export type { Paint };
