import { lurkerVisualIn } from "../bog-lurker/animation.js";
import type { LurkerCoat } from "../bog-lurker/model.js";

const COAT: LurkerCoat = { hide: "paleHide", belly: "paleBelly", moss: "paleMoss", dark: "wolfDark", eyes: "lurkerAccent" };
export const paleLurkerVisual = lurkerVisualIn(COAT);
