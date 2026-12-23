import type { EnemySprite } from "../index.js";

/** Never placed on the overworld yet (a cheat brings it); a small stand-in all the same. */
export const wardenSprite: EnemySprite = {
  sizeTiles: 3,
  draw(px) {
    const stone = "#b3a385", dark = "#7a6d58", glow = "#ffcf7a";
    px(8, 4, 8, 3, stone); px(6, 7, 12, 8, stone); px(9, 8, 2, 2, glow);
    px(4, 8, 3, 9, stone); px(17, 8, 3, 8, stone); px(17, 16, 4, 3, dark);
    px(8, 15, 3, 7, stone); px(13, 15, 3, 7, stone); px(7, 22, 4, 2, dark); px(13, 22, 4, 2, dark);
  },
};
