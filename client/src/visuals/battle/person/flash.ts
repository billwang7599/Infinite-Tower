import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { flashShare } from "../../enemies/shape.js";
import type { PersonModel } from "./model.js";

/**
 * A person's parts link their glow to their own colour (their fill light, model.ts), so a brighter glow only lifts each
 * part to its colour, never to white. The hit flash is drawn over them instead, as an overlay that fades with the
 * flash, leaving the lighting and toon bands alone. A hot ember red, not white: even a thin white is brighter than a
 * dark coat, and drew the whole body as a pale cut-out. Under this the folds, the ink and the outline still read; the
 * Reduce flashes setting dims it (flashShare).
 */
export const PERSON_FLASH = { color: new Color3(0.62, 0.13, 0.05), peakAlpha: 0.42 };

export function flashPerson(model: PersonModel, flash: number): void {
  const share = flashShare(flash), on = share > 0;
  for (const mesh of model.meshes) {
    if (mesh.renderOverlay !== on) mesh.renderOverlay = on;
    if (!on) continue;
    mesh.overlayColor = PERSON_FLASH.color;
    mesh.overlayAlpha = PERSON_FLASH.peakAlpha * share;
  }
}
