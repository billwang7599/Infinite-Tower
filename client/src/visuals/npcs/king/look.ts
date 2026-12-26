import type { NpcLook } from "../index.js";

export const kingLook: NpcLook = {
  name: "Osric of House Vantmere",
  look: {
    body: "wide", face: "square", skin: "light", hair: "long", cut: "sweptBob", hairColor: "silver", eyes: "sleepy",
    eyeColor: "gold", mouth: "flat", outfit: "oxblood", accent: "gold",
    hairShade: "snow", dye: "madder",
    costume: [
      { wear: "robe", color: "cloth", trim: "accent" },
      { wear: "cape", color: "cloth", trim: "fleece" },
      { wear: "pelt", color: "fleece" },
      { wear: "crown", color: "gilt", trim: "madder" },
    ],
  },
};
