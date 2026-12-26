/**
 * The colours of your conversation bust: the chibi's own (look/palette.ts), a little richer where a big picture
 * needs it. Six tones each, outline to shine, turning in hue as they darken so shade reads as colour and not as grey.
 */
import { ACCENTS, EYES, FIXED, PLAYER_HAIRS, SKIN, type Ramp } from "../look/palette.js";

export { ACCENTS, EYES, PLAYER_HAIRS, SKIN };

export const CLOTH = {
  slate: ["#0e1220", "#1b2338", "#29354f", "#3b4a69", "#566a8c", "#8597b4"],
  linen: ["#3b3138", "#7a6a68", "#ab9d92", "#d4cabb", "#eee7da", "#ffffff"],
  leather: ["#170d0e", "#2f1c18", "#4a2f24", "#674634", "#8a644a", "#b89270"],
} as const satisfies Record<string, Ramp>;

export const METAL = {
  brass: ["#2b1a0c", "#5b3d18", "#8a6428", "#bb913e", "#e2c06a", "#fff0b8"],
} as const satisfies Record<string, Ramp>;

export const LINE = FIXED.line;
