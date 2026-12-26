import type { Px } from "../../sprites.js";
import type { EnemySprite } from "../index.js";

/** The colours of its picture: another kind on the same body brings its own. */
export const LURKER_COLOURS = { hide: "#56604e", hideHi: "#6d7862", moss: "#7f8848", dark: "#2a302c", belly: "#a09979", eye: "#c8e05a", tooth: "#d6cfa8" };

export const lurkerSpriteIn = ({ hide, hideHi, moss, dark, belly, eye, tooth }: typeof LURKER_COLOURS): EnemySprite => {
  const foreleg = (px: Px, x: number, footX = x): void => {
    px(x, 17, 3, 3, hide); px(footX, 20, 4, 1, dark);
  };
  return {
    sizeTiles: 2.2,
    headTopPx: 9,
    draw(px) {
      px(0, 15, 3, 2, dark); px(2, 14, 4, 3, hide); // tail
      px(4, 11, 13, 7, hide);
      px(5, 12, 11, 2, hideHi);
      px(6, 10, 3, 2, moss); px(10, 9, 3, 3, moss); px(14, 10, 2, 2, moss);
      px(6, 16, 10, 2, belly);
      px(16, 12, 7, 4, hide);              // head
      px(16, 11, 4, 1, dark);
      px(18, 10, 2, 2, eye);
      px(17, 16, 6, 1, belly);
      px(19, 15, 1, 1, tooth); px(21, 15, 1, 1, tooth);
      foreleg(px, 13);
      px(5, 17, 3, 2, hide);
    },
    views: {
      front(px) {
        px(5, 11, 14, 7, hide);
        px(5, 12, 14, 2, hideHi);
        px(5, 10, 2, 2, moss); px(10, 9, 3, 2, moss); px(17, 10, 2, 2, moss);
        px(7, 12, 10, 4, hide);            // head, before the body
        px(9, 11, 6, 1, dark);
        px(7, 10, 2, 2, eye); px(15, 10, 2, 2, eye);
        px(8, 16, 8, 1, belly);
        px(8, 15, 1, 1, tooth); px(10, 15, 1, 1, tooth); px(13, 15, 1, 1, tooth); px(15, 15, 1, 1, tooth);
        foreleg(px, 5, 4); foreleg(px, 16);
      },
      frontQuarter(px) {
        px(2, 15, 2, 2, dark); px(3, 14, 3, 3, hide);
        foreleg(px, 17);
        px(5, 11, 13, 7, hide);
        px(5, 12, 12, 2, hideHi);
        px(6, 10, 3, 2, moss); px(9, 9, 3, 3, moss); px(15, 10, 2, 2, moss);
        px(6, 16, 10, 2, belly);
        px(13, 12, 8, 4, hide);
        px(13, 11, 7, 1, dark);
        px(13, 10, 2, 2, eye); px(18, 10, 2, 2, eye);
        px(14, 16, 7, 1, belly);
        px(15, 15, 1, 1, tooth); px(17, 15, 1, 1, tooth); px(20, 15, 1, 1, tooth);
        foreleg(px, 10);
        px(5, 17, 3, 2, hide);
      },
      backQuarter(px) {
        px(14, 12, 7, 4, hide);
        px(16, 11, 3, 1, dark);
        px(18, 10, 2, 2, eye);
        px(16, 16, 5, 1, belly);
        px(20, 15, 1, 1, tooth);
        foreleg(px, 16);
        px(5, 11, 13, 7, hide);
        px(6, 12, 11, 2, hideHi);
        px(6, 10, 3, 2, moss); px(10, 9, 3, 3, moss); px(14, 10, 2, 2, moss);
        px(5, 17, 3, 2, hide);
        foreleg(px, 11);
        px(4, 14, 4, 3, hideHi); px(3, 16, 3, 2, dark);
      },
      back(px) {
        px(8, 10, 2, 1, dark); px(14, 10, 2, 1, dark); // the eyes' lids
        px(5, 11, 14, 7, hide);
        px(6, 12, 12, 2, hideHi);
        px(6, 10, 2, 2, moss); px(11, 9, 3, 3, moss); px(16, 10, 2, 2, moss);
        foreleg(px, 5, 4); foreleg(px, 16);
        px(10, 13, 4, 4, hideHi); px(11, 16, 2, 4, dark); // tail
      },
    },
  };
};

export const lurkerSprite = lurkerSpriteIn(LURKER_COLOURS);
