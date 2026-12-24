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

  // Beasts. The wolf's greys lean a little warm: the grade and the sky's light pull every grey toward blue.
  boarHide: ramp("#7c6452", "#5a4636", "#3d312c"),
  boarBristle: ramp("#5a4436", "#3f302a", "#2a2222"),
  boarBelly: ramp("#93786a", "#715a4c", "#4e3f38"),
  boarSnout: ramp("#b08478", "#8c665c", "#634846"),
  boarTusk: ramp("#f0e6cc", "#d8caa6", "#a4967c"),
  wolfCoat: ramp("#908e89", "#686662", "#494744"),
  wolfPale: ramp("#dcd6cb", "#b8b2a8", "#87827a"),
  wolfSaddle: ramp("#5a5753", "#43413f", "#2d2b2a"),
  wolfDark: ramp("#48454a", "#343231", "#232120"),
  wolfAccent: ramp("#e6c06c", "#c4953f", "#8d672f"),

  // The Bog Lurker, the Goblin Warlock and the Quarry Warden (cool slate, so it stands off its warm quarry).
  lurkerHide: ramp("#6e7a52", "#4f5a3c", "#353e2e"),
  lurkerBelly: ramp("#9c946c", "#7c7656", "#575444"),
  lurkerMoss: ramp("#7a8a4c", "#58683a", "#3a472c"),
  lurkerDark: ramp("#3e4434", "#2c3226", "#1e221c"),
  lurkerAccent: ramp("#d8e07a", "#b8c458", "#7e8a3a"),
  goblinSkin: ramp("#86985a", "#637444", "#424e34"),
  goblinRobe: ramp("#6c5886", "#4c3c64", "#332946"),
  goblinAccent: ramp("#f0b060", "#d88a3a", "#9a5e2a"),
  wardenStone: ramp("#8f959c", "#6d737d", "#4b505d"),
  wardenPale: ramp("#aab0b4", "#8a9096", "#616774"),
  wardenDark: ramp("#5e5c62", "#45444c", "#2f2f38"),
  wardenAccent: ramp("#ffdc94", "#f0c070", "#b08848"),
} as const satisfies Record<string, FighterRamp>;

export type FighterRampName = keyof typeof FIGHTER_RAMPS;
