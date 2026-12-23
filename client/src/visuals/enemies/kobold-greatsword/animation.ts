import { koboldVisual } from "../kobold-swordsman/animation.js";
import type { KoboldBuild } from "../kobold-swordsman/model.js";

export const GREATSWORD_BUILD: KoboldBuild = { bulk: 1.15, scales: "greatswordScales", cloth: "greatswordAccent", plated: true };
export const koboldGreatswordVisual = koboldVisual(GREATSWORD_BUILD);
