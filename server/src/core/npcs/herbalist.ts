import { regionRect } from "../world/index.js";
import type { Npc } from "./index.js";

export const HERBALIST: Npc = {
  quests: {
    "herbalist-fangs": {
      title: "Fangs for the Mortar",
      half: "side",
      steps: [
        {
          id: "gather",
          task: { kind: "gather", item: "wolf-fang", count: 3 },
          text: "Gather 3 wolf fangs.",
          hint: "Sorrel said a grey wolf lies up in the woods just west of her reeds, and another prowls the Grass "
            + "Field's far north-east corner. Not every one gives a fang.",
        },
        {
          id: "bring",
          task: { kind: "deliver", item: "wolf-fang", count: 3, to: "herbalist" },
          text: "Bring the 3 wolf fangs to Sorrel.",
          hint: "She gathers by the reeds at the Mistwood lake's south-west shore.",
          reward: { items: { "copper-coin": 80 }, lore: ["thinning-wood"] },
        },
      ],
    },
    "herbalist-mist": {
      title: "What Rises off the Mire",
      half: "side",
      when: { done: "herbalist-fangs" },
      steps: [
        {
          id: "island",
          task: { kind: "reach", region: "mistwood", area: regionRect("mistwood", { x: -1, z: 2, w: 3, h: 3 }) },
          text: "Stand on the island in the Mistwood's lake.",
          hint: "Sorrel said to walk out along the bridge and, where it forks, go north.",
        },
        {
          id: "warlock",
          task: { kind: "kill", enemy: "goblin-warlock", count: 1 },
          text: "Slay a Goblin Warlock.",
          hint: "Sorrel said one keeps the broken walls south-east of the Mistwood's lake.",
        },
        {
          id: "back",
          task: { kind: "talk", to: "herbalist" },
          text: "Go back to Sorrel.",
          hint: "She gathers by the reeds at the Mistwood lake's south-west shore.",
          reward: { items: { "silver-coin": 1 }, lore: ["mire-mist"] },
        },
      ],
    },
    "herbalist-tarn": {
      title: "What the Tarns Keep",
      half: "side",
      when: { done: "herbalist-mist" },
      steps: [
        {
          id: "north",
          task: { kind: "reach", region: "cairn-moor", area: regionRect("cairn-moor", { x: 9, z: 6, w: 13, h: 7 }) },
          text: "Look at Cairn Moor's north tarn.",
          hint: "Sorrel said to take the path north out of the Mistwood, up onto the moor. The larger tarn lies to the "
            + "north, east of the ring of stones.",
        },
        {
          id: "south",
          task: { kind: "reach", region: "cairn-moor", area: regionRect("cairn-moor", { x: -20, z: -15, w: 9, h: 5 }) },
          text: "Look at Cairn Moor's south tarn.",
          hint: "Sorrel said it's the small one in the moor's south-west, just down from the summoning pad.",
        },
        {
          id: "back",
          task: { kind: "talk", to: "herbalist" },
          text: "Go back to Sorrel.",
          hint: "She gathers by the reeds at the Mistwood lake's south-west shore.",
          reward: { items: { "health-potion": 2, "copper-coin": 50 }, lore: ["moor-tarns"], faith: { calyx: 30 } },
        },
      ],
    },
  },
  stops: [
    {
      region: "mistwood",
      at: { x: -11.5, z: -8.5 },
      heading: "west",
      talk: [
        {
          when: { done: "herbalist-tarn" },
          lines: [
            "I've started a page for the moor. Two tarns, two rings of dry stone. I'll want to know next year's.",
            "It's a poor sort of comfort, finding out it isn't only your wood. But it is one.",
          ],
        },
        {
          when: { quest: "herbalist-tarn", step: "back" },
          lines: [
            "Tell me the edges first. Dry stone all the way round? With the pale line where the water used to stand?",
            "Both of them. And no stream out of either. So it isn't running off anywhere. It's just going.",
            "Then it isn't the mire, and it isn't me counting wrong. I did hope it was me.",
            "Take these. I brewed them when the roots still came up fat, and they're better than what I make now.",
          ],
        },
        {
          when: { quest: "herbalist-tarn", step: "south" },
          lines: [
            "That's the north one. Now the small one, south and west, just below the moor's pad. Look at its edge "
              + "before you look at the water.",
          ],
        },
        {
          when: { quest: "herbalist-tarn", step: "north" },
          lines: [
            "Take the path north out of the wood and you're on the moor. The big tarn first: it's to the north, east of "
              + "the old ring.",
          ],
        },
        {
          when: { canStart: "herbalist-tarn" },
          lines: [
            "I've been thinking about edges. My tally drops every year. If the moor's water is thinning too, it isn't "
              + "my wood that's sick. It's everything.",
            "There are two tarns up there, one north, one south. I can't manage the climb. Go and look at both, and "
              + "tell me how far down the water stands.",
          ],
          offer: { start: "herbalist-tarn" },
        },
        {
          when: { done: "herbalist-mist" },
          lines: [
            "The mist's thinner tonight. Or I'm counting too hard. I always count too hard.",
            "The Harvest's priests say your kind were sent to fill the world back up. Looking at you, I'd like to "
              + "believe it.",
          ],
        },
        {
          when: { quest: "herbalist-mist", step: "back" },
          lines: [
            "You stood in it. How did it feel? Like breathing someone else's breath? Yes. That's the word for it.",
            "It isn't mist. It's soul, the loose kind, rising off the still water where it's pooled under the mire. "
              + "Where it hangs thick enough, it clumps: a boar, a wolf, a Kobold.",
            "The goblins breathe it before they chant. Whatever their words are for, they need it.",
            "And there's less of it every year, like everything else. Here. Calyx pays better than I do, but this "
              + "is mine.",
          ],
        },
        {
          when: { quest: "herbalist-mist", step: "warlock" },
          lines: [
            "The goblin in the broken walls south-east of the lake. Put it down before it comes to the water again.",
          ],
        },
        {
          when: { quest: "herbalist-mist", step: "island" },
          lines: [
            "The little island in the lake. Walk out along the bridge, and where it forks, go north.",
          ],
        },
        {
          when: { canStart: "herbalist-mist" },
          lines: [
            "The poultice is setting. Now something I can't do with my knees.",
            "The mist. It comes off the water thickest over the little island north of the bridge, and it's thinner "
              + "every year too.",
            "Go and stand on that island, and tell me what it feels like. And the goblin in the broken walls south-"
              + "east of the lake comes down to breathe it before it chants. Put it down while you're about it.",
          ],
          offer: { start: "herbalist-mist" },
        },
        {
          when: { quest: "herbalist-fangs", step: "bring" },
          lines: [
            "Fangs! Good ones. Let me see. Yes, these will grind.",
            "You'll want to know why I count everything. I've gathered in this wood forty years, and I keep a tally "
              + "of all I take.",
            "Every year it's a little less. The roots come up smaller, the mushrooms thinner. Never enough to see. "
              + "Always enough to count.",
            "Everyone says the world leaks. Calyx's own say it's starving, and has been longer than anyone's kept "
              + "count. Here, for the fangs.",
          ],
          offer: { deliver: "herbalist-fangs" },
        },
        {
          when: { quest: "herbalist-fangs", step: "gather" },
          lines: [
            "Three wolf fangs. A grey wolf lies up in the woods just west of here, and another prowls the Grass "
              + "Field's far north-east corner. Not every one gives a fang.",
          ],
        },
        {
          lines: [
            "Mind the reeds, they bite back. Oh. One of the new ones. You've the hall's look about you.",
            "Sorrel. I gather for Calyx, who keeps everything that grows. This mire grows more than most. Or it did.",
            "A grey wolf lies up in the woods just west of here. Its fangs, ground fine, go into a poultice for rot, "
              + "and I'm out. Bring me three and I'll pay in copper.",
          ],
          offer: { start: "herbalist-fangs" },
        },
      ],
    },
  ],
};
