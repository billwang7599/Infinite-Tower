/**
 * The colours of the conversation portraits: the chibi's own (look/palette.ts), a little richer where a big picture
 * needs it. Six tones each, outline to shine, turning in hue as they darken so shade reads as colour and not as grey.
 */
import { ACCENTS, EYES, FIXED, HAIR, SKIN, type Ramp } from "../look/palette.js";

export { ACCENTS, EYES, SKIN };

export const HAIRS = {
  black: ["#0f0f19", "#1b1c29", "#2a2c3d", "#3a3d50", "#5a6079", "#8f97b0"],
  blonde: ["#4a3427", "#86694a", "#b0976c", "#d2bf92", "#ebdfb8", "#fffaea"],
  brown: ["#20131a", "#3b2628", "#553c36", "#735548", "#97745e", "#caa88c"],
  silver: HAIR.silver,
} as const satisfies Record<string, Ramp>;

export const CLOTH = {
  slate: ["#0e1220", "#1b2338", "#29354f", "#3b4a69", "#566a8c", "#8597b4"],
  oxblood: ["#1b0810", "#38111f", "#551c2b", "#742c37", "#944746", "#c07f6c"],
  oxbloodLit: ["#26070f", "#4d1020", "#7c1c2e", "#a53240", "#c9554f", "#eb9c80"],
  ash: ["#1c1c25", "#373944", "#535662", "#717683", "#9297a3", "#bcc1cb"],
  moss: ["#0f1512", "#1e2a1e", "#2f3f2b", "#455838", "#64774c", "#92a270"],
  chalk: ["#373549", "#74738a", "#a5a7b7", "#d0d2d8", "#eceded", "#ffffff"],
  linen: ["#3b3138", "#7a6a68", "#ab9d92", "#d4cabb", "#eee7da", "#ffffff"],
  leather: ["#170d0e", "#2f1c18", "#4a2f24", "#674634", "#8a644a", "#b89270"],
  fur: ["#2a1d1c", "#4d3830", "#735847", "#9b7d62", "#c3a785", "#e7d4b2"],
} as const satisfies Record<string, Ramp>;

export const METAL = {
  gold: ["#38200b", "#6f4413", "#a8711f", "#dba433", "#f6d063", "#fff4b8"],
  brass: ["#2b1a0c", "#5b3d18", "#8a6428", "#bb913e", "#e2c06a", "#fff0b8"],
} as const satisfies Record<string, Ramp>;

export const LINE = FIXED.line;
