import type { NpcLook } from "../index.js";

export const grocerLook: NpcLook = {
  name: "Bette",
  look: {
    body: "wide", face: "soft", skin: "tan", hair: "bob", hairColor: "red", eyes: "round",
    eyeColor: "amber", mouth: "grin", outfit: "chalk", accent: "orange",
    costume: [
      { wear: "sleeves", color: "white" },
      { wear: "apron", color: "accent" },
      { wear: "cooksCap", color: "fleece" },
    ],
  },
};
