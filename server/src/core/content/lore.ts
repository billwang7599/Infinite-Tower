import type { LoreEntry } from "@infinite-tower/shared";
import { CAIRN_MOOR_LORE } from "./lands/cairn-moor.js";
import { FALLOW_ORCHARD_LORE } from "./lands/fallow-orchard.js";
import { LONG_MERE_LORE } from "./lands/long-mere.js";
import { LOOMSEND_LORE } from "./lands/loomsend.js";

export const LORE = {
  "soft-as-dough": {
    title: "Soft as dough",
    text: "Avatars come through Highmere's door with empty hands and bodies that have never held a blade. Bram has "
      + "kept the castle's yard since before the crown thought to pay him for it, putting a wooden sword in each pair "
      + "of hands and knocking the worst habits out of them. He says the crown wants its avatars armed and grateful, "
      + "and that he only cares about the first part.",
  },
  "long-grass": {
    title: "Long grass",
    text: "Hob Fletcher keeps his birds in long grass because they're calmer in it, and harder to catch. Out past the "
      + "South Gate the beasts do the same: a boar or a wolf lies low in the tall grass until something walks right "
      + "onto it. Hob says avatars learn to watch where they put their feet, or they learn it from a tusk.",
  },
  "the-seed": {
    title: "The seed",
    text: "What wakes on the pad is a seed: a piece of a soul, given at the door by someone in your own world, the one "
      + "behind your eyes. The shell around it is empty, and it fills with what the beasts held as you put them down. "
      + "Maren says the seed stays tied to the one it came from, and calls that the tether: when the shell comes "
      + "apart, the tether pulls you back to a pad.",
  },
  "the-hollow": {
    title: "The Hollow's keepers",
    text: "The people of the Waking Hollow keep its pad. They didn't build it and can't close it; they meet whoever "
      + "wakes on it with a fire, a meal and a warning. Maren thinks your kind was sent for a reason. Tobin thinks a "
      + "thing that can't stay dead has no business hunting. They share a fire anyway.",
  },
  natives: {
    title: "Natives",
    text: "The people born in this world never needed a name for themselves; your kind gave them one. They don't "
      + "agree about you. Some say you were sent to feed a world that leaks, some that the strongest of you should "
      + "climb as high as you can go, some that you should be bound by oath and sent home, and some that a soul "
      + "which won't stay dead is a wound in the wheel.",
  },
  avatars: {
    title: "Avatars",
    text: "The people of this world call you an avatar: a soul from another world, summoned into an empty shell, with "
      + "someone else's eyes behind it. Hollis says your kind hunts the beasts and grows brighter for it.",
  },
  "summoning-pads": {
    title: "The summoning pads",
    text: "You first woke on a summoning pad, a wide stone pedestal where the door from your world opens. Every place "
      + "your kind comes into this world has one, and when your shell comes apart, you wake again on the first, in "
      + "Highmere's hall. Hollis says nobody of his world built them, and the gods won't say who did.",
  },
  kobolds: {
    title: "Kobolds",
    text: "Kobolds hold the old ruins east of the Grass Field's river as if they remembered building them. They fight "
      + "in twos and threes and never waste a swing. Tobin says they fight like Kaelith's own, and that the god of the "
      + "blade teaches whoever asks him, beast or man.",
  },
  "old-tongue": {
    title: "The old tongue",
    text: "The words skills are spoken in are older than the Hollow and older than the pads. The priests call them "
      + "Ithra's tongue, after the god of words. Your kind picks them up as if it had always known them, and the "
      + "goblins of the Mistwood chant them too. Nobody Maren knows can say who taught them.",
  },
  "the-oath": {
    title: "The Oath",
    text: "Corwin keeps the Grass Field's east road for Valdris, king of the gods' court, and holds to the Oath: "
      + "every soul belongs to its own world, and the old laws hold for all of them. Bind your kind by its word, keep "
      + "it in its place, and in time send it home. He doesn't hate avatars. He thinks a guest should keep the peace, "
      + "keep his word and go home when he's called. Maren would say the world needs you too badly to send you "
      + "anywhere.",
  },
  "pooled-soul": {
    title: "Where beasts come from",
    text: "Corwin has counted the Kobolds for years, and they never run out. The land holds loose soul, he says, and "
      + "where it pools long enough it clumps into a beast; put one down and the pool starts filling again. Part of "
      + "what the beast held goes into whoever killed it, and the rest sinks back into the land. It's what everyone "
      + "believes: the world leaks soul, and the leak clumps into beasts. Where the leak goes, nobody can tell him.",
  },
  "nyras-loom": {
    title: "Nyra's loom",
    text: "Nyra, the god of fate, keeps a loom, and every life in this world is a thread on it: every native, every "
      + "boar. Her weavers read them. Avatars have none. Ilse, who weaves for her in the Mistwood, says whatever sends "
      + "your kind here isn't on the loom at all, and that Nyra has studied the summoning longer than any other god.",
  },
  "the-realms": {
    title: "The five realms",
    text: "Natives say an avatar carries a small sun inside, and that it grows as the avatar does: Yan, a flame, at "
      + "first, then Sol, Lux, Ling and Tian, each further from fire, each climbed in three steps, early, middle and "
      + "peak. A native's light doesn't grow that way. Some say a soul that breaks past Tian takes a seat beside a "
      + "god; nobody living has seen one.",
  },
  "threadless-pads": {
    title: "The threadless pads",
    text: "Ilse looked at the Mistwood's summoning pad the way she looks at an avatar, for a thread on Nyra's loom, "
      + "and found none: none runs to it and none runs out. Whoever laid the pads isn't on the loom, any more than "
      + "whatever sends your kind. Hollis wagers they're the same hands.",
  },
  "snapped-tether": {
    title: "The snapped tether",
    text: "A story the hunters tell: some beasts were avatars once, and their tether snapped. Cut loose from the one "
      + "behind their eyes, they went wild, and they've been eating ever since. Ilse went looking for a beast with no "
      + "thread on Nyra's loom. The Mistwood's Kobold had one, thin and knotted, which proves nothing either way.",
  },
  "highmere-claim": {
    title: "Highmere's claim",
    text: "Highmere holds that whatever comes through its door is its own: the platform is the oldest pad, the city "
      + "grew round it, and so the crown counts every avatar who wakes there as one of its people, owed a blade and "
      + "owing a debt. Captain Edda keeps the South Gate and doesn't argue the law. She only says that a soul the "
      + "crown can't keep dead is a soldier it can't keep, either.",
  },
  "haldis-fires": {
    title: "Haldis's fires",
    text: "The fires out in the wild are Haldis's, the god of the hearth: she warms whoever sits by one, native or "
      + "avatar, and mends what the road broke. Inside Highmere's walls the fires are the crown's, in ovens and "
      + "hearths behind doors. Wenna, who cooks for the castle, says Haldis doesn't come where she isn't asked, and "
      + "nobody in Highmere thought to ask.",
  },
  "running-thread": {
    title: "A thread that runs on",
    text: "Every native's thread on Nyra's loom runs from their first breath to their last, and a weaver who knows the "
      + "name can find it and say whether it still runs. When a native dies, the thread simply ends: they don't wake "
      + "on a pad, and nothing ties them back. Tamsin's son Rook still has his. It runs on, thin and far, somewhere "
      + "the loom won't show.",
  },
  "arrivals-roll": {
    title: "The roll of arrivals",
    text: "Highmere writes down every avatar who wakes on its platform: a name, a day, a line on the look of them. "
      + "Odo keeps the roll in an archive off the Hall of Arrival, and the crown counts it the way it counts its "
      + "soldiers. Its first leaves are older than the castle, and hold no names at all, only tallies: someone "
      + "counted arrivals on that stone before there was a Highmere to claim them.",
  },
  "quarry-pool": {
    title: "The pool in the pit",
    text: "Every block in Highmere's walls, keep and hall was cut from the Old Quarry's terraces. Going down for a "
      + "deeper seam, the cutters broke into a hollow under the pit, and what welled up wasn't water: it was loose "
      + "soul, pooled there since before there was a crown to want it, still and clear. Inside a season Kobolds were "
      + "climbing out of the pit. The crown called the stone finished and took its cutters home. Harl, the old "
      + "foreman, swore to Brannoc he'd keep the place, and stayed.",
  },
  "overseer-ledger": {
    title: "The overseer's ledger",
    text: "The quarry's overseer tallied every block that left for Highmere, by terrace and seam: the walls, the keep, "
      + "the hall. Nim found his ledger under the hut's floor. The platform at the heart of the hall isn't in it: the "
      + "first page says it was already lying there when the first block was cut, and nobody knew whose it was. The "
      + "last page, in another hand, reads: pit broken, cutters off, stone enough.",
  },
  "rim-chanters": {
    title: "The chanters at the rim",
    text: "Goblin Warlocks came to the quarry after the Kobolds did. They don't hunt the scavengers. They sit on the "
      + "pit's north rim, by the cranes, and chant down at the pool in the old tongue all night. Nim swears the pool "
      + "sinks a finger's width every time, and is full again by morning. Whether they drink from it or feed it, "
      + "nobody has stayed close enough to tell.",
  },
  "thinning-wood": {
    title: "The thinning wood",
    text: "Sorrel has gathered in the Mistwood for forty years for Calyx, the god of growth and harvest, and keeps a "
      + "tally of all she takes. Every year it's a little less: the roots come up smaller, the mushrooms thinner, "
      + "never enough to see, always enough to count. Everyone says the world leaks soul. Calyx's own say it's "
      + "starving, and has been for longer than anyone has kept count.",
  },
  "mire-mist": {
    title: "Mist off the mire",
    text: "The Mistwood's mist isn't mist. It rises off the still water where loose soul has pooled under the mire, "
      + "thickest over the little island north of the bridge, and where it hangs thick enough it clumps into beasts. "
      + "The goblins breathe it before they chant. Sorrel says there's less of it every year, like everything else.",
  },
  "past-the-trees": {
    title: "Past the trees",
    text: "Rook, Tamsin's son, stayed three nights by Bryn's charcoal clamp in the Mistwood, went after the grey wolf "
      + "west of the mire and came back torn. Then he went south, through a gap in the trees past the goblin's "
      + "broken walls, where no road runs. Ilse says his thread runs on somewhere the loom won't show; now his "
      + "mother knows which way that is. Nobody has come back from past the trees to say what's there.",
  },
  ...FALLOW_ORCHARD_LORE,
  ...LONG_MERE_LORE,
  ...CAIRN_MOOR_LORE,
  ...LOOMSEND_LORE,
} satisfies Record<string, LoreEntry>;

export type LoreId = keyof typeof LORE;
