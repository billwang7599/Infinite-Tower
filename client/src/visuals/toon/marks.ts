import type { Material } from "@babylonjs/core";
import type { Metal, Rgb } from "./tone.js";

/**
 * What a model's builder knows about a material that its colours don't say: the colour a textured one stands for
 * (its outline's), whether it's metal, or that it takes no outline (a glowing eye, a tiny part).
 */
export interface ToonMark { base?: Rgb; metal?: Metal | null; outline?: boolean }

const marks = new WeakMap<Material, ToonMark>();

export function markToon(material: Material, mark: ToonMark): void {
  marks.set(material, { ...marks.get(material), ...mark });
}

export const toonMarkOf = (material: Material): ToonMark => marks.get(material) ?? {};
