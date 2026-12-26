/**
 * A look (shared/src/character/character.ts: the choices made at character creation) drawn as pictures: the
 * portrait, the chibi facing each way, and the battle sprite in each pose from behind and the front. Each option id
 * indexes its art or colors here, so an option shared/ lists without art doesn't compile.
 */
import { isPlayerLook, type Hand, type Look } from "@infinite-tower/shared";
import {
  render, type Art, type BattleFacing, type BattleFrame, type ChibiFacing, type Picture, type Sketch,
} from "./art.js";
import { TRACED_PICTURES } from "./base.js";
import { BEARD_TYPES, type Beard } from "./beard.js";
import { leftHanded, type Pose, type SwordPose } from "./battle.js";
import { BODIES, BODY_TYPES } from "./body.js";
import { COSTUME_COLORS, FOLK_HAIR, chibiSkin, costumeArt, type Costume, type Dye, type FolkHair } from "./costume/index.js";
import { EYE_TYPES, MOUTH_TYPES } from "./face.js";
import { FOLK_CUTS, type FolkCut } from "./hair/folk.js";
import { FACE_SHAPES } from "./head.js";
import { CROWN_CUTS, HAIR_STYLES } from "./hair/index.js";
import { STARTER_CLOTHES, type Wear } from "./outfit.js";
import { ACCENTS, DYES, EYES, FIXED, HAIR, PLAYER_HAIRS, PLAYER_WEAR, SKIN, type Ramp } from "./palette.js";
import { LINEN_TUNIC, LINEN_TUNIC_FLIPPED } from "./tunic.js";
import { SWORD } from "./sword.js";

export type { Look };
export { BATTLE_FACINGS, CHIBI_FACINGS, type BattleFacing, type ChibiFacing } from "./art.js";

/** A look and what only an NPC's may add to it. */
export interface NpcOnly {
  beard?: Beard;
  costume?: Costume;
  /** The chibi's own haircut; in fights they still wear `hair`. */
  cut?: FolkCut;
  /** The chibi's own colours for its hair, and for its tunic and whatever else is "cloth". */
  hairShade?: FolkHair;
  dye?: Dye;
}
export type DrawnLook = Look & NpcOnly;

function lookArts(look: DrawnLook, wear: Wear): (readonly [string, Art])[] {
  return [
    ["base", BODIES[look.body]], ["base", FACE_SHAPES[look.face]], ["base", CROWN_CUTS[look.hair]],
    ["hair", HAIR_STYLES[look.hair]], ["eyes", EYE_TYPES[look.eyes]], ["mouth", MOUTH_TYPES[look.mouth]],
    ...(look.beard ? [["beard", BEARD_TYPES[look.beard]] as const] : []),
    ...Object.entries(wear),
  ];
}

export const portraitSketch = (look: Look, wear: Wear = STARTER_CLOTHES): Sketch => ({
  view: "portrait", frame: BODY_TYPES[look.body].portrait, colors: colorsOf(look),
  parts: lookArts(look, wear).map(([part, art]) => [part, art.portrait]),
});

/** `flipped`: the picture will be turned to the right, so what's on one shoulder is drawn on the other. */
export const chibiSketch = (look: DrawnLook, facing: ChibiFacing, wear: Wear = STARTER_CLOTHES, flipped = false): Sketch => ({
  view: "chibi", frame: BODY_TYPES[look.body].chibi[facing],
  colors: {
    ...colorsOf(look), ...COSTUME_COLORS, skin: chibiSkin(look.skin),
    ...(look.hairShade && { hair: FOLK_HAIR[look.hairShade] }), ...(look.dye && { cloth: COSTUME_COLORS[look.dye] }),
  },
  parts: lookArts(look, dressed(look, wear, flipped)).map(([part, art]) =>
    [part, (part === "hair" && look.cut ? FOLK_CUTS[look.cut] : art).chibi?.[facing]]),
});

/** A player's linen tunic in place of the plain one; a townsperson's costume over the starter clothes and under any gear. */
function dressed(look: DrawnLook, wear: Wear, flipped: boolean): Wear {
  if (isPlayerLook(look)) return wear.tunic ? { ...wear, tunic: flipped ? LINEN_TUNIC_FLIPPED : LINEN_TUNIC } : wear;
  return look.costume ? { ...STARTER_CLOTHES, costume: costumeArt(look.costume), ...wear } : wear;
}

export function battleSketch(
  look: Look, pose: Pose | SwordPose, frame = 0, facing: BattleFacing = "back", wear: Wear = STARTER_CLOTHES,
  swordHand: Hand | null = "rightHand", weapon: Art | null = SWORD,
): Sketch<BattleFrame> {
  const arts = lookArts(look, swordHand && weapon ? { ...wear, weapon } : wear);
  return {
    view: "battle", frame: battleBody(look, pose, frame, facing, swordHand), colors: colorsOf(look),
    parts: arts.map(([part, art]) => [part, art.battle?.[facing]]),
  };
}

export const drawPortrait = (look: Look, wear?: Wear): Picture => render(portraitSketch(look, wear));

/** The chibi facing `facing`; the overworld picks one by where the player last walked. */
export const drawChibi = (look: DrawnLook, facing: ChibiFacing, wear?: Wear, flipped?: boolean): Picture =>
  render(chibiSketch(look, facing, wear, flipped));

const TRACED_PARTS: Readonly<Record<string, Readonly<Record<string, Art>>>> = {
  hair: HAIR_STYLES, eyes: EYE_TYPES, mouth: MOUTH_TYPES,
};

export function drawTraced(
  part: keyof typeof TRACED_PICTURES, option: string, colors: Readonly<Record<string, Ramp>>,
): Picture {
  const body = part === "body" ? (option as Look["body"]) : "medium";
  const face = part === "face" ? (option as Look["face"]) : "soft";
  return render({
    view: "portrait", frame: BODY_TYPES[body].portrait, colors: { ...FIXED, ...colors },
    parts: [
      ["base", BODIES[body].portrait], ["base", FACE_SHAPES[face].portrait],
      ["base", part === "hair" ? CROWN_CUTS[option as Look["hair"]].portrait : undefined],
      [part, TRACED_PARTS[part]?.[option]?.portrait],
    ],
  });
}

export function battleBody(
  look: Look, pose: Pose | SwordPose, frame: number, facing: BattleFacing, swordHand: Hand | null,
): BattleFrame {
  const frames = BODY_TYPES[look.body].battle[facing];
  const body = swordHand === "leftHand" ? leftHanded(frames, pose, frame) : frames[pose][frame];
  if (!body) throw new RangeError(`${pose} has no frame ${frame}`);
  return body;
}

export const drawBattle = (...args: Parameters<typeof battleSketch>): Picture => render(battleSketch(...args));

export const colorsOf = (look: Look): Readonly<Record<string, Ramp>> => ({
  ...FIXED, skin: SKIN[look.skin], hair: HAIR[look.hairColor], iris: EYES[look.eyeColor], cloth: DYES[look.outfit],
  accent: ACCENTS[look.accent], ...(isPlayerLook(look) && playersOwn(look)),
});

const playersOwn = ({ hairColor, accent }: Look): Readonly<Record<string, Ramp>> => ({
  hair: PLAYER_HAIRS[hairColor], wool: PLAYER_WEAR.trousers, strap: PLAYER_WEAR.strap,
  accent: hairColor === "red" ? PLAYER_WEAR.paleTie : ACCENTS[accent],
});
