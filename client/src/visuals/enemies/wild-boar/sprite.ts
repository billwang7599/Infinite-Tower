import type { Px } from "../../sprites.js";
import type { EnemySprite } from "../index.js";

/** The colours of its picture: another kind on the same body brings its own. */
export const BOAR_COLOURS = { hide: "#5e5146", hideHi: "#776758", dark: "#352c29", snout: "#b77a6a", tusk: "#efe6cf", eye: "#140c08", nostril: "#5a2e26" };


function pairs(px: Px, xs: number[], y: number, w: number, h: number, color: string): void {
  for (const x of xs) px(x, y, w, h, color);
}

export const boarSpriteIn = ({ hide, hideHi, dark, snout, tusk, eye, nostril }: typeof BOAR_COLOURS): EnemySprite => ({
  sizeTiles: 2,
  headTopPx: 7,
  draw(px) {
    px(3, 10, 1, 3, dark);               // tail
    px(4, 9, 13, 9, hide);               // body
    px(5, 10, 11, 3, hideHi);
    px(5, 8, 11, 2, dark);               // bristly mane
    px(7, 7, 2, 1, dark); px(11, 7, 2, 1, dark);
    px(16, 10, 5, 7, hide);              // head
    px(16, 8, 2, 3, dark);               // ear
    px(19, 11, 1, 1, eye);
    px(21, 13, 2, 3, snout);
    px(22, 14, 1, 1, nostril);
    px(20, 16, 1, 1, tusk); px(21, 15, 1, 1, tusk);
    px(5, 18, 2, 3, dark); px(8, 18, 2, 3, dark);     // legs
    px(13, 18, 2, 3, dark); px(16, 17, 2, 4, dark);
  },
  views: {
    front(px) {
      px(7, 9, 10, 9, hide);
      px(7, 10, 10, 3, hideHi);
      px(11, 7, 2, 3, dark);
      px(9, 10, 6, 7, hide);             // head, before the body
      pairs(px, [8, 14], 8, 2, 3, dark); // ears
      pairs(px, [9, 14], 11, 1, 1, eye);
      px(10, 13, 4, 3, snout);
      pairs(px, [10, 13], 14, 1, 1, nostril);
      pairs(px, [9, 14], 15, 1, 2, tusk);
      pairs(px, [8, 14], 18, 2, 3, dark);
    },
    frontQuarter(px) {
      pairs(px, [6, 9], 18, 2, 3, dark);
      px(5, 9, 12, 9, hide);
      px(6, 10, 10, 3, hideHi);
      px(6, 8, 7, 2, dark); px(7, 7, 2, 1, dark); px(10, 7, 2, 1, dark);
      px(16, 17, 2, 4, dark); px(12, 18, 2, 3, dark);
      px(13, 10, 7, 7, hide);            // head
      pairs(px, [14, 18], 8, 2, 3, dark);
      pairs(px, [15, 19], 11, 1, 1, eye);
      px(17, 13, 4, 3, snout);
      pairs(px, [18, 20], 14, 1, 1, nostril);
      px(16, 15, 1, 2, tusk); px(21, 15, 1, 1, tusk);
    },
    backQuarter(px) {
      px(15, 10, 5, 7, hide);            // head, past the shoulder
      px(20, 13, 1, 3, snout); px(19, 16, 1, 1, tusk);
      px(18, 11, 1, 1, eye);
      px(16, 17, 2, 4, dark); px(13, 18, 2, 3, dark);
      px(5, 9, 12, 9, hide);
      px(8, 10, 8, 3, hideHi);
      px(6, 8, 10, 2, dark); px(8, 7, 2, 1, dark); px(12, 7, 2, 1, dark);
      px(16, 8, 2, 3, dark);             // ear
      px(6, 11, 1, 3, dark);             // tail
      pairs(px, [6, 10], 18, 2, 3, dark);
    },
    back(px) {
      pairs(px, [8, 14], 8, 2, 1, dark); // ears, past the rump
      px(7, 9, 10, 9, hide);
      px(8, 10, 8, 3, hideHi);
      px(9, 8, 6, 2, dark); px(11, 7, 2, 1, dark);
      px(11, 11, 1, 3, dark); px(12, 13, 1, 1, dark); // tail
      pairs(px, [8, 14], 18, 2, 3, dark);
    },
  },
});

export const boarSprite = boarSpriteIn(BOAR_COLOURS);
