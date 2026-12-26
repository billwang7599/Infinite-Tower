import { wolfVisualIn } from "../grey-wolf/animation.js";
import type { WolfCoat } from "../grey-wolf/model.js";

const COAT: WolfCoat = { fur: "cairnFur", dark: "cairnSaddle", pale: "cairnMask", saddle: "cairnSaddle", eyes: "wolfAccent" };
export const cairnWolfVisual = wolfVisualIn(COAT);
