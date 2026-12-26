import { regionRect } from "../world/index.js";
import type { Npc } from "./index.js";

export const CORWIN: Npc = {
  quests: {
    "corwin-blind": {
      title: "A Blind on the East Road",
      half: "side",
      steps: [
        {
          id: "gather",
          task: { kind: "gather", item: "boar-hide", count: 2 },
          text: "Gather 2 boar hides.",
          hint: "Corwin said the Grass Field's boars root about in its tall grass, and not every one gives a hide.",
        },
        {
          id: "bring",
          task: { kind: "deliver", item: "boar-hide", count: 2, to: "corwin" },
          text: "Bring the 2 boar hides to Corwin.",
          hint: "Corwin keeps the Grass Field's east road, just south of it, near the gap to the Mistwood.",
          reward: { items: { "boar-meat": 2 }, lore: ["the-oath"] },
        },
      ],
    },
    "corwin-count": {
      title: "The Count",
      half: "side",
      when: { done: "corwin-blind" },
      steps: [
        {
          id: "kobolds",
          task: { kind: "kill", enemy: "kobold-swordsman", count: 2 },
          text: "Slay 2 Kobold Swordsmen.",
          hint: "Corwin said they come up out of the Grass Field's south-east corner, south-west of where he keeps "
            + "watch.",
        },
        {
          id: "back",
          task: { kind: "talk", to: "corwin" },
          text: "Go back to Corwin.",
          hint: "He keeps the Grass Field's east road, near the gap to the Mistwood.",
          reward: { items: { "boar-meat": 3 }, lore: ["pooled-soul"] },
        },
      ],
    },
    "corwin-water": {
      title: "Where the River Goes",
      half: "side",
      when: { done: "corwin-count" },
      steps: [
        {
          id: "shore",
          task: { kind: "reach", region: "long-mere", area: regionRect("long-mere", { x: -6, z: -14, w: 14, h: 3 }) },
          text: "Reach the Long Mere's south shore.",
          hint: "Corwin said to follow the Grass Field's river south to the lake it ends in, then cross by the planks or "
            + "go round by the shore.",
        },
        {
          id: "lurkers",
          task: { kind: "kill", enemy: "bog-lurker", count: 2 },
          text: "Slay 2 Bog Lurkers.",
          hint: "Corwin said they lie along the lake's planks, and another by its south-west shore.",
        },
        {
          id: "back",
          task: { kind: "talk", to: "corwin" },
          text: "Go back to Corwin.",
          hint: "He keeps the Grass Field's east road, near the gap to the Mistwood.",
          reward: { items: { "braided-bracelet": 1, "copper-coin": 50 }, lore: ["rivers-end"] },
        },
      ],
    },
  },
  stops: [
    {
      region: "grass-field",
      at: { x: 22.5, z: -4.5 },
      heading: "west",
      talk: [
        {
          when: { done: "corwin-water" },
          lines: [
            "I've cut a stake of my own, down by the bridge. If the water drops, I'll know it before they do.",
            "I don't like that it was their idea.",
          ],
        },
        {
          when: { quest: "corwin-water", step: "back" },
          lines: [
            "Seven stakes, along the shore, and a notch more on each? Then it's the water they're counting.",
            "You saw the weed on that tower, higher than the lake stands. It rose once and drowned the place. Now it's "
              + "going down, and they've marked how fast.",
            "I took them for raiders. Raiders don't keep a tally for years. Somebody down there wants to know how long is "
              + "left, and I'd give a lot to know of what.",
            "You kept your word again. My sister plaited this. Wear it, and take the copper.",
          ],
        },
        {
          when: { quest: "corwin-water", step: "lurkers" },
          lines: [
            "So that's where it ends. Now the lurkers. They lie along the planks, and there's one by the south-west shore. "
              + "Two fewer, and a man could walk down there and count for himself.",
          ],
        },
        {
          when: { quest: "corwin-water", step: "shore" },
          lines: [
            "South with the river till it opens out, then on to the far shore. The planks are quick and the lurkers know "
              + "it. The shore road's slow.",
          ],
        },
        {
          when: { done: "corwin-count" },
          lines: [
            "The road's quieter. It won't stay so, but it's quieter.",
            "The Kobolds are counting something, and they count downstream. Follow the river to its end and tell me what's "
              + "there to count.",
            "Go to the far shore and look about you. And thin the lurkers while you're there, two of them. I'll send "
              + "nobody down after you until it's done.",
            "When your door takes you home for good, go with your word kept. That's all the Oath asks of anyone.",
          ],
          offer: { start: "corwin-water" },
        },
        {
          when: { quest: "corwin-count", step: "back" },
          lines: [
            "Two. And there'll be two more by the next moon; there always are.",
            "I used to think they bred in the ruins. They don't. The land holds loose soul, and where it pools long "
              + "enough it clumps into a beast. Put one down and the pool starts filling again.",
            "Part of what it held goes into whoever killed it. That's you, these days. The rest sinks back into the "
              + "ground, and the ground makes another.",
            "You kept your word. The watch eats better than it fights; take this.",
          ],
        },
        {
          when: { quest: "corwin-count", step: "kobolds" },
          lines: [
            "Two of their swordsmen. They come up out of the field's south-east corner, south-west of where I stand.",
          ],
        },
        {
          when: { canStart: "corwin-count" },
          lines: [
            "The blind's up. I can sit the night out of the wind now, and they can't see me counting.",
            "And I count too many. The Kobolds come up out of the field's south-east corner, twos and threes, closer "
              + "to the road each week.",
            "Put two of their swordsmen down and come back to me. I'd know what the count does when someone thins it.",
          ],
          offer: { start: "corwin-count" },
        },
        {
          when: { quest: "corwin-blind", step: "bring" },
          lines: ["Got those hides? Hand them here and I'll have the blind up by dark."],
          offer: { deliver: "corwin-blind" },
        },
        {
          when: { quest: "corwin-blind", step: "gather" },
          lines: [
            "Two boar hides. The boars root about in the field's tall grass, and not every one gives a hide worth "
              + "the name.",
          ],
        },
        {
          lines: [
            "Hold there, avatar. I'm Corwin. I keep the east road for Valdris, from the river to the Mistwood's edge.",
            "I'll not ask where you come from. Another world, they say, and one day you'll go back to it. Until then "
              + "you keep the peace here, and you keep your word.",
            "The Kobolds hold the east of this field. I watch them from the road, wind or no wind.",
            "Bring me two boar hides for a blind and I'll see you fed. Have I your word?",
          ],
          offer: { start: "corwin-blind" },
        },
      ],
    },
  ],
};
