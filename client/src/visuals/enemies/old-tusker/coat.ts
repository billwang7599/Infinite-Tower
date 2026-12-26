import type { FighterRamp } from "../../toon/palette.js";

/** An orchard boar grown huge and grey on years of windfalls. Its colours only: the body is the wild boar's. */
export const OLD_TUSKER_RAMPS = {
  tuskerHide: { light: "#8d8478", mid: "#645c52", shade: "#433d38" },
  tuskerBristle: { light: "#a08a5c", mid: "#75633f", shade: "#4c412d" },
  tuskerBelly: { light: "#b5a48e", mid: "#8f7f6d", shade: "#62564a" },
} as const satisfies Record<string, FighterRamp>;
