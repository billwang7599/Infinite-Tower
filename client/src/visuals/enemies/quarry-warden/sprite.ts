import type { Px } from "../../sprites.js";
import type { EnemySprite } from "../index.js";

const stone = "#66656a", lit = "#a3a09a", shade = "#4e4c51", dark = "#38363b", glow = "#ffcf7a";

/** The head from `x`, `w` wide, under its dark brow; an eye at each of `eyes`. */
function head(px: Px, x: number, w: number, eyes: number[]): void {
  px(x, 4, w, 3, stone); px(x, 4, w, 1, dark);
  for (const eye of eyes) px(eye, 5, 1, 1, glow);
}

function trunk(px: Px, x: number, w: number): void {
  px(x, 7, w, 8, stone); px(x, 7, w, 1, lit); px(x, 13, w, 2, shade);
}

/** The glowing core in its chest, from the side only its edge. */
const core = (px: Px, x: number, w: number) => px(x, 8, w, 2, glow);

/** A leg from `x`, its foot from `footX`. */
function leg(px: Px, x: number, footX: number): void {
  px(x, 15, 3, 7, stone); px(x, 18, 3, 1, lit); px(footX, 22, 4, 2, dark);
}

/** The leg on the far side, in the near one's shade. */
function farLeg(px: Px, x: number, footX: number): void {
  px(x, 15, 3, 7, shade); px(footX, 22, 4, 2, dark);
}

/** An arm hanging from `x`, its fist from `fistX`. */
function arm(px: Px, x: number, fistX: number): void {
  px(x, 8, 3, 8, stone); px(x, 8, 3, 1, lit); px(x, 13, 3, 3, shade); px(fistX, 16, 4, 3, dark);
}

/** The near arm, hanging over the body: a wide shoulder block, its edge in shade so it stands off the chest. */
function nearArm(px: Px, x: number): void {
  px(x - 1, 8, 6, 8, shade); px(x, 8, 4, 8, stone); px(x - 1, 7, 6, 2, lit); px(x, 13, 4, 3, shade); px(x - 1, 16, 6, 3, dark);
}

/** The blocks of its back, laid like a wall: a joint at `upper` in the top course, two at `lower` in the one under. */
function backBlocks(px: Px, x: number, w: number, upper: number, lower: readonly [number, number]): void {
  px(x, 6, w, 2, lit); px(x, 10, w, 1, dark); px(upper, 8, 1, 2, dark);
  for (const joint of lower) px(joint, 11, 1, 2, dark);
}

/**
 * Never placed on the overworld yet (a cheat brings it); a small stand-in all the same. Its stone is darker than the
 * quarry's pale floor, which hid it at noon, and its tops catch the light, which keeps it off the ground at night.
 */
export const wardenSprite: EnemySprite = {
  sizeTiles: 3,
  headTopPx: 4,
  draw(px) {
    px(16, 9, 2, 6, shade); px(16, 15, 4, 3, dark); // the far arm, ahead of it
    farLeg(px, 13, 14);
    leg(px, 8, 9);
    head(px, 11, 7, [16]);
    trunk(px, 7, 10);
    core(px, 16, 1);
    nearArm(px, 9);
  },
  views: {
    front(px) {
      head(px, 8, 8, [9, 14]);
      trunk(px, 6, 12);
      core(px, 11, 2);
      arm(px, 4, 3); arm(px, 17, 17);
      leg(px, 8, 7); leg(px, 13, 13);
    },
    frontQuarter(px) {
      px(17, 8, 2, 7, shade); px(17, 8, 2, 1, lit); px(17, 15, 3, 3, dark); // the far arm
      farLeg(px, 13, 13);
      leg(px, 8, 8);
      head(px, 10, 8, [12, 16]);
      trunk(px, 6, 12);
      core(px, 13, 2);
      nearArm(px, 5);
    },
    backQuarter(px) {
      px(4, 8, 2, 7, shade); px(4, 8, 2, 1, lit); px(3, 15, 3, 3, dark); // the far arm
      farLeg(px, 8, 7);
      leg(px, 13, 13);
      head(px, 10, 7, [16]);
      trunk(px, 6, 12);
      backBlocks(px, 6, 8, 10, [8, 12]);
      nearArm(px, 14);
    },
    back(px) {
      head(px, 8, 8, []);
      trunk(px, 6, 12);
      arm(px, 4, 3); arm(px, 17, 17);
      backBlocks(px, 7, 10, 12, [9, 14]);
      leg(px, 8, 7); leg(px, 13, 13);
    },
  },
};
