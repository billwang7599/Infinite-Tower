import { koboldVisual } from "../kobold-swordsman/animation.js";
import type { KoboldBuild } from "../kobold-swordsman/model.js";

export const SHIELDBEARER_BUILD: KoboldBuild = { bulk: 1.05, scales: "shieldScales", cloth: "shieldBlue", plated: false };
export const koboldShieldbearerVisual = koboldVisual(SHIELDBEARER_BUILD);
