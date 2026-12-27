/**
 * Your own portrait, put together from the layers drawn for it, bottom to top: the hair behind, the body everyone
 * shares, a boy's face if you're one, the hair in front. It faces the screen's left, like the townspeople's pictures.
 */
import { playerLook, type Character, type Gender, type Look } from "@infinite-tower/shared";
import { PLAYER_HAIRS } from "../../look/palette.js";
import { PORTRAIT_SIZE } from "../pictures.js";
import type { Pixels } from "../roundCuts.js";
import { HAIR_SHADE, LINEN_TIE, TIE } from "./codes.js";
import { BODY, BODY_COLOURS, BOY, CUTS } from "./layers.js";

/** Before anyone has said who they are. */
const FIRST_GENDER: Gender = "boy";

const drawn = new Map<string, Pixels>();

/** Drawn the first time it's asked for, then kept: the same picture for the same choices. */
export function playerPortrait(character: Character | null): Pixels {
  const { hair, hairColor } = playerLook(character), gender = character?.gender ?? FIRST_GENDER;
  const key = `${gender} ${hair} ${hairColor}`;
  let portrait = drawn.get(key);
  if (!portrait) drawn.set(key, portrait = draw(gender, hair, hairColor));
  return portrait;
}

function draw(gender: Gender, cut: Look["hair"], colour: Look["hairColor"]): Pixels {
  const data = new Uint8ClampedArray(PORTRAIT_SIZE * PORTRAIT_SIZE * 4);
  const tie = colour === "red" ? LINEN_TIE : TIE;
  const hair = [...PLAYER_HAIRS[colour], HAIR_SHADE, tie.dark, tie.light];
  put(data, CUTS[cut].back, hair);
  put(data, BODY, BODY_COLOURS);
  if (gender === "boy") put(data, BOY, BODY_COLOURS);
  put(data, CUTS[cut].front, hair);
  return { width: PORTRAIT_SIZE, height: PORTRAIT_SIZE, data };
}

/** A layer is runs of one code, as pairs of bytes: how many, and which (a colour's place from 1, or 0 for clear). */
function put(data: Uint8ClampedArray, layer: string, colours: readonly string[]): void {
  const bytes = atob(layer);
  for (let b = 0, at = 0; b < bytes.length; b += 2) {
    const run = bytes.charCodeAt(b), code = bytes.charCodeAt(b + 1);
    if (code) {
      const rgb = parseInt(colours[code - 1]!.slice(1), 16), rgba = [rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255];
      for (let i = at; i < at + run; i++) data.set(rgba, i * 4);
    }
    at += run;
  }
}
