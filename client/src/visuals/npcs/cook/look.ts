import type { NpcLook } from "../index.js";

export const cookLook: NpcLook = {
  name: "Wenna",
  look: {
    body: "wide", face: "soft", skin: "light", hair: "bob", hairColor: "brown", eyes: "round",
    eyeColor: "teal", mouth: "smile", outfit: "chalk", accent: "crimson",
    costume: [
      { wear: "sleeves", color: "white" },
      { wear: "apron", color: "accent" },
      { wear: "neckcloth", color: "fleece" },
      { wear: "headscarf", color: "accent" },
    ],
  },
};
