import type { Px } from "../../sprites.js";
import type { EnemySprite } from "../index.js";

const white = "#e9e2d0", shade = "#c9c0aa", red = "#c0392b", beak = "#e0a030", eye = "#141414";

function legs(px: Px, near: number, far: number): void {
  px(near, 19, 1, 3, beak); px(far, 19, 1, 3, beak);
}

export const chickenSprite: EnemySprite = {
  sizeTiles: 1,
  headTopPx: 5,
  draw(px) {
    px(5, 9, 3, 4, white);               // tail
    px(7, 12, 10, 7, white);
    px(9, 13, 5, 3, shade);              // wing
    px(15, 7, 4, 6, white);              // head
    px(16, 5, 2, 2, red);
    px(19, 9, 2, 1, beak);
    px(18, 11, 1, 2, red);
    px(17, 8, 1, 1, eye);
    legs(px, 10, 14);
  },
  views: {
    front(px) {
      px(8, 12, 8, 7, white);
      px(8, 13, 1, 3, shade); px(15, 13, 1, 3, shade);
      px(10, 7, 4, 6, white);
      px(11, 5, 2, 2, red);
      px(10, 8, 1, 1, eye); px(13, 8, 1, 1, eye);
      px(11, 9, 2, 1, beak);
      px(11, 11, 2, 2, red);
      legs(px, 10, 13);
    },
    frontQuarter(px) {
      px(6, 9, 3, 4, white);
      px(7, 12, 9, 7, white);
      px(8, 13, 4, 3, shade);
      px(13, 7, 4, 6, white);
      px(14, 5, 2, 2, red);
      px(14, 8, 1, 1, eye); px(16, 8, 1, 1, eye);
      px(16, 9, 2, 1, beak);
      px(15, 11, 2, 2, red);
      legs(px, 10, 13);
    },
    backQuarter(px) {
      px(14, 7, 4, 6, white);
      px(15, 5, 2, 2, red);
      px(18, 9, 1, 1, beak);
      px(8, 12, 9, 7, white);
      px(11, 13, 4, 3, shade);
      px(6, 9, 4, 5, white);
      legs(px, 10, 13);
    },
    back(px) {
      px(10, 7, 4, 6, white);
      px(11, 5, 2, 2, red);
      px(8, 12, 8, 7, white);
      px(8, 13, 1, 3, shade); px(15, 13, 1, 3, shade);
      px(10, 8, 4, 1, shade); px(9, 9, 6, 5, white); px(10, 14, 4, 1, shade); // tail, over the neck
      legs(px, 10, 13);
    },
  },
};
