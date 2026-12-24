/** Written by art-lab/blender/trees/far_atlas.py: each tree's square in tree-far.webp, and how many metres it spans. */
export const FAR_GRID = { columns: 8, rows: 2 } as const;

export const FAR_CELLS = {
  "tree-autumn-a": { column: 0, row: 0, spanM: 7.1 },
  "tree-birch-a": { column: 1, row: 0, spanM: 7.25 },
  "tree-birch-b": { column: 2, row: 0, spanM: 6.49 },
  "tree-cypress-a": { column: 3, row: 0, spanM: 8.38 },
  "tree-dead-a": { column: 4, row: 0, spanM: 6.0 },
  "tree-dead-b": { column: 5, row: 0, spanM: 5.58 },
  "tree-dead-moss": { column: 6, row: 0, spanM: 6.59 },
  "tree-fir-a": { column: 7, row: 0, spanM: 9.84 },
  "tree-fir-b": { column: 0, row: 1, spanM: 7.54 },
  "tree-oak-a": { column: 1, row: 1, spanM: 7.4 },
  "tree-oak-b": { column: 2, row: 1, spanM: 7.83 },
  "tree-oak-c": { column: 3, row: 1, spanM: 8.97 },
  "tree-oak-great": { column: 4, row: 1, spanM: 14.11 },
  "tree-pine-a": { column: 5, row: 1, spanM: 8.9 },
  "tree-pine-b": { column: 6, row: 1, spanM: 6.28 },
  "tree-pine-c": { column: 7, row: 1, spanM: 10.05 },
} as const;
