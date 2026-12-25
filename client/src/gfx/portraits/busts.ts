/**
 * Who has a bust to talk with. A new one: draw it in busts/, 72 x 72 and facing the screen's left, and add its line
 * here. Whoever has none shows the anonymous picture: the townspeople whose busts wait in busts/ to be redrawn, too.
 */
import { playerLook, type Character, type NpcId } from "@infinite-tower/shared";
import { bram } from "./busts/bram.js";
import { herald } from "./busts/herald.js";
import { hob } from "./busts/hob.js";
import { hollis } from "./busts/hollis.js";
import { ilse } from "./busts/ilse.js";
import { maren } from "./busts/maren.js";
import { nim } from "./busts/nim.js";
import { player } from "./busts/player.js";
import { ysolde } from "./busts/ysolde.js";
import type { Canvas } from "./canvas.js";

export const BUST_SIZE = 72;

export const NPC_BUSTS: Partial<Record<NpcId, () => Canvas>> = {
  bram,
  butcher: hob,
  carver: ysolde,
  herald,
  hollis,
  ilse,
  maren,
  scavenger: nim,
};

const drawn = new Map<string, Canvas>();

/** Drawn the first time it's asked for, then kept. */
function once(key: string, draw: () => Canvas): Canvas {
  let bust = drawn.get(key);
  if (!bust) drawn.set(key, bust = draw());
  return bust;
}

export function npcBust(npc: NpcId): Canvas | null {
  const draw = NPC_BUSTS[npc];
  return draw ? once(npc, draw) : null;
}

/** In the hair they picked. */
export function playerBust(character: Character | null): Canvas {
  const look = playerLook(character);
  return once(`player ${look.hair} ${look.hairColor}`, () => player(look));
}
