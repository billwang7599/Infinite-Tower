import { regionRect } from "../world/index.js";
import type { Npc } from "./index.js";

export const TOBIN: Npc = {
  quests: {
    "tobin-smoke": {
      title: "Meat for the Rack",
      half: "main",
      when: { done: "maren-waking" },
      steps: [
        {
          id: "gather",
          task: { kind: "gather", item: "boar-meat", count: 2 },
          text: "Gather 2 boar meat.",
          hint: "Tobin said a beaten boar leaves meat more often than not, and the Hollow's tall grass is full of "
            + "them.",
        },
        {
          id: "bring",
          task: { kind: "deliver", item: "boar-meat", count: 2, to: "tobin" },
          text: "Bring the 2 boar meat to Tobin.",
          hint: "Tobin keeps watch by the footbridge over the Hollow's brook.",
          reward: { items: { "boar-hide": 1 }, lore: ["the-hollow"] },
        },
      ],
    },
    "tobin-kobold": {
      title: "How a Kobold Fights",
      half: "side",
      when: { done: "tobin-smoke" },
      steps: [
        {
          id: "kobold",
          task: { kind: "kill", enemy: "kobold-swordsman", count: 1 },
          text: "Slay a Kobold Swordsman.",
          hint: "Tobin said the Kobolds hold the Grass Field east of its river, and swing in twos and threes.",
        },
        {
          id: "back",
          task: { kind: "talk", to: "tobin" },
          text: "Tell Tobin how it fought.",
          hint: "He keeps watch by the footbridge in the Hollow.",
          reward: { items: { "boar-meat": 3 }, lore: ["kobolds"], faith: { kaelith: 20 } },
        },
      ],
    },
    "tobin-winter": {
      title: "Hides for the Winter",
      half: "side",
      when: { done: "tobin-kobold" },
      steps: [
        {
          id: "reach",
          task: { kind: "reach", region: "fallow-orchard", area: regionRect("fallow-orchard", { x: -7, z: -10, w: 16, h: 7 }) },
          text: "Go down to the millpond in Fallow Orchard.",
          hint: "Tobin said the Orchard is south of the Hollow, and the millpond lies just below its press house. The "
            + "boars water there.",
        },
        {
          id: "gather",
          task: { kind: "gather", item: "boar-hide", count: 2 },
          text: "Gather 2 boar hides.",
          hint: "Tobin said one boar in three has a hide worth keeping. They root along the Orchard's brook, and in its "
            + "long grass.",
        },
        {
          id: "bring",
          task: { kind: "deliver", item: "boar-hide", count: 2, to: "tobin" },
          text: "Bring the 2 boar hides to Tobin.",
          hint: "He keeps watch by the footbridge in the Hollow.",
          reward: { items: { "wool-cap": 1, "copper-coin": 40 }, lore: ["fat-on-windfalls"] },
        },
      ],
    },
  },
  stops: [
    {
      region: "waking-hollow",
      at: { x: 4.5, z: 2.5 },
      heading: "west",
      talk: [
        {
          when: { done: "tobin-winter" },
          lines: [
            "The hides are curing. Somebody will sleep warm on them and never ask where they came from.",
            "Kill what you need and no more, avatar. You did.",
          ],
        },
        {
          when: { quest: "tobin-winter", step: "bring" },
          lines: ["Two? Let me see the backs. Fat on them, and no holes I can't sew. Hand them over."],
          offer: { deliver: "tobin-winter" },
        },
        {
          when: { quest: "tobin-winter", step: "gather" },
          lines: [
            "Two hides. One boar in three has a coat worth the salt, so don't lose heart at the first.",
            "And leave the biggest be, unless you've a reason. That one was old when I was learning.",
          ],
        },
        {
          when: { quest: "tobin-winter", step: "reach" },
          lines: ["South out of the Hollow and past the press house. Find the millpond, and you'll find where they drink."],
        },
        {
          when: { canStart: "tobin-winter" },
          lines: [
            "Cold's coming. It comes to the Hollow first, and whoever wakes on that stone wakes with nothing on their "
              + "back.",
            "The Orchard boars run fatter than ours. Nobody's pruned a branch there in years, and they've eaten well "
              + "on it.",
            "Go down to the millpond and bring me two hides. No more than two.",
          ],
          offer: { start: "tobin-winter" },
        },
        {
          when: { done: "tobin-kobold" },
          lines: [
            "Kill what you need and no more, avatar.",
            "The Hollow eats because hunters waste nothing. Remember that out there.",
          ],
        },
        {
          when: { quest: "tobin-kobold", step: "back" },
          lines: [
            "Still in one piece? Then it fought like they all do: twos and threes, never a wasted swing.",
            "They fight like they were taught. Kaelith's priests say the god of the blade teaches whoever asks him, "
              + "beast or man.",
            "Take this. You earned it.",
          ],
        },
        {
          when: { quest: "tobin-kobold", step: "kobold" },
          lines: [
            "Kobolds, east of the Grass Field's river. They swing in twos and threes, and they don't waste a swing. "
              + "Neither should you.",
          ],
        },
        {
          when: { canStart: "tobin-kobold" },
          lines: [
            "That meat will feed the next one off the stone. You did right.",
            "Maren will have more for you. But if you want real work: Kobolds hold the old ruins east of the Grass "
              + "Field's river, and they've been coming west.",
            "Put one of their swordsmen down and come and tell me how it fought.",
          ],
          offer: { start: "tobin-kobold" },
        },
        {
          when: { quest: "tobin-smoke", step: "bring" },
          lines: ["That for the rack? Hand it over."],
          offer: { deliver: "tobin-smoke" },
        },
        {
          when: { quest: "tobin-smoke", step: "gather" },
          lines: ["Two boar meat. A beaten boar leaves some more often than not, and the tall grass is full of them."],
        },
        {
          when: { canStart: "tobin-smoke" },
          lines: [
            "Maren sent you? Then you've killed something. Good.",
            "Your kind kills and leaves the meat to rot. Out here we don't waste what a beast gives.",
            "Bring me two boar meat for the rack. I'll smoke it for whoever wakes on that stone next.",
          ],
          offer: { start: "tobin-smoke" },
        },
        {
          lines: ["Another one off the stone.", "Maren will want you first. She always does."],
        },
      ],
    },
  ],
};
