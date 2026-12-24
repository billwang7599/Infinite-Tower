import type { Npc, Talk } from "./index.js";

const QUEST = "bram-yard";

/** Said, with a new one, to someone who has no weapon left at all, in the yard or after it, so nobody is stuck. */
const SPARE: Talk = {
  hands: "weaponless",
  lines: [
    "Lost it already? It happens. Here: another off the rack. Open your bag, {general.inventory}, drag the sword into "
      + "one of your hands, and talk to me again.",
  ],
  gives: { "wooden-sword": 1 },
};

export const BRAM: Npc = {
  quests: {
    "bram-yard": {
      title: "The Old Man's Yard",
      half: "main",
      steps: [
        {
          id: "bram",
          task: { kind: "talk", to: "bram" },
          text: "Find Bram in the training yard.",
          hint: "Aldric said old Bram keeps a yard off the castle courtyard, through the gap in its north-west wall.",
          reward: { items: { "wooden-sword": 1 } },
        },
        {
          id: "dummy",
          task: { kind: "kill", enemy: "training-dummy", count: 1 },
          text: "Knock down the training dummies.",
          hint: "Bram said each stays up until it's taken a light swing, a heavy one and a stab. Talk to him to begin.",
        },
        {
          id: "spar",
          task: { kind: "kill", enemy: "bram", count: 1 },
          text: "Best Bram in a spar.",
          hint: "Bram said he'll yield before he's hurt badly, and so should you. Talk to him in the yard to begin.",
          reward: { lore: ["soft-as-dough"], faith: { kaelith: 20 } },
        },
      ],
    },
  },
  stops: [
    {
      region: "kingdom",
      at: { x: -35.5, z: 13.5 },
      heading: "east",
      talk: [
        {
          when: { quest: QUEST, step: "bram" },
          lines: [
            "Aldric sent you? He sends them all. Come in, come in, mind the post.",
            "Empty-handed, like every one of you off that stone. Here: a wooden sword. It won't cut, but it swings "
              + "like the real thing, and it's yours to keep.",
            "It's in your bag now. Open it, {general.inventory}, and drag the sword into one of your hands. No "
              + "sword in hand, no swing.",
            "Then show me on the dummies, all three. A light swing, a heavy one and a stab, and each goes down. "
              + "Talk to me again once the sword's in your hand.",
          ],
        },
        { ...SPARE, when: { quest: QUEST, step: "dummy" } },
        {
          when: { quest: QUEST, step: "dummy" },
          hands: "empty",
          lines: [
            "Sword in hand first. No sword in hand, no swing. Open your bag, {general.inventory}, drag it into one of "
              + "your hands, and talk to me again.",
          ],
        },
        {
          when: { quest: QUEST, step: "dummy" },
          hands: "armed",
          lines: [
            "The dummies are waiting, all three. They won't hit back, and none falls until it's had a light swing, a "
              + "heavy one and a stab. Ready?",
          ],
          offer: { train: "training-dummy" },
        },
        { ...SPARE, when: { quest: QUEST, step: "spar" } },
        {
          when: { quest: QUEST, step: "spar" },
          hands: "empty",
          lines: [
            "Not bad. Now me, but not with empty hands. Open your bag, {general.inventory}, drag your sword into one "
              + "of your hands, and talk to me again.",
          ],
        },
        {
          when: { quest: QUEST, step: "spar" },
          hands: "armed",
          lines: [
            "Not bad. Now me. Raise your guard, {battle.block}, when I come at you, and step clear, {battle.dodge}, "
              + "when you can't.",
            "Nobody gets hurt in my yard: whoever's nearly done yields, and that's the end of it. Ready?",
          ],
          offer: { train: "bram" },
        },
        { ...SPARE, when: { done: QUEST } },
        {
          when: { canStart: "butcher-chickens" },
          lines: [
            "You'll do. Now go and earn your bread: Hob, the butcher, keeps a stall in the market, down through the "
              + "castle gate. He's got work for fresh hands.",
          ],
          offer: { start: "butcher-chickens" },
        },
        {
          when: { done: QUEST },
          hands: "armed",
          lines: [
            "You'll do. Hob the butcher's in the market, down through the castle gate, and the wild's past the South "
              + "Gate. Come back for a spar whenever you like.",
          ],
          offer: { train: "bram" },
        },
        {
          when: { done: QUEST },
          lines: [
            "You'll do. Hob the butcher's in the market, down through the castle gate, and the wild's past the South "
              + "Gate. Want a spar? Put a weapon in your hand and talk to me again.",
          ],
        },
        {
          lines: [
            "I'm Bram. I keep the yard, and I put something in the hands of avatars fresh off the stone. Want it?",
          ],
          offer: { start: QUEST },
        },
      ],
    },
  ],
};
