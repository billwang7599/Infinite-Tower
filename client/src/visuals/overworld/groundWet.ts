import type { Rect, WorldMap } from "@infinite-tower/shared";
import { themeShares } from "../regions/smooth/blend.js";
import { GROUND_LOOKS } from "./groundMaterial.js";

/**
 * How damp a chunk's ground lies at its four corners ([north-west, north-east, south-west, south-east]: the lower x and z
 * first): each place's damp share, weighed by its share of the ground there (regions/smooth/blend.ts). The ground's
 * shader blends between them, so damp ground fades out across a border instead of stopping at a chunk's edge.
 */
export function wetCorners(map: Pick<WorldMap, "regions">, { x, z, w, h }: Rect): [number, number, number, number] {
  const at = (cx: number, cz: number) =>
    themeShares(map, cx, cz).reduce((sum, { theme, share }) => sum + GROUND_LOOKS[theme].wet * share, 0);
  return [at(x, z), at(x + w, z), at(x, z + h), at(x + w, z + h)];
}
