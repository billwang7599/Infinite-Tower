import { regionRect } from "../world/index.js";
import type { Npc } from "./index.js";

export const COOK: Npc = {
  quests: {
    "cook-meat": {
      title: "For the Castle Pot",
      half: "side",
      steps: [
        {
          id: "gather",
          task: { kind: "gather", item: "boar-meat", count: 3 },
          text: "Gather 3 boar meat.",
          hint: "Wenna said the boars out on the Grass Field give it, more often than not.",
        },
        {
          id: "bring",
          task: { kind: "deliver", item: "boar-meat", count: 3, to: "cook" },
          text: "Bring the 3 boar meat to Wenna.",
          hint: "She stands by the castle's kitchen door, in the east of the courtyard.",
          reward: { items: { "copper-coin": 60 }, lore: ["haldis-fires"], faith: { haldis: 30 } },
        },
      ],
    },
    "cook-press": {
      title: "The Press House",
      half: "side",
      when: { done: "cook-meat" },
      steps: [
        {
          id: "reach",
          task: { kind: "reach", region: "fallow-orchard", area: regionRect("fallow-orchard", { x: -5, z: 1, w: 10, h: 5 }) },
          text: "Go inside the old press house in Fallow Orchard.",
          hint: "Wenna said the Orchard lies south of the Waking Hollow, and that you can't miss the house: its gable "
            + "still stands over the trees.",
        },
        {
          id: "tusker",
          task: { kind: "kill", enemy: "old-tusker", count: 1 },
          text: "Slay an Old Tusker.",
          hint: "Something fat has moved into the press house. Wenna said that when an old boar rears up, you don't "
            + "stand there holding a shield. You move.",
        },
        {
          id: "back",
          task: { kind: "talk", to: "cook" },
          text: "Tell Wenna the press house is empty.",
          hint: "She stands by the castle's kitchen door, in the east of the courtyard.",
          reward: { items: { "silver-coin": 1, "leather-belt": 1 }, lore: ["the-press-house"], faith: { haldis: 20 } },
        },
      ],
    },
  },
  stops: [
    {
      region: "kingdom",
      at: { x: 22.5, z: -3.5 },
      heading: "west",
      talk: [
        {
          when: { done: "cook-press" },
          lines: [
            "The steward asked why I was humming. I told him the press house was empty, and he said what press house.",
            "That's how you lose an orchard. Not to boars.",
            "If you're ever cold out there, find a fire in the wild and sit by it. Haldis will see to you.",
          ],
        },
        {
          when: { quest: "cook-press", step: "back" },
          lines: [
            "You smell of cider and pig. It's done, then?",
            "Was the big press still standing? My mother used to sit me up on the beam while they loaded it. I'd have "
              + "been five. I thought it was the biggest thing in the world.",
            "Here. The belt was for the lad who carried the baskets, and there's been no lad for years. Take the "
              + "silver too, before I think better of it.",
          ],
        },
        {
          when: { quest: "cook-press", step: "tusker" },
          lines: [
            "So you've seen the house. Now see to what's living in it.",
            "An old boar's no different from a cook at the end of a feast: slow to turn round, and you don't want to be "
              + "in front when it does. If it rears up, don't block. Get out of the way.",
          ],
        },
        {
          when: { quest: "cook-press", step: "reach" },
          lines: [
            "South of the Waking Hollow, through the old gate, and follow the track. You'll see the gable over the "
              + "trees before you see anything else.",
          ],
        },
        {
          when: { canStart: "cook-press" },
          lines: [
            "You again! The stew went down a treat. The guards asked for seconds, and they never ask for anything "
              + "politely.",
            "You know what it wanted? Apples. The castle's apples came from out past the Hollow when I was a girl. Now "
              + "they come from Bette, at Bette's prices.",
            "Something fat has moved into the press house. Go and move it out, would you?",
          ],
          offer: { start: "cook-press" },
        },
        {
          when: { done: "cook-meat" },
          lines: [
            "You again! The stew went down a treat. The guards asked for seconds, and they never ask for anything "
              + "politely.",
            "If you're ever cold out there, find a fire in the wild and sit by it. Haldis will see to you.",
          ],
        },
        {
          when: { quest: "cook-meat", step: "bring" },
          lines: [
            "Is that boar I smell? Bless you. Hand it over before the steward sees it and wants a cut.",
            "You know there's not one campfire inside these walls? Every fire in Highmere is the crown's: ovens, "
              + "hearths, all behind doors.",
            "Out in the wild the fires are Haldis's. She warms whoever sits by one and mends what the road broke. "
              + "She doesn't come where she isn't asked, and nobody here thought to ask.",
            "Here, for the meat. Fair coin, mind, not Bette's prices.",
          ],
          offer: { deliver: "cook-meat" },
        },
        {
          when: { quest: "cook-meat", step: "gather" },
          lines: ["Three boar meat, fresh as you can manage. The Grass Field's boars give it more often than not."],
        },
        {
          lines: [
            "Mind the door, I'm Wenna, and I cook for the castle: the guards, the court, and every new one of you "
              + "that comes up the carpet hungry.",
            "Bette sells me meat at Highmere prices, and Highmere prices are robbery. You go out past the gate anyway.",
            "Bring me three boar meat and I'll pay you fairer than she would. What do you say?",
          ],
          offer: { start: "cook-meat" },
        },
      ],
    },
  ],
};
