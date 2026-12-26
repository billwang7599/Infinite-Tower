import { CAIRN_WOLF_RAMPS } from "../enemies/cairn-wolf/coat.js";
import { OLD_TUSKER_RAMPS } from "../enemies/old-tusker/coat.js";
import { PALE_LURKER_RAMPS } from "../enemies/pale-lurker/coat.js";

/**
 * Every fighter's colours, as ramps (light / mid / shade) before lighting, after the style sheet's: muted and rich,
 * one family. A fighter's material takes the mid as its colour and the shade as its shade side's tint; its outline is
 * its own darkest tone (tone.ts). Each foe has one accent; the overworld sprites take these same ramps.
 */
export interface FighterRamp { light: string; mid: string; shade: string }

const ramp = (light: string, mid: string, shade: string): FighterRamp => ({ light, mid, shade });

export const FIGHTER_RAMPS = {
  // Shared by everyone.
  leather: ramp("#9a6e4c", "#74513a", "#4f3a30"),
  darkLeather: ramp("#6e5244", "#4f3b33", "#352a28"),
  iron: ramp("#9a9aa0", "#74767f", "#50525e"),
  wood: ramp("#7c6248", "#5e4834", "#40322a"),
  brass: ramp("#d9b46a", "#b48a43", "#7c5e33"),
  bone: ramp("#e8dcbc", "#cbbb96", "#9a8a72"),
  sackcloth: ramp("#8b8271", "#6c6557", "#484137"),
  horn: ramp("#857158", "#5f5040", "#3f3530"),
  eye: ramp("#ffe08a", "#f2c84a", "#b98a2a"),
  pupil: ramp("#2a1d16", "#1a120e", "#0f0a08"),
  mouth: ramp("#8a4a44", "#6a3434", "#4a2428"),

  // Kobolds: earthy scales, an ochre belly, one cloth accent each.
  koboldScales: ramp("#7f8c64", "#5b6847", "#3d4a3c"),
  koboldBelly: ramp("#c9b68e", "#a6936c", "#776a54"),
  koboldRidge: ramp("#6f6a45", "#525236", "#383d2e"),
  koboldRed: ramp("#9a4d44", "#73363a", "#4e282e"),
  greatswordScales: ramp("#887662", "#645748", "#443b32"),
  greatswordAccent: ramp("#7a5a7e", "#5a4060", "#3c2c45"),
  shieldScales: ramp("#7f9686", "#5c7465", "#41554d"),
  shieldBlue: ramp("#5b7fae", "#3f5d8a", "#2c4166"),

  // Beasts. The wolf's greys lean a little warm: the grade and the sky's light pull every grey toward blue. The boar's
  // brown is greyer and yellower than it should look: a noon sun turned a true brown to terracotta, a low one to pink.
  boarHide: ramp("#736a5c", "#4e463b", "#35302a"),
  boarBristle: ramp("#4e423c", "#352c29", "#231e1e"),
  boarBelly: ramp("#9c8a7a", "#7d6c5f", "#554840"),
  boarSnout: ramp("#b08478", "#8c665c", "#634846"),
  boarTusk: ramp("#f0e6cc", "#d8caa6", "#a4967c"),
  wolfCoat: ramp("#868481", "#5e5c5a", "#42403e"),
  wolfPale: ramp("#dcd6cb", "#b8b2a8", "#87827a"),
  wolfSaddle: ramp("#545250", "#3d3c3a", "#292827"),
  wolfDark: ramp("#48454a", "#343231", "#232120"),
  wolfAccent: ramp("#e6c06c", "#c4953f", "#8d672f"),

  // The Bog Lurker, the Goblin Warlock and the Quarry Warden (a barely cool slate: off its warm
  // quarry at noon, and the moon turned any bluer stone periwinkle). The Lurker's hide is a grey bog green, off the
  // grass it's met on and its own yellower moss, and pale enough to stand off its black mire at midnight.
  lurkerHide: ramp("#737e67", "#545e4c", "#38423a"),
  lurkerBelly: ramp("#bdb594", "#a09979", "#6d6753"),
  lurkerMoss: ramp("#959e5c", "#747c45", "#4e5533"),
  lurkerDark: ramp("#3e4640", "#2a302c", "#1c201e"),
  lurkerAccent: ramp("#d8e07a", "#b8c458", "#7e8a3a"),
  goblinSkin: ramp("#86985a", "#637444", "#424e34"),
  goblinRobe: ramp("#7a6596", "#574672", "#3a2f50"),
  goblinAccent: ramp("#f0b060", "#d88a3a", "#9a5e2a"),
  wardenStone: ramp("#939496", "#727376", "#515258"),
  wardenPale: ramp("#b4b5b7", "#959698", "#6a6c72"),
  wardenDark: ramp("#605d61", "#474549", "#313136"),
  wardenAccent: ramp("#ffdc94", "#f0c070", "#b08848"),

  // Kinds on another's body keep their colours beside them.
  ...OLD_TUSKER_RAMPS,
  ...CAIRN_WOLF_RAMPS,
  ...PALE_LURKER_RAMPS,
} as const satisfies Record<string, FighterRamp>;

export type FighterRampName = keyof typeof FIGHTER_RAMPS;
