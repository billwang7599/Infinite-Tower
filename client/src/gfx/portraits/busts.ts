/**
 * Who has a bust to talk with. A new one: draw it in busts/, 72 x 72 and facing the screen's left, and add its line
 * here. Whoever has none shows the anonymous picture.
 */
import { playerLook, type Character, type NpcId } from "@infinite-tower/shared";
import { bette } from "./busts/bette.js";
import { bram } from "./busts/bram.js";
import { bryn } from "./busts/bryn.js";
import { corwin } from "./busts/corwin.js";
import { edda } from "./busts/edda.js";
import { fennick } from "./busts/fennick.js";
import { garrick } from "./busts/garrick.js";
import { harl } from "./busts/harl.js";
import { herald } from "./busts/herald.js";
import { hesper } from "./busts/hesper.js";
import { hob } from "./busts/hob.js";
import { hollis } from "./busts/hollis.js";
import { ilse } from "./busts/ilse.js";
import { maren } from "./busts/maren.js";
import { mirela } from "./busts/mirela.js";
import { nim } from "./busts/nim.js";
import { odo } from "./busts/odo.js";
import { osric } from "./busts/osric.js";
import { ottilie } from "./busts/ottilie.js";
import { perrin } from "./busts/perrin.js";
import { player } from "./busts/player.js";
import { sorrel } from "./busts/sorrel.js";
import { tamsin } from "./busts/tamsin.js";
import { tobin } from "./busts/tobin.js";
import { wenna } from "./busts/wenna.js";
import { ysolde } from "./busts/ysolde.js";
import type { Canvas } from "./canvas.js";

export const BUST_SIZE = 72;

export const NPC_BUSTS: Partial<Record<NpcId, () => Canvas>> = {
  apothecary: mirela,
  barber: perrin,
  bram,
  burner: bryn,
  butcher: hob,
  captain: edda,
  carver: ysolde,
  changer: fennick,
  chronicler: odo,
  cook: wenna,
  corwin,
  foreman: harl,
  grocer: bette,
  herald,
  herbalist: sorrel,
  hollis,
  ilse,
  innkeeper: hesper,
  king: osric,
  maren,
  priest: ottilie,
  scavenger: nim,
  smith: garrick,
  tamsin,
  tobin,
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
