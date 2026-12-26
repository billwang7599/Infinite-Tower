import type { Npc } from "./index.js";

export const INNKEEPER: Npc = {
  quests: {
    "innkeeper-scales": {
      title: "Scales for the Door",
      half: "side",
      // She only talks to somebody who has never held a blade: a lurker is no errand for them.
      when: { done: "bram-yard" },
      steps: [
        {
          id: "gather",
          task: { kind: "gather", item: "lurker-scale", count: 2 },
          text: "Gather 2 lurker scales.",
          hint: "Hesper said bog lurkers lie in still water: the Long Mere, south of the Grass Field, or the Mistwood's "
            + "lake. Most give a scale or two.",
        },
        {
          id: "bring",
          task: { kind: "deliver", item: "lurker-scale", count: 2, to: "innkeeper" },
          text: "Bring the 2 lurker scales to Hesper.",
          hint: "She keeps the Gilded Door, in Highmere's Market Ward.",
          reward: { items: { "silver-coin": 2, "stamina-tonic": 1 }, lore: ["gilded-door"] },
        },
      ],
    },
  },
  stops: [
    {
      region: "market-ward",
      at: { x: 27.5, z: 18.5 },
      heading: "south",
      talk: [
        {
          when: { done: "innkeeper-scales" },
          lines: [
            "Seen the door? Go out and come in again. I'll wait.",
            "A carter asked me what it was worth. I told him it was lurker, and he wouldn't touch the handle.",
          ],
        },
        {
          when: { quest: "innkeeper-scales", step: "bring" },
          lines: [
            "Oh, look at that. Tilt it. Green, then gold, and not a flake off it.",
            "One for each side of the latch, where the hands go. The rest can stay paint. Give them here.",
          ],
          offer: { deliver: "innkeeper-scales" },
        },
        {
          when: { quest: "innkeeper-scales", step: "gather" },
          lines: [
            "Two scales, off a bog lurker. They lie in still water: the Long Mere, down past the Grass Field, or that "
              + "lake in the Mistwood.",
            "If the reeds move and there's no wind, that's one.",
          ],
        },
        {
          when: { canStart: "innkeeper-scales" },
          lines: [
            "Bram's let you out with a blade, then. Sit, if you like. The Gilded Door's yours as much as anyone's.",
            "I've a job, and it's a vain one. Gilt flakes. Lurker scale doesn't. Two good ones and the Gilded Door might "
              + "earn half its name.",
            "There are lurkers in the Long Mere, south of the Grass Field where the river ends. I'd go myself, but I've "
              + "seen what comes back.",
          ],
          offer: { start: "innkeeper-scales" },
        },
        {
          lines: [
            "Welcome to the Gilded Door. Named for the one up in the castle's hall, though ours is only gilt paint, "
              + "and the paint's flaking.",
            "Hesper Wainwright. No, I've never built a wagon; my great-grandmother's people did. I keep the place: "
              + "soldiers off watch, carters off the south road, and now and then one of you, fresh off the stone.",
            "You hear things in here. The castle's had riders from Seraphel three times this season. Nobody tells "
              + "me why, so everybody tells me why.",
            "The East Gate's shut while the priests up on Temple Hill argue over something, and the gate to the "
              + "Lower Town's shut because it's the Lower Town. They'll open again. They always do.",
          ],
        },
      ],
    },
  ],
};
