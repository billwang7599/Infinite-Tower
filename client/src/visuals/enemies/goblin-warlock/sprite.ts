import type { Px } from "../../sprites.js";
import type { EnemySprite } from "../index.js";

const skin = "#5f8a3a", skinHi = "#7aa64a", robe = "#3b2a52", robeHi = "#4d3a68", wood = "#5a3c22", eye = "#ffb03a";
const hem = "#8a6a2a", shade = "#281b3a";

/** The staff, in the far hand of the side view (its left) in every view, its wood at `x`. */
function staff(px: Px, x: number): void {
  px(x - 1, 3, 3, 3, "#ff8a3a");       // orb
  px(x, 4, 1, 1, "#ffd08a");
  px(x, 6, 1, 15, wood);
}

/** The cord round it, seen from behind. */
const cord = (px: Px, x: number) => px(x, 17, 8, 1, hem);

function gown(px: Px, x: number): void {
  px(x, 13, 8, 8, robe);
  px(x + 1, 14, 3, 6, robeHi); px(x + 7, 14, 1, 6, shade);
  px(x - 1, 20, 10, 1, hem);
  px(x + 1, 21, 2, 2, skin); px(x + 5, 21, 2, 2, skin); // feet
}

export const goblinSprite: EnemySprite = {
  sizeTiles: 1.4,
  headTopPx: 4,
  draw(px) {
    staff(px, 19);
    px(9, 4, 7, 4, robe);                // hood
    px(8, 7, 2, 1, robe);
    px(10, 8, 6, 5, skin);               // face
    px(11, 9, 3, 1, skinHi);
    px(16, 10, 2, 1, skin);              // nose
    px(6, 9, 4, 1, skin); px(5, 8, 1, 1, skin);  // ear
    px(14, 9, 1, 1, eye);
    gown(px, 9);
    px(16, 14, 3, 2, robe);              // staff arm
    px(18, 14, 2, 2, skin);              // fist
  },
  views: {
    front(px) {
      staff(px, 20);
      px(8, 4, 8, 4, robe);
      px(8, 8, 8, 1, robe);
      px(9, 8, 6, 5, skin);
      px(6, 9, 3, 1, skin); px(5, 8, 1, 1, skin);
      px(15, 9, 3, 1, skin); px(18, 8, 1, 1, skin);
      px(11, 9, 2, 1, skinHi);
      px(11, 10, 2, 2, skinHi);          // nose, end on
      px(10, 9, 1, 1, eye); px(13, 9, 1, 1, eye);
      gown(px, 8);
      px(16, 14, 3, 2, robe);            // staff arm
      px(19, 14, 2, 2, skin);
      px(6, 14, 2, 3, robe); px(6, 17, 2, 1, skin); // the other
    },
    frontQuarter(px) {
      staff(px, 20);
      px(8, 4, 8, 4, robe);
      px(8, 7, 2, 2, robe);
      px(10, 8, 6, 5, skin);
      px(6, 9, 4, 1, skin); px(5, 8, 1, 1, skin);
      px(13, 10, 3, 1, skinHi); px(16, 10, 1, 1, skin); // nose
      px(12, 9, 1, 1, eye); px(15, 9, 1, 1, eye);
      gown(px, 9);
      px(16, 14, 4, 2, robe);            // staff arm
      px(19, 14, 2, 2, skin);
      px(8, 14, 2, 3, robe); px(8, 17, 2, 1, skin); // the other
    },
    backQuarter(px) {
      staff(px, 19);
      px(8, 4, 8, 4, robe);              // hood
      px(8, 8, 7, 4, robe); px(9, 5, 3, 6, robeHi); px(9, 12, 6, 1, shade);
      px(15, 8, 1, 4, skin);             // cheek, past the hood
      px(16, 10, 1, 1, skin);            // nose
      px(4, 9, 4, 1, skin); px(3, 8, 1, 1, skin);
      gown(px, 9); cord(px, 9);
      px(17, 14, 1, 2, robe);
      px(18, 14, 2, 2, skin);
      px(15, 14, 2, 3, robe); px(15, 17, 2, 1, skin); // the other
    },
    back(px) {
      staff(px, 3);
      px(8, 4, 8, 8, robe); px(9, 5, 3, 6, robeHi); px(9, 12, 6, 1, shade); // the hood hides the head
      px(5, 9, 3, 1, skin); px(4, 8, 1, 1, skin);
      px(16, 9, 3, 1, skin); px(19, 8, 1, 1, skin);
      gown(px, 8); cord(px, 8);
      px(5, 14, 3, 2, robe);             // staff arm
      px(3, 14, 2, 2, skin);
      px(16, 14, 2, 3, robe); px(16, 17, 2, 1, skin); // the other
    },
  },
};
