import { tileAt } from "@infinite-tower/shared";
import { OverworldPos, type OverworldState } from "../../modes/overworld/components.js";
import { WADERS, type Wader } from "./waders.js";

/** Within this of a water tile's centre, a walker rings the water. */
const NEAR_TILES = [-1, 0, 1] as const;
const pool: Wader[] = [];
const walkers: Wader[] = [];

const nearWater = (map: NonNullable<OverworldState["map"]>, x: number, z: number) => {
  for (const dx of NEAR_TILES) for (const dz of NEAR_TILES) if (tileAt(map, x + dx, z + dz) === "water") return true;
  return false;
};

/** Every walker on the overworld by water (the player, others, NPCs, monsters) goes to the water's wakes. */
export function noteWaders(state: OverworldState, eye: { x: number; z: number }, dt: number): void {
  walkers.length = 0;
  if (state.map) {
    for (const [e, pos] of state.world.query(OverworldPos)) {
      if (!nearWater(state.map, pos.x, pos.z)) continue;
      const w = pool[walkers.length] ??= { id: 0, x: 0, z: 0 };
      w.id = e as number;
      w.x = pos.x;
      w.z = pos.z;
      walkers.push(w);
    }
  }
  WADERS.update(walkers, eye, dt);
}
