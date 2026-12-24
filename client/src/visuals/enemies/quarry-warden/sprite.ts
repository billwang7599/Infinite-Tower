import type { EnemySprite } from "../index.js";

/**
 * Never placed on the overworld yet (a cheat brings it); a small stand-in all the same. Its stone is darker than the
 * quarry's pale floor, which hid it at noon, and its tops catch the light, which keeps it off the ground at night.
 */
export const wardenSprite: EnemySprite = {
  sizeTiles: 3,
  draw(px) {
    const stone = "#66656a", lit = "#a3a09a", shade = "#4e4c51", dark = "#38363b", glow = "#ffcf7a";
    px(8, 4, 8, 3, stone); px(8, 4, 8, 1, dark); px(10, 5, 1, 1, glow); px(13, 5, 1, 1, glow);
    px(6, 7, 12, 8, stone); px(6, 7, 12, 1, lit); px(6, 13, 12, 2, shade); px(9, 8, 2, 2, glow);
    px(4, 8, 3, 9, stone); px(4, 8, 3, 1, lit); px(4, 13, 3, 4, shade);
    px(17, 8, 3, 8, stone); px(17, 8, 3, 1, lit); px(17, 13, 3, 3, shade); px(17, 16, 4, 3, dark);
    px(8, 15, 3, 7, stone); px(13, 15, 3, 7, stone); px(8, 18, 3, 1, lit); px(13, 18, 3, 1, lit);
    px(7, 22, 4, 2, dark); px(13, 22, 4, 2, dark);
  },
};
