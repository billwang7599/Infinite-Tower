/**
 * The colours of your conversation bust: the chibi's own (look/palette.ts), a little richer where a big picture
 * needs it. Six tones each, outline to shine, turning in hue as they darken so shade reads as colour and not as grey.
 */
import type { Look } from "@infinite-tower/shared";
import { ACCENTS, EYES, FIXED, SKIN, type Ramp } from "../look/palette.js";

export { ACCENTS, EYES, SKIN };

/** Every colour a player's hair can be: their chibi's, richer; the light ones a tone up, to be as light as it is. */
export const PLAYER_HAIRS = {
  black: ["#0f0f19", "#1b1c29", "#2a2c3d", "#3a3d50", "#5a6079", "#8f97b0"],
  brown: ["#20131a", "#3b2628", "#553c36", "#735548", "#97745e", "#caa88c"],
  blonde: ["#574130", "#99794f", "#c9ae7c", "#dfcb9b", "#f0e5bf", "#fffbec"],
  red: ["#2a0d13", "#50191f", "#732829", "#94403b", "#ba6351", "#e3a085"],
  pink: ["#512c3b", "#936073", "#c08c9d", "#d9a9b8", "#ecccd4", "#fdeef0"],
  silver: ["#393e4a", "#727a8c", "#a9b0bf", "#c8cdd8", "#e4e7ee", "#ffffff"],
  blue: ["#101a2e", "#223457", "#385080", "#4e6a9c", "#7594c0", "#afc6e0"],
  green: ["#0d201f", "#1a3b37", "#2a544d", "#3e7065", "#629083", "#a3c9b8"],
} as const satisfies Record<Look["hairColor"], Ramp>;

export const CLOTH = {
  slate: ["#0e1220", "#1b2338", "#29354f", "#3b4a69", "#566a8c", "#8597b4"],
  linen: ["#3b3138", "#7a6a68", "#ab9d92", "#d4cabb", "#eee7da", "#ffffff"],
  leather: ["#170d0e", "#2f1c18", "#4a2f24", "#674634", "#8a644a", "#b89270"],
} as const satisfies Record<string, Ramp>;

export const METAL = {
  brass: ["#2b1a0c", "#5b3d18", "#8a6428", "#bb913e", "#e2c06a", "#fff0b8"],
} as const satisfies Record<string, Ramp>;

export const LINE = FIXED.line;
