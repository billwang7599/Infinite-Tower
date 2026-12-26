/**
 * The townspeople's conversation portraits: picture files in client/public/portraits/, drawn facing the screen's left.
 * A new set goes in with `npm run portraits -w @infinite-tower/client -- <folder>`, each file named as here.
 */
import type { NpcId } from "@infinite-tower/shared";

/** A side of each, in its own pixels. */
export const PORTRAIT_SIZE = 128;

/** By their first names, as they're drawn. */
export const PORTRAIT_NAMES: Record<NpcId, string> = {
  hollis: "hollis", maren: "maren", tobin: "tobin", corwin: "corwin", ilse: "ilse", herald: "aldric", grocer: "bette",
  apothecary: "mirela", smith: "garrick", changer: "fennick", bram: "bram", captain: "edda", cook: "wenna",
  tamsin: "tamsin", chronicler: "odo", priest: "ottilie", foreman: "harl", scavenger: "nim", herbalist: "sorrel",
  burner: "bryn", king: "osric", innkeeper: "hesper", carver: "ysolde", butcher: "hob", barber: "perrin",
};

export const portraitUrl = (npc: NpcId): string => `/portraits/${PORTRAIT_NAMES[npc]}.png`;
