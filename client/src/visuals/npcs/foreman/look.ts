import type { NpcLook } from "../index.js";

export const foremanLook: NpcLook = {
  name: "Harl",
  look: {
    body: "wide", face: "square", skin: "tan", hair: "short", cut: "cropped", hairColor: "silver", eyes: "sleepy",
    eyeColor: "blue", mouth: "flat", outfit: "ash", accent: "orange",
    beard: "short",
    costume: [
      { wear: "coat", color: "cloth" },
      { wear: "strap", color: "fleece" },
      { wear: "neckcloth", color: "accent" },
    ],
  },
};
