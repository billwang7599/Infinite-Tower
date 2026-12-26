import { boarVisualIn } from "../wild-boar/animation.js";
import type { BoarCoat } from "../wild-boar/model.js";

const COAT: BoarCoat = { hide: "tuskerHide", bristle: "tuskerBristle", belly: "tuskerBelly", snout: "boarSnout", tusk: "boarTusk" };
export const oldTuskerVisual = boarVisualIn(COAT);
