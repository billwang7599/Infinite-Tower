/** The trees made in Blender (art-lab/blender/trees/trees.py), served from client/public/trees/. */
export const TREES = [
  "tree-oak-a", "tree-oak-b", "tree-oak-c", "tree-birch-a", "tree-birch-b", "tree-autumn-a",
  "tree-pine-a", "tree-pine-b", "tree-pine-c", "tree-fir-a", "tree-fir-b", "tree-cypress-a",
  "tree-dead-a", "tree-dead-b", "tree-dead-moss",
  // By the fights' rings: their landmarks, and what's fallen.
  "tree-oak-great", "tree-drowned-giant", "tree-stump", "tree-log", "tree-bog-stump", "tree-bog-log",
] as const;

export type TreeName = (typeof TREES)[number];

export const isTree = (name: string): name is TreeName => (TREES as readonly string[]).includes(name);

export const treeUrl = (base: string, file: string): string => `${base}trees/${file}`;
