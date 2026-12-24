import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { GROUND_LOOKS, groundIn, type GroundLook } from "../overworld/groundMaterial.js";
import { landCost } from "../overworld/landTier.js";

/** The arena's ground and floor take the overworld's surface (groundMaterial.ts), where the tier draws it. */
export function arenaGround(materials: StandardMaterial[], look: GroundLook = GROUND_LOOKS.arena): void {
  if (!landCost().groundShader) return;
  for (const m of materials) {
    const tex = m.diffuseTexture as Texture | null, size = tex?.getSize().width || 64;
    groundIn(m, look, 1 / size);
  }
}
