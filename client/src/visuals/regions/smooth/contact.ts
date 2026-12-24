import type { TileKind, WorldMap } from "@infinite-tower/shared";
import { smoothstep } from "../../overworld/paint/noise.js";

/**
 * Where things stand on the ground, the smooth look paints a soft contact shade at their foot, so nothing looks set
 * down on top: round under trees, rocks and lamp posts, a rounded band along walls and stalls, a ring round the
 * fountain's basin. Never a square smear: shapes follow what stands there.
 */
export type Contact =
  | { kind: "round"; x: number; z: number; r: number; reach: number; strength: number }
  | { kind: "box"; x0: number; z0: number; x1: number; z1: number; reach: number; strength: number };

const ROUND: Partial<Record<TileKind, { r: number; reach: number; strength: number }>> = {
  tree: { r: 0.3, reach: 0.5, strength: 0.55 },
  rock: { r: 0.32, reach: 0.3, strength: 0.6 },
  lamp: { r: 0.18, reach: 0.22, strength: 0.5 },
};

const BOX: Partial<Record<TileKind, { reach: number; strength: number }>> = {
  house: { reach: 0.45, strength: 0.55 }, castleWall: { reach: 0.5, strength: 0.55 },
  ruinWall: { reach: 0.4, strength: 0.45 }, cutStone: { reach: 0.35, strength: 0.4 },
  statue: { reach: 0.35, strength: 0.45 }, foodStall: { reach: 0.3, strength: 0.35 },
  potionStall: { reach: 0.3, strength: 0.35 }, changerStall: { reach: 0.3, strength: 0.35 },
  butcherStall: { reach: 0.3, strength: 0.35 }, forge: { reach: 0.3, strength: 0.4 },
};

const FOUNTAIN = { inset: 0.15, reach: 0.4, strength: 0.5 };

/** The run of `kind` tiles from (x, z) along (dx, dz), not counting it, up to 8. */
function run(kindAt: (x: number, z: number) => TileKind | null, kind: TileKind, x: number, z: number, dx: number, dz: number) {
  let n = 0;
  while (n < 8 && kindAt(x + dx * (n + 1), z + dz * (n + 1)) === kind) n++;
  return n;
}

/** What stands on the tile (tx, tz) and its eight neighbours, as contact shapes. */
export function contactOf(
  _map: WorldMap, kindAt: (x: number, z: number) => TileKind | null, tx: number, tz: number,
): Contact[] {
  const found: Contact[] = [];
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = tx + dx, z = tz + dz, kind = kindAt(x, z);
      if (!kind) continue;
      const round = ROUND[kind], box = BOX[kind];
      if (round) found.push({ kind: "round", x: x + 0.5, z: z + 0.5, ...round });
      else if (box) found.push({ kind: "box", x0: x, z0: z, x1: x + 1, z1: z + 1, ...box });
      else if (kind === "fountain") {
        const x0 = x - run(kindAt, kind, x, z, -1, 0), x1 = x + run(kindAt, kind, x, z, 1, 0) + 1;
        const z0 = z - run(kindAt, kind, x, z, 0, -1), z1 = z + run(kindAt, kind, x, z, 0, 1) + 1;
        const r = Math.min(x1 - x0, z1 - z0) / 2 - FOUNTAIN.inset;
        const c: Contact = { kind: "round", x: (x0 + x1) / 2, z: (z0 + z1) / 2, r, reach: FOUNTAIN.reach, strength: FOUNTAIN.strength };
        if (!found.some((f) => f.kind === "round" && f.x === c.x && f.z === c.z)) found.push(c);
      }
    }
  }
  return found;
}

/** How shaded the ground is at (x, z), 0..1: the deepest of the contacts there. */
export function darkness(contacts: readonly Contact[], x: number, z: number): number {
  let k = 0;
  for (const c of contacts) {
    // Math.sqrt, not Math.hypot, which is many times slower: this runs for every pixel by a tree or a wall.
    let d: number;
    if (c.kind === "round") d = Math.sqrt((x - c.x) ** 2 + (z - c.z) ** 2) - c.r;
    else d = Math.sqrt(Math.max(c.x0 - x, 0, x - c.x1) ** 2 + Math.max(c.z0 - z, 0, z - c.z1) ** 2);
    if (d >= c.reach) continue;
    const s = c.strength * (1 - smoothstep(0, c.reach, Math.max(0, d)));
    if (s > k) k = s;
  }
  return k;
}
