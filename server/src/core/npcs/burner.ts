import { regionRect } from "../world/index.js";
import type { Npc } from "./index.js";

export const BURNER: Npc = {
  quests: {
    "burner-rook": {
      title: "Rook's Last Hunt",
      half: "side",
      when: { done: "tamsin-son" },
      steps: [
        {
          id: "wolf",
          task: { kind: "kill", enemy: "grey-wolf", count: 1 },
          text: "Slay a grey wolf.",
          hint: "Bryn said the one Rook hunted lies up in the woods west of the Mistwood's mire.",
        },
        {
          id: "back",
          task: { kind: "talk", to: "burner" },
          text: "Go back to Bryn.",
          hint: "She burns charcoal in the Mistwood's south, below the lake.",
          reward: { items: { "silver-coin": 1 } },
        },
        {
          id: "tamsin",
          task: { kind: "talk", to: "tamsin" },
          text: "Tell Tamsin which way Rook went.",
          hint: "She waits by her door in the south-west of Highmere's Market Ward.",
          reward: { lore: ["past-the-trees"] },
        },
      ],
    },
    "burner-south": {
      title: "Where No Road Goes",
      half: "side",
      when: { done: "burner-rook" },
      steps: [
        {
          id: "gap",
          task: { kind: "reach", region: "loomsend", area: regionRect("loomsend", { x: 11, z: 12, w: 7, h: 6 }) },
          text: "Find the campfire south of the Mistwood's gap.",
          hint: "Bryn said the gap is in the Mistwood's south-east trees, past the goblin's broken walls. If Rook "
            + "stopped at all, he stopped near it.",
        },
        {
          id: "west",
          task: { kind: "reach", region: "loomsend", area: regionRect("loomsend", { x: -20, z: -9, w: 7, h: 6 }) },
          text: "Find the campfire in Loomsend's far west.",
          hint: "West over the stone floor in the middle, and keep on west. It's beside the way that leads out of the "
            + "pale trees, toward the Long Mere.",
        },
        {
          id: "back",
          task: { kind: "talk", to: "burner" },
          text: "Tell Bryn about the fires.",
          hint: "She burns charcoal in the Mistwood's south, below the lake.",
          reward: { items: { "silver-coin": 2 }, lore: ["banked-fires"] },
        },
      ],
    },
  },
  stops: [
    {
      region: "mistwood",
      at: { x: -1.5, z: -12.5 },
      heading: "north",
      talk: [
        {
          when: { done: "burner-south" },
          lines: [
            "Two fires, both warm. I think about that when I'm raking mine.",
            "I taught him that. Bank it with ash, leave it a mouth on the lee side, and it'll wait for you till "
              + "morning. So he was listening.",
            "His mother should hear it. You've better legs than I have.",
          ],
        },
        {
          when: { quest: "burner-south", step: "back" },
          lines: [
            "Well? Sit. Were they out?",
            "Warm. Both of them. And banked, with ash over, the way I do it? Then nobody chased him off. He got up "
              + "when he was ready.",
            "I don't like the rest of it. Trees in rows, and no birds. I've cut wood all my life and never met "
              + "a forest that could count.",
            "And a stair, with nothing at the top? Somebody's tower, maybe, that fell. Tamsin might make more of "
              + "it. Here, that's for walking where I wouldn't.",
          ],
        },
        {
          when: { quest: "burner-south", step: "west" },
          lines: [
            "One fire, still warm? Then there'll be another. He never could sleep twice in the same place.",
            "Keep on west. If he'd turned back, he'd have come past me.",
          ],
        },
        {
          when: { quest: "burner-south", step: "gap" },
          lines: [
            "South-east from here, past the goblin's broken walls, there's a gap in the trees. No road, only "
              + "grass. Go through it and look for his fire.",
          ],
        },
        {
          when: { canStart: "burner-south" },
          lines: [
            "You told her? How did she take it? No, don't say. I can guess.",
            "I've been thinking about that boy. He went south with one good arm and my second-best flint. He'll "
              + "have lit fires. He was a great one for fires.",
            "If his fires are out, I'd sooner know. If they're warm, I'd sooner know that faster.",
            "It's no walk for a new blade, past those trees. Go rested, and don't go for my sake.",
          ],
          offer: { start: "burner-south" },
        },
        {
          when: { done: "burner-rook" },
          lines: [
            "The clamp's burning well. Highmere's forge will have its charcoal.",
            "If you ever go south past the trees, look for a tall boy with a torn arm. Tell him Bryn's goats are safe.",
          ],
        },
        {
          when: { quest: "burner-rook", step: "tamsin" },
          lines: [
            "His mother's in Highmere, by her door in the market's south-west. Tell her which way he went.",
          ],
        },
        {
          when: { quest: "burner-rook", step: "back" },
          lines: [
            "It's down? Then Rook's hunt is finished, even if he isn't here to see it.",
            "I promised him silver for that wolf, and he never came back for it. It's yours now.",
            "Take word to his mother in Highmere: south, past the trees, where no road goes. She'll want to hear it "
              + "from someone.",
          ],
        },
        {
          when: { quest: "burner-rook", step: "wolf" },
          lines: [
            "The grey wolf lies up in the woods west of the mire, past Sorrel's reeds. It still has his arrow in it.",
          ],
        },
        {
          when: { canStart: "burner-rook" },
          lines: [
            "You've been asking after Rook, Tamsin's boy? Ilse said someone was. Sit down, the smoke's better low.",
            "He stayed by my clamp three nights. The grey wolf west of the mire had been at my goats, and he went "
              + "after it.",
            "He came back with his arm torn and the wolf still living, his arrow in its flank. Next morning he went "
              + "south, through the gap in the trees past the goblin's broken walls, where no road runs.",
            "He said the world didn't stop at the trees. Finish his hunt for him: put that wolf down, then come back "
              + "to me.",
          ],
          offer: { start: "burner-rook" },
        },
        {
          lines: [
            "Stand upwind, the smoke's thick. You're from the hall, aren't you? Bryn. I burn charcoal for Highmere's "
              + "forge.",
            "A boy from Highmere stayed by my clamp a while back. Tall, sure of himself, out hunting. Rook, he said.",
            "If anyone in the town is asking after him, send them to me. I've news I can't carry myself.",
          ],
        },
      ],
    },
  ],
};
