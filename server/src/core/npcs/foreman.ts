import { regionRect } from "../world/index.js";
import type { Npc } from "./index.js";

export const FOREMAN: Npc = {
  quests: {
    "foreman-pit": {
      title: "Down the Pit",
      half: "side",
      steps: [
        {
          id: "pool",
          task: { kind: "reach", region: "old-quarry", area: regionRect("old-quarry", { x: -8, z: 2, w: 16, h: 4 }) },
          text: "Go down to the pool at the bottom of the pit.",
          hint: "Harl said the way in on the pit's south side is straight up the rails from his fire.",
        },
        {
          id: "greatsword",
          task: { kind: "kill", enemy: "kobold-greatsword", count: 1 },
          text: "Slay the Kobold Greatsword.",
          hint: "Harl said it stands over the pool at the bottom of the pit, like it's guarding it.",
        },
        {
          id: "back",
          task: { kind: "talk", to: "foreman" },
          text: "Go back up to Harl.",
          hint: "He sits by the Old Quarry's campfire, near the way in from the Grass Field.",
          reward: { items: { "silver-coin": 2 }, lore: ["quarry-pool"], faith: { brannoc: 30 } },
        },
      ],
    },
    "foreman-stones": {
      title: "Stones Nobody Cut",
      half: "side",
      when: { done: "foreman-pit" },
      steps: [
        {
          id: "ring",
          task: { kind: "reach", region: "cairn-moor", area: regionRect("cairn-moor", { x: -5, z: 0, w: 9, h: 8 }) },
          text: "Stand inside the ring of stones on Cairn Moor.",
          hint: "Harl said to leave the Old Quarry by its east cut and follow the standing waymarks, past the pad and up.",
        },
        {
          id: "wolves",
          task: { kind: "kill", enemy: "cairn-wolf", count: 2 },
          text: "Slay 2 Cairn Wolves.",
          hint: "Harl said they're black with pale faces, and they keep to the ring on Cairn Moor and the heather round it.",
        },
        {
          id: "back",
          task: { kind: "talk", to: "foreman" },
          text: "Go back to Harl.",
          hint: "He sits by the Old Quarry's campfire, near the way in from the Grass Field.",
          reward: { items: { "silver-coin": 2 }, lore: ["uncut-ring"], faith: { brannoc: 30 } },
        },
      ],
    },
  },
  stops: [
    {
      region: "old-quarry",
      at: { x: -6.5, z: -12.5 },
      heading: "east",
      talk: [
        {
          when: { done: "foreman-stones" },
          lines: [
            "No marks. I've turned that over every night since you told me.",
            "Somebody stood those up without a chisel, a wedge or a rope burn. I'd have given them a job.",
          ],
        },
        {
          when: { quest: "foreman-stones", step: "back" },
          lines: [
            "Well? Whose marks? ...None. Not on one of them. No, I believe you. I looked for a week when I was "
              + "young, and I've better eyes for it than you.",
            "Stone always tells you who had it. A wedge leaves a row of teeth, a chisel leaves a signature. Those came "
              + "out of the ground that shape, or somebody asked them to.",
            "The cairn in the middle's another matter. That's only hands. People have been carrying stones up to it "
              + "since before my trade had a name.",
            "I've seen one other piece of work with no marks on it, and you woke up on it. Here. Brannoc likes an "
              + "honest answer, even when it's none.",
          ],
        },
        {
          when: { quest: "foreman-stones", step: "wolves" },
          lines: [
            "Black wolves, pale in the face. They were there when I was a boy, or their mothers were. Put two down, and "
              + "then come and tell me about the stones.",
            "They leap from further off than you'd think. Watch for the crouch, and step aside when it comes.",
          ],
        },
        {
          when: { quest: "foreman-stones", step: "ring" },
          lines: [
            "Out by the east cut, and follow the waymarks: tall thin stones, one after the next. Past the pad, then up "
              + "to the ring. Stand in it and look at the faces.",
          ],
        },
        {
          when: { canStart: "foreman-stones" },
          lines: [
            "You've an eye, and you come back when you say you will. I've something that's bothered me forty years.",
            "There's a ring of stones up on the moor. I know every chisel that ever worked this stone. Go up through "
              + "the east cut, look at that ring, and tell me whose marks are on it. I never found any.",
            "Mind the wolves. They think it's theirs. Two fewer would let a man look in peace.",
          ],
          offer: { start: "foreman-stones" },
        },
        {
          when: { done: "foreman-pit" },
          lines: [
            "The big one's down, and another will climb out of that pool before the month's out. That's the quarry "
              + "now.",
            "If Highmere ever sends for stone again, tell them old Harl's still here, and still says no.",
          ],
        },
        {
          when: { quest: "foreman-pit", step: "back" },
          lines: [
            "You went down. You saw it. That water doesn't move, and nothing drinks from it.",
            "Forty years I cut stone here for Highmere: the walls, the keep, the hall. Then we went down for the deep "
              + "seam and broke into a hollow under the pit.",
            "It wasn't water that welled up. It was soul, the loose kind, pooled down there since before there was a "
              + "crown to want it. Still and clear as glass.",
            "Inside a season the first Kobold climbed out of the dark. Then the next. The crown called the stone "
              + "finished and took its cutters home.",
            "I swore to Brannoc I'd keep this place, so I stayed. The crown still pays me a foreman's wage for a "
              + "quarry nobody works. It might as well pay you.",
          ],
        },
        {
          when: { quest: "foreman-pit", step: "greatsword" },
          lines: [
            "The one with the greatsword stands over the pool like it's guarding it. Put it down, then come back up "
              + "to me.",
          ],
        },
        {
          when: { quest: "foreman-pit", step: "pool" },
          lines: [
            "Down into the pit, to the pool at the bottom. There are three ways in through the low stone; the south "
              + "one's straight up the rails from here.",
          ],
        },
        {
          lines: [
            "Another of the crown's cutters? No. You've the look of the hall about you. An avatar.",
            "Harl. I was foreman here, when there was a quarry to be foreman of. Every block in Highmere's walls came "
              + "off these terraces.",
            "Nobody cuts here now, and you'll want to know why. Go down into the pit and look at the pool at its "
              + "bottom, and put down the Kobold with the greatsword that stands over it.",
            "Then come back up and I'll tell you. There's crown silver in it.",
          ],
          offer: { start: "foreman-pit" },
        },
      ],
    },
  ],
};
