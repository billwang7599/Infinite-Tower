import type { EnemySprite } from "../index.js";

/** The colours of its picture: another kind on the same body brings its own. */
export const WOLF_COLOURS = { fur: "#7c7a76", furHi: "#9c9a95", dark: "#484643", pale: "#bdb7ab", nose: "#17171b", eye: "#d9a83a" };


export const wolfSpriteIn = ({ fur, furHi, dark, pale, nose, eye }: typeof WOLF_COLOURS): EnemySprite => ({
  sizeTiles: 1.7,
  headTopPx: 6,
  draw(px) {
    px(1, 9, 2, 2, dark); px(2, 10, 3, 2, dark);     // tail, raised
    px(4, 11, 12, 6, fur);                           // body
    px(5, 11, 10, 2, furHi);
    px(6, 10, 8, 1, dark);                           // ruff along the back
    px(12, 14, 5, 3, pale);                          // chest
    px(15, 8, 5, 6, fur);                            // head
    px(15, 6, 2, 2, dark); px(18, 6, 2, 2, dark);    // ears
    px(19, 11, 4, 3, pale);                          // snout
    px(22, 11, 1, 1, nose);
    px(19, 14, 3, 1, pale);                          // jaw
    px(18, 9, 1, 1, eye);
    px(5, 17, 2, 5, dark); px(8, 17, 2, 5, fur);     // legs
    px(13, 17, 2, 5, dark); px(15, 17, 2, 5, fur);
  },
  views: {
    front(px) {
      px(8, 11, 8, 6, fur);
      px(8, 11, 8, 2, furHi);
      px(9, 15, 6, 2, pale);
      px(9, 8, 6, 7, fur);
      px(9, 6, 2, 2, dark); px(13, 6, 2, 2, dark);
      px(10, 9, 1, 1, eye); px(13, 9, 1, 1, eye);
      px(10, 11, 4, 3, pale);            // snout, end on
      px(11, 11, 2, 1, nose);
      px(8, 17, 2, 5, fur); px(14, 17, 2, 5, fur);
      px(10, 17, 1, 4, dark); px(13, 17, 1, 4, dark); // hind legs, behind
    },
    frontQuarter(px) {
      px(3, 9, 2, 2, dark); px(4, 10, 3, 2, dark);
      px(9, 17, 2, 5, dark); px(16, 17, 2, 5, dark);
      px(6, 11, 10, 6, fur);
      px(6, 11, 9, 2, furHi);
      px(7, 10, 7, 1, dark);
      px(11, 14, 4, 3, pale);
      px(13, 8, 6, 6, fur);
      px(13, 6, 2, 2, dark); px(17, 6, 2, 2, dark);
      px(15, 9, 1, 1, eye); px(18, 9, 1, 1, eye);
      px(16, 11, 4, 3, pale);
      px(18, 11, 2, 1, nose);
      px(16, 14, 3, 1, pale);
      px(6, 17, 2, 5, fur); px(13, 17, 2, 5, fur);
    },
    backQuarter(px) {
      px(13, 6, 2, 2, dark); px(17, 6, 2, 2, dark);
      px(13, 8, 6, 6, fur);
      px(19, 11, 2, 3, pale);
      px(20, 11, 1, 1, nose);
      px(18, 9, 1, 1, eye);
      px(13, 17, 2, 5, dark); px(16, 17, 2, 5, fur);
      px(6, 11, 11, 6, fur);
      px(7, 11, 9, 2, furHi);
      px(9, 10, 6, 1, dark);
      px(6, 17, 2, 5, dark); px(10, 17, 2, 5, fur);
      px(4, 9, 2, 2, dark); px(5, 10, 3, 3, dark);
    },
    back(px) {
      px(9, 6, 2, 2, dark); px(13, 6, 2, 2, dark);
      px(9, 8, 6, 3, fur);
      px(8, 11, 8, 6, fur);
      px(8, 11, 8, 2, furHi);
      px(8, 17, 2, 5, fur); px(14, 17, 2, 5, fur);
      px(10, 17, 1, 4, dark); px(13, 17, 1, 4, dark); // forelegs, behind
      px(12, 9, 2, 2, dark); px(11, 10, 2, 5, dark); // tail
    },
  },
});

export const wolfSprite = wolfSpriteIn(WOLF_COLOURS);
