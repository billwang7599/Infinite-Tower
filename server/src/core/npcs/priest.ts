import { regionRect } from "../world/index.js";
import type { Npc } from "./index.js";

const HOME = "She keeps to the Castle Ward, in Highmere.";

/** What she adds, armed or already told of the pads, until the quest is taken. */
const ASKS = [
  "There was a dawn bell on the Long Mere before the water rose. Some mornings the order swears it still rings. I'd "
    + "like to know who's ringing it.",
  "It's no first errand. Past the Hollow, past the whole of the Grass Field, then south with the river until it "
    + "stops being one. And a goblin's been heard chanting in the nave. Go when you're ready, not before.",
];

export const PRIEST: Npc = {
  quests: {
    "priest-belfry": {
      title: "The Drowned Bell",
      half: "side",
      when: { done: "bram-yard" },
      steps: [
        {
          id: "belfry",
          task: { kind: "reach", region: "long-mere", area: regionRect("long-mere", { x: 3, z: -1, w: 5, h: 4 }) },
          text: "Stand in the drowned belfry on the Long Mere.",
          hint: "Ottilie said to follow the Grass Field's river south until it opens into a lake. The tower leans out of "
            + "the water, and the planks go to it from either shore.",
        },
        {
          id: "warlock",
          task: { kind: "kill", enemy: "goblin-warlock", count: 1 },
          text: "Slay a Goblin Warlock.",
          hint: "Ottilie said one chants in the belfry's broken nave.",
        },
        {
          id: "back",
          task: { kind: "talk", to: "priest" },
          text: "Go back to Ottilie.",
          hint: HOME,
          reward: { items: { "silver-coin": 2 }, lore: ["dawn-bell"], faith: { aurel: 30 } },
        },
      ],
    },
  },
  stops: [
    {
      region: "kingdom",
      at: { x: -13.5, z: -12.5 },
      heading: "south",
      talk: [
        {
          when: { quest: "priest-belfry", step: "back" },
          lines: [
            "You stood under it? And it still hangs. I'd have settled for that.",
            "But no rope. Then the goblin wasn't ringing it, and nor was anyone else with hands.",
            "The order will say it's Aurel. I'm meant to say so too. I'll say it rings, and that you went and looked, "
              + "which is more than we ever did. Here, with his thanks and mine.",
          ],
        },
        {
          when: { quest: "priest-belfry", step: "warlock" },
          lines: ["You've stood there? Then you've heard it chanting in the nave. That was a place to sing. Make it quiet again."],
        },
        {
          when: { quest: "priest-belfry", step: "belfry" },
          lines: [
            "Follow the Grass Field's river south until it opens out. You'll see the tower before you see how to reach it.",
            "The planks are quickest, and lurkers lie along them. The shore's longer. Nobody will think less of you.",
          ],
        },
        {
          when: { done: "priest-belfry" },
          lines: [
            "One of the sisters heard it this morning. She came running to tell me, and I found I wasn't surprised.",
            "No rope, and nobody there. I've stopped asking who. I get up when it rings.",
          ],
        },
        {
          when: { flag: "hollis-to-mistwood" },
          lines: [
            "Someone's told you about the pads, I see it on you. You look at the stones differently now.",
            "Nobody here built them, and the gods won't say who did. Aurel's priests don't mind. Whoever laid them "
              + "sent us light when we were short of it.",
            "Your flame's grown, too. Keep feeding it. The world needs every spark you bring through that door.",
            ...ASKS,
          ],
          offer: { start: "priest-belfry" },
        },
        {
          when: { done: "bram-yard" },
          lines: [
            "Bram's put a wooden sword in your hands, I see. Good. It's a start.",
            "Out past the gate, every beast you put down feeds the light in you. Aurel's light, we say: the dawn "
              + "in every soul.",
            "Some of my order think your kind was sent to feed this world, and that some of you will be spent "
              + "doing it. I pray you're not one of the spent.",
            ...ASKS,
          ],
          offer: { start: "priest-belfry" },
        },
        {
          lines: [
            "Dawn's blessing on you, avatar. I'm Ottilie, priest of Aurel. Every soul carries a little of his light, "
              + "and yours burns low yet.",
            "Don't be afraid of that. Everyone starts as a flame.",
            "Old Bram, through the gap in the north-west wall, will put something in your hands. Go to him first.",
          ],
        },
      ],
    },
  ],
};
