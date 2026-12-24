import { seededRandom } from "@infinite-tower/shared";
import type { ModelName } from "../../models/catalog.js";
import type { TreeName } from "../../trees/treeCatalog.js";
import { clearSpots, pickVariant, type KeepOut } from "../../models/place.js";
import type { Placed } from "../models.js";

/** The great arch, the ruins' landmark: ahead of where a fight starts, a little right, beyond the foe. */
export const ARCH_RAD = 0.32;
/** The far tower stands out past the arch, seen through it from the players' side. */
const TOWER_RAD = ARCH_RAD + 0.09;
const SLOT_M = 3.9;
const ARCH_HALF_RAD = 0.24;

const WALLS = { "arena-ruin-wall-a": 2, "arena-ruin-wall-b": 3, "arena-ruin-wall-c": 2 } as Record<ModelName, number>;
const COLUMNS = { "arena-ruin-column": 2, "arena-ruin-column-broken": 3 } as Record<ModelName, number>;
const LOW = { "arena-ruin-blocks": 2, "arena-ruin-drums": 2, "arena-rock-b": 1 } as Record<ModelName, number>;
const GREEN = { "arena-shrub-a": 2, "arena-shrub-b": 2 } as Record<ModelName, number>;
const TREES = { "tree-cypress-a": 5, "tree-oak-b": 1, "tree-oak-c": 1 } as Record<TreeName, number>;

const at = (a: number, r: number) => ({ x: Math.sin(a) * r, z: Math.cos(a) * r });

/**
 * The ruins round the arena: a ring of broken walls and columns just past the fight's wall, opened here and there to
 * the land beyond; the great arch; then cypress groves, a colonnade and the old tower; far cypresses fading out.
 */
export function ruinsLayout(radius: number): Placed[] {
  const rand = seededRandom(23), placed: Placed[] = [];
  const put = (name: ModelName | TreeName, a: number, r: number, scale = 1, yaw = a, shadow = true) =>
    placed.push({ name, spot: { ...at(a, r), scale, yaw }, shadow });
  const pick = <K extends ModelName | TreeName>(w: Record<K, number>) => pickVariant(rand, w);

  put("arena-ruin-arch", ARCH_RAD, radius + 1.9, 1.05);
  const ringR = radius + 1.25, slots = Math.round((2 * Math.PI * ringR) / SLOT_M);
  let open = false;
  for (let i = 0; i < slots; i++) {
    const a = ((i + 0.5) / slots) * Math.PI * 2, roll = rand();
    if (Math.abs(wrap(a - ARCH_RAD)) < ARCH_HALF_RAD) continue;
    if (roll < 0.45) {
      put(pick(WALLS), a, ringR + 0.45 + rand() * 0.2, 0.95 + rand() * 0.15, a + (rand() - 0.5) * 0.12);
      open = false;
    } else if (roll < 0.7) {
      put(pick(COLUMNS), a, ringR, 0.9 + rand() * 0.2, rand() * 6);
      put(pick(GREEN), a + 0.06, ringR + 1.2, 0.8 + rand() * 0.4, rand() * 6);
      open = false;
    } else if (roll < 0.85 || open) {
      put(pick(LOW), a, ringR + 0.8, 0.9 + rand() * 0.3, rand() * 6);
      put(pick(GREEN), a - 0.05, ringR + 1.4, 0.9 + rand() * 0.5, rand() * 6);
    } else {
      // An opening to the land beyond: only a shrub, set back.
      put(pick(GREEN), a, ringR + 2.2, 1 + rand() * 0.4, rand() * 6);
      open = true;
    }
  }

  const towerAt = at(TOWER_RAD, radius + 19);
  placed.push({ name: "arena-ruin-tower", spot: { ...towerAt, scale: 1.15, yaw: TOWER_RAD + 2.2 } });
  // A colonnade off to the left of the start, four columns in a line, one fallen.
  for (let k = 0; k < 4; k++) {
    const p = at(-0.95, radius + 7 + k * 0.1);
    const side = { x: Math.cos(-0.95) * (k - 1.5) * 3.2, z: -Math.sin(-0.95) * (k - 1.5) * 3.2 };
    placed.push({ name: k === 2 ? "arena-ruin-drums" : k === 3 ? "arena-ruin-column-broken" : "arena-ruin-column",
      spot: { x: p.x + side.x, z: p.z + side.z, scale: 1.05, yaw: rand() * 6 } });
  }
  const keep: KeepOut[] = [{ ...towerAt, radius: 5 }, { ...at(-0.95, radius + 7), radius: 7 },
    { ...at(ARCH_RAD, radius + 5), radius: 4 }];
  for (const spot of clearSpots(rand, { count: 10, near: radius + 5, far: radius + 16, spacing: 6, minScale: 0.8,
    maxScale: 1.15, keepOut: keep })) {
    placed.push({ name: pick(rand() < 0.5 ? WALLS : COLUMNS), spot });
  }
  // Cypress groves: a few trees each, close together, with clear land between.
  const groves = clearSpots(rand, { count: 9, near: radius + 6, far: radius + 22, spacing: 9, minScale: 1, maxScale: 1,
    keepOut: keep });
  for (const g of groves) {
    for (let k = 0, n = 2 + Math.floor(rand() * 3); k < n; k++) {
      const a = rand() * Math.PI * 2, d = 1.2 + rand() * 2.2;
      placed.push({ name: pick(TREES), spot: { x: g.x + Math.sin(a) * d, z: g.z + Math.cos(a) * d,
        scale: 0.9 + rand() * 0.45, yaw: rand() * 6 } });
    }
  }
  for (const spot of clearSpots(rand, { count: 26, near: radius + 3, far: radius + 20, spacing: 3, minScale: 0.7,
    maxScale: 1.3, keepOut: keep })) {
    placed.push({ name: pick(rand() < 0.6 ? GREEN : LOW), spot, shadow: false });
  }
  for (const spot of clearSpots(rand, { count: 90, near: radius + 24, far: radius + 56, spacing: 3.2, minScale: 1,
    maxScale: 1.5, keepOut: [] })) {
    placed.push({ name: pick(TREES), spot, shadow: false });
  }
  return placed;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
