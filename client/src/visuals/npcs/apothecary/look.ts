import type { NpcLook } from "../index.js";

export const apothecaryLook: NpcLook = {
  name: "Mirela",
  look: {
    body: "skinny", face: "soft", skin: "light", hair: "long", cut: "fringedBraid", hairColor: "black", eyes: "sleepy",
    eyeColor: "violet", mouth: "cat", outfit: "slate", accent: "violet",
    dye: "denim",
    costume: [
      { wear: "coat", color: "cloth", trim: "accent" },
      { wear: "neckcloth", color: "accent" },
      { wear: "strap", color: "hide", trim: "madder" },
      { wear: "hairpin", color: "accent" },
    ],
  },
};
