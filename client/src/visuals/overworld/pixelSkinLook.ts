/**
 * How a model part's pixels look, by what it's made of (the part's material is named `<thing>-<part>`, ART.md).
 * `depth`: each tone step's share of the colour; `grain`: texels a run stretches up the face (bark's grain);
 * `clump`: texels a side of the coarse cell that clumps tones; `clumpShare`: how much the clump outweighs the texel;
 * `speck`: the share of texels that are a dark speck (a gap between leaves, a pit in stone).
 */
export interface PixelSkin { depth: number; grain: number; clump: number; clumpShare: number; speck: number }

const LEAVES: PixelSkin = { depth: 0.13, grain: 1, clump: 3, clumpShare: 0.45, speck: 0.06 };
const BARK: PixelSkin = { depth: 0.12, grain: 3, clump: 2, clumpShare: 0.2, speck: 0.05 };
const STONE: PixelSkin = { depth: 0.09, grain: 1, clump: 4, clumpShare: 0.55, speck: 0.04 };
const MOSS: PixelSkin = { depth: 0.12, grain: 1, clump: 2, clumpShare: 0.4, speck: 0.05 };

const BY_PART: [RegExp, PixelSkin][] = [
  [/-(leaves|needles)$/, LEAVES],
  [/-(bark|wood)$/, BARK],
  [/-(moss|lichen)$/, MOSS],
  [/-(stone|brick)$/, STONE],
];

/** The pixels for a part by its material's name; none for parts with no skin (metals, glows, coal). */
export function pixelSkinOf(materialName: string): PixelSkin | null {
  return BY_PART.find(([pattern]) => pattern.test(materialName))?.[1] ?? null;
}
