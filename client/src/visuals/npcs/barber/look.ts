import type { NpcLook } from "../index.js";

export const barberLook: NpcLook = {
  name: "Perrin Shearman",
  look: {
    body: "skinny", face: "soft", skin: "tan", hair: "ponytail", cut: "lowTail", hairColor: "blue", eyes: "round",
    eyeColor: "teal", mouth: "smile", outfit: "moss", accent: "white",
    hairShade: "azure", dye: "leaf",
    costume: [
      { wear: "sleeves", color: "white" },
      { wear: "apron", color: "cloth" },
      { wear: "neckcloth", color: "accent" },
    ],
  },
};
