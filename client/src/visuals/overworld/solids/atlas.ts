import { seededRandom } from "@infinite-tower/shared";
import type { Pen } from "../props.js";

/**
 * The solid props' own atlas, laid out as the town's (buildings.ts): 8 × 8 cells of 32 pixels, each covering 2 tiles a
 * side, so they're drawn at the ground's and the houses' 16 pixels a tile. The colours are each old sprite's (props.ts).
 */
export const SOLID_CELL = {
  bronze: 0, bronzeDark: 1, bronzeLight: 2, wood: 3, woodDark: 4, planks: 5, cutBlocks: 6, cutPlain: 7,
  ruin: 8, ruinTop: 9, iron: 10, ironDark: 11, rope: 12, footing: 13,
  sacking: 14, target: 15,
} as const;
export const SOLID_ATLAS_PX = 256;

const BRONZE = { deep: "#24302c", dark: "#35493f", mid: "#4d6a58", light: "#6f9078", shine: "#a9c4a0", patina: "#7fa89a" };
const WOOD = { dark: "#3e2a1c", mid: "#6a4a30", light: "#8c6842" };
const WEATHERED = ["#7d6e5c", "#6c5e4d", "#8d7e69", "#76675a"];
const CUT = { deep: "#6f6656", dark: "#958b76", mid: "#b8ae97", light: "#d3cab4" };
const STONE = { deep: "#3d3a44", dark: "#5c5866", mid: "#837e8a", light: "#aaa4ad" };
const IRON = { dark: "#3b3733", mid: "#5c5650", light: "#7d766d", rust: "#8a5a3a" };
const MOSS = "#56693f";

export function paintSolidAtlas(pen: Pen): void {
  const rand = seededRandom(73);
  const pick = (list: readonly string[]) => list[Math.floor(rand() * list.length)]!;
  const cell = (c: number, draw: (x: number, y: number) => void) => draw((c % 8) * 32, Math.floor(c / 8) * 32);
  const speckle = (x: number, y: number, n: number, colours: readonly string[], w = 1, h = 1) => {
    for (let i = 0; i < n; i++) pen.rect(x + Math.floor(rand() * (33 - w)), y + Math.floor(rand() * (33 - h)), w, h, pick(colours));
  };
  const courses = (x: number, y: number, h: number, w: number, mortar: string, faces: readonly string[], hi: string, lo: string) => {
    pen.rect(x, y, 32, 32, mortar);
    for (let row = 0; row * h < 32; row++) {
      const shift = row % 2 ? w / 2 : 0;
      for (let bx = -shift; bx < 32; bx += w) {
        const l = Math.max(bx, 0), r = Math.min(bx + w - 1, 32);
        if (r <= l) continue;
        pen.rect(x + l, y + row * h, r - l, h - 1, pick(faces));
        pen.rect(x + l, y + row * h, r - l, 1, hi);
        pen.rect(x + l, y + row * h + h - 2, r - l, 1, lo);
      }
    }
  };
  // Cast bronze: vertical folds in its tones, with patina runs.
  cell(SOLID_CELL.bronze, (x, y) => {
    pen.rect(x, y, 32, 32, BRONZE.mid);
    for (let k = 0; k < 32; k += 4) {
      pen.rect(x + k, y, 1, 32, BRONZE.light);
      pen.rect(x + k + 3, y, 1, 32, BRONZE.dark);
    }
    for (let i = 0; i < 7; i++) pen.rect(x + Math.floor(rand() * 31), y + Math.floor(rand() * 26), 1, 3 + Math.floor(rand() * 4), BRONZE.patina);
    speckle(x, y, 10, [BRONZE.deep]);
  });
  cell(SOLID_CELL.bronzeDark, (x, y) => {
    pen.rect(x, y, 32, 32, BRONZE.dark);
    speckle(x, y, 24, [BRONZE.deep, BRONZE.mid]);
  });
  cell(SOLID_CELL.bronzeLight, (x, y) => {
    pen.rect(x, y, 32, 32, BRONZE.light);
    speckle(x, y, 20, [BRONZE.shine, BRONZE.mid]);
  });
  // Wood with its grain along the cell's width, the way beams and rails are laid.
  cell(SOLID_CELL.wood, (x, y) => {
    pen.rect(x, y, 32, 32, WOOD.mid);
    for (let k = 0; k < 32; k += 3) pen.rect(x, y + k, 32, 1, rand() < 0.5 ? WOOD.light : WOOD.dark);
    speckle(x, y, 8, [WOOD.dark], 3, 1);
  });
  cell(SOLID_CELL.woodDark, (x, y) => {
    pen.rect(x, y, 32, 32, WOOD.dark);
    for (let k = 1; k < 32; k += 4) pen.rect(x, y + k, 32, 1, WOOD.mid);
  });
  // The shack's weathered planks: upright, four pixels each, a dark seam on their left.
  cell(SOLID_CELL.planks, (x, y) => {
    for (let k = 0; k < 32; k += 4) {
      pen.rect(x + k, y, 4, 32, pick(WEATHERED));
      pen.rect(x + k, y, 1, 32, "#5a4d3f");
      if (rand() < 0.5) pen.rect(x + k + 2, y + Math.floor(rand() * 28), 1, 2, "#5a4d3f");
    }
    for (const k of [7, 24]) pen.rect(x, y + k, 32, 2, WOOD.dark);
  });
  cell(SOLID_CELL.cutBlocks, (x, y) => courses(x, y, 8, 16, CUT.deep, [CUT.mid, CUT.mid, CUT.light, CUT.dark], CUT.light, CUT.dark));
  cell(SOLID_CELL.cutPlain, (x, y) => {
    pen.rect(x, y, 32, 32, CUT.mid);
    speckle(x, y, 40, [CUT.light, CUT.dark, CUT.deep]);
  });
  cell(SOLID_CELL.ruin, (x, y) => {
    // The sprite's own courses: four pixels high, six wide.
    courses(x, y, 4, 6, STONE.deep, [STONE.dark, STONE.mid, STONE.mid, STONE.light], STONE.light, STONE.deep);
    speckle(x, y, 6, [MOSS], 2, 1);
  });
  cell(SOLID_CELL.ruinTop, (x, y) => {
    pen.rect(x, y, 32, 32, STONE.mid);
    speckle(x, y, 30, [STONE.light, STONE.dark]);
    speckle(x, y, 8, [MOSS, "#4f7a3a"], 3, 2);
  });
  cell(SOLID_CELL.iron, (x, y) => {
    pen.rect(x, y, 32, 32, IRON.mid);
    for (let k = 0; k < 32; k += 8) pen.rect(x + k, y, 1, 32, IRON.dark);
    pen.rect(x, y, 32, 1, IRON.light);
    speckle(x, y, 6, [IRON.rust], 2, 1);
  });
  cell(SOLID_CELL.ironDark, (x, y) => {
    pen.rect(x, y, 32, 32, IRON.dark);
    speckle(x, y, 10, [IRON.mid]);
  });
  cell(SOLID_CELL.rope, (x, y) => {
    pen.rect(x, y, 32, 32, "#c9b27e");
    for (let k = 0; k < 32; k += 2) pen.rect(x, y + k, 32, 1, "#a8925f");
  });
  cell(SOLID_CELL.footing, (x, y) => courses(x, y, 16, 16, CUT.deep, [CUT.mid, CUT.dark], CUT.light, CUT.deep));
  // A training dummy's sacking, and the round target on its chest (rings about the cell's middle).
  cell(SOLID_CELL.sacking, (x, y) => {
    pen.rect(x, y, 32, 32, "#b89a52");
    speckle(x, y, 30, ["#d2b46a", "#97793c"]);
  });
  cell(SOLID_CELL.target, (x, y) => {
    for (const [r, colour] of [[16, "#d8c9a0"], [6, "#9c3b30"], [4, "#d8c9a0"], [2, "#9c3b30"]] as const) {
      pen.rect(x + 16 - r, y + 16 - r, r * 2, r * 2, colour);
    }
  });
}
