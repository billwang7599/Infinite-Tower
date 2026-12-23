# Sword combat (spec v2)

Status: **partly built**. Bill's spec (Nov 2026) and every combat decision since; his later decisions override the spec
where they differ. The overview is in [vision.md](vision.md); the formulas are in FORMULAS.md and the numbers in
`shared/src/weapons/hybrid.ts`, `weapons.ts` and `shared/src/battle/player.ts`.

## Goal

One modular melee system, played from close over the shoulder, the sword driven by the mouse: a light, a heavy and a
stab, a held block with a perfect block, a swing parry and a dodge. Stamina is the only resource. A weapon is a few
numbers (weight, reach, damage type), and a loadout is what sits in each hand; identity comes from those, not per-weapon
rules.

## Pillars

1. **Readable above all.** A player who loses an exchange knows why ("parried too early", "he feinted me", "I
   overextended"). The blade can be fast; intent must be slow. This one overrules the others.
2. **Self-balancing through stats.** Weight is the master dial: heavier is slower and costlier but hits harder, so
   weapons differ in tempo, not power.
3. **Identity emerges.** Dual-wield, sword and shield, a lone blade and a greatsword play differently from the hand
   rules alone, with no special cases.
4. **No stunlock.** Fights are decided by reads and stamina, never a loop you can't escape.

The feel: a committed, weighty guessing game, not a flurry of clicks. Impact must land physically (hit-stop, sound,
weight on contact); feel is found by hand and matters more than any number. After a fight, the player wants another.

## Decided by Bill (built)

Swinging:

- One sword system, the Hybrid, kept from five tried, then made simpler (Souls and Sekiro: simple to learn, deep to
  master). Guard stances, the combat style setting and the Posture, One Strike and Master Cuts styles are gone.
- Left click a light, right click (on release, if it didn't drag) a heavy, the mouse's back side button or K a stab.
- A quick mouse flick aims one of four ways, snapped to the nearest (Bill: "also change combat to just 4. left up right
  down. this way we need less animations? and combat is a bit simpler?"): the overhead chop, the rising cut from below,
  and across both ways; no diagonals, no aim keys. Enemies swing the same four. Overhead and rising are each other's
  reverse, as left and right are; vertical and horizontal are perpendicular. Locked on, attacks go where you face. Every
  swing reaches as far (arm reach plus the blade), the stab further.
- Every wind-up has a hard floor, the reactability guarantee, for players and enemies alike; base times keep their
  spread above it rather than flattening to it. Lights wind up readably, a heavy longer; a heavy has no hyperarmor.
- Momentum pays in damage only, built most by varying the line; a stab cashes it in. A gap, a block, a dodge or a hit
  taken breaks the chain. Each hand keeps its own chain, momentum and recovery; a hand can't swing while recovering,
  and a hand switch never cuts a recovery short.
- The body commits: you walk slowly while attacking, a live blade carries you forward, a whiff overextends you
  (carried further, a longer recovery), and a live blade's turn is capped (a drag for timing, never a spin).
- Weapons belong to classes (Bill: "we have dagger, shortsword, longsword... all weapons so far will have their
  own name, but tagged with what kind of weapon they are"; "label + base table. each weapon can adjust them, but all
  weapons stemming from classes build from that class"): shortsword, longsword, greatsword (Bill: "greatsword is
  the greatsword class") and bow, each a base table; a weapon is its class's table with the fields that set it apart
  changed, and its tooltip names its class beside its rarity. The dagger waits until there's one. The shortsword is
  the reference; the longsword reaches and stabs best at about its damage a second; the greatsword hits about twice
  as hard a swing and more a second, slow and dear (Bill: "greatsword seems to be weak right now... each weapon
  should have a distinction of playstyle and stats").
- Each weapon is a table of its own stats, read as they are (Bill: "do we need heft anymore? im thinking every
  weapon has just now a table of stats to read from"): per strike (light, heavy, stab) its wind-up, live time,
  recovery, stamina cost, typed damage and poise damage; then its whiff and feint recovery, guard raise time, parry
  weight, length and minimum strength. A shield's table is its length and raise time; a bow's its draw times, draw
  cost, arrow damage and power. The chain kinds stay shared, as multipliers on a swing's opening wind-up (reverse
  quickest, perpendicular slowest); a stab's wind-up is its own in any chain. The floor comes last. Carry weight is
  separate. A weapon's reach is the wielder's arm reach plus its length.
- Strength over a weapon's minimum quickens every one of its times a little, up to a cap (Bill: "and maybe
  strength (over minimum required) slightly increases speed, but only up to 5-10%"), never past the wind-up floor;
  the reason timing stays mostly fixed (Bill: "if things get too quick, they lose uniqueness and its
  unbalanced"). A shield has no minimum and is never quickened. Otherwise strength adds damage; a two-handed grip
  adds strength, so a little speed only through that.
- Each weapon has a minimum strength (Bill: "lets just have a simple they cant wield it if they dont have
  sufficient strenght"). Under it at your grip strength the server won't put it in a hand; the two-handed grip's
  1.5× counts. If your strength later falls under it, it moves to the bag (a pile at your feet if there's no room),
  and nothing goes into the other hand that would leave a lone blade under its minimum.
- Stamina per strike is the weapon's table cost, made cheaper by strength over the weapon's minimum (Bill:
  "like maybe any strength over the minimum is 1-2% cheaper? capped at 50%?"), never dearer than the base.
- Better weapons keep their weight (Bill: "higher tier weapons would be around the same weight wise, it would just
  have increase like sharpness or whatever"): a tier raises only quality, so damage, never its table.
- A lone melee weapon is held in both hands, putting 1.5× the strength in, through the same math; anything in the
  other hand makes it one-handed. The Kobolds stay one-handed. No toggle.
- Weapon damage is typed: slash, stab and blunt, each strike's its table's own. A swing deals slash and blunt, a stab
  only stab. Sword stabs stay weak; rapiers and spears will be the stab weapons. The Wooden sword, Bram's, only
  bludgeons, and barely (Bill: "wooden sword has abysmal damage").
- **The pace is Brisk**, for players and enemies alike (Bill said yes to it over the slower first tables): quick
  enough that fights move, every wind-up still above the floor.
- **Spamming lights should lose to a good enemy.** The Kobold Swordsman answers a spammer with something you can see
  coming and defend against, so fights are won by reads, not by clicking (Bill said yes; the aim is that spam wins
  only a minority of fights). Only repeating the same swing counts as spam: changing its kind
  or its line starts afresh, so mixing swings is never punished.
- Balance is judged by playtesting, not bot fights (Bill: "i dont think that really factors in any skill + weapon
  differences"); tests check mechanics, never who wins.
- Enemies swing by the player's rule, from their weapon's table and their strength. A swordsman's def keeps only pacing
  (cooldowns, chain lengths, chances); balance goes through its weapon and stats. Beasts keep their own attack timings.

Defending:

- Defence is one button (Sekiro's): holding block stops any hit from the front, letting a chip through. Pressed just
  before a hit, a perfect block: nothing taken, the attacker loses stamina and recoils (a beast's lunge, charge or
  pounce too: it recoils where it met the guard, a draft). Mashing opens no window. No tap parry.
- Blocking is the safe defence and the swing parry the risky one. Your swing meeting theirs parries it (the exact
  reverse a full parry: the same way across, a rising cut against an overhead), in a window wider than the perfect
  block's. Parries deflect, they
  don't stun; stabs neither parry nor are parried. Blades live at the same moment clash and both stagger. A heavier
  swing gets the better of a parry by weight.
- Both scale with the blade: the perfect and parry windows grow with blade length, and each guard raises in its own
  table's time, a heavy blade's slowest. No close-range penalty for big weapons.
- A shield blocks best (wider, less chip, less stamina), then one blade, then two. A shield is never swung. With a
  blade in each hand, Q switches which hand attacks.
- Stamina is a player's only bar (no player poise). A blocked hit costs its damage in stamina; one that takes the last
  breaks the guard (a stagger earned by the attacker). Holding block drains it slowly.
- The dodge is a read, not a panic button: i-frames only in its middle, a real cost and a short cooldown.
- No kick. Only a heavy can be feinted: block pressed in its wind-up pulls it back into the guard for stamina, not too
  late, with a recovery after. The Kobold feints now and then, told only by sound and its blade snapping back.
- A stun or stagger resets an enemy's attack: its chain and counter are dropped and it waits its whole cooldown.
- A swordsman's counter after a parry or perfect block winds up as a player's opening swing and can be met.

Hits and pushback:

- Hits do damage only: no knockback, no stun, a short invulnerability after, and the victim's momentum lost. Enemies
  stagger only when their poise breaks; a hit no longer breaks a chant, a cast or the bag (eating still stops).
- Only blocks push back, players and enemies alike, by the guard and the blocker's strength and a hidden steadiness.
  Pinned against a wall the chip costs more. The push is movement only and never locks controls.
- Hit-stop is local and drawing only: the attacker's blade and a touch of camera hold on contact. Nothing ever pauses
  the fight.
- A dodge never cancels an attack: a dodge or attack pressed during one waits and starts when it lets go.
- Fighters are moved by code, not forces: an enemy shoves a player, a player can't push an enemy, and a dead player
  passes through everyone; a rush, a swing's carry, a walk or a packmate's shove still stops at a staggered player's
  body (a draft). A dodging or staggered player passes through allies and anything coming at them, but their own
  dodge or knockback stops at an enemy's body (drafts). Allies (foe and foe, player and player) can't overlap and
  shove each other apart (Bill: "they can knock each other back, block each other, etc. but they don't friendly fire").
- A swing sweeping through an ally passes through it, harmless and without pushing it (a draft; Bill: "swing
  through ally i think, or whatever you think will make teamplay/raids fun").

Group fights (drafts; Bill: "use your best judgement for what would make raids fun/semi-realistic", "maybe you're up
against like 3 enemies"):

- Foes take turns on each player, as attack tokens do in Souls games: only so many may be attacking one player at
  once, and a foe can't start its wind-up while another's wind-up (or combo) on that player is still running, so every
  tell can be read on its own. A foe that has just attacked lets one that has waited longer go first. Parries and
  blocks are reactions and aren't gated.
- While a player's turns are full, the other foes on them hold back out of every melee reach and come round into the
  player's view, so their tells stay readable; every foe keeps some room from the others, so a group fans out
  around the player instead of queuing. No pathfinding: they still shove when they meet.
- With several players, each foe takes the nearest player still standing, counting the foes already on each as extra
  distance, so a group splits its attention. Nothing is remembered between steps: it's worked out afresh each step.
- Open: aggro by who hit a foe last, and foes routing around each other.

Reading the other side:

- Attack tells come from sound and animation only: big wind-ups, the blade drawn back on the side the swing comes from
  (further for a heavy), a glint before it goes live, its trail and whoosh. No warning marker; the lock-on diamond
  stays.
- Your own aim shows as a ring with a wedge per way at the bottom centre, as HUD, the same in every view; only you see
  it.
- Being stunned shows: a Stunned status tile, stars circling the view, darkened edges and a camera sway.
- The guard looks real: aimed, the edge faces the foe and the blade lies in the plane its cut sweeps through. One blade
  blocks across the body, the other hand under it; two cross in an X (SAO-style); a shield is raised in front. Every
  change of guard or hand eases, never teleports, and enemies hold the same stances.

Camera and aim:

- Fights are seen in third person, from close behind you (Bill's call after A/B testing, replacing first person only),
  framed like For Honor (Bill's call): you near the middle, nudged a little left, the eye just over your right shoulder,
  so your whole body, its swings, guards and dodges are in view, and the locked foe stands past your shoulder,
  centre-right; with the foe at sword's reach the view slides a little further out so your head doesn't hide it. Backed
  to the arena's wall, the view never goes out among the stones: as the room behind you runs out, the eye steps out
  beside you along the wall and looks across at you and the locked foe together, near or far, easing with your steps;
  aiming drops it into first person. A setting (Battle view, saved with the account) picks first person instead (Bill's call); it switches at once,
  easing, mid-fight too. The dev flag `?cam=` overrides the setting. The view never rolls: a stun's wobble is first
  person's; from behind, the body shows it, with stars circling over your head.
- Always locked on: a fight starts on the closest enemy, Right Shift switches to the closest, nothing lets go. A right
  or middle drag (or the arrows) pans by hand; while panned you walk by the camera and attack where it looks; let go,
  it eases to the enemy in view nearest the middle. A dead target passes the lock the same way.
- Up and down are capped, the floor pulling the camera in rather than through.
- Bows and skills share one aim: drawing a bow or chanting frees the camera, a crosshair shows, and the shot goes for
  the spot under it (locked on, at the target). A panned camera shows a centre dot. From behind, aiming eases the
  view further out over your right shoulder, looking straight ahead, so you never hide the crosshair.
- The game holds the mouse in a fight (Auto mouse lock, a setting, on by default); menus and dialogs free it.

Bows (placeholders, every number the agent's): hold the light attack to draw, let go to loose; a draw meter replaces
the aim ring; two-handed; a quiver at the hip stacks arrows and nocks quicker; the flight comes from the bow's power,
the aim and the draw, with Minecraft-like drop.

## Decided, being built: burst, clash, break away

Bill wants fights "dynamic, both in movement and fight. but also simple yet high skill ceiling": burst in from range,
clash up close, break away, go again. He chose each of these from options, one at a time, then OK'd the whole plan
(Bill: "go with your best judgement"). Where one differs from the rules above, it replaces them.

- **Bursting in**: a dash or a run carries its speed into the strike. One key: tap it to dash, hold it to keep running.
  A dash strike lunges, or cuts as you slide past; a running strike is a bigger leaping blow, slower and easier to see
  coming. Today a swing pressed in a dodge waits for its end.
- **The rally** is the heart of the close fight: a parry flows straight into your own swing, which they can parry back,
  until someone misreads, runs low or backs out. Each parry costs both sides, so a rally always ends.
- **Winning a rally**: every parry wears the other fighter down (a player's stamina, an enemy's poise). When it runs
  out, their guard breaks for one big blow, then they recover. A misread costs an ordinary hit.
- **Two ways to parry**: a well-timed block saves you and wears them a little; meeting the swing from the right
  direction wears them a lot and flows into your swing. The parry is quick enough to do on reaction; the swing after it
  still has a wind-up they can read.
- **Breaking away starts a chase**: they can burst after you, and wear fades slowly, so backing off is a breath and not a
  reset, and can bait a chase to parry.
- **Beating a good parrier**: a faked heavy flows into a quick light from another side; a stab in a rally catches
  someone who only matches directions.
- **Danger moves** can't be blocked or parried, only dodged. A big wind-up, and a big opening if it misses. Players and
  regular monsters have regular ones; Bill: "bosses can have less punish window and bigger damage". The warning is a
  pose and a sound, never an icon.

- **It has to work against monsters, not only swords** (Bill: "the combat system also has to adjust to regular monster
  fights"). Most foes have no weapon, so the clash can't need one.

How that works against a monster without a weapon (agents' draft, to be judged by playing):

- Your swing meeting a claw, bite or lunge at the right moment knocks it aside, wears the monster down and flows into
  your next swing. A swipe from one side is met from that side; an attack straight at you by any well-timed cut.
- A monster doesn't parry back. It answers with its own next attack, so the rhythm is its attack string, not a duel.
- Worn out, it's knocked down for the one big blow, as a broken guard is.
- Its rushes and slams are the danger moves: dodged, never met.
- Meeting is a read, so its window is a beat you can learn ("cut as its head drops"): the cut may still be driving at
  it, not yet live, as the attack arrives. Only a rested cut meets; one chained straight off another (mashing) is
  beaten aside and the attack lands.
- Beasts read a masher too, as the Kobold Swordsman does: a string of swings at them makes them wary, each in its own
  way (the boar bristles, lunges at once, can't be staggered and lets lights glance off its tusks; the wolf springs
  back out of reach right after its bite and leaps again from beyond the blade). A pause or a guard calms them, so a
  player who hits once or twice and then defends is never read.

Suggested by agents, and OK'd with the rest:

- Two heavies meeting grind for a split second, then both slide back a step, in place of both staggering.
- Danger moves are physical techniques learned from a master, a boss or a manual and then equipped (Bill: "something
  they can learn/equip? not too sure"), with no words needed. The first, which everyone has, is a charged heavy: hold a heavy past its normal
  wind-up; once charged it can't be faked. Powers can be added on top (Imbue), and have big slow casts of their own.
- A missed danger move leaves room for one full heavy or a couple of lights.
- Blocks and dodges work against powers, and each repeated Amplify costs much more, so powers don't out-damage melee.

## Open

- How damage types meet guards and armour. Drafts: a stab finds gaps in shields and armour, blunt drains guards and
  does better against heavy armour. Against armour these stay a small-to-medium edge (Bill's decision on armour, in
  [vision.md](vision.md)), so blunt never ignores it outright.
- More weapons as points in the stat space: dagger, mace, rapier, spear.
- Latency budgets for parry and perfect-block windows in PvP (plan/server-fights.md).
- Swing steering (an idea in [vision.md](vision.md)); how wide each line's arc should be (a draft).

## What to avoid

- **Unreadable chaos**: losses that feel random. Fix this before anything else.
- **Stacking every incentive on one option**, so everyone metronomes it. Keep the fastest swing low in momentum.
- **Numbers before feel**: don't tune the stat table before one sword feels good to swing and land.
- **Flat offence**: with no stun, a clean hit must still read as an advantage (their chain breaks, yours survives).
- **Scope creep**: prove the core duel before building more on top.
- **PvE that doesn't earn the system**: enemies have to feint, mix up and bait parries, or fights become "block, wait,
  repeat".
