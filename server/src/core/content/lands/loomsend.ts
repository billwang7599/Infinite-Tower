import type { LoreEntry } from "@infinite-tower/shared";

/** The quests that lead through Loomsend, in the questbook's order. */
export const LOOMSEND_QUESTS = ["burner-south", "tamsin-ashes", "ilse-end", "chronicler-lands"] as const;

export const LOOMSEND_LORE = {
  "banked-fires": {
    title: "Banked fires",
    text: "Bryn banks a fire with ash and leaves it a mouth on the lee side, so it will wait till morning. The two "
      + "fires in Loomsend were banked her way, by someone who had stopped at her clamp and paid attention. A "
      + "banked fire holds a night, or two at most. Bryn has worked out how long ago Rook left the Mistwood, and "
      + "she says the sum doesn't come right.",
  },
  "one-way-prints": {
    title: "Prints at the stair",
    text: "One pair of boots goes up to the foot of the Cold Stair, the left heel turned in, and doesn't come away "
      + "again. The stair has a bottom step and a top one, and nothing after that. The priests say a temple stood "
      + "there, Bryn says a tower, and the hunters say to leave it alone. Tamsin keeps a place laid at the table. "
      + "Rook's thread still runs.",
  },
  "bare-thread": {
    title: "Bare thread",
    text: "A loom is strung before it's woven: the long threads first, tight and plain, and the picture after. On "
      + "Nyra's loom the land past the Mistwood's trees is still at the first part. Ilse has looked for a cut or a "
      + "burn and found neither. There is ground there, and water, and beasts that live and end. It only looks, "
      + "she says, as if whoever was weaving had put it down for a moment.",
  },
  "four-corners": {
    title: "Four corners",
    text: "Odo's map has no blank corners now. An orchard the castle forgot, a bell tower with its feet in a lake, "
      + "a ring of stones older than chisels, and a floor for a pad that nobody lit. The first three have a line "
      + "each beside them. Beside the fourth Odo has written the date, and that an avatar stood on it, and nothing "
      + "happened.",
  },
} satisfies Record<string, LoreEntry>;
