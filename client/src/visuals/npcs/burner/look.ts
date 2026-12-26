import type { NpcLook } from "../index.js";

export const burnerLook: NpcLook = {
  name: "Bryn",
  look: {
    body: "wide", face: "square", skin: "light", hair: "ponytail", hairColor: "black", eyes: "sharp",
    eyeColor: "amber", mouth: "flat", outfit: "soot", accent: "crimson",
    dye: "tawny",
    costume: [
      { wear: "coat", color: "cloth" },
      { wear: "strap", color: "hide" },
      { wear: "neckcloth", color: "fleece" },
      { wear: "headband", color: "accent" },
    ],
  },
};
