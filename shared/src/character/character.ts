/**
 * Who you play as, chosen once: a name, boy or girl, and your hair. Every player wears the same look (PLAYER_LOOK)
 * under their own hair (playerLook) and gear. The other look options are for NPCs: the client's drawings
 * (client/src/gfx/look/) are keyed by them, so an option without art doesn't compile.
 */
import type { TextRules } from "../net/text-rules.js";

export const CHARACTER_NAME_RULES = {
  min: 2, max: 16, pattern: "^[A-Za-z0-9' \\-]+$", allowed: "letters, digits, spaces, ' or -",
} as const satisfies TextRules;

/** How the game refers to you, and which face your portrait has; body, eyes and clothes are everyone's. */
export const GENDERS = ["boy", "girl"] as const;
export type Gender = (typeof GENDERS)[number];

/** The parts a look is drawn from: the players' one look, their hair, and each NPC's own. */
export const LOOK_OPTIONS = {
  body: ["skinny", "medium", "wide"],
  face: ["soft", "sharp", "square"],
  skin: ["porcelain", "light", "tan", "brown", "dark"],
  hair: ["short", "bob", "long", "ponytail"],
  hairColor: ["black", "brown", "blonde", "red", "pink", "silver", "blue", "green"],
  eyes: ["round", "sharp", "sleepy", "cat"],
  eyeColor: ["amber", "blue", "teal", "red", "gold", "violet", "garnet"],
  mouth: ["smile", "flat", "grin", "cat", "pout"],
  outfit: ["soot", "ash", "chalk", "slate", "oxblood", "moss", "linen"],
  accent: ["orange", "cyan", "crimson", "gold", "violet", "white"],
} as const;

export type LookPart = keyof typeof LOOK_OPTIONS;
export type Look = { [P in LookPart]: (typeof LOOK_OPTIONS)[P][number] };
export const LOOK_PARTS = Object.keys(LOOK_OPTIONS) as LookPart[];

export interface Character {
  name: string;
  gender: Gender;
  /** None until picked: characters from before it was a choice are asked once. */
  hair?: Hair;
}

export interface Hair {
  style: Look["hair"];
  color: Look["hairColor"];
}

export const sameHair = (a: Hair, b: Hair): boolean => a.style === b.style && a.color === b.color;

const isHair = (hair: Partial<Hair> | null | undefined): hair is Hair =>
  LOOK_OPTIONS.hair.some((style) => style === hair?.style) && LOOK_OPTIONS.hairColor.some((color) => color === hair?.color);

/** A character as saved: older saves also kept a look of their own, dropped on load, as is hair no longer listed. */
export function savedCharacter({ name, gender, hair }: Character & { look?: unknown }): Character {
  return { name, gender, ...(isHair(hair) && { hair: { style: hair.style, color: hair.color } }) };
}

/** The one look every player wears, under their own hair and gear: an undyed linen tunic and dark red eyes. */
export const PLAYER_LOOK: Look = {
  body: "medium", face: "soft", skin: "light", hair: "short", hairColor: "black", eyes: "round", eyeColor: "garnet",
  mouth: "smile", outfit: "linen", accent: "crimson",
};

/** Undyed linen is the players' alone, and tells them from anyone else drawn. */
export const isPlayerLook = (look: Look): boolean => look.outfit === PLAYER_LOOK.outfit;

export const DEFAULT_HAIR: Hair = { style: PLAYER_LOOK.hair, color: PLAYER_LOOK.hairColor };

const looks = new Map<string, Look>();

/** What a player looks like: the same object for the same hair. */
export function playerLook(character: Character | null): Look {
  const { style, color } = character?.hair ?? DEFAULT_HAIR, key = `${style} ${color}`;
  let look = looks.get(key);
  if (!look) looks.set(key, look = { ...PLAYER_LOOK, hair: style, hairColor: color });
  return look;
}
