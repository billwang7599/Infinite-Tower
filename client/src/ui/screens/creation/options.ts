/**
 * The creation panel's rows, one per choice (the name has its own), and stepping through their options. Every player
 * wears the same look (PLAYER_LOOK), so the only choice is boy or girl: words, never looks.
 */
import { GENDERS, type Gender } from "@infinite-tower/shared";

/** Everything the panel picks but the name. */
export interface Choices {
  gender: Gender;
}
type ChoiceKey = keyof Choices;

export interface Row {
  key: ChoiceKey;
  label: string;
  options: readonly string[];
}

export const ROWS: readonly Row[] = [{ key: "gender", label: "Boy or girl", options: GENDERS }];

/** Option ids are plain words: "girl" shows as "Girl". */
export const optionName = (id: string): string => id.charAt(0).toUpperCase() + id.slice(1);

export const valueOf = (choices: Choices, key: ChoiceKey): string => choices[key];

export function withValue(choices: Choices, key: ChoiceKey, id: string): Choices {
  return { ...choices, [key]: id as Gender };
}

/** The next (`by` 1) or previous (-1) option in `row`, wrapping around. */
export function stepped(choices: Choices, row: Row, by: 1 | -1): Choices {
  const at = row.options.indexOf(valueOf(choices, row.key));
  return withValue(choices, row.key, row.options[(at + by + row.options.length) % row.options.length]!);
}
