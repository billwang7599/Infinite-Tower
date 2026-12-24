import { seededRandom } from "@infinite-tower/shared";
import type { ModelName } from "../../models/catalog.js";
import type { TreeName } from "../../trees/treeCatalog.js";
import { clearSpots, pickVariant, type KeepOut } from "../../models/place.js";
import type { Placed } from "../models.js";

/** The drowned giant, the mire's landmark: a huge dead tree leaning over the bog, ahead of where a fight starts. */
export const GIANT_RAD = 0.28;
/** Where the glowing mushrooms crowd (and their lights stand), round the edge. */
export const CLUMPS_RAD = [0.5, 2.1, 3.6, 5.2];
const EDGE = { "tree-bog-stump": 3, "arena-reeds": 5, "arena-rock-b": 2, "arena-shrub-b": 1 };
const SNAGS = { "tree-dead-moss": 4, "tree-dead-a": 1, "tree-dead-b": 1, "tree-fir-b": 1, "tree-bog-stump": 1 };
const SEDGE = { "arena-reeds": 5, "arena-rock-c": 1, "tree-bog-log": 1 };

const at = (a: number, r: number) => ({ x: Math.sin(a) * r, z: Math.cos(a) * r });

/** Where the bog's dark pools lie, between the edge and the dead wood. */
export function mirePools(radius: number) {
  return clearSpots(seededRandom(37), { count: 14, near: radius + 4, far: radius + 20, spacing: 5, minScale: 1.6,
    maxScale: 3.6, keepOut: [{ ...at(GIANT_RAD, radius + 6), radius: 5 }] });
}

/** The puddles on the fight's own floor: shallow water lying flat, nothing to wade or trip on. */
export function mirePuddles(radius: number) {
  return clearSpots(seededRandom(38), { count: 8, near: 4.5, far: radius - 1.5, spacing: 5, minScale: 0.7, maxScale: 1.5,
    keepOut: [] });
}

/**
 * The mire round the arena: rotten stumps, reeds and mossy stones crowding its edge; the drowned giant leaning in
 * ahead; dead snags standing in the bog behind, and far ones fading into the murk.
 */
export function mireLayout(radius: number): Placed[] {
  const rand = seededRandom(31), placed: Placed[] = [];
  const pick = (w: Record<string, number>) => pickVariant(rand, w as Record<ModelName | TreeName, number>);
  placed.push({ name: "tree-drowned-giant", spot: { ...at(GIANT_RAD, radius + 5.5), scale: 1.6, yaw: GIANT_RAD + Math.PI } });
  const edge = 44;
  for (let i = 0; i < edge; i++) {
    const a = ((i + rand() * 0.6) / edge) * Math.PI * 2, r = radius + 2 + rand() * 0.9;
    placed.push({ name: pick(EDGE), spot: { ...at(a, r), scale: 0.85 + rand() * 0.45, yaw: rand() * 6 } });
  }
  const keep: KeepOut[] = [{ ...at(GIANT_RAD, radius + 6), radius: 6 },
    ...mirePools(radius).map((p) => ({ x: p.x, z: p.z, radius: p.scale * 0.9 }))];
  for (const spot of clearSpots(rand, { count: 24, near: radius + 3, far: radius + 16, spacing: 2.5, minScale: 0.7,
    maxScale: 1.3, keepOut: keep })) {
    placed.push({ name: pick(SEDGE), spot, shadow: false });
  }
  for (const spot of clearSpots(rand, { count: 36, near: radius + 5, far: radius + 26, spacing: 4, minScale: 0.85,
    maxScale: 1.4, keepOut: keep })) {
    placed.push({ name: pick(SNAGS), spot, shadow: Math.hypot(spot.x, spot.z) < radius + 16 });
  }
  for (const spot of clearSpots(rand, { count: 50, near: radius + 27, far: radius + 50, spacing: 4, minScale: 1.1,
    maxScale: 1.7, keepOut: [] })) {
    placed.push({ name: pick(SNAGS), spot, shadow: false });
  }
  return placed;
}
