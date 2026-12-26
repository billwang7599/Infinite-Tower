import type { LoreEntry } from "@infinite-tower/shared";

/** The quests that lead through Fallow Orchard, in the questbook's order. */
export const FALLOW_ORCHARD_QUESTS = ["cook-press", "tobin-winter"] as const;

export const FALLOW_ORCHARD_LORE = {
  "the-press-house": {
    title: "The press house",
    text: "Every autumn the castle's kitchens emptied into the Orchard to pick, and the great press ran for a week. "
      + "Then the boars came, and it was cheaper to buy from the market than to hire spears for the picking. Nobody "
      + "ever decided to give the place up, Wenna says. One year they just didn't go.",
  },
  "fat-on-windfalls": {
    title: "Fat on windfalls",
    text: "The trees out there still fruit, pruned or not, and what falls lies where it lands. The Orchard's boars have "
      + "eaten it for years, and a few of them have never stopped growing. Tobin takes his winter hides there and "
      + "leaves the biggest alone. He says it isn't fear, and that he has nothing that would hold a hide that size.",
  },
} satisfies Record<string, LoreEntry>;
