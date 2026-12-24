/**
 * Who's drawn in the new style: each person as the parts they're made of, like a doll being dressed.
 *
 * To add someone: write a Person here (a build, a face, colours from ramps.ts, then a hair style and clothes, new ones
 * where these don't do) and list them in cast.ts by their NPC or enemy id. Every view, step, light and size then comes by itself;
 * there's nothing to draw but a new hair style, garment or face. A foe with its own shape (kobold.ts) is made of its own
 * parts on the same skeleton, with its own measurements. Look at each in every view before listing it: hair over the
 * eyes from the side and cloth cut through by a knee are what usually goes wrong.
 */
import type { WornGear } from "@infinite-tower/shared";
import { fist, hand, neck, PERSON } from "./body.js";
import {
  band, belt, boots, cloak, coatTail, collar, flap, furCollar, pauldron, pouch, scarf, sleeves, strap, strip, top, trousers, wraps,
} from "./clothes.js";
import type { FaceKind } from "./face.js";
import { gearParts } from "./gear.js";
import { beard, longHair, shortHair, sweptHair, tiedHair } from "./hair.js";
import { skull } from "./head.js";
import { scroll } from "./props.js";
import { EYES, PEOPLE_RAMPS } from "./ramps.js";
import type { Ramp } from "../look/palette.js";
import type { Load, Skeleton } from "./pose.js";
import type { Part, Stamp, View } from "./render.js";
import { STANCES, type Stance } from "./stances.js";

/** What each part's `skin`, `hair` and `iris` are for this person; every other ink is a ramp's own name. */
export interface Person {
  build: typeof PERSON;
  face: FaceKind;
  colours: { skin: Ramp; hair: Ramp; iris: Ramp; blush?: Ramp };
  parts(s: Skeleton, gear: WornGear): Part[];
  /** What it always holds, [left, right], where that isn't gear. */
  loads?: readonly [Load, Load];
  /** How it stands; plainly upright if left out. */
  stance?: Stance;
  /** The face drawn over it, by hand; a person's own (head.ts) if left out. */
  stamps?(s: Skeleton, view: View): Stamp[];
}

/** Bare hands, or fists round what they hold. */
const hands = (s: Skeleton, gear: WornGear, ink = "skin"): Part[] =>
  s.arms.flatMap((arm, i) => ((i === 0 ? gear.leftHand : gear.rightHand) ? [fist(arm, ink)] : hand(arm, ink)));

export const wanderer: Person = {
  build: PERSON, face: { eyes: "bright", mouth: "grin" },
  colours: { skin: PEOPLE_RAMPS.fair, hair: PEOPLE_RAMPS.raven, iris: EYES.blue },
  stance: STANCES.wanderer,
  parts: (s, gear) => [
    ...skull(s.head, 0.95), neck(s), ...shortHair(s), ...trousers(s, "coal"), ...boots(s, "bark", "hide"),
    top(s, "navy"), ...coatTail(s, "navy", 5, 2.2, 0.03, "gilt"), ...sleeves(s, "dove", 1.5, 0.15),
    strip(s, "gilt", 0.235, 0.262, 5.4, 14.6), ...belt(s, "bark", "gilt"), ...pouch(s, -1.25, "hide", "gilt"),
    ...(gear.back ? [] : pauldron(s, 1, "hide", "gilt")), ...scarf(s, "scarlet", gear.back ? 0 : 11),
    ...s.arms.map((a) => band(a, s.chest.x, 1.42, 1.98, 2.5, "hide", 0, 2.1)), ...hands(s, gear), ...gearParts(s, gear),
  ],
};

/** Hollis keeps the campfire on the Grass Field: a big quiet hunter in a green cloak and a wolf's ruff. */
export const hollis: Person = {
  build: { ...PERSON, bulk: 1.1, shoulderX: 8.7 }, face: { eyes: "kind", mouth: "warm" },
  colours: { skin: PEOPLE_RAMPS.umber, hair: PEOPLE_RAMPS.hoar, iris: EYES.amber, blush: PEOPLE_RAMPS.umberBlush },
  stance: STANCES.hollis,
  parts: (s, gear) => [
    ...skull(s.head, 1.04), neck(s), ...longHair(s), ...beard(s, 1.2), ...trousers(s, "bark"), ...boots(s, "hide", "fur", 1.24),
    top(s, "sack"), ...coatTail(s, "sack", 7, 2.4, 0.03), ...sleeves(s, "sack", 1.5, 0.3),
    ...belt(s, "rust", null, 4.4, 1.7, 1.5), ...belt(s, "bark", "gilt", 2.8, 0.8, 1.9), ...flap(s, "rust", true, 1.5, 11, 3.2), ...pouch(s, -1.1, "bark", "gilt"),
    strap(s, "bark", -1, 1.2), ...cloak(s, "fern", 32, 0.42), ...furCollar(s, "fur"),
    ...s.arms.map((a) => wraps(a, s.chest.x, 1.35, 1.98, 2.5, "hide")), ...hands(s, gear), ...gearParts(s, gear),
  ],
};

/** Aldric, the city's herald: slim and exact, in a long wine tabard edged with gold, a cape, and a scroll in hand. */
export const aldric: Person = {
  build: { ...PERSON, bulk: 0.94, shoulderX: 7.6 }, face: { eyes: "proud", mouth: "smile" },
  colours: { skin: PEOPLE_RAMPS.pale, hair: PEOPLE_RAMPS.flaxen, iris: EYES.blue },
  stance: STANCES.aldric,
  parts: (s, gear) => [
    ...skull(s.head, 0.92), neck(s), ...sweptHair(s), ...trousers(s, "coal"), ...boots(s, "hide", "gilt", 1.3),
    top(s, "wine"), ...coatTail(s, "wine", 18, 3.6, 0.02, "gilt", 0.94), ...flap(s, "scarlet", true, 3.8, 20.6, 0, "gilt"),
    strip(s, "scarlet", 0.17, 0.33, 4, 15.4, 0.85), strip(s, "gilt", 0.155, 0.175, 4, 15.4, 0.95), strip(s, "gilt", 0.325, 0.345, 4, 15.4, 0.95),
    ...belt(s, "hide", "gilt"), ...sleeves(s, "cream", 1.75, 0.5), collar(s, "gilt", 2.9, -0.2),
    ...cloak(s, "scarlet", 24, 0.02, "gilt", -1.6), ...pauldron(s, 1, "gilt", "wine"), ...pauldron(s, -1, "gilt", "wine"),
    ...s.arms.flatMap((a) => [band(a, s.chest.x, 1.14, 1.98, 2.9, "wine", 0, 2.4), band(a, s.chest.x, 1.08, 1.2, 3.1, "gilt")]),
    ...hands(s, gear), ...scroll(s, s.arms[0]), ...gearParts(s, gear),
  ],
};

/** Bram, who trains newcomers: a lean old swordsman in a quilted grey coat, white at the sash, the beard and the wraps. */
export const bram: Person = {
  build: { ...PERSON, bulk: 0.97 }, face: { eyes: "gruff", mouth: "gruff" },
  colours: { skin: PEOPLE_RAMPS.tan, hair: PEOPLE_RAMPS.hoar, iris: EYES.amber, blush: PEOPLE_RAMPS.tanBlush },
  stance: STANCES.bram,
  parts: (s, gear) => [
    ...skull(s.head, 1), neck(s), ...tiedHair(s), ...beard(s, 4.4), ...trousers(s, "coal"),
    ...boots(s, "bark", "bark", 1.62), ...s.legs.map((l) => ({ ...wraps(l, s.hips.x, 1.1, 1.7, 3.3, "cream"), lift: 0.7 })),
    { ...top(s, "dove"), bias: -0.4, paint: (u, v) => ((Math.floor(u * 16) + Math.floor(v * 9)) % 2 ? -0.45 : 0.1) },
    ...coatTail(s, "dove", 9, 2.6, 0.035).map((p): Part => ({ ...p, bias: -0.4 })), strip(s, "coal", 0.2, 0.225, 5.4, 14.8, 0.9),
    ...sleeves(s, "coal", 1.4, 0.4), ...belt(s, "cream", null, 4, 1.8, 1.4), ...flap(s, "cream", true, 1.3, 10, -3.4), ...flap(s, "cream", true, 1.1, 7.4, -1),
    collar(s, "coal", 2.4), ...s.arms.map((a) => wraps(a, s.chest.x, 1.3, 2.02, 2.3, "cream")), ...hands(s, gear), ...gearParts(s, gear),
  ],
};
