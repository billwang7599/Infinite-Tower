/** The trees made in Blender (art-lab/blender/trees/trees.py), served from client/public/trees/. */
export const TREES = ["tree-oak-a", "tree-pine-a"] as const;

export type TreeName = (typeof TREES)[number];

export const isTree = (name: string): name is TreeName => (TREES as readonly string[]).includes(name);

export const treeUrl = (base: string, file: string): string => `${base}trees/${file}`;
