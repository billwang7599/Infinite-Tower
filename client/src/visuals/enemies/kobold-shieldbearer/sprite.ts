import type { Px } from "../../sprites.js";
import type { EnemySprite } from "../index.js";
import { drawnKobold } from "../kobold-swordsman/sprite.js";

const kobold = drawnKobold("#2f4466", { width: 1, top: 2, steel: "#d6dde3" });

const wood = "#7a5636", grain = "#5e4129", rim = "#6f7378", boss = "#a3a7ab";

/** The shield on its right arm, carried turned a little forward: whole from the side, narrower as it turns away. */
function shield(px: Px, x: number, width: number): void {
  px(x + 1, 12, width - 2, 1, rim); px(x, 13, width, 5, wood); px(x + 1, 18, width - 2, 1, rim);
  px(x, 13, 1, 5, rim); px(x + width - 1, 13, 1, 5, rim);
}

export const koboldShieldbearerSprite: EnemySprite = {
  sizeTiles: kobold.sizeTiles,
  headTopPx: kobold.headTopPx,
  draw(px) {
    kobold.draw(px);
    shield(px, 8, 7);
    px(10, 14, 1, 3, grain); px(12, 14, 1, 3, grain);
    px(11, 15, 1, 1, boss);
  },
  views: {
    front(px) {
      kobold.views.front!(px);
      shield(px, 4, 5);
      px(6, 14, 1, 3, grain);
      px(6, 15, 1, 1, boss);
    },
    frontQuarter(px) {
      kobold.views.frontQuarter!(px);
      shield(px, 6, 6);
      px(8, 14, 1, 3, grain);
      px(9, 15, 1, 1, boss);
    },
    backQuarter(px) {
      kobold.views.backQuarter!(px);
      shield(px, 12, 5);
      px(14, 14, 1, 3, grain);
      px(14, 15, 1, 1, boss);
    },
    back(px) {
      kobold.views.back!(px);
      px(17, 12, 2, 1, rim); px(17, 13, 1, 5, wood); px(18, 13, 1, 5, rim); px(17, 18, 2, 1, rim); // shield, edge on
    },
  },
};
