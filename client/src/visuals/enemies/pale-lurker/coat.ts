import type { FighterRamp } from "../../toon/palette.js";

/** A lurker out of Loomsend's still water: bone white, as if its colour had been left out. Its colours only: the body is the bog lurker's. */
export const PALE_LURKER_RAMPS = {
  paleHide: { light: "#b9b8b4", mid: "#8f8e8c", shade: "#646467" },
  paleBelly: { light: "#dcd6ca", mid: "#b8b2a6", shade: "#858078" },
  paleMoss: { light: "#a79dba", mid: "#7d7391", shade: "#564f66" },
} as const satisfies Record<string, FighterRamp>;
