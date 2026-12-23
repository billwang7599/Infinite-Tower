/**
 * A small puff kicked up at each step: dust on dry paths and quarry ground, bits of grass in tall grass, nothing in
 * water (that's water/'s) or on lawns and paving.
 */
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { regionAt, tileAt, type TileKind, type Theme, type Vec2, type WorldMap } from "@infinite-tower/shared";
import { Motes, type MoteFrame } from "./motes.js";
import { DUST_STEP } from "./styles.js";

export type Kick = "dust" | "grass" | null;

const DUSTY = new Set<TileKind>(["path", "ruinFloor", "bridge"]);

export function kickAt(tile: TileKind | null, theme: Theme): Kick {
  if (!tile) return null;
  if (tile === "tallGrass") return "grass";
  if (DUSTY.has(tile)) return "dust";
  if (theme === "quarry" && tile !== "water") return "dust";
  return null;
}

/** Tiles walked between puffs. */
export const STEP_TILES = 0.7;
const PER_STEP = 4;
const GRASS = { ...DUST_STEP, shape: "leaf" as const, size: [0.12, 0.08] as [number, number],
  colorA: new Color3(0.36, 0.55, 0.2), colorB: new Color3(0.5, 0.62, 0.26), rise: 0.6, life: 0.6, spin: 9, bySeed: true };

export class Feet {
  readonly motes: Motes;
  private readonly grass: Motes;
  private readonly last = { x: 0, z: 0 };
  private seen = false;
  private walked = 0;

  constructor(scene: Scene, capacity: number) {
    this.motes = new Motes(scene, "feet-dust", { ...DUST_STEP, mode: "burst" }, capacity, 11);
    this.grass = new Motes(scene, "feet-grass", { ...GRASS, mode: "burst" }, capacity, 12);
  }

  get all(): Motes[] {
    return [this.motes, this.grass];
  }

  frame(f: MoteFrame, player: Vec2 | null, map: WorldMap | null, light: number): void {
    this.motes.frame(f, 0.55);
    this.grass.frame(f, 1);
    if (!player || !map) return;
    const moved = this.seen ? Math.hypot(player.x - this.last.x, player.z - this.last.z) : 0;
    this.seen = true;
    this.last.x = player.x;
    this.last.z = player.z;
    // A jump (waking, a far step) isn't walking.
    if (moved > 1.5) return;
    this.walked += moved;
    if (this.walked < STEP_TILES) return;
    this.walked = 0;
    const kick = kickAt(tileAt(map, player.x, player.z), regionAt(map, player.x, player.z).theme);
    if (!kick) return;
    const m = kick === "dust" ? this.motes : this.grass;
    if (kick === "dust") m.shade(light);
    m.burst({ x: player.x, y: 0.05, z: player.z }, f.time, PER_STEP);
  }

  dispose(): void {
    this.motes.dispose();
    this.grass.dispose();
  }
}
