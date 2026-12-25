/**
 * The colours of the conversation portraits: the chibi's own (look/palette.ts), a little richer where a big picture
 * needs it. Six tones each, outline to shine, turning in hue as they darken so shade reads as colour and not as grey.
 */
import type { Look } from "@infinite-tower/shared";
import { ACCENTS, EYES, FIXED, HAIR, SKIN, type Ramp } from "../look/palette.js";

export { ACCENTS, EYES, SKIN };

export const HAIRS = {
  black: ["#0f0f19", "#1b1c29", "#2a2c3d", "#3a3d50", "#5a6079", "#8f97b0"],
  blonde: ["#4a3427", "#86694a", "#b0976c", "#d2bf92", "#ebdfb8", "#fffaea"],
  brown: ["#20131a", "#3b2628", "#553c36", "#735548", "#97745e", "#caa88c"],
  silver: HAIR.silver,
} as const satisfies Record<string, Ramp>;

/** Every colour a player's hair can be: their chibi's, richer; the light ones a tone up, to be as light as it is. */
export const PLAYER_HAIRS = {
  black: HAIRS.black,
  brown: HAIRS.brown,
  blonde: ["#574130", "#99794f", "#c9ae7c", "#dfcb9b", "#f0e5bf", "#fffbec"],
  red: ["#2a0d13", "#50191f", "#732829", "#94403b", "#ba6351", "#e3a085"],
  pink: ["#512c3b", "#936073", "#c08c9d", "#d9a9b8", "#ecccd4", "#fdeef0"],
  silver: ["#393e4a", "#727a8c", "#a9b0bf", "#c8cdd8", "#e4e7ee", "#ffffff"],
  blue: ["#101a2e", "#223457", "#385080", "#4e6a9c", "#7594c0", "#afc6e0"],
  green: ["#0d201f", "#1a3b37", "#2a544d", "#3e7065", "#629083", "#a3c9b8"],
} as const satisfies Record<Look["hairColor"], Ramp>;

export const CLOTH = {
  slate: ["#0e1220", "#1b2338", "#29354f", "#3b4a69", "#566a8c", "#8597b4"],
  oxblood: ["#1b0810", "#38111f", "#551c2b", "#742c37", "#944746", "#c07f6c"],
  oxbloodLit: ["#26070f", "#4d1020", "#7c1c2e", "#a53240", "#c9554f", "#eb9c80"],
  ash: ["#1c1c25", "#373944", "#535662", "#717683", "#9297a3", "#bcc1cb"],
  plum: ["#1c0f33", "#37215c", "#543585", "#7750ae", "#a37dd3", "#dcc6f5"],
  moss: ["#0f1512", "#1e2a1e", "#2f3f2b", "#455838", "#64774c", "#92a270"],
  chalk: ["#373549", "#74738a", "#a5a7b7", "#d0d2d8", "#eceded", "#ffffff"],
  linen: ["#3b3138", "#7a6a68", "#ab9d92", "#d4cabb", "#eee7da", "#ffffff"],
  leather: ["#170d0e", "#2f1c18", "#4a2f24", "#674634", "#8a644a", "#b89270"],
} as const satisfies Record<string, Ramp>;

export const METAL = {
  gold: ["#38200b", "#6f4413", "#a8711f", "#dba433", "#f6d063", "#fff4b8"],
  brass: ["#2b1a0c", "#5b3d18", "#8a6428", "#bb913e", "#e2c06a", "#fff0b8"],
} as const satisfies Record<string, Ramp>;

/** Hollis's and Bram's: weathered skin, white hair, and what they wear. */
export const ELDER = {
  hoar: ["#33364a", "#5f6780", "#8d96ac", "#b9c0cf", "#dde1ea", "#fbfcff"],
  tan: ["#6b2a22", "#ab5a48", "#d58d6e", "#f0be98", "#fad9b9", "#ffeedd"],
  umber: ["#3f1a1a", "#733a2e", "#9d5f42", "#bf855b", "#d9a679", "#efc9a0"],
  dove: ["#29283a", "#4c4a62", "#747289", "#9d9cab", "#c5c4cc", "#e9e8ea"],
  coal: ["#14131d", "#252634", "#373949", "#4e5162", "#6c7183", "#989eac"],
  cream: ["#4b3840", "#8a6f6c", "#bfa793", "#e6d6bb", "#f7eeda", "#ffffff"],
  fern: ["#0f1914", "#1f3125", "#324a33", "#4c6943", "#728c5a", "#a7b981"],
  fur: ["#2a1d1c", "#4d3830", "#735847", "#9b7d62", "#c3a785", "#e7d4b2"],
  bark: ["#140b10", "#281719", "#3e2622", "#59392d", "#7b5440", "#a77e5f"],
  hide: ["#1c0e10", "#3a2019", "#5b3524", "#7f5033", "#a5734a", "#d0a273"],
  gilt: ["#3b1d0a", "#774012", "#b5741c", "#e6ab32", "#fbd767", "#fff6bd"],
} as const satisfies Record<string, Ramp>;

export const LINE = FIXED.line;
