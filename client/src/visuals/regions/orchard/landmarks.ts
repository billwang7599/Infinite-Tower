import type { Landmark } from "../../overworld/solids/landmarks.js";
import { CIDER_PRESS } from "./ciderPress.js";
import { LEFT_THINGS } from "./leftThings.js";
import { PRESS_HOUSE } from "./pressHouse.js";

export const FALLOW_ORCHARD_LANDMARKS: readonly Landmark[] = [...PRESS_HOUSE, CIDER_PRESS, ...LEFT_THINGS];
