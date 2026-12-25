import type { NpcLook } from "../index.js";

export const barberLook: NpcLook = {
  name: "Perrin Shearman",
  look: {
    body: "skinny", face: "soft", skin: "tan", hair: "ponytail", cut: "lowTail", hairColor: "blue", eyes: "cat",
    eyeColor: "teal", mouth: "grin", outfit: "moss", accent: "white",
    costume: [
      { wear: "sleeves", color: "white" },
      { wear: "apron", color: "cloth" },
      { wear: "neckcloth", color: "accent" },
    ],
  },
};
