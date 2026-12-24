/**
 * The ramps the new people are coloured from, six tones each, outline to shine. Every step turns in hue as it darkens
 * (skin to rose, cloth to violet or blue, gold to brown), so shade reads as colour and not as grey.
 */
import { ITEM_RAMPS } from "../items/items.js";
import { ACCENTS, EYES, FIXED, HAIR, SKIN, type Ramp } from "../look/palette.js";

export const PEOPLE_RAMPS = {
  ...FIXED,
  // Hair.
  raven: ["#13121f", "#212133", "#2f3248", "#434a64", "#717f9f", "#b3c0d6"],
  flaxen: ["#4a2f22", "#86583a", "#b98a52", "#deb975", "#f3dc9f", "#fff6d2"],
  hoar: ["#33364a", "#5f6780", "#8d96ac", "#b9c0cf", "#dde1ea", "#fbfcff"],
  ashen: ["#2f2c35", "#57535f", "#827e87", "#aaa6a9", "#cfccc9", "#f1efe8"],
  // Skin: rose shade, so a face is never grey.
  fair: ["#7e2f38", "#c9696a", "#f0a792", "#fddcc4", "#fff0df", "#fffaf3"],
  pale: ["#7d3442", "#c87a80", "#f1b3ab", "#fde6da", "#fff5ee", "#ffffff"],
  tan: ["#6b2a22", "#ab5a48", "#d58d6e", "#f0be98", "#fad9b9", "#ffeedd"],
  umber: ["#3f1a1a", "#733a2e", "#9d5f42", "#bf855b", "#d9a679", "#efc9a0"],
  tanBlush: ["#6b2a22", "#ab5a48", "#d58d6e", "#e39c7c", "#e8a585", "#ffeedd"],
  umberBlush: ["#3f1a1a", "#733a2e", "#9d5f42", "#b4704b", "#bd744f", "#efc9a0"],
  // Cloth.
  navy: ["#121426", "#232842", "#354063", "#4a5c86", "#6a84ab", "#a0b8d3"],
  coal: ["#14131d", "#252634", "#373949", "#4e5162", "#6c7183", "#989eac"],
  dove: ["#29283a", "#4c4a62", "#747289", "#9d9cab", "#c5c4cc", "#e9e8ea"],
  cream: ["#4b3840", "#8a6f6c", "#bfa793", "#e6d6bb", "#f7eeda", "#ffffff"],
  scarlet: ["#2e0716", "#5e0d26", "#96152f", "#cf2738", "#ec5a4c", "#ffab8a"],
  wine: ["#1f0616", "#410e25", "#661a31", "#8e2b3c", "#b34e50", "#dc8c7c"],
  fern: ["#0f1914", "#1f3125", "#324a33", "#4c6943", "#728c5a", "#a7b981"],
  rust: ["#2f0d0e", "#662013", "#a33f18", "#dc6c25", "#f79d4a", "#ffd596"],
  gilt: ["#3b1d0a", "#774012", "#b5741c", "#e6ab32", "#fbd767", "#fff6bd"],
  hide: ["#1c0e10", "#3a2019", "#5b3524", "#7f5033", "#a5734a", "#d0a273"],
  bark: ["#140b10", "#281719", "#3e2622", "#59392d", "#7b5440", "#a77e5f"],
  fur: ["#2a1d1c", "#4d3830", "#735847", "#9b7d62", "#c3a785", "#e7d4b2"],
  blade: ["#1a2036", "#3a4763", "#64759a", "#99abc6", "#ccd9e8", "#ffffff"],
  oak: ["#22110c", "#452616", "#6b4022", "#956032", "#bd884d", "#e2b87c"],
  sack: ["#231a18", "#463729", "#6d5a40", "#978059", "#bda679", "#dfcca2"],
  // The kobold.
  scale: ["#14201f", "#2a4238", "#476449", "#6f8a55", "#9fb06c", "#d2d694"],
  belly: ["#3a2622", "#6d5140", "#a08460", "#cdb585", "#e8d8aa", "#faf1cf"],
  horn: ["#2b1d1e", "#574339", "#8b745a", "#bfa884", "#e2d3ae", "#fbf5db"],
  ember: ["#3a1206", "#8a3a0a", "#d47a12", "#f7bd2c", "#ffe676", "#fffbd0"],
} as const satisfies Record<string, Ramp>;

export type RampName = keyof typeof PEOPLE_RAMPS;
export { ACCENTS, EYES, HAIR, ITEM_RAMPS, SKIN };
