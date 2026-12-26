import type { LoreEntry } from "@infinite-tower/shared";

/** The quests that lead through Long Mere, in the questbook's order. */
export const LONG_MERE_QUESTS = ["priest-belfry", "innkeeper-scales", "corwin-water"] as const;

export const LONG_MERE_LORE = {
  "dawn-bell": {
    title: "The dawn bell",
    text: "Aurel's order kept a chapel on the low ground where the Grass Field's river ends, and rang its bell each dawn "
      + "for the farms round it. When the water rose it took the farms, the lane and the churchyard, and the order went up "
      + "to Highmere. The bell still hangs in the leaning tower. Its rope lies on an island a little way west, coiled "
      + "and dry, and Ottilie's sisters still hear it ring.",
  },
  "gilded-door": {
    title: "Lurker scale",
    text: "A bog lurker's scale is green in the shade and gold in the light, and it never flakes. Carters won't touch it: "
      + "they say a lurker takes the colour from whatever it has pulled under. Hesper set two by the latch of the Gilded "
      + "Door, and says that whatever they took it from, it was better dressed than she is.",
  },
  "rivers-end": {
    title: "The river's end",
    text: "Seven stakes stand along the Long Mere's south shore, each cut with one notch more than the last. Corwin "
      + "thinks the Kobolds measure the water there. The lake rose once and drowned a village, and by the weed on its old "
      + "belfry it has been sinking since. He says they're counting how long is left. Sorrel, who counts too, would ask "
      + "them where it goes.",
  },
} satisfies Record<string, LoreEntry>;
