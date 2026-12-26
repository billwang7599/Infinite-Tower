import { regionRect } from "../world/index.js";
import type { Npc } from "./index.js";

export const CHRONICLER: Npc = {
  quests: {
    "chronicler-roads": {
      title: "Beyond the Walls",
      half: "side",
      when: { done: "bram-yard" },
      steps: [
        {
          id: "hollow",
          task: { kind: "reach", region: "waking-hollow" },
          text: "Go to the Waking Hollow.",
          hint: "Odo said the road from the South Gate runs straight down into it.",
        },
        {
          id: "mistwood",
          task: { kind: "reach", region: "mistwood" },
          text: "Go to the Mistwood.",
          hint: "Odo said it lies past the Grass Field, through the gap at its east edge.",
        },
        {
          id: "back",
          task: { kind: "talk", to: "chronicler" },
          text: "Tell Odo what you saw.",
          hint: "He keeps the roll in the archive off the Hall of Arrival's west end.",
          reward: { items: { "silver-coin": 1, "copper-coin": 50 }, lore: ["arrivals-roll"] },
        },
      ],
    },
    "chronicler-lands": {
      title: "Four Blank Corners",
      half: "side",
      when: { done: "chronicler-roads" },
      steps: [
        {
          id: "orchard",
          task: { kind: "reach", region: "fallow-orchard", area: regionRect("fallow-orchard", { x: -5, z: 1, w: 10, h: 5 }) },
          text: "See the press house in Fallow Orchard.",
          hint: "Odo said the Orchard lies south of the Waking Hollow: cross the brook, leave by the Hollow's "
            + "south edge and follow the track to the big house without a roof.",
        },
        {
          id: "mere",
          task: { kind: "reach", region: "long-mere", area: regionRect("long-mere", { x: 3, z: -1, w: 5, h: 4 }) },
          text: "See the drowned belfry in the Long Mere.",
          hint: "Odo said the Orchard's track runs on east to the Mere. Or follow the Grass Field's river south "
            + "until it stops being a river. The belfry stands out in the water, and the plank path goes to it.",
        },
        {
          id: "moor",
          task: { kind: "reach", region: "cairn-moor", area: regionRect("cairn-moor", { x: -5, z: 0, w: 9, h: 8 }) },
          text: "See the ring of stones on Cairn Moor.",
          hint: "Odo said to go north through the Grass Field to the Old Quarry, and out by the cut in its east "
            + "wall. The marked stones lead over the moor to the ring.",
        },
        {
          id: "loomsend",
          task: { kind: "reach", region: "loomsend", area: regionRect("loomsend", { x: -5, z: -4, w: 11, h: 7 }) },
          text: "See the unfinished floor in Loomsend.",
          hint: "Odo said the moor's east path comes down into the Mistwood. Go through the gap in the Mistwood's "
            + "south-east trees, straight south, and take the second turning west.",
        },
        {
          id: "back",
          task: { kind: "talk", to: "chronicler" },
          text: "Tell Odo what's in his four corners.",
          hint: "He keeps the roll in the archive off the Hall of Arrival's west end.",
          reward: { items: { "silver-coin": 3 }, lore: ["four-corners"] },
        },
      ],
    },
  },
  stops: [
    {
      region: "kingdom",
      at: { x: -20.5, z: 19.5 },
      heading: "east",
      talk: [
        {
          when: { done: "chronicler-lands" },
          lines: [
            "Four corners, and ink in every one. I look at it more than I look at the roll, these days.",
            "The steward asked what use it is. I said an orchard, a lake, a moor and a question. He said that "
              + "wasn't a use.",
            "Three lines in the roll, avatar. I've had to start you a page.",
          ],
        },
        {
          when: { quest: "chronicler-lands", step: "back" },
          lines: [
            "Sit, sit. Orchard first. A roof gone, but the press still there? Good. Someone should write down that "
              + "there was cider.",
            "A bell tower standing in a lake. Stones in a ring, and not a quarryman's mark on them. I'll write "
              + "\"old\" and be ashamed of myself.",
            "And the last. A pad? With no light, and pillars that get shorter as you go round? Hm. The Collegium "
              + "keeps a list of every pad it ever cut. That isn't on it.",
            "They'll say it was a mason who wasn't paid. Ilse will say something worse. I'll leave the space "
              + "beside it empty, and that will be the truest line on the page. Here, from the archive's purse, "
              + "with both hands.",
          ],
        },
        {
          when: { quest: "chronicler-lands", step: "loomsend" },
          lines: [
            "Three done! One corner left, and it's the one the crown's surveyor handed back blank. He said there "
              + "was nothing there. Then he gave up surveying.",
            "Through the Mistwood's south-east trees, straight south, second turning west. Take your time, and "
              + "take a good blade.",
          ],
        },
        {
          when: { quest: "chronicler-lands", step: "moor" },
          lines: [
            "Two! Now the moor. Through the Old Quarry, and out by the cut in its east wall. Somebody set marker "
              + "stones up there. Follow those.",
          ],
        },
        {
          when: { quest: "chronicler-lands", step: "mere" },
          lines: [
            "The Orchard, then. Did you bring me an apple? No matter. East of it, or south down the Grass Field's "
              + "river, and you'll come to the Mere. There's a tower in it. In it, mind, not by it.",
          ],
        },
        {
          when: { quest: "chronicler-lands", step: "orchard" },
          lines: [
            "Start with the easy one. South of the Waking Hollow, over the brook. It was the castle's orchard, "
              + "once.",
          ],
        },
        {
          when: { canStart: "chronicler-lands" },
          lines: [
            "Ah, my correspondent! I've written your name twice now, and I've got greedy. Look at this.",
            "The archive's map. Handsome, isn't it? And blank in four places. South of the Hollow. South of the "
              + "Field. Up behind the quarry. And past the Mistwood, where they say there's nothing at all.",
            "A blank corner isn't nothing. It's only somebody who didn't go. Go for me, one after another, and "
              + "come back and tell me what to draw.",
            "The last one's no stroll, and none of them will spoil. Do them as you grow into them.",
          ],
          offer: { start: "chronicler-lands" },
        },
        {
          when: { done: "chronicler-roads" },
          lines: [
            "Ah, my correspondent. I've written your name twice now: once for arriving, once for the Hollow and the "
              + "Mistwood. Nobody else has two lines.",
            "Keep walking. The roll only knows that hall, and someone ought to know the rest.",
          ],
        },
        {
          when: { quest: "chronicler-roads", step: "back" },
          lines: [
            "You went? Both? Tell me everything. No, slower, I write slowly.",
            "A pad in the Hollow and a pad in the Mistwood, and people keeping each who never asked for it. Every "
              + "stone like this one.",
            "Let me show you something in return. The roll's first leaves, here, older than the castle. No names. "
              + "Only tallies, line after line.",
            "Someone counted arrivals on that platform before there was a Highmere to claim them. The crown doesn't "
              + "like that page. I do. Take this, from the archive's purse.",
          ],
        },
        {
          when: { quest: "chronicler-roads", step: "mistwood" },
          lines: ["The Hollow, then. Good. Now the Mistwood: past the Grass Field, through the gap at its east edge."],
        },
        {
          when: { quest: "chronicler-roads", step: "hollow" },
          lines: ["The Waking Hollow first. The road from the South Gate runs straight down into it."],
        },
        {
          when: { canStart: "bram-yard" },
          lines: [
            "Name? No, don't tell me, I have it already. I wrote it the moment you woke. Odo, keeper of the roll.",
            "And you've wandered in here with empty hands. Aldric will have told you: old Bram's yard first, by the "
              + "barracks, through the gap in the courtyard's north-west wall. Come back when he's done with you.",
          ],
        },
        {
          when: { canStart: "chronicler-roads" },
          lines: [
            "Name? No, don't tell me, I have it already. I wrote it the moment you woke. Odo, keeper of the roll.",
            "Every avatar who wakes on that platform goes into this book: a name, a day, a line on the look of them. "
              + "The crown counts it like it counts its soldiers.",
            "And I've never once been past the South Gate. They say there are other pads out there: one in a hollow "
              + "to the west, one in a misty wood to the east.",
            "Go and look at them for me, both of them, and come back and tell me. The archive pays for good reports.",
          ],
          offer: { start: "chronicler-roads" },
        },
        {
          lines: ["Still with Bram? Finish there first. The roll has waited this long; it can wait for you."],
        },
      ],
    },
  ],
};
