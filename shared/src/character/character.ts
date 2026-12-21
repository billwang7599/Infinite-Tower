/**
 * Who you play as, chosen once and kept for good: a name, and boy or girl. Every player wears the same look
 * (PLAYER_LOOK) and differs only by name and gear. The look options remain for NPCs: the client's drawings
 * (client/src/gfx/look/) are keyed by them, so an option without art doesn't compile.
 */
import type { TextRules } from "../net/text-rules.js";

export const CHARACTER_NAME_RULES = {
  min: 2, max: 16, pattern: "^[A-Za-z0-9' \\-]+$", allowed: "letters, digits, spaces, ' or -",
} as const satisfies TextRules;

/** Only how the game refers to you (words, never looks). */
export const GENDERS = ["boy", "girl"] as const;
export type Gender = (typeof GENDERS)[number];

/** The parts a look is drawn from: the players' one look, and each NPC's own. */
export const LOOK_OPTIONS = {
  body: ["skinny", "medium", "wide"],
  face: ["soft", "sharp", "square"],
  skin: ["porcelain", "light", "tan", "brown", "dark"],
  hair: ["short", "bob", "long", "ponytail"],
  hairColor: ["black", "brown", "blonde", "red", "pink", "silver", "blue", "green"],
  eyes: ["round", "sharp", "sleepy", "cat"],
  eyeColor: ["amber", "blue", "teal", "red", "gold", "violet"],
  mouth: ["smile", "flat", "grin", "cat", "pout"],
  outfit: ["soot", "ash", "chalk", "slate", "oxblood", "moss"],
  accent: ["orange", "cyan", "crimson", "gold", "violet", "white"],
} as const;

export type LookPart = keyof typeof LOOK_OPTIONS;
export type Look = { [P in LookPart]: (typeof LOOK_OPTIONS)[P][number] };
export const LOOK_PARTS = Object.keys(LOOK_OPTIONS) as LookPart[];

export interface Character {
  name: string;
  gender: Gender;
}

/** A character as saved: older saves also kept a look of their own, dropped on load. */
export function savedCharacter(saved: Character & { look?: unknown }): Character {
  return { name: saved.name, gender: saved.gender };
}

/** The one look every player wears; worn gear is drawn over it. */
export const PLAYER_LOOK: Look = {
  body: "medium", face: "soft", skin: "light", hair: "short", hairColor: "black", eyes: "round", eyeColor: "blue",
  mouth: "smile", outfit: "slate", accent: "crimson",
};
