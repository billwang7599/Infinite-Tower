import type { NpcLook } from "../index.js";

export const herbalistLook: NpcLook = {
  name: "Sorrel",
  look: {
    body: "medium", face: "soft", skin: "light", hair: "bob", cut: "sideParted", hairColor: "silver", eyes: "round",
    eyeColor: "teal", mouth: "smile", outfit: "moss", accent: "white",
    dye: "leaf",
    costume: [{ wear: "waistApron", color: "canvas" }, { wear: "shawl", color: "cloth", trim: "accent" }, { wear: "hairpin", color: "lilac" }],
  },
};
