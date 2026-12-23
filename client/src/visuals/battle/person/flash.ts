import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { flashShare } from "../../enemies/shape.js";
import type { PersonModel } from "./model.js";

/**
 * A person's parts link their glow to their own colour (their fill light, model.ts), so a brighter glow only lifts each
 * part to its colour, never to white. The hit flash is drawn over them instead, as an overlay that fades with the
 * flash, leaving the lighting and toon bands alone. Half strength at most, so the body's colours and shape read through
 * it (it fills much of the close view); the Reduce flashes setting dims it further (flashShare).
 */
export const PERSON_FLASH = { color: Color3.White(), peakAlpha: 0.4 };

export function flashPerson(model: PersonModel, flash: number): void {
  const share = flashShare(flash), on = share > 0;
  for (const mesh of model.meshes) {
    if (mesh.renderOverlay !== on) mesh.renderOverlay = on;
    if (!on) continue;
    mesh.overlayColor = PERSON_FLASH.color;
    mesh.overlayAlpha = PERSON_FLASH.peakAlpha * share;
  }
}
