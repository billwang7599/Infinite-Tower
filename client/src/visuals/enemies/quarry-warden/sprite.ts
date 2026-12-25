import type { Px } from "../../sprites.js";
import type { EnemySprite } from "../index.js";

const stone = "#66656a", lit = "#a3a09a", shade = "#4e4c51", dark = "#38363b", glow = "#ffcf7a";

function head(px: Px, x: number, eyes: number[]): void {
  px(x, 4, 8, 3, stone); px(x, 4, 8, 1, dark);
  for (const eye of eyes) px(eye, 5, 1, 1, glow);
}

/** Chest and legs; the glowing core's column, when it's on this side of it. */
function trunk(px: Px, core: number | null, coreWidth = 2): void {
  px(6, 7, 12, 8, stone); px(6, 7, 12, 1, lit); px(6, 13, 12, 2, shade);
  if (core !== null) px(core, 8, coreWidth, 2, glow);
}

function legs(px: Px): void {
  px(8, 15, 3, 7, stone); px(13, 15, 3, 7, stone); px(8, 18, 3, 1, lit); px(13, 18, 3, 1, lit);
  px(7, 22, 4, 2, dark); px(13, 22, 4, 2, dark);
}

/** An arm hanging from `x`, its fist from `fistX`. */
function arm(px: Px, x: number, fistX: number): void {
  px(x, 8, 3, 8, stone); px(x, 8, 3, 1, lit); px(x, 13, 3, 3, shade); px(fistX, 16, 4, 3, dark);
}

/**
 * Never placed on the overworld yet (a cheat brings it); a small stand-in all the same. Its stone is darker than the
 * quarry's pale floor, which hid it at noon, and its tops catch the light, which keeps it off the ground at night.
 */
export const wardenSprite: EnemySprite = {
  sizeTiles: 3,
  draw(px) {
    head(px, 8, [10, 13]);
    trunk(px, 9);
    px(4, 8, 3, 9, stone); px(4, 8, 3, 1, lit); px(4, 13, 3, 4, shade);
    arm(px, 17, 17);
    legs(px);
  },
  views: {
    front(px) {
      head(px, 8, [9, 14]);
      trunk(px, 11);
      arm(px, 4, 3); arm(px, 17, 17);
      legs(px);
    },
    frontQuarter(px) {
      head(px, 8, [10, 14]);
      trunk(px, 10);
      arm(px, 4, 3); arm(px, 17, 17);
      legs(px);
    },
    backQuarter(px) {
      head(px, 8, [15]);
      trunk(px, null);
      arm(px, 4, 3); arm(px, 17, 17);
      legs(px);
    },
    back(px) {
      head(px, 8, []);
      trunk(px, null);
      arm(px, 4, 3); arm(px, 17, 17);
      legs(px);
    },
  },
};
