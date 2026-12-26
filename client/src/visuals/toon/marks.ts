import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Metal, Rgb } from "./tone.js";

/**
 * What a model's builder knows about a material that its colours don't say: the colour a textured one stands for
 * (its outline's), its palette's shadow tone (the shade side's tint), whether it's metal, that it takes no outline (a
 * tiny part), or no toon light at all (`shade: false`: a glow, drawn as it is).
 */
export interface ToonMark { base?: Rgb; shadow?: Rgb; metal?: Metal | null; outline?: boolean; shade?: boolean }

const marks = new WeakMap<Material, ToonMark>();

/** Lights and glows (eyes, stun stars, a warlock's orb) stay as drawn, so the eyes are the brightest thing. */
const GLOWS = /(^|-)(eyes?|slit|star|orb|glow)$/;
/** Enemy models name their materials by part ("kobold-brass", "wolf-fur"): these parts are metal. */
const METAL_PARTS = /(^|-)(steel|iron|brass|bronze|copper)$/;

/** The mark a material's name implies, for models that don't mark their own. */
export function nameMark(name: string): ToonMark {
  if (GLOWS.test(name)) return { shade: false, outline: false };
  if (METAL_PARTS.test(name)) return { metal: "worn" };
  return {};
}

export function markToon(material: Material, mark: ToonMark): void {
  marks.set(material, { ...marks.get(material), ...mark });
}

/** The builder's mark over the one its name implies. */
export const toonMarkOf = (material: Material): ToonMark => ({ ...nameMark(material.name), ...marks.get(material) });
