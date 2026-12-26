import { Material } from "@babylonjs/core/Materials/material.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { seededRandom } from "@infinite-tower/shared";
import { RAMPS, toneHex } from "../../regions/palette.js";
import { CAMPFIRE_FRAMES, type CampfireFrame } from "../../regions/index.js";
import { smoothSprite, type Paint } from "./smallArt.js";

/**
 * The campfire in the smooth look, on the same 24-pixel picture the pixel one uses (regions/index.ts): a ring of
 * rounded stones round two crossed logs, and a soft flame in four frames that lick rather than tick.
 */
const PX = 24;

function stone(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, t: number): void {
  const g = ctx.createLinearGradient(0, y - ry, 0, y + ry);
  g.addColorStop(0, toneHex(RAMPS.wildStone, t + 0.6));
  g.addColorStop(1, toneHex(RAMPS.wildStone, t - 0.7));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function log(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, r: number): void {
  ctx.lineCap = "round";
  ctx.strokeStyle = toneHex(RAMPS.wood, -0.6);
  ctx.lineWidth = r * 2;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = toneHex(RAMPS.wood, 0.1);
  ctx.lineWidth = r;
  ctx.beginPath(); ctx.moveTo(x0, y0 - r * 0.4); ctx.lineTo(x1, y1 - r * 0.4); ctx.stroke();
}

const base: Paint = (ctx, w) => {
  const s = w / PX;
  // The back of the ring first, then the logs, then its front, so the logs sit inside it.
  const ring: [number, number, number][] = [[5, 14, 0.1], [9, 12.6, 0.2], [15, 12.6, 0.15], [19, 14, 0.05], [3.6, 17, -0.1], [20.4, 17, -0.05]];
  for (const [x, y, t] of ring) stone(ctx, x * s, y * s, 2 * s, 1.5 * s, t);
  ctx.fillStyle = "rgba(30, 22, 20, 0.35)";
  ctx.beginPath(); ctx.ellipse(12 * s, 16.5 * s, 6.5 * s, 2.6 * s, 0, 0, Math.PI * 2); ctx.fill();
  log(ctx, 7 * s, 18 * s, 17 * s, 14 * s, 1.1 * s);
  log(ctx, 7 * s, 14 * s, 17 * s, 18 * s, 1.1 * s);
  for (const [x, y, t] of [[6.5, 20, 0.0], [12, 21, 0.1], [17.5, 20, -0.1]] as const) stone(ctx, x * s, y * s, 2.2 * s, 1.6 * s, t);
};

const LEAN = [0, 1, 0, -1] as const, TIP = [0, 1, -1, 1] as const;

function flame(frame: CampfireFrame): Paint {
  return (ctx, w) => {
    const s = w / PX, lean = LEAN[frame] * s, tip = TIP[frame] * s;
    const tongue = (cx: number, foot: number, half: number, top: number, colour: string) => {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(cx - half, foot);
      ctx.bezierCurveTo(cx - half * 1.1, foot - (foot - top) * 0.55, cx + lean * 0.5, top + (foot - top) * 0.3, cx + lean, top);
      ctx.bezierCurveTo(cx + lean * 0.5 + half * 0.4, top + (foot - top) * 0.35, cx + half * 1.1, foot - (foot - top) * 0.5, cx + half, foot);
      ctx.closePath();
      ctx.fill();
    };
    tongue(12 * s, 15.5 * s, 4.2 * s, 4 * s + tip, toneHex(RAMPS.clothRed, 0.6));
    tongue(12 * s, 15.5 * s, 3.1 * s, 5.5 * s + tip, toneHex(RAMPS.autumn, 0.4));
    tongue(12 * s, 15.5 * s, 1.8 * s, 8.5 * s + tip, toneHex(RAMPS.gold, 1));
    tongue(12 * s, 15.5 * s, 0.9 * s, 11 * s, "#fff3cf");
  };
}

function fireMaterial(scene: Scene, name: string, paint: Paint): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseTexture = smoothSprite(scene, name, PX, PX, paint, seededRandom(7));
  m.disableLighting = true;
  m.emissiveColor = Color3.White();
  m.specularColor = Color3.Black();
  m.backFaceCulling = false;
  m.useAlphaFromDiffuseTexture = true;
  m.transparencyMode = Material.MATERIAL_ALPHATEST;
  return m;
}

/** The fire's stones and logs, and its flame's frames (kept out of the fog by the caller, as the pixel one). */
export function smoothFire(scene: Scene): { base: StandardMaterial; flame: StandardMaterial[] } {
  return {
    base: fireMaterial(scene, "campfire-base-smooth", base),
    flame: CAMPFIRE_FRAMES.map((f) => fireMaterial(scene, `campfire-flame-smooth-${f}`, flame(f))),
  };
}
