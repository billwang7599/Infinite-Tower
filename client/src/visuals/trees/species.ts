/** Which trees grow where, and how big: the overworld's tiles say only "a tree", "a pine" or "a dead tree". */
import { seededRandom, type Theme } from "@infinite-tower/shared";
import type { PropSpot } from "../models/place.js";
import type { TreeName } from "./treeCatalog.js";

export type TreeKind = "tree" | "pine" | "deadTree";

/** `vary`: × a tree's size, from least to most, so a wood isn't all one height. `tilesPerM`: at the size a region's
 * tiles usually give (`nominal`). */
interface Species {
  names: readonly TreeName[];
  byTheme?: Partial<Record<Theme, readonly TreeName[]>>;
  tilesPerM: number;
  nominal: number;
  vary: readonly [number, number];
}

export const SPECIES: Record<TreeKind, Species> = {
  // One autumn crown in eight, the palette's accent.
  tree: {
    names: ["tree-oak-a", "tree-oak-b", "tree-oak-c", "tree-birch-a", "tree-oak-a", "tree-oak-b", "tree-birch-b", "tree-autumn-a"],
    tilesPerM: 0.5, nominal: 0.6, vary: [0.72, 1.3],
  },
  pine: {
    names: ["tree-pine-a", "tree-pine-b", "tree-pine-c"],
    byTheme: { mistwood: ["tree-fir-a", "tree-fir-b", "tree-fir-a", "tree-pine-c"] },
    tilesPerM: 0.42, nominal: 0.6, vary: [0.6, 1.3],
  },
  deadTree: {
    names: ["tree-dead-a", "tree-dead-b"],
    byTheme: { mistwood: ["tree-dead-moss", "tree-dead-moss", "tree-dead-a"] },
    tilesPerM: 0.5, nominal: 0.6, vary: [0.75, 1.25],
  },
};

export const isTreeKind = (kind: string): kind is TreeKind => kind in SPECIES;

/** The tree at a spot: which, how big and how turned come from its tile alone, so near and far draw the same one. */
export function treeAt(
  kind: TreeKind, at: { x: number; y: number; z: number; scale: number }, theme: Theme, has: (name: TreeName) => boolean = () => true,
): { name: TreeName; spot: PropSpot } | null {
  const { names, byTheme, tilesPerM, nominal, vary: [least, most] } = SPECIES[kind];
  const choices = (byTheme?.[theme] ?? names).filter(has);
  if (choices.length === 0) return null;
  const rand = seededRandom(5 + Math.floor(at.x) * 7919 + Math.floor(at.z) * 104729);
  const name = choices[Math.floor(rand() * choices.length)]!, yaw = rand() * Math.PI * 2;
  return { name, spot: { x: at.x, y: at.y, z: at.z, scale: ((tilesPerM * at.scale) / nominal) * (least + (most - least) * rand()), yaw } };
}
