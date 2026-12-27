/**
 * The creation panel's rows, one per choice (the name has its own), and stepping through their options. Hair is all
 * there is to choose of a look: the rest is the same for every player (PLAYER_LOOK).
 */
import { DEFAULT_HAIR, GENDERS, LOOK_OPTIONS, type Character, type Hair } from "@infinite-tower/shared";
import { PLAYER_HAIRS } from "../../../gfx/look/palette.js";
import { BASE } from "../../../gfx/look/pixels.js";
import type { Asked } from "../../state.js";

/** Everything the panel picks but the name. */
export interface Choices extends Hair {
  gender: Character["gender"];
}

export interface Row {
  key: keyof Choices;
  label: string;
  options: readonly string[];
}

const GENDER_ROW: Row = { key: "gender", label: "Boy or girl", options: GENDERS };
const HAIR_ROWS: readonly Row[] = [
  { key: "style", label: "Hair", options: LOOK_OPTIONS.hair },
  { key: "color", label: "Hair colour", options: LOOK_OPTIONS.hairColor },
];
const ROWS: Record<Asked, readonly Row[]> = { character: [GENDER_ROW, ...HAIR_ROWS], hair: HAIR_ROWS };
export const rowsFor = (ask: Asked): readonly Row[] => ROWS[ask];

export const FIRST_CHOICES: Choices = { gender: "boy", ...DEFAULT_HAIR };

export const hairOf = ({ style, color }: Choices): Hair => ({ style, color });

export const characterOf = (name: string, choices: Choices): Character =>
  ({ name: name.trim(), gender: choices.gender, hair: hairOf(choices) });

/** Option ids are plain words: "girl" shows as "Girl". */
export const optionName = (id: string): string => id.charAt(0).toUpperCase() + id.slice(1);

/** The colour an option is, if it's one. */
export const swatchOf = (key: Row["key"], id: string): string | null =>
  key === "color" ? PLAYER_HAIRS[id as Hair["color"]][BASE] : null;

export const valueOf = (choices: Choices, key: Row["key"]): string => choices[key];

/** The next (`by` 1) or previous (-1) option in `row`, wrapping around. */
export function stepped(choices: Choices, row: Row, by: 1 | -1): Choices {
  const at = row.options.indexOf(valueOf(choices, row.key));
  return { ...choices, [row.key]: row.options[(at + by + row.options.length) % row.options.length]! };
}
