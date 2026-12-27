# Infinite Tower: the whole picture

Read this first. It's Bill's picture of the game: what it is, how it should feel, and what's decided, built and open.
Quotes are Bill's own words. Anything marked **draft** was written by agents (Bill gave them creative control over
lore and looks) and stands until he changes it. The detail of each area is in the plan it links to; what's built is
in the code, [FORMULAS.md](../FORMULAS.md) and [ARCHITECTURE.md](../ARCHITECTURE.md).

## What it is

A browser RPG shared with everyone online, in the spirit of AdventureQuest Worlds and SAO, "but with more immersive
combat": souls-like fights (stamina, committed attacks, dodges, readable tells, bosses). You walk an overworld of
pixel-sprite people on 3D ground; touching a monster or walking through tall grass pulls you into a small 3D arena.

The name is the plan: **a tower of floors**. Bill: "i do think i want the idea of levels back, so no longer "open
world" (still semi open world and sandbox -- ie cut down trees and blacksmithing)". The levels are Tower floors, not
character levels.

## How it should feel

- **Never locked out.** Every choice (a god, a build, a path) can be changed later for some effort, never for free and
  never for good.
- **Readable, committed fights.** Simple to learn, deep to master (Souls, Sekiro, For Honor). A player who loses an
  exchange knows why; fights are won by reads and stamina, never stunlocks. Feel beats numbers.
- **One shared world**, with duels, and fights others can walk into and join.
- **Progression without levels.** The core, a soul grown with monster essence, is how a character grows; mastery is how
  they get better with what they use. Neither is a character level.
- **Plenty to work towards.** Bill wants "enough for people to play for a long time/have things to work towards".
  Mastery and the core both have a ceiling, so the long game comes from more than bigger numbers: endless floors,
  harder rematches with guardians (new moves, not just more health) and rivalry (ranked duels, a leaderboard).
  **The leaderboard is twelve seats, one per god** (the Transcendents, [lore.md](lore.md)), and a seat is won by beating
  its holder in a ranked duel (Bill's choice). A holder has to take the challenges for their seat, and one who is gone
  for about two days gives it up, so it's open again: "we penalize afk players". What a player does for the god counts
  too, mixed in. Not built yet.
  Seasonal events, like Christmas, come later.
- **A story that knows it's a game.** Players are souls from our world, summoned into avatars.

## The world

- **Floors never run out.** Bill: "there are infinite floors, so more content". His leaning for the far end: "maybe like
  floor 100+, everyone would be around the same end core, or just super duper skilled. and the monsters would just have
  harder ai or something". **The main Tower is all handmade**: every floor is special, starting with a few great ones,
  and a new one opening is an event for the whole server. **Above the top handmade floor is an endless climb** the game
  puts together from the lands, monsters and guardians already made, for the best players while they wait (Bill's
  choice). It keeps its own count, so a new handmade floor never moves anyone's progress. Harder monsters and
  leaderboards fit there. Neither is built yet. Each floor is a semi-open sandbox land. Each player opens the next floor for themselves by beating its
  guardian, alone or in a group. Friends who are further up come down to your floor and help you beat your guardian,
  which opens the next one for you (Bill's choice over guest visits to a floor you haven't opened, or a party sharing
  its floors). A stronger friend is never weakened to match the floor: "i dont think we should debuff higher floor
  players. cause if a player floor rushes, its just impossible for them to play". What each player gains goes by what
  they did instead (Bill: "proportional damage/buff/heal exp gain, or something"), so being carried opens a floor but
  leaves you behind in essence. Why the world is in floors is in [lore.md](lore.md) (draft).
- **You gather and craft everyday things yourself; the best gear is forged with a master** (Bill's choice over doing
  all of it alone or leaving it all to NPCs). Felling trees, mining, food, basic gear and repairs are your own work. For
  the best gear you bring rare materials to a master and forge it together, which gives befriending a smith a point.
  **Players can become master crafters too** (Bill: "but we can also become master crafters"), and a master makes the
  best gear without an NPC. Suggested: you get there by learning from a craft's masters and by doing it a lot, it takes
  long enough that few master more than one craft, and a master player can forge with other players as an NPC does.
  Crafting stays optional: good gear still comes from fights and quests, so nobody has to grind wood to keep up. What
  crafting is in the story is in [lore.md](lore.md). Suggested: forging is a short game of heat and hammer timing, you
  get better at a craft by doing it, and the everyday half is built first. Not built yet.
- **Most foes are monsters, not people.** Bill: "most monsters are very much just monsters. humanoids sometimes have
  weapons". Most guardians are giant monsters, and sometimes a duelist. So fights have to be good against claws, teeth
  and charges first, and against swords as well.
- **A giant is fought in three ways at once** (Bill took all three): you can hit it anywhere and win by reading its huge
  attacks; its body has parts (legs, tail, head) worth going for, since hurting one changes the fight; and you can climb
  it to reach weak spots. Suggested, not decided: every giant has the first two, and climbing opens up where its body
  allows it or once it's brought down, so each giant leans its own way.
- **Each kind of fight has its own player cap**: 4 in a normal fight, and 8 against a guardian or another giant, so two
  parties can join up (Bill's choice). Later content can set its own: "we can do different caps for future, ie a dungeon
  raid or something can have 16". Suggested, not decided: a guardian can be beaten alone by a good enough player, and
  grows tougher with more players, but never so much that bringing a friend hurts. Parties and the bigger caps aren't
  built yet.
- **Built today: one seamless map**, its regions labels on it, walked between with no loading and sent in chunks;
  monsters may chase across borders. Highmere and the test areas (Waking Hollow, Grass Field, Mistwood, Old Quarry)
  are on it. Four wilder lands lie past them, harder the further out: Fallow Orchard, Long Mere, Cairn
  Moor and Loomsend. Bill: "the starter stuff is just to test things": test regions, items and numbers can change freely.
- **Highmere**, the Empire's sacred Door City, grows ward by ward behind gates. It has three shops, a barber, one summoning
  pad (the Castle Ward's platform), no campfires and no enemies but the butcher's chickens.
- **The start is linear.** New players wake on Highmere's platform with nothing but a starter backpack (no words,
  empty hands). The herald greets them and names the controls only in what he says; then Bram's training yard (he
  gives a wooden sword, and another to anyone carrying no weapon at all; no shop buys them), then the butcher's
  chickens, which teach tall grass. Wenna's and Tamsin's quests are open from the start.
- **Summoning pads** are respawn points: Interact by any pad binds you, free; logging in and dying wake you there.
  Only the pad is saved, not where you stood. Waking on a pad, nothing hunts you until you first move or act.
- **What looks in the way blocks** (trees, rocks, the forge); overworld monsters step round it.
- **Campfires** refill HP and stamina as often as you like, in the wild only.
- **A fight is held where it starts** (Bill: "arenas should change based off of surrounding", "why don't we just take a
  snapshot of the overworld for the arena fight?"): the arena is the real land round that spot, its ring cleared.
- **One rule set**: what the overworld and the arena share (the bag, eating, piles, Interact) works the same in both.

## The story ([lore.md](lore.md))

The world knows its avatars are driven by real people at keyboards. A player gives the game a portion of their soul;
in the avatar it becomes the core, filled by monster essence. Natives see avatars as souls summoned from other worlds.
Twelve gods, one divided pantheon, quarrel over what to do with avatars, with no good or bad side; you back one or
none and can switch for some effort. Behind them stands the Maker (Bill), who wrote the world; Vesk's rift drains its
soul and the Maker's door (the servers) lets new souls in. The world lives only while souls keep coming.
Draft: the floors are seals; Highmere, where the door opened, is the first, and a guardian's seal breaks only for the
soul that beats it, so only avatars climb. Temples teach the gods made the floors; the truth is the Maker wrote the
world in levels, as games are.

## People and quests ([npcs.md](npcs.md))

- Quests come from NPCs: Accept or Not now, no other dialogue choices. Each player's story is their own.
- NPCs are data, like monsters: each one's file says where it stands and what it says by the story. A recurring NPC
  moves on with the story and leaves a trace pointing the way, so nobody gets stuck.
- The questbook holds only what your character has found out, with hints as told. No map markers, no minimap.
- Names go the medieval way: city surnames from old trades, country bynames, noble houses.
- **Friendship with an NPC gives story, and with some of them something useful.** It grows Stardew-style. Everyone you
  can befriend opens up: secrets, and quests of their own. Only some, the ones with a trade (a cook, a smith, a fighting
  master), also give one special thing that fits it, like a dish, a better blade or a movement art. Bill: "A for
  everyone. B for some NPCs, but not all ... if its all, i think it might be too overloaded?" Suggested: it shows from
  the start who has a trade to share, and friendship grows by quests and time together, never a daily gift chore. A
  friend fighting beside you may come later, for a few big story moments. Not built yet, nor are day-and-night routines.

## Builds: three systems, any mix

- **The physical system** is how you fight with your body and weapons. **The power system** is "the more mystical stuff, non
  physical but can interact with physical world": learned words that cover everything from fire to healing and
  strengthening yourself or a teammate.
- **The movement system** is the third (Bill's choice over realms and gifts giving movement: "have a 3rd system for just
  movement, and we can build movement arts/combos or skills"). Movement arts (an air dash, a wall run, a leap, a falling
  strike) are learned from masters, bosses or manuals, chained into combos, paid in stamina and better with use. They
  mix with the other two: an art can lead into a strike or carry a power. Everyone keeps the basics (walk, dodge, dash);
  a gift adds at most a small extra. No art is ever needed to finish a floor: anyone can climb a giant that's down, and
  arts open more ways up. It starts small, with three or four arts, and grows if chaining them is fun. Not built yet.
- Bill, on the first two: "these two systems interact with each other, intertwining at various steps, however the player sees fit. this
  way they have complete freedom. they can go pure one, or the other, if they want".
- **Any playstyle.** Bill: "the most efficient path is what the player wants to commit to, their own playstyle. i want
  to encompass any playstyle the user wants. roles are built off of the users playstyles and things they build". The
  game gives no bonus for specializing and no penalty for mixing: pure physical, pure power, pure movement and any
  mix are equal paths, and power never overshadows melee in damage.
- **No classes, no set roles.** Anyone can learn anything, and switching costs time. A healer, a tank or a mage is what
  a player's choices add up to: what they learn, wear and practise. Armour can strengthen a kind of power, so gear is
  one of those choices.
- **What makes a build yours** is mostly what you bring (your gear and what you have ready) and what you've mastered,
  with the player's own skill on top.
- **Mastery comes from use.** Bill: "we can gain mastery like in the real world. ie the more we use a spell, the more we
  use a weapon, the more efficient we are with it (less stamina drain, faster swing speed, more damage, etc or
  whatnot). but its a data driven thing." Using a weapon grows mastery of that weapon and, slightly, of its family.
  Using a spell grows mastery of its words, of that combination of words and of their family (fire, say). Mastery
  rewards use, whatever the mix; it never locks anything out. It gives a clear edge with a ceiling: the first gains
  come fast, then slow and stop, so a newcomer who reads the fight well can still win. Not built yet.

## Fights ([combat-v2.md](combat-v2.md))

- **Gear plus skills.** One sword system: light, heavy, stab, a held block with a perfect block, a swing parry, a
  dodge. No kick. Stamina is a player's only bar.
- **Four ways.** Bill: "also change combat to just 4. left up right down. this way we need less animations? and combat
  is a bit simpler?" A mouse flick picks overhead, rising from below, left or right; the stab is separate. Enemies
  swing the same four.
- **The camera.** Bill: "model it after for honor", "character should still be kinda centered": close third person
  behind your shoulder, the locked foe past it, the one view (no first person). Always locked on.
- **Weapons are data.** Each weapon belongs to a class (shortsword, longsword, greatsword, bow) and has its own table
  of times, costs and damage. Strength mostly adds damage and quickens only a little, so weapons keep their character;
  under a weapon's minimum strength you can't wield it. A better weapon keeps its weight and only hits harder.
- **Armour is weight and style, with matchups on top** (Bill's choice; matchups a "small-med touch"). Heavy armour cuts
  the damage you take, but a dodge gets shorter and costs more stamina; light armour protects less and keeps you quick.
  Each set also leans towards a way of playing (robes for healing, plate for blocking, leathers for movement arts), so
  gear helps make a role without classes. Each kind of armour is somewhat better against some of slash, stab and blunt
  and somewhat worse against others: enough to notice, never enough to decide a fight over skill. Not built yet.
- **Pace.** The Brisk sword pace is the default for players and enemies. Every wind-up still has a hard floor, so
  every attack can be reacted to. The Kobold Swordsman should punish spamming light attacks with an answer you can
  see coming and defend against.
- **Growing stronger makes small costs matter less**: "the more we level, the less we worry about trivial things like
  sword swings".
- **No stunlocks.** Hits do damage only; enemies stagger only when their poise breaks. Blocks push back as movement
  only. Nothing ever pauses the fight. Enemy tells are sound and animation only.
- **Group fights.** "swing through ally i think. or whatever you think will make teamplay/raids fun", and fights
  where "maybe you're up against like 3 enemies". No friendly fire; bodies don't pass through each other. Draft: foes
  take turns on a player, only a few attacking at once and never two winding up together, the rest holding back in
  view.
- **Next: burst in, clash, break away, go again.** Dash and running strikes, parry rallies that wear a fighter down to
  one big blow, a chase when someone backs off, and danger moves that can only be dodged. Bill OK'd the whole plan in
  [combat-v2.md](combat-v2.md); being built.
- **Bows** are placeholders. Bows and skills share one aim, which frees the camera and shows a crosshair.
- Leaving a fight mid-way is a loss; so is a fight that runs too long. A connection dropped mid-fight leaves the
  fighter standing in it, still hittable, for 30 seconds to come back; not back in time is leaving.

## Skills ([skills.md](skills.md))

Skills are sentences in the Maker's tongue: a Form (Bolt, Beam, Nova, Imbue, Self), elements and modifiers, chained in
segments. They are the power system. No caps, no mana and no cooldowns: stamina is the only limit. They work in
fights only; anyone may chant word by word, and others see the words. The skillbook saves skills for quick-cast.

A new player knows no words. Bill wants them "discovered and learnt like in books, movies, manwhas", and chose how:
"find them, buy them, etc. overhearing doesnt make much sense". So words are found in the world (ruins, old books),
bought, or taught by the world's characters. Hearing an enemy chant a word never teaches it.

A found word is an item, such as an old book or page. Reading it teaches the word and uses the book up, or it can be
sold or given away unread. A player who reaches **absolute mastery** of a word can write it into a new book for another
player, at a cost in money or materials. The rarest words are **exclusive**: nobody can write them, so they only ever
come from the world. ("Unique" already means a thing that exists once.) Not built yet.

## Progression ([core.md](core.md))

- The core has five realms (Yan, Sol, Lux, Ling, Tian) of three steps, filled with essence from beaten monsters and
  shown as a glowing sphere whose light grows, never a bar.
- Every step raises every stat and gives free points, always takeable back for some effort.
- Scaling: "scaling should feel rewarding, as leveling up should be exponentially harder per stage". Each step takes
  exponentially more kills of its own realm's foes and is a clear jump in power; enemies grow by area, not with you.
- **Growth is never an even climb, and skill can beat it.** Bill: "i dont like linear scaling though. linear
  progression is boring", and "unless a player is super duper high level and super overgeared, a super duper skilled
  player can still win". So a skilled player can win, and climb, well above their own power; only a huge gap in core
  and gear together is out of reach. Skill comes before power everywhere: "we prio skill > pure power (cores, etc)".
- **Monster cores** are the rare big drop: every kill gives a little essence, and once in a while a monster drops its
  whole core, worth many kills, to absorb, sell, trade or wager. Cores have a realm and a rarity. Absorbing one is a
  short breathing game (hold and release in time with the core's light) that decides how much of it you take in; a
  core from a realm above yours is "possible, but risky": its game is harder, and failing shatters it and costs your
  own core some of its current step's fill, never a step or a realm. Not built yet.
- **Rushing has a natural cost.** Bill: "i like clash of clans natural punishement for "rushing", ie maxing out town
  hall". Pushing your core far ahead of your gear, mastery and words is allowed, but leaves you badly prepared for
  what your realm brings, and you can always catch up. Not built yet.
- **Breaking into a new realm** is a trial, one hard fight, then a gift you choose and keep for good, even if you lose
  the realm. A gift is a bonus, never what makes a build: "gifts shouldnt determine a build". Gifts are small fight
  perks that suit anyone, useful things outside fights, and marks of honour (a look for your core, a title). On
  failing, Bill: "maybe
  you cant try again immediately? ie you need to get exp again?", and "i do like the cultivation manwhas where you have
  to focus/can't get interrupted by pkers, so do it in a no pk zone or have friends protect you or something". Not
  built yet; the details are in [core.md](core.md).
- Inscriptions are permanent passives carved into the core, shown as rings, capped by its growth, kept on every
  death, costly to remove. Blessings come from faith with a god, separately, with no cap.
- **Faith is earned by how you play** (Bill's decision, not built). Each god likes certain deeds, and you're told
  clearly which; deeds build faith slowly. A god's own quest is the big moment that earns the blessing. Offerings help
  only a little, so faith can't be bought. A rival god cools towards you a little, never enough to lock you out.
- **Backing a god gives you a place in the world** (Bill's decision, not built): their temple, quests, people and looks,
  and some characters treat you differently. In fights it adds only a little: your god's blessing grows with your faith,
  while the others stay small. Backing nobody has a small perk of its own, so staying neutral is a real choice. Later,
  one god at a time, a god's biggest quest may reward a power of their own (a word, a movement art).
- **Steps and realms are won and lost as you play.** Bill: "the gameplay loop could be that you gain and lose these as
  you play, but the more you play the more skills you should get anyway". Deaths take fill, below zero the core cracks,
  and enough deaths without earning essence cost a step; a realm can go too, but takes a lot more. Not built yet; the
  details are in [core.md](core.md).
- **Dying is hardcore**: everything you carry drops where you fell, and today the core loses its fill (or a step). Words,
  skillbook pages, the story and inscriptions are kept. HP and stamina carry over between fights and logins.
- A character is a name, boy or girl and a hair style and colour, classless. Boy or girl is
  the words NPCs use and your portrait's face (lashes, brows, blush); body, eyes and clothes are shared. Everyone
  wears one default body for now, told apart by name, hair and gear, with one anonymous profile picture. A second body may
  come later on the same skeleton, animations and hitbox.

## Items and money ([items.md](items.md))

- The bag is an extraction-shooter grid: a tiny base bag plus a backpack grid of its own. Carried weight counts against
  a limit that grows with strength. The bag screen is mouse-only and the world doesn't pause.
- Gear slots cover the hands, armour, belt, back, wrists, rings and hip; cosmetic slots never give stats. An item is
  its components (consumable, wearable, weapon), as data. Using one takes time, standing still; a hit stops it.
- Drops are piles you face and open; loot is shared, first come first served. A won arena stays open for its loot.
- Every item has a rarity; a unique thing exists once in the world and can be traded.
- Money is gold, silver and copper coins in the bag, lost on death, changed only at shops and money changers.
  Monsters drop none. Prices go by place, and a first purchase at each shop is cheaper.

## Playing together

- The server decides everything. You log in to play; no guests.
- One shared overworld: an enemy someone touches is gone for everyone until it respawns; players pass through each
  other.
- Duels come by challenge and cost nothing to lose, but the two players can agree to wager things on one ("though
  duels you dont lose anything. but you can wager stuff"). Wagers aren't built yet; the details are in
  [items.md](items.md). Others may join a fight under way, but not a duel.
- **Players may attack each other only in marked danger zones.** Towns and normal areas are safe. A danger zone has
  better rewards, and you always know when you're entering one (Bill's choice over everywhere outside towns, or
  nowhere). Being killed there costs the same as any death, and the killer can take your pile; killing a player gives
  no essence, so nobody grows by farming the weak. Only players within one realm of each other can fight there (Bill:
  "maybe only fight players within +- 1 realm? so giga high players cant just camp?"). A player can widen their own
  range for a challenge, but never narrow it or turn PvP off, so nobody takes the better rewards without the risk; a
  fight outside the normal range needs both players to have widened theirs that far. Not built yet.
- **Where danger zones are:** marked wild parts of each floor (a ruin, a deep forest), on some floors massive, so their
  size is part of a floor's character. Now and then a spot flares up as an event with extra rewards, the whole server
  told well ahead, so nobody is caught in it by accident. No PvP island for now. Not built yet.
- **A danger zone is often the shortcut.** Bill: "the pvp zone is the shortcut, but we can walk around it, it just is
  the longer/more winded route/more pve things". So there is always a safe way round: longer, more winding, with more
  monsters and things to do. No floor needs you to enter a danger zone to climb.
- **What a danger zone pays:** richer loot, mostly as things you have to carry out (whole cores, word books, rare gear),
  safe only once you leave; die and they drop with the rest. The same things are found elsewhere, more slowly. Only
  things for show, like titles and looks, are exclusive to danger zones, so nobody needs PvP to be strong. Not built
  yet.
- **Killing players is discouraged, even in danger zones**, as in SAO (Bill: "we also want to decentivize people from pk
  like sao? maybe like a rep thing?"). A killer wears a mark everyone can see, and it costs them. Hit an unmarked player
  first and your name turns orange, which fades if you behave; kill them and it turns red. City guards and shops turn
  red players away and there's a bounty on them. Red is worked off by atonement, longer for each kill, never permanent;
  meanwhile an outlaw camp gives them a summoning pad and pricier shops, so a villain is playable, just harder. Fighting
  back, or attacking someone marked, never marks you, and duels never count. A full reputation score that people, prices
  and quests react to is wanted, but later at most (Bill: "i would like C but that seems like a lot of work"). Not built
  yet.
- Chat is the whole server's. Spamming or sitting idle disconnects you ("if its spam, then sure disconnect. or if
  theyre afk"). Settings are saved with your account.

## Look and sound ([ART.md](../ART.md))

- **Minecraft with shaders** (Bill's decision): simple, cartoonish, pixel-textured things made beautiful by the light.
  "what i really want to nail down is the lighting. [...] the simple essence and assets of minecraft (pixel art and
  whatnot), but the shaders make it absolutely beautiful and stunning". Art effort goes into the light first: sun and
  long soft shadows, dark corners, glowing leaves, lamps at night, reflections in water, haze and sky.
- **Two looks, one light** (Bill's decision): the overworld is pixel-textured, trees, grass and rocks included; fights
  stay smooth anime 3D but use the colours, light and plants of the place you were standing in.
- **Each place its own mood.** "we can have a bright-fantasy world too. just a mixure of both so we're no locked in":
  a sunlit meadow sits beside a drowned wood. Pretty, not realistic.
- **Fighters** are 3D, with Arknights-taste anime cel shading and outlines. Work on them goes into the skeleton,
  motion and physics ("everything should be connected, no floating sword, no akward angles"), not heads, faces or
  hats, but the one default body must look decent.
- **The default fighter's build is in between** toy-like and athletic (Bill: "C, but dont let it look too weird"): the
  head slightly big, the arms and legs long, the shapes simple. It must look natural standing and in every swing.
  Height, reach and hitbox stay the same, so fights don't change.
- **The overworld** is HD-2D: people stay pixel sprites for good. Anything built or solid (houses, walls, statues,
  props) is 3D with pixel-art textures; people and small plants stay 2D. The mouse always
  moves the camera, from overhead to up at the sky, and the wheel zooms. When a
  building, wall or cliff hides you it comes in close and rises (Bill: "move camera into the player like other games"),
  never cutting a hole in the wall; trees and small things turn see-through round you.
- **Screens**: the HUD and menus are "Inscribed" (carved stone). The player is told things in a small corner notice,
  never a centre banner. No on-screen control hints or fps counters. Every screen sees at most 16:9. The game holds
  the mouse in fights and on the overworld (a setting); holding a key (Left Alt) frees the pointer.
- Sound comes from where it happens; music by region and fight. Every sound and picture file is CC0.

## What exists now

Accounts and a server list; a character as a name and boy or girl; Highmere and four test areas on one map with pads,
campfires, tall grass, day and night and water; NPCs, quest chains and a questbook; fights against boars, chickens,
wolves, bog lurkers, three kinds of Kobold and a Goblin Warlock, with the full sword system, shields, dual blades and
placeholder bows; skills with chanting and the skillbook; the core, stats, inscriptions and a first pass of
blessings; the grid bag, rarity, piles, death drops, coins and shops; the shared overworld, duels, joining fights and
chat; graphics settings from Low to Ultra; a dev admin panel (F1) and cheats.

## What comes next

Bill's order (Dec 23): fights that feel good come first, since they're the main loop; the look and the lighting come
second, alongside; and only the first floor for now (Highmere and its lands). The rest of this list waits for those.

- Mastery of weapons and words through use.
- The first few movement arts, on top of the dash and running strikes.
- The Tower: floors opened per player by beating their guardian; what's on the floors above Highmere.
- 3D props on the overworld (statues, fences, carts, shacks, cranes, ruins) under the built-or-solid rule.
- NPC friendships and routines; Hollis's story on.
- More weapons as points in the stat space (dagger, mace, rapier, spear), armour's first sets, and how damage types meet guards.
- Bosses.
- Gathering and everyday crafting (wood, ore, food, basic gear, repairs), then forging with a master.

## Undecided

Bill has answered all the big questions so far. Agents decide what's below, and ask only if one turns out to define the
game:

- How the core is spread over the first hundred or so floors. Suggested, not decided: small steps inside a realm and
  one big jump at each breakthrough, each realm lasting more floors than the last.
- Mastery: its exact ceiling, how it's shown, and what death does to it (suggested: nothing).
- The list of gifts, and whether a breakthrough gives one of each kind (suggested) or one in all; how losing a realm
  changes who you can fight in danger zones.
- The Tower: how many handmade floors to start with, and the endless climb's rules (what gets combined, how it gets
  harder, what its count is worth). Giants: how big they get, how climbing plays (holding on, being shaken off,
  what it costs), how lock-on picks a part, and what the camera does up close and while climbing.
- Movement arts: which come first, who teaches them, what each costs, and how an enemy or another player answers them.
- Sharing essence in a group fight, by what each did. Suggested: damage dealt, healing that landed, hits taken for others,
  and a buff's extra damage counted for whoever cast the buff; plus a small equal share for everyone who fought.
- Co-op: how a party is made and two are joined; how much tougher a guardian gets per player; whether 8 in one fight runs
  smoothly and stays readable (needs testing).
- Friendship: which NPCs have a trade to share and what each gives; how friendship grows, and whether it can cool.
- Danger zones: how much richer the loot is; how often a spot flares up; whether to count the range in steps, since
  one realm apart can be five steps; whether it covers people joining a fight (suggested: yes); where a player changes
  their range and how soon it takes effect.
- Player killers: how long orange lasts, what atonement is, who pays a bounty and how friends are kept from farming it,
  where the outlaw camp is, and where a red player bound to a city pad wakes.
- Which words are found, bought or taught, and where; which are exclusive; what writing a word costs; which deeds each god likes, who is whose
  rival; how far a backed god's blessing grows; the neutral perk.
- The Transcendents' seats: how a god's deeds mix in (suggested: they earn the right to challenge, and an empty seat goes to
  a duel between the top few); how many challenges a holder must take a day and how long they have to answer; how soon
  a loser may try again. What a seat gives (suggested: honour only, a title, a look and a statue, never power).
- Armour: the first sets and which style each leans towards; how much heavy armour slows a dodge (suggested: every
  movement art still works in it, at a higher stamina cost). Stats on rings, belts and caps.

## Ideas, never decided

- Saving where you stand, not only your pad.
- Swing steering (Mordhau's): turning mid-swing drags the blade. Skipped for now ("sure we can skip for now").
- Email or OAuth login beside username and password ("maybe later").
- Hosting the client on Cloudflare Workers with the server on a cloud VM and managed Postgres (one origin, for the
  login cookie; one server while sessions live in memory).
- Old builds kept at git tags: `tower-platformer` (the climbing platformer this began as) and `archive/overworld-2d`
  (the flat overworld; Bill: "i think 3d view is much cooler actually").
