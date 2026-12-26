import type { LoreEntry } from "@infinite-tower/shared";

/** The quests that lead through Cairn Moor, in the questbook's order. */
export const CAIRN_MOOR_QUESTS = ["foreman-stones", "scavenger-roof", "herbalist-tarn"] as const;

export const CAIRN_MOOR_LORE = {
  "uncut-ring": {
    title: "Stones nobody cut",
    text: "Nine stones stand in a ring on Cairn Moor, and one more lies in the heather with a cup worn in it. Harl, who "
      + "knows every chisel that worked the Old Quarry, never found a mark on any of them. The cairn in their middle is "
      + "only hands: people have carried stones up to it for longer than there have been masons. Harl knows of one "
      + "other thing made with no marks, and it's the platform in Highmere's hall.",
  },
  "kept-roof": {
    title: "A roof somebody keeps",
    text: "In the ruin on Cairn Moor's east side there's a house with most of a roof, and it isn't luck. The boards are "
      + "cut to fit and weighted with stones against the wind. The Kobolds did that. Nim, who wanted the house, has "
      + "decided she doesn't: nobody taught them to guard a door, or nobody will say who did, but somebody up there "
      + "minds the rain.",
  },
  "moor-tarns": {
    title: "What the tarns keep",
    text: "No stream runs out of Cairn Moor's two tarns, and both stand lower than they did: a ring of dry stone shows "
      + "where the water used to reach. Sorrel had hoped the thinning was the Mistwood's own trouble, or a fault in "
      + "her counting. It's neither. Whatever is going out of the wood is going out of the moor as well, and it "
      + "doesn't run off anywhere. It's only less.",
  },
} satisfies Record<string, LoreEntry>;
