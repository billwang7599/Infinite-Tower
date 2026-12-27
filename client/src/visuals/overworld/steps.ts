/**
 * A walking person's pictures, one foot ahead and the other. Everyone alike shares them; they're painted a view at a
 * time as someone is seen walking that way, and let go once they've all stood a while.
 */
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { isPlayerLook, type WornGear } from "@infinite-tower/shared";
import { CHIBI_FACINGS, type ChibiFacing, type DrawnLook } from "../../gfx/look/look.js";
import { FEET, OTHER_FOOT, type Foot } from "../../gfx/look/stride.js";
import { lopsided, wornKey } from "../../gfx/look/worn/index.js";
import type { SpriteView } from "../../gfx/views.js";
import { chibiDraw, chibiDrawLeft } from "../characters.js";
import type { SpriteDraw } from "../sprites.js";
import type { LookCache } from "./lookCache.js";
import type { Pictures } from "./pictures.js";
import { spritePictures, type OverworldScene } from "./scene.js";

/** Standing this long, their step pictures are let go. */
const KEPT_TIME = 4;

export const lookKey = (look: DrawnLook, gear: WornGear): string => `${JSON.stringify(look)}|${wornKey(gear)}`;

/** Everyone who looks and dresses like this, standing or with `foot` ahead. */
export function personPictures(
  { scene }: OverworldScene, look: DrawnLook, gear: WornGear, foot?: Foot,
): Pictures<StandardMaterial> {
  const draws = Object.fromEntries(CHIBI_FACINGS.map((view) => [view, chibiDraw(look, view, gear, foot)])) as Record<ChibiFacing, SpriteDraw>;
  // A player's strap is over the same shoulder whichever way they're turned.
  const strapped = isPlayerLook(look), turned = (view: "frontQuarter" | "side" | "backQuarter") => ({ [view]: chibiDrawLeft(look, view, gear, foot) });
  const left = { ...((strapped || lopsided(gear)) && { ...turned("frontQuarter"), ...turned("backQuarter") }), ...(strapped && turned("side")) };
  return spritePictures(scene, foot ? "overworld-step" : "overworld-look", draws, left);
}

export class Steps {
  private taken: { key: string; feet: Record<Foot, Pictures<StandardMaterial>> } | null = null;
  private stoodTime = 0;

  constructor(private readonly view: OverworldScene) {}

  private get cache(): LookCache<StandardMaterial> { return this.view.materials.steps; }

  /**
   * The picture for a foot ahead, or null while it's still to be painted: they're shown standing until it is. None is
   * painted for a view they only pass through, `turning`.
   */
  of(
    look: DrawnLook, gear: WornGear, foot: Foot, view: SpriteView, side: 1 | -1 | 0, turning: boolean,
  ): ReturnType<Pictures<StandardMaterial>["ready"]> {
    this.stoodTime = 0;
    this.taken ??= this.take(look, gear);
    const { feet } = this.taken;
    // In a mirror image the left foot is the right one. The next step's is asked for with this one.
    const shown = feet.left.mirrors(view, side) ? OTHER_FOOT[foot] : foot;
    const step = feet[shown].ready(view, side, !turning);
    feet[OTHER_FOOT[shown]].ready(view, side, !turning);
    return step;
  }

  /** A frame of standing on both feet. */
  rest(dt: number): void {
    if (this.taken && (this.stoodTime += dt) >= KEPT_TIME) this.letGo();
  }

  letGo(): void {
    if (this.taken) for (const foot of FEET) this.cache.release(`${foot}|${this.taken.key}`);
    this.taken = null;
  }

  private take(look: DrawnLook, gear: WornGear) {
    const key = lookKey(look, gear);
    const of = (foot: Foot) => this.cache.take(`${foot}|${key}`, () => personPictures(this.view, look, gear, foot));
    return { key, feet: { left: of("left"), right: of("right") } };
  }
}
