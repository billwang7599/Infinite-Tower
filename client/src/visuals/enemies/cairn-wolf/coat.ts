import type { FighterRamp } from "../../toon/palette.js";

/** The moor's own wolf: near black, with a pale mask. Its colours only: the body is the grey wolf's. */
export const CAIRN_WOLF_RAMPS = {
  cairnFur: { light: "#5f5b5a", mid: "#403d3d", shade: "#2a2828" },
  cairnSaddle: { light: "#3b3837", mid: "#282626", shade: "#191818" },
  cairnMask: { light: "#cfc8bd", mid: "#a69f94", shade: "#757068" },
} as const satisfies Record<string, FighterRamp>;
