import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Body, type Vec3, type World } from "@infinite-tower/shared";
import { eyeInHead } from "../../modes/battle/camera.js";
import { STUN_CUE, type Stun } from "../../modes/battle/stun.js";
import { LocalPlayer } from "../../modes/components.js";
import { onScreen, type ScreenPoint } from "./overlay.js";
import type { ArenaScene } from "./scene.js";

// In the HUD's CSS pixels, as AIM_HUD; from behind, the orbit and stars are in metres round your head.
export const STUN_HUD = {
  orbitDownShare: 0.19, orbitXPx: 150, orbitYPx: 30, starPx: 20, farScale: 0.55, innerShare: 0.45, fewestStars: 3,
  mostStars: 5, orbitRadPerSec: 3.2, spinRadPerSec: 2.5, popTime: 0.12, vignetteAlpha: 0.5, vignetteInnerShare: 0.45,
  headOrbitXM: 0.18, headOrbitYM: 0.05, headStarM: 0.06, aboveHeadM: 0.2, overCrownM: 0.08,
  // With the eye in your head, shares of the view: the ring is round it, so it shows only as stars dipping in at the
  // sides (lowest at the edges) and passing out of sight above the middle, where the foe stands.
  inHeadOrbitXShare: 0.44, inHeadDipShare: 0.2, inHeadHiddenShare: 0.2,
};
const NEAR_RGB = [255, 216, 74] as const;
const FAR_RGB = [196, 150, 52] as const;
const STAR_EDGE = "rgba(48, 32, 10, 0.85)";
const STAR_GLOW = "rgba(255, 224, 130, 0.7)";
const VIGNETTE_RGB = "24, 16, 40";

export interface StunStar { x: number; y: number; radiusPx: number; alpha: number; spinRad: number; near: number }

/**
 * `over`: "inHead" (the eye in your head, backed to the wall) circles them round it, seen from inside: in at the
 * view's sides, never the middle; a point (your head on screen) circles them over it, sized by its pixels per metre;
 * null (not on screen) shows none.
 */
export function stunStars(
  stun: Stun, over: ScreenPoint | "inHead" | null, widthPx: number, heightPx: number, scale: number,
): StunStar[] {
  if (over === null || stun.shown <= 0) return [];
  const H = STUN_HUD, head = over === "inHead" ? null : over;
  const starPx = head ? H.headStarM * head.pxPerM : H.starPx * scale;
  const longShare = (stun.strength - STUN_CUE.minStrength) / (1 - STUN_CUE.minStrength);
  const count = Math.round(H.fewestStars + (H.mostStars - H.fewestStars) * longShare);
  const popped = 1 - (1 - Math.min(1, stun.age / H.popTime)) ** 2;
  const sizePx = starPx * (0.8 + 0.2 * stun.strength) * (0.5 + 0.5 * popped) * (0.6 + 0.4 * stun.shown);
  const stars = Array.from({ length: count }, (_, k): StunStar => {
    const a = stun.age * H.orbitRadPerSec + (k * 2 * Math.PI) / count, spinRad = stun.age * H.spinRadPerSec + k;
    if (!head) return insideHead(a, sizePx, widthPx, heightPx, stun.shown, spinRad);
    const near = (Math.sin(a) + 1) / 2;
    return {
      x: head.x + Math.cos(a) * H.headOrbitXM * head.pxPerM,
      y: head.y + Math.sin(a) * H.headOrbitYM * head.pxPerM,
      radiusPx: sizePx * (H.farScale + (1 - H.farScale) * near), alpha: stun.shown, spinRad, near,
    };
  });
  return stars.filter((s) => s.y + s.radiusPx > 0).sort((s1, s2) => s1.y - s2.y);
}

/** A star of the ring round your own head, seen from inside it: low at the view's sides, above it in the middle. */
function insideHead(
  a: number, sizePx: number, widthPx: number, heightPx: number, alpha: number, spinRad: number,
): StunStar {
  const H = STUN_HUD, side = Math.cos(a), near = side * side;
  const radiusPx = sizePx * (H.farScale + (1 - H.farScale) * near);
  const dip = Math.max(0, (near - H.inHeadHiddenShare) / (1 - H.inHeadHiddenShare));
  return {
    x: widthPx / 2 + side * H.inHeadOrbitXShare * widthPx, y: dip * H.inHeadDipShare * heightPx - radiusPx,
    radiusPx, alpha, spinRad, near,
  };
}

/** The 3D person's crown joint (the top of the hair), in the world; null for a sprite. */
export function crownOf(node: TransformNode | undefined): Vec3 | null {
  const crown = node?.getChildTransformNodes(false, (n) => n.name === "person-crown")[0];
  if (!crown) return null;
  const at = crown.computeWorldMatrix(true).getTranslation();
  return { x: at.x, y: at.y, z: at.z };
}

/** Where the stars circle: just over the head as drawn, or, with no 3D person, over where the body's top would be. */
export function starsOver(crown: Vec3 | null, body: Vec3, centerHeight: number): Vec3 {
  return crown ? { ...crown, y: crown.y + STUN_HUD.overCrownM }
    : { ...body, y: body.y + centerHeight + STUN_HUD.aboveHeadM };
}

export const vignetteAlpha = (stun: Stun): number => STUN_HUD.vignetteAlpha * stun.strength * stun.shown;

export function drawStun(
  g: CanvasRenderingContext2D, ctx: ArenaScene, world: World, widthPx: number, heightPx: number,
): void {
  const stun = ctx.battle.stun, me = world.first(LocalPlayer, Body);
  if (!me || stun.shown <= 0) return;
  const shade = vignetteAlpha(stun), halfDiagonal = Math.hypot(widthPx, heightPx) / 2;
  const vignette = g.createRadialGradient(
    widthPx / 2, heightPx / 2, halfDiagonal * STUN_HUD.vignetteInnerShare, widthPx / 2, heightPx / 2, halfDiagonal,
  );
  vignette.addColorStop(0, `rgba(${VIGNETTE_RGB}, 0)`);
  vignette.addColorStop(1, `rgba(${VIGNETTE_RGB}, ${shade})`);
  g.fillStyle = vignette;
  g.fillRect(0, 0, widthPx, heightPx);
  const s = devicePixelRatio, at = ctx.battle.blend.pos(world, me[0]);
  const over = eyeInHead(ctx.battle.view.eye, me[2].pos) ? "inHead"
    : onScreen(starsOver(crownOf(ctx.nodes.get(me[0])), at, me[2].centerHeight), ctx.camera, widthPx, heightPx);
  g.save();
  g.strokeStyle = STAR_EDGE;
  g.lineWidth = 1.5 * s;
  g.lineJoin = "round";
  g.shadowColor = STAR_GLOW;
  g.shadowBlur = 6 * s;
  for (const star of stunStars(stun, over, widthPx, heightPx, s)) {
    const rgb = NEAR_RGB.map((c, i) => Math.round(FAR_RGB[i]! + (c - FAR_RGB[i]!) * star.near));
    g.globalAlpha = star.alpha;
    g.fillStyle = `rgb(${rgb.join(", ")})`;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? star.radiusPx : star.radiusPx * STUN_HUD.innerShare;
      const a = star.spinRad + (i * Math.PI) / 5 - Math.PI / 2;
      g.lineTo(star.x + Math.cos(a) * r, star.y + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.restore();
}
