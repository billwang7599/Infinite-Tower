import type { Theme } from "./layout.js";
import type { FightPlace } from "./place.js";

/** Where a fight is held: a ring of the overworld's own land (`place`). `theme`: that land's, for its light and sounds. */
export interface ArenaDef {
  radius: number;
  theme: Theme;
  place: FightPlace;
}
