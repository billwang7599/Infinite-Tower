import type { Px } from "../../sprites.js";
import type { EnemySprite } from "../index.js";

interface Blade { width: number; top: number; steel: string }

const scales = "#56704a", scalesHi = "#6f8a5c", dark = "#2e3b29", bone = "#d8cba4", eye = "#f2c84a", nose = "#140c08";

/** The sword, held up in the far hand of the side view (its left) in every view, its blade at `x`. */
function sword(px: Px, x: number, { width, top, steel }: Blade): void {
  px(x, top, width, 14 - top, steel);   // blade
  px(x - 2, 13, 5, 1, "#b8913a");       // guard
  px(x - 1, 14, 2, 2, dark);            // grip + fist
}

function legs(px: Px): void {
  px(9, 19, 2, 4, dark); px(13, 19, 2, 4, dark);
}

function tunic(px: Px, cloth: string): void {
  px(8, 12, 8, 7, cloth);
  px(8, 17, 8, 1, dark);                // belt
}

/** Both horns sweep back: turned a quarter, the near one lies behind the head and the far one over it. */
function quarterHorns(px: Px): void {
  px(7, 5, 3, 1, bone); px(6, 4, 1, 1, bone);
  px(13, 5, 2, 1, bone); px(12, 4, 1, 1, bone);
}

function endHorns(px: Px): void {
  px(8, 5, 2, 1, bone); px(7, 4, 1, 1, bone);
  px(14, 5, 2, 1, bone); px(16, 4, 1, 1, bone);
}

function skull(px: Px): void {
  px(8, 6, 8, 6, scales);
  px(9, 7, 4, 2, scalesHi);
}

export const drawnKobold = (cloth: string, blade: Blade): Required<EnemySprite> => ({
  sizeTiles: 1.6,
  headTopPx: 4,
  draw(px) {
    sword(px, 19, blade);
    px(7, 5, 3, 1, bone); px(6, 4, 1, 1, bone); // horn
    px(8, 6, 7, 6, scales);              // head
    px(9, 7, 4, 2, scalesHi);
    px(14, 8, 4, 3, scales);             // snout
    px(7, 12, 1, 1, dark); px(7, 14, 1, 1, dark); // ridge
    px(17, 8, 1, 1, nose);
    px(12, 7, 1, 1, eye);
    tunic(px, cloth);
    px(14, 13, 4, 2, scales);            // sword arm
    px(5, 17, 3, 1, scales); px(3, 18, 2, 1, scales); // tail
    legs(px);
  },
  views: {
    front(px) {
      sword(px, 18, blade);
      endHorns(px);
      px(8, 6, 8, 6, scales);
      px(9, 6, 6, 1, scalesHi);
      px(10, 8, 4, 3, scalesHi);         // snout, end on
      px(11, 8, 2, 1, nose);
      px(9, 7, 1, 1, eye); px(14, 7, 1, 1, eye);
      tunic(px, cloth);
      px(16, 13, 1, 2, scales);          // sword arm
      px(6, 13, 2, 4, scales);           // the other
      legs(px);
    },
    frontQuarter(px) {
      sword(px, 20, blade);
      quarterHorns(px);
      px(5, 17, 3, 1, scales); px(4, 18, 1, 1, scales); // tail
      px(8, 6, 8, 6, scales);
      px(9, 7, 2, 2, scalesHi);
      px(13, 8, 4, 3, scalesHi);         // snout
      px(16, 8, 1, 1, nose);
      px(11, 7, 1, 1, eye); px(14, 7, 1, 1, eye);
      tunic(px, cloth);
      px(16, 13, 3, 2, scales);          // sword arm
      px(8, 13, 2, 4, scales);           // the other
      legs(px);
    },
    backQuarter(px) {
      sword(px, 18, blade);
      px(16, 8, 1, 3, scales);           // snout, past the cheek
      skull(px);
      quarterHorns(px);
      tunic(px, cloth);
      px(16, 13, 1, 2, scales);          // sword arm
      px(14, 13, 2, 4, scales);          // the other
      px(9, 12, 1, 1, dark); px(9, 14, 1, 1, dark); // ridge
      px(7, 17, 3, 2, scales); px(5, 18, 2, 1, scales); // tail
      legs(px);
    },
    back(px) {
      sword(px, 6 - blade.width, blade);
      skull(px);
      endHorns(px);
      tunic(px, cloth);
      px(7, 13, 1, 2, scales);           // sword arm
      px(16, 13, 2, 4, scales);          // the other
      px(11, 12, 2, 1, dark); px(11, 14, 2, 1, dark); // ridge
      legs(px);
      px(11, 16, 2, 4, scales); px(12, 20, 1, 1, scales); // tail
    },
  },
});

export const koboldSprite = drawnKobold("#6e2f2a", { width: 1, top: 2, steel: "#d6dde3" });
