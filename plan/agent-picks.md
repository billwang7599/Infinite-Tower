# The agents' picks, for the user to review

Status: **to review**. Where the user said "make any assumptions" or "use your best judgement", the agents decided and
listed it here. Every pick is changeable; the details and numbers are in the code named. Still ask before deciding a
new mechanic. Most were tried by tests and a headless browser only, not hand-played.

## Character, core and stats

- Every stat starts at the average, 10; the stat formulas and the core's fill curve, essence per monster
  (`shared/src/battle/stats.ts`, `CORE`, each enemy's essence item).
- Scaling (the user: "just make sure things scale properly"; numbers in `CORE`, `STAT_POWERS`, `MOD_CAPS`,
  `STRENGTH_DISCOUNT`; tested by formula, not hand-played):
  - The step curve in kills: step n takes `killGrowth` (1.3) ^ (n − 1) times the first step's kills of its own
    realm's foes: the first 5 boars or 2.5 Kobolds, Peak Tian's last about 197 boars; about 836 boar-kills in all.
  - A foe grown into a higher realm drops `realmEssenceFactor` (2) ^ realm of its essence, so the fill grows × 2
    more at each realm and farming a realm lower takes twice the kills.
  - Stat effects as powers of stat / 10: damage 1 (was √), HP and the stamina bar 0.5 (were linear), defense 0.5 (was
    50 / (40 + defense)), toughness and stamina recovery 0.5 (were linear), walking and carry ¼ (as before), a block's
    stamina 0.5 (was 10 / strength). Equal stats take the same hits at every step (about 10 shortsword lights on a
    Kobold Swordsman, 6 on another player); against the same foe each step is at least 15% more damage × HP held.
  - HP regen is a share of the most HP (0.5% a second at health regen 10), so it keeps pace with √ HP.
  - Enemies are grown by core steps per area (`enemySteps`, a spawn may set its own): the Waking Hollow, the Grass
    Field and Highmere 0, the Mistwood 1, the Old Quarry 2 (all still Yan, so one essence each). Spars never grow.
  - Buffs stop at `MOD_CAPS`: damage dealt × 2, damage taken × 0.5, stamina refill × 2, attack and dodge costs
    × 0.5. All damage buffs at once made 2.37×.
  - Blocks of an equal foe's light per bar stay level at every step.

- One avatar for every player (the user's decision); the agent's picks within it:
  - The shared look is the creation screen's old default (`PLAYER_LOOK`: medium build, soft face, light skin, short
    black hair, round blue eyes, slate clothes, crimson trim).
  - Boy or girl stays on the creation screen: it's only words NPCs use, never a look.
  - Saved characters keep their database column; an old save's own look is dropped when it loads
    (`savedCharacter`) and leaves the row on the next save, so no migration. An old client's look is ignored.

Decided by the user since (the agent's picks within them):

- Minimum strength gates wielding (the user's). The agent's picks within it:
  - Minimums (grip strength): Wooden sword 0, Iron shortsword and Kobold blade 8, longsword 12, greatsword 15, Kobold
    greatsword 8 (the Kobolds, at 8, hold theirs one-handed; a new player at 10 lifts the greatsword only alone in
    both hands), training bow 0.
  - The discount: 1.5% a point of grip strength over the minimum (`STRENGTH_DISCOUNT.perPoint`), capped at 50% off.
  - Nothing goes into the other hand that would leave a lone blade's grip under its minimum.
  - Strength falling under a held weapon's minimum (points taken back, an inscription removed, an old save) moves it
    to the bag, or a pile at their feet if there's no room. Not mid-fight: there strength only drops by dying.
- Heft replaced by a table of stats per weapon; strength over the minimum quickens (the user's). The agent's picks
  within it (the numbers live in `shared/src/weapons/tables.ts`):
  - Quickening: 0.5% a point of grip strength over the minimum (`STRENGTH_QUICKENING`), capped at 8% (16 points).
  - Chain shares equal to the old table's ratios (reverse 0.40/0.56, other 0.48/0.56, perpendicular 0.60/0.56),
    applied to each strike's own opening wind-up, the heavy's too (so a chained heavy is a share of the heavy's, where
    it was the light's plus a fixed extra).
  - Each heavy deals twice its light's damage, as the old rule did.
  - Shortsword (was the Basic Sword): the measure, set so a new player (grip 10, 1% quickened) swung it on the same
    steps as before tables (before the slower wind-ups below).
  - Longsword: a little slower and dearer than the sword, the better stabber, longer reach.
  - Greatsword: slowest to start and recover, longest reach, the most poise damage; the Kobold greatsword is the same
    table at the Kobolds' minimum. Buffed with classes (below).
  - Parry weight carries the old heft numbers (sword 3, longsword 3.6, greatsword 4.9); raise times carry the
    old heft-derived ones; the wooden shield raises as the sword does and is never quickened (it has no minimum).
  - Training bow: the old draw (0.25 s least, 1 s full, 8 stamina, 20 stab), now quickened above its minimum of 0.
  - The guard-shift animation is slower for a guard slower to raise than the sword's (`GUARD_SHIFT`).
- Weapon classes, each a label and a base table (the user's). The agent's picks within it:
  - A weapon overrides its class's table by spreading it and replacing fields (`{ ...base, minStrength: 0 }`), the
    strikes whole; no merge helper.
  - The Basic Sword is shown as the Iron shortsword (its id stays `sword`); the Kobold blade is the shortsword base.
  - Wooden sword: the shortsword's times, costs, poise, reach and parry weight; all blunt, light 3, heavy 6, stab 2
    (the old starter weapon's, so the chicken and Bram's yard play as before); minimum 0, weight 1.5, drawn as the
    sword in plain wood. With its minimum 0 a new player swings it a little quicker and cheaper than the shortsword.
    Bram spars with it and holds a small wooden sword in his overworld sprite.
  - Greatsword: light 28 slash + 6 blunt, heavy twice that, so about twice the shortsword's a hit, about 20% more
    damage a second; stab and poise unchanged (its heavy breaks a Kobold Swordsman's poise in two).
  - A saved `old-stick`, in hand or in a grid, loads as a Wooden sword, laid out again in the grids (it's bigger).
  - Bram's yard lines say a wooden sword; the tooltip's class goes before the rarity ("Shortsword · Common").
- Slower wind-ups (the user: "nerf all wind up speed"). The agent's pick, to change after playtesting: every
  strike's table wind-up is 1.2× what the class tables first had (shortsword light 0.566 → 0.679 s), players and
  enemies alike; live, recovery and the bow's draw unchanged.
- The greatsword costs more stamina (the user's). The agent's pick, to change after playtesting: light 28 → 38, heavy
  44 → 60, stab 26 → 35 (about +35%), about 1.4× the shortsword's stamina per damage.
- No two-handed speed bonus: the grip only adds 1.5× strength.
- Stamina matters less as you grow, on purpose: a swing's cost never grows while the bar does.
- The core: a whole core takes no more essence and fill carries over; essence is an item (a 2 s Absorb, refused only
  by a whole core); a breakthrough counts at once, mid-fight too; points are placed free, outside fights, and taken
  back only by a campfire; death can cost a step across a realm; toughness doesn't shorten the counterplay's openings;
  HP regen for players only, paused after damage; agility speeds overworld walking too.
- The stats chart: its rim is the most a stat could reach at your step; hover shows the polygon and effect after.
- Advanced stats: the fight's own numbers for your gear and stats, worked out by the fight's functions.
- The sphere: a smoky pixel-art glass sphere, each realm's light its own shape and colour, breathing, sparks from 70%
  fill, a breakthrough animation; a 128 px card bottom left that flips between portrait and sphere (`gfx/core/`).
- A character's name is 2-16 letters, digits, spaces, ' or -; boy or girl only changes how the game refers to you.
- Inscriptions built: slots grow by step (more on a new realm's first); five sigils (Grit, Embers, the Last Breath, the
  Red Blade, the First Door); carved by Ysolde Thatcher of the Collegium in the Market Ward, priced by rarity in coins
  and essence, removal × 3 coins and × 2 essence; rings drawn round the sphere.
- Blessings built: faith per god only grows, from some quests' rewards; blessed at 100 faith; three gods bless
  (Kaelith's Edge, Brannoc's Anvil, Haldis's Hearth).
- The character panel: 680 px, tabs Stats (Basic, Advanced), Core, Relationships (Gods only); mouse only.

## Combat

- A flick is a quick mouse move past a distance in a short time (`FLICK`, with a flick sensitivity setting), snapped
  to the nearest of the four ways by its angle (a move down aims the rising cut).
- The four ways' details: the rising cut is named `bt` (bottom to top), shaped and timed as the overhead (the same
  narrow arc and reach); a way an old client sends that the game no longer has reads as unaimed, not a refused input;
  the aim ring has a wedge per way; the 2D battle sprite has its own rising swing and holds an aimed rising cut low
  on the sword side; in the old motion (`?motion=code`) a rising cut draws back less than the others
  (`FP_SWING.risingBackRad`), as a low blade drawn further back bends the wrist past a real one's.
- The rising cut copies the overhead's damage, timing and arc, so each mirrored pair (overhead and rising, left and
  right) reads alike; playtests may give it numbers of its own later.
- The rising cut's clip (`swing_keys.py`): wound up low past the sword hip, the blade down and a little back, the body
  dipped; on the way down from the guard the blade swings out past the sword side (the two point nearly opposite
  ways, and a straight blend would flip it); it rises before the chest to end high, the body straightening. Its heavy,
  like the overhead's, winds up with the body alone, as a blade drawn further back sinks into the body with both
  hands on the hilt.
- The Hybrid's details: keys (K and the back side button stab, left Shift blocks), arcs per line, every timing,
  momentum gains, the whiff's carry and recovery, the live blade's turn cap, the guard's coverage and raise, the
  perfect block's window, the parry's checks, clash timing, the Kobold's chances and poise, feints' recovery, the aim
  ring's and crosshair's sizes (`shared/src/weapons/hybrid.ts`, `client/src/visuals/battle/overlay.ts`).
- Guards: shield, one blade and two blades' chip, stamina, push and coverage (`GUARDS`); two-handed grip poses; the
  sword's guard per way; enemies hold the same guard stance.
- A guard broken (a blocked hit taking a player's last stamina, or a foe's last poise) ends the attacker's chain,
  a player's or a foe's: the next blow is a fresh opening, a foe's after its cooldown, so the break costs the blocker
  time, never a free hit (an audit saw a Kobold's chained follow-up land inside the stagger; `weapons/defend.ts`).
- No walking a foe into the wall (an audit saw a Kobold shove a still player ~0.8 m a swing): a swing's carry, a
  player's or a foe's, stops just short of a foe's body ahead (`carrySpeed`, `weapons/commit.ts`); and a swordsman
  waiting out its cooldown after a chain steps back out to where it stops walking up (`STOP_DIST`), so each chain
  starts from its spacing (`behaviors/weapon.ts`).
- The same for a beast's rush (an audit saw a boar shove a still player 7.6 m to the wall, a wolf 6.6 m): a lunge,
  charge or pounce, and its skid after, stops just short of a solid foe's body ahead (`move.stopShort`, `roomAhead`).
- A player left inside an enemy when a stagger or dodge ends (a guard-breaking boar lunge passed into them) eases out
  with it, each taking half, at a capped speed under walking pace (`SEPARATION_SPEED`), not popped out in one step.
- A rush (or a swing's carry) stops at a staggered player's body too, as at a standing one; only a dodging player is
  passed through. A guard-breaking boar lunge used to end inside the reeling player (the camera inside the boar at the
  wall); the ease-out above stays as a safety net.
- A beast's blow (a lunge, charge, pounce or slam) can be perfect-blocked like a weapon's, as the plan says: nothing
  taken, and the beast recoils for the perfect block's recoil time even mid-charge or mid-leap, losing stamina only if
  it has any (the boar and wolf don't). A staggered or stunned enemy's skid stops at a foe's body, like a rush's, so a
  perfect-blocked charge stops where it met you instead of skidding you back.
- A dodge stops at an enemy's body, sliding round its side as walking does (an audit saw a forward dodge carry the
  player through the locked Kobold and the camera spin 180°); dodging, you still pass through allies and anything
  coming at you (`physics/move.ts`).
- A staggered player's own knockback stops at an enemy's body, as a dodge does, so a broken guard can't throw you
  inside a foe behind you; reeling, you still pass through allies and anything coming at you (`physics/move.ts`).
- A pack may push a blocking player further than one beast does, since packmates shoving a beast carry the player
  along instead of sinking into them; packs get no cap of their own, and only the single beast's limit is kept.
- A walking enemy also stops at a staggered player's body, as a rush does (a boar's walk used to step into a reeling
  player backed to the wall, who can't be carried along); in the open, it no longer carries a reeling player along.
- When packmates shove each other apart, a staggered player's body holds like the wall: no enemy is pushed into them
  (a pouncing wolf used to shove a boar into a reeling player at the wall).
- The camera's numbers, turn rates, the dodge's shoulder view, the stun cue's look (`CAMERA_VIEWS`, `TURN`, `STUN_CUE`).
- The battle view's framing (`CAMERA_VIEWS.close`), For Honor's feel (the user asked for it; you "should still be
  kinda centered", then "even closer"): 2.1 m behind, hugging the shoulder, at head height, tilted 10° down, the eye
  0.65 m off your right shoulder but aimed at the line through you to the foe (`lookSideShare` 0), so you stand just
  left of the middle and the locked foe past your shoulder, centre-right; a 70° fov, wide enough for the others in a
  group fight. With the foe at sword's reach the eye slides 0.3 m further out (`nearSideM`) so your head doesn't
  hide it; pinned to the wall it comes in along its own line, its side shrinking, and rises over your head (below);
  a dodge doesn't zoom it out (only first person's). The stun's roll and tip only in first person.
- The close view's follow keeps only a quarter of the smoothed point's lag (`trailShare` 0.25): a 12 m/s dodge swung
  you nearly a third of the way across the frame; now about a tenth, still eased (no snap).
- The close view's aim framing (`CAMERA_VIEWS.close.aim`), shooter-style while drawing or chanting: the eye 0.95 m
  out over your right shoulder, 1.75 m back, a little lower (0.6 m over your middle), looking straight ahead past you
  (`lookSideShare` 1) with a 60° fov, so the crosshair and target are clear of your head and back and the bow in your
  left hand stays beside you. It eases in and out over a quarter second (smoothstepped, the bow's shortest draw);
  drawn on the locked foe, the camera turns the few degrees that keep the crosshair on it, as before; through the draw
  it keeps turning by as much as the foe moves, so the crosshair stays on it while your own mouse turns still aim (a
  turn off the foe stays off it). Nearer than about 1.4 m (the eye's side offset over 0.7) the crosshair can't come
  fully onto it without swinging hard, so the foe sits a little left of it and the view still turns with it.
- In the close view, another fighter in the way goes see-through (`visuals/battle/occlusion.ts`), never you or the
  locked foe, and never in the other `?cam=` views (in first person only an ally, see below): within 0.3 m (its edge, on the ground) of the line
  from the eye to you, or to the locked foe (stopping short of it by both radii and 0.2 m, so one beside the foe isn't
  faded), it's drawn at 40%; whole again from 0.8 m, smoothly between; within 0.5 m of the lens likewise (whole from
  1.1 m). The drawn alpha eases after that at rate 10 (about a quarter second), so it never pops. A foe beside you but
  out of both lines stays whole: its swing is a tell.
- In first person, any part of another fighter (the locked foe too: a boar's snout, a Kobold's arm) fades out
  screen-door by how near its box comes to the lens: gone within 0.12 m, whole from 0.4 m, smoothly between, part by
  part, so the rest of the body stays whole and the view never fills with a model's inside. Drawing only.
- A head fades at the lens as one piece (`visuals/battle/lens.ts`), by its part nearest the eye: the eyes, ears, jaw,
  hair and hat go with the snout or face, never left floating solid; the rest of the body still goes part by part.
- The lens measures a part's nearness by its world-axis box, except in a head marked tapered (the Kobold's long snout):
  there, its own turned box, then its real surface (the world box took a turned Kobold's head off early, a stump); the
  Kobold's neck fades with its head. A broad head (the boar's) keeps the box, so pressed close it fades off your hands.
- In first person an ally (another player, never a foe) goes see-through by the same rule as the close view's (the
  line to the locked foe, or near the lens), so one standing before you never hides the foe; foes keep only the lens fade.
- A faded fighter is drawn screen-door, not see-through (`visuals/toon/dither.ts`): opaque, leaving out pixels in a 4x4
  ordered (Bayer) pattern by its fade, its outline left out by the same pattern; its shadow fades by the same share. At
  25% the 1-pixel pattern all but vanished, so the in-the-way fade is 40%. Its unlit parts (eyes) drop out entirely
  while faded, as a dithered bright spot read as a floating eye.
- The battle view setting: a dropdown in Settings' camera rows, applied live with the views' own easing; the near clip
  follows whether the eye is in your head, not the setting. From behind, the aim ring circles your body (a radius in
  metres, never smaller than first person's ring, kept whole on screen) instead of sitting low in the middle; stun
  stars circle over your head, sized by distance. Your own body no longer blinks out while it can't be hurt again
  (from behind it vanished); its hit flash shows the hit. Other fighters still blink, so you can read their window.
- The aim ring from behind is centred on the upper chest (0.63 of your height up) and wide enough (0.64 m) that its top
  mark clears your head; its marks grow with the ring up to 2.2× first person's, keeping their shape, and the dim
  ones are pale (0.7 alpha) with a dark edge so they read on any ground (`AIM_HUD`, `MARK_DIM`, `MARK_EDGE`).
- While the crosshair shows, the bow's draw meter sits 22 px (HUD pixels) under it, centred, rather than across the
  aim ring on your back (`AIM_HUD.meterUnderCrossPx`).
- The stab's diamond is sized from the swing marks: centre to tip 0.55 of a mark's length, so it stands as tall as
  one and grows with them (`AIM_HUD.stabOfMark`).
- Hit-stop's length and camera dip; the hit's jolt and sparks (`client/src/visuals/battle/impact.ts`).
- Animation polish (the user: "improve on everything's animation ... use your best judgement"; looks only, no timing
  touched): camera shake is a small smooth turn of the head (two slow waves, `SHAKE_RAD_PER_M`), never a move of the
  eye; first person's sword arms bob in step with the legs, trail a little behind a turning view and breathe at
  rest, faded out during a swing, guard, dodge or jump (`FP_SWAY`); enemies' walks and held legs ease in and out, and
  a hit's flash fades over its length (`client/src/visuals/enemies/shape.ts`).
- A fight that runs past `MAX_FIGHT_TIME` is a loss (a guard on the server); netcode windows (`netcode.ts`).
- Bows, all placeholders: the training bow, arrows and quiver (admin panel only), two-handed rules, the quiver's grid,
  the draw, nocking, Minecraft-like flight, the draw meter, the bow's first-person pose (`shared/src/weapons/bow.ts`).
- Timed buffs: one status system, the fused Self buffs; skills' numbers and smaller rules (plan/skills.md).
- The battle HUD: bars top left, statuses as tiles under them, the foe's name, statuses and bar at the bottom. Once
  the fight is decided (won or lost) the foe's bar fades and the lock marker goes, as the aim ring does.
- The lock marker is sized in metres over the foe's head but never stands taller than a tenth of the screen, its
  lower tip kept in place: from close up in first person it would otherwise cover the foe's head.
- A dev-only sword pace switch (cheats only; `?pace=` or the F1 panel, from the next fight its chooser starts;
  joiners get the fight's): current (the game, and the default), brisk, front-loaded and snappy, from the pace
  research's presets. Front-loaded and snappy hold an enemy's opening wind-up to at least 500 ms, which breaks
  "enemies swing by the player's math": that floor can't ship without the user's OK, and changing the default pace
  is the user's call.

## Enemies and arenas

- The Kobold Swordsman, Kobold Greatsword and Kobold Shieldbearer (the user approved it; HP, poise and pacing the
  agent's), the Goblin Warlock (keeps away, chants Bolt Fire, backs off while chanting), the grey wolf (circles,
  crouches, lunges), the bog lurker (slow, slams and sweeps, best dodged), the chickens: every number and drop in
  `server/src/core/enemies/<id>.ts`.
- Arena looks: forest clearing, stone ruins, mire, quarry; which enemy gets which; dusky and warm. Looks only.
- Sky and light: a fill light, golden evenings, a sky dome with a sun halo and stars, rays in the arena, per-region
  moonlight.
- Sounds and music: every file and volume (SOUNDS.md, `client/src/audio/`); sounds from where they happen.
- Hob's chickens keep jumping out of his pen's tall grass after his quest is done, as practice birds.
- Chicken fights from Hob's city pen use the Grass Field's forest-clearing arena for now; a Highmere look of their
  own (a pen or courtyard) is left for the art later.

## Items, drops and money

- Item sizes, weights, stacks and effects (`ITEMS`); the boar's drops and chances; essence items.
- The bag: a 3 x 2 base bag and a 4 x 4 canvas backpack worn by every new character; given things go to the bag, then
  the backpack, then the cloth or a pile; taken things come off the cloth first; old saves laid out again.
- The cloth is 8 x 6, overworld only, weighs nothing, never saved.
- The bag in a fight: no cloth, the fight goes on and holds you still; a stun closes it; a dodge closes and dodges.
- Eating: standing still, one thing at a time, stopped by closing the bag, a fight starting, a dodge or a hit.
- Rarity: six tiers and their colours, per kind of item; treasure rolls per kill; the bog pearl; how a unique's holder
  is tracked (`unique_items`).
- Piles: 4 cells wide, opened by looking (2 tiles, 35°, with lag slack), only giving; the arena's piles beside the
  fallen; the arena closes after 5 minutes with its timer shown; death piles where the server's copy has you.
- Shops and prices: Bette's food, Mirela's potions, Garrick's forge, Fennick Cooper's changing stall; every price.
- Heavier swords: the Longsword and Greatsword, sold at Garrick's forge.
- The empty bag's "Boars sometimes drop things" hint shows only while the questbook is empty (the story not begun):
  the questbook is kept on every death, so the first-time hint never comes back after one.

## Looks

- The look's light (the user gave full creative control): four moods to start, two bright and two dark: **meadow**
  (Grass Field, the forest clearing), **hearth** (Highmere), **gloam** (Mistwood, the mire) and **dust** (the quarry,
  the stone ruins) (`client/src/visuals/mood/moods.ts`).
- A dark mood stays readable (gloam lifted after the night audit found Mistwood murky): its dark comes from fog, drained
  colour and a dim sun, not from crushed fill; its cool fill keeps up with meadow's by day and at night (a moonlit
  fill), with a light vignette and shadow tint, so you, foes, paths and piles read in Mistwood and the mire.
- Mistwood's paths are pale, ashy trodden earth with a near-black edge, standing out from its dark grass by brightness
  alone (the night grade washes hue out), yet never brighter than the Grass Field's paths, so the wood stays gloomy.
- No mood's evening is darker than its midnight (the Mistwood's dusk was, with the sun gone and the moon still low):
  between them the ambient and sky light are lifted just enough to make up the ground's midnight light, counting the
  extra shade a moon lower than midnight's throws, for every mood, overworld and arena alike; the night keeps its own
  light, and a mood's darkest time is still the night.
- That evening lift counts only the light that reaches the ground (the sky's, not the scene's ambient, which the
  terrain and arena floors don't take), and a moon lower than midnight's counts steeply less (an arena's ring shades
  its whole floor from a low moon); an arena also lifts it until its floor's own colour is drawn, through the tone
  mapper's toe, as bright as at midnight, so its floor at dusk and dawn is never darker than at midnight either.
- Khronos PBR Neutral tone mapping over ACES, for every place: ACES greyed the bright moods and crushed the dark ones'
  shadows; each mood's grade does its own (de)saturation.
- Its toe keeps hue in the darks (mood/toe.ts): Babylon's took blue first as a colour darkened, so soft shadow edges on
  warm floors drew a yellow-brown rim; ours stops at the share it takes from a sunlit floor, drawn just as bright.
- Shade keeps only the sky's cool light (the sun's shadow nearly full, the side fill weaker), so light and shadow read
  as two shapes, warm on cool.
- The arena renders smooth with its outline by default; the pixel-art render is `?pixel=3` (or `fixed`, `auto`).
- Far arena cards glow flat in their haze colour (they had added their art's white on top, so far trees went white).
- No SSAO or graphics setting yet: nothing added is expensive (the fight stays at the display's rate in a headless
  check); one comes with the first heavy effect.
- The sky stays procedural for now; no HDRI or texture file yet, so ART.md's image ledger is empty.
- Toon shading on the fighters (the user gave agents the art direction: Arknights-like anime cel shading, bright and
  dark places alike): the lights' sum on a fighter is redrawn in three flat bands with a soft edge, as a share of the
  scene's full light (its sky light and strongest sun or moon), keeping the light's own colour, so it holds by day,
  by night and in any area's mood; a thin rim lights the edges seen side-on; a highlight is one flat spot. A person's
  flat fill is lowered, as the shade band now keeps the form (`client/src/visuals/toon/`).
- Outlines on the fighters: an inverted hull in the darkest tone of each material's own colour (a grey's goes cool,
  never black), a fixed width on screen, thinner far off; pixelated, never under a pixel block. The pixel filter's own
  edge line passes over them, so it isn't drawn twice.
- Metals: a blade or fitting is worn steel (a dull, broad highlight) or clean (brighter, tighter), never chrome; the
  sword, the Kobolds' blades and fittings are worn, the longsword and greatsword clean (`WEAPON_LOOKS`).
- Metal mirrors only a sky over a ground split at a hard horizon, with a pale glint band just above it (clean more than
  worn), over its whole colour, glow included: a flat blade brightens and darkens as it turns instead of going white.
- A person's shade side takes the hue of its palette's own drop from base to shadow tone (a skin's shadow leans pink),
  at full brightness, as the bands do the darkening; anything without a palette keeps the light's own shade.
- Enemy materials are read by name: metal parts (`-iron`, `-brass`, `-steel`, ...) are worn metal, and glows (`-eyes`,
  `-slit`, `-star`, `-orb`) get no toon light and no outline, so the eyes stay the brightest thing. A builder's own
  mark wins over the name.
- `?toon=0` draws the fighters as before the cel look (no bands or outlines, the old fill), to compare.
- Outlines are ordinary fogged materials, so they fade into a mood's fog with the fighter they draw round.
- Scenery models come from Blender scripts as GLB files (`art-lab/blender/scenery.py`, served from
  `client/public/models/`): low poly, one flat colour per part, no textures, drawn with the fighters' cel look and
  outlines; parts are named `<thing>-<part>`, so metal (`anvil-iron`) and glows (`forge-glow`) are read by name.
- The first set: three pines (stacked skirts with a cut hem), two oaks and a birch (soft clumps on a forked trunk),
  three rocks (a mossy boulder, a standing stone, a cluster), an anvil on a stump with a hammer, and a stone forge with
  a brick hood, embers and bellows. The palette is muted but not grim: deep pine, spring oak and birch greens, cool
  stone, warm wood and brick.
- The forest clearing's near trees and boulders are now these models (the far haze cards stay); a woodsman's forge
  and anvil stand at its edge, ahead and right of where a fight starts. All of it is outside the fight's ring and only
  decoration: it blocks nothing and nothing can be done with it (`client/src/visuals/arenas/forest-clearing/`).
- Models load once a scene, all started when the arena's scene is made; each part is one thin-instanced mesh per
  arena, so a forest of them costs a few draws.
- Scenery in the world: the overworld's trees and rocks on solid tiles are drawn as these models instead of sprites
  (the decorative ones on open ground stay sprites); Highmere's forge tiles carry a forge and an anvil laid along the
  run. Blocking stays the server's solid tiles, so nothing new decides it.
- The clearing's ring is new Blender standing stones (three shapes, lichen on the tall ones), opened before the
  smithy so the forge shows from inside the ring; a bare dead tree joins the set; pine needles lean yellow so the warm
  sun no longer turns them teal; every model's colour is toned down by one share so it doesn't glare off the ground.
- Overworld monsters step round a tree or rock by keeping to one side until free (the user's decision is in
  AGENTS.md).

- Gear on the overworld (the user: characters differ only by name and gear): the walking chibi shows what's held
  (a blade held out and up past the head, a bow, a round shield on the arm, a book), the hat or cap, the backpack
  and a quiver; rings, wrists and the belt are too small to show there. Hand-drawn on the 32-pixel chibi, a hat a tone
  lighter than its bag picture so it reads on dark hair; head and body armour plug in the same way once any exists
  (`client/src/gfx/look/worn/`). The server sends it with a player and again when it changes.
- The overworld chibi's held bow is big, in pale wood and held out from the body, leaning away from it with its upper
  limb past the head's edge, so it reads apart from the dark tunic and a pack's or quiver's leather; facing side it
  stands upright out ahead of the chest, under the head.
- Players on one spot (waking on a pad) are drawn a little apart in a row across the screen, the drawing only; you
  stay put and the others step aside (`client/src/visuals/overworld/spread.ts`).
- Text is drawn unkerned (`font-kerning: none`): Gill Sans on macOS kerns the space after a full stop to almost
  nothing.
- Who won a fight is a corner notice as the result shows (a duel naming the rival), not a
  banner; only a small leave hint stays at the top. Back on the overworld only a death's cost is told.
- The corner's notices wait, hidden, while the questbook or settings is open (their hold starts over once it
  closes), rather than sliding under its edge; a pile of them, as after a hand-in, then shows in full.
- A knocked-down training dummy falls straight away from the camera's eye (picked as it goes down), so it never
  lies against the lens.
- The default 3D body keeps the chibi head and is a stylised figure below it: legs about a head long (longer than the
  sprite's, under an unmoved chest, so arms and blades stay put), tapered limbs closed by a dome at every joint, fists
  on the hilt, heel-to-toe boots, a standing shirt collar, and a relaxed guard standing (off foot ahead, knees soft).

- Profile pictures are one anonymous cameo, a bust cut into a stone medallion (bone-edged for players, gilt for NPCs
  in dialogue); the creation screen shows none, and the pixel portrait stays only in the art lab.
- The HUD's HP and stamina sit on a soft dark plate so they read on bright and dark ground; fills ease, a pale chunk
  trails a loss, stamina turns amber when low and its track glows red when empty, low HP throbs and its numbers redden.
- Closed chat fades out a while after its last line and comes back with the next; a hotbar with nothing written
  hides; the core card shrinks on short screens; the sphere tints its card with its realm's light.

## World and people

- The world's layout: the Grass Field in the middle, the Waking Hollow west, the Mistwood east, the Old Quarry north,
  Highmere north-west down a road from its South Gate; filler between regions; names and music change halfway.
- Chunks: sent within a radius and dropped past a larger one; everything the camera sees drawn, built ahead, fogged at
  the edge; monsters far from every player sleep (`shared/src/world/chunks.ts`, `server/src/core/overworld/sleep.ts`).
- Highmere's two wards and how they grew grander (the Hall of Arrival, the throne room, the courtyard, the Market
  Ward's square, avenues and gates); who stands where; Highmere's prices.
- Pads are safe (rule delegated by Bill): logging in or waking on your pad, no monster hunts you and no grass rolls
  until your first step or deed (talk, bind, use, open, a fight), capped at `wakeTime`
  (`server/src/core/world/world.ts`); a still input or a resting stick's drift doesn't count. Overworld monsters keep
  out of a ring round each pad (`padRing.ts`), sliding round it, and a player inside it isn't hunted (a chaser calms
  at once); one already inside may walk out. The short grace after a won fight runs its time, walking or not.
- The training yard: Bram (a placeholder name) and his quest, three dummies, a spar; the starting area's quests.
- Overworld motion, looks only (the user: "improve on everything's animation... use your best judgement"; numbers in
  `client/src/visuals/overworld/motion.ts`, `sway.ts`, `overworld.ts`):
  - Your sprite is drawn between fixed steps; other players and monsters are led along their velocity between
    snapshots and eased; the walk hop lands instead of dropping when you stop.
  - Anyone standing breathes: drawn one sprite pixel up for part of a 2.4 s breath, out of step with their neighbours.
  - The camera's turn and tilt ease over a few frames (about 50 ms) instead of stepping with the fixed tick.
  - Plants sway: grass, reeds and flowers up to 2 pixels at the tip, bushes and trees about 1, slower; rocks, ruins
    and wood stand still.
  - Campfires play four flame frames in an uneven order, each fire out of step with its neighbours.
  - Into battle the three white flashes each fade off like a camera's; the black eases in and out (timings unchanged).
  - The dialogue, side panels and interact prompt open with a short scale-and-fade "carved in" reveal; closing is
    instant, so nothing lags the keys.
- Interact (E) on a conversation's last line opens a shop offer, but a quest, a hand-over or a spar is taken only by
  its button (Accept, Hand over, Begin): the box stays open on that line.
- Summoning pads: a carved-stone tile; binding has no confirm and a corner notice; a missing pad wakes you in Highmere.
- Resting: campfires out in the wild, a reach with lag slack; resting doesn't move your respawn point.
- Every NPC, their lines and quests: the Hollow's Maren and Tobin, Corwin, Ilse, Hollis (who moves on to the
  Mistwood), Highmere's townsfolk, the Old Quarry's and the Mistwood's folk (`server/src/core/npcs/`).
- The Old Quarry's layout, enemies and arena; still and running water and their ripples; the Grass Field's layout.
- The view is 16:9 at most; the overworld camera's zoom range and start tilt.
- The overworld camera tilts no lower than 12° above the horizon (its own floor; the arena's 35° under the pivot
  would take its far-out orbit under the ground).
- Multiplayer: the server list, `MAX_PLAYERS`, the shared overworld (tall grass per player, crossed swords over a
  fighter), duels (T to challenge within a short range, Y / N, a time limit), joining a fight (up to 4, at the edge).
- Chat: / opens it as its own input layer, from the world or over the bag (and a shop), not over a screen or the
  chant; line and rate limits; the last lines kept in memory only.
- Idle players are disconnected after 15 minutes (`IDLE_KICK_MS`) with no message the player caused, anywhere, a fight
  too (its 10-minute limit ends an idle fight first); a fight's heartbeat and resyncs don't count; close 4004, told on
  the title.
- Key bindings: a new default key a player already uses stays theirs, and the new action is left unbound.
- The admin panel's buttons: Complete current quest (to speedrun) and Reset my save (replay the start without wiping
  the database), and the other cheats.
- The encounter cheat's foe count (`/encounter <enemy> [foes]`, the panel's Foes row, `encounter(enemy, count)`): 1 to
  `MAX_ENCOUNTER_FOES` (8), all of one kind, spread on an arc as far out as a lone foe's start.
- Allies' bodies: two overlapping allies each move half the overlap apart across the floor (no speed passed on; one
  held by the wall leaves the rest to the other), four rounds a step; bodies keep their existing sizes; a dodging,
  staggered or dead player passes through allies too.
- Group fights (delegated by the user, for review): swings pass through allies harmlessly; at most 2 foes attack one
  player at once (`GROUP.maxAttackers`) with never two wind-ups together; a foe that just attacked gives way to a
  longer-waiting one for 1.5 s; waiting foes hold at 4.5 m (or a caster's own distance) and come within about 55° of
  the player's facing; foes keep 1 m between bodies; each foe already on a player counts as 3 m farther when picking
  a target (`shared/src/battle/fight/behaviors/group.ts`, `brain.ts`).
- The HUD's custom pointer and the "Inscribed" look's details (the user picked the style).
- Swing clips: every sword swing is a Blender-made clip (the default since the user kept the first two; `?motion=code`
  for the old motion), for the player and the Kobolds alike: all four ways light and heavy, and the stab. The light
  forehand horizontal is the one the user played (with a diagonal, gone with the four ways), kept as authored; it is
  cocked up past the shoulder, not laid flat and back, so the wrist stays within a natural bend. The others are drawn
  from each way's wound-up and finished pose; a heavy draws the blade a little further back and turns and leans the
  body further (1.2× and 1.5×), except the overhead chop's (its blade would rise back into view as it came over)
  and the rising cut's, which wind up with the body alone; the chop ends at its steepest so its tip never lifts on
  the way down. Bows and skills keep the motion made in code (`art-lab/blender/swing_keys.py`).
- Two hands on the hilt (the user chose separate two-handed cuts): every slash and the stab has its own two-handed
  clip, made from its one-handed keys in `swing_keys.py` with the same timing. The hilt rides before the chest's
  middle and shifts toward where the blade points; the blade keeps only part of its sideways reach (a narrower arc);
  the body turns further than one-handed; the hilt is kept within reach of both shoulders. The gripped arms swing
  their elbows clear of the body (the hands never slip off the hilt), which also keeps the wrists in range; in first
  person they don't go round the unseen body. The two-handed Kobold plays the same cuts. The old motion still holds
  the hilt before the chest (`person/pose.ts`, `clips/person.ts`, `arm.ts`, `kobold-swordsman/clip.ts`).
- The two-handed block (the user: "do whatever you think looks the best"): held in both hands, the one-blade block
  lies toward the sword side, a little forward and up, instead of across to the other side, so the pommel hand sits
  on the other side within the wrist limit; staggered with both hands on the hilt, the blade is knocked up and back
  toward the sword side. The Kobolds let go of the grip to block, so theirs is unchanged (`guard.ts`, `person/pose.ts`).
- Joint limits for held weapons (the user: "everything should be connected, no floating sword, no akward angles"):
  an elbow folds at most 145°, and a blade leans back toward the elbow at most 125° from the forearm; the elbow turns
  round to keep the wrist in (the hand and blade never move for it), and a hand goes about two-thirds of the way round
  with a blade drawn back or swung on past its arc (one-handed Kobolds and the player's swing made in code). In first
  person a clip's blade is kept ahead of your eye and a free off hand gives way to the sword hand
  (`client/src/visuals/battle/armBend.ts`, `clips/firstPerson.ts`, `firstPerson.ts`).
- Held clips (the user said yes to Blender motion for the rest): the held block, dodge, stagger, a stunned Kobold's
  daze and three reactions are Blender-made too, for the player and the Kobolds (`art-lab/blender/held_keys.py`). A
  clip moves the body and carries what's held as one (a raised shield alone), so the guards keep the shapes made in
  code (`guard.ts`) and the hands never part (`client/src/visuals/battle/clips/heldClip.ts`).
- Held clips' times, all borrowed from the fight: the block settles in the guard's own shift time, then breathes in a
  loop; the dodge plays over the dodge, blended from ahead, back and side clips by where it goes; the stagger over its
  own length; the daze reels, then sways while the stun lasts.
- Reactions where code drew none (only bounces): a blocked hit pushes the guard back over the push's slide (no
  shorter than the block's bounce), a perfect block snaps the guard into the blow and a swing parry beats the blade
  aside, both over the parry's bounce; none plays with `?motion=code` (`clips/reactions.ts`).
- The fight's chant panel (`ui/skills/chantLayout.ts`): centred, 70% of the screen wide up to 760 px, its bottom 13%
  up from the screen's foot and never under 86 px (clear of the foe's bar and name), never above the lower third;
  one top row (52×30 word tiles, the search, the cost, Release), then the three kinds side by side, each a label
  leading small 68×18 word chips that wrap, the columns sized by how many words each kind has, so every word you
  could know fits on screens down to 1024×576 without scrolling; reasons a word can't follow only on hover; the
  skillbook keeps the full-size builder.
- The full-size skillbook (`ui/skills/bookLayout.ts`): sized to fit every 16:9 screen from 1024×576 up with every
  word listed, without scrolling: the pages, then 64 px word tiles with the search beside them (the oldest tiles
  fading at the left edge), the three kinds' word lists side by side with room for the longest, and a foot holding the
  cost and Write. On a shorter screen only the middle scrolls, so the plate, the head and Write always stay in view.
- The Wooden sword in fights: a muted wood brown `#4e4236` with a darker wooden guard `#3d3328`, both unlit by metal
  glint (the old light tan blade and the steel swords' brass guard read neon yellow under the toon light).
- Your hit flash on the 3D body is a white overlay drawn over every part (80% at the hit, fading with the flash), not a
  brighter glow: the parts' glow is tied to their own colour, so it could never reach white. The held weapon doesn't
  flash; the fill light and toon bands are untouched.
- Stun stars circle just over your head as drawn (8 cm over its crown joint), so they follow a stagger's lean, in a
  ring about a head wide (0.18 m by 0.05 m); a sprite still gets them over its body's top. In first person the same
  ring is seen from inside your head: the stars dip into the view's top corners and pass out of sight above its middle
  third, where the locked foe stands, so they never sit on the foe's head (shares of the view in `STUN_HUD`).
- Backed against the arena wall the close view lifts over your head instead of into it (`wallLiftM` 1.2 m, dev flag
  `cam.walllift`): the more of its distance the wall takes, the higher it rises, smoothstepped and lightly eased; the
  look point rises half as much, so it tilts down over your head at the foe (about 25° pinned) but keeps the far side
  and the horizon in view. Pinned it sits about a metre over your head, out of it (third person's ring, stars,
  fades), but can't go behind you (the ring's stones and the ruins' 4 m walls stand just past the edge), so fully
  pinned your own body is under the frame. First person and the dev presets other than the close view keep coming in.
- Aiming (a drawn bow, a chant) backed to the wall drops the lift, easing down on the aim's own clock into first
  person, so your arms, bow and a close foe stay on screen and the crosshair tilts as in the open; letting go eases
  back up to the lifted wall view (Bill left decision F to the agents).
- Not aiming, backed to the wall, a locked foe with a weapon coming within 1.6 m drops the lift the same way, into
  first person at its eye height and width with a level look, so its chest, head and raised blade stay on screen
  (lifted, a Kobold at 1 m stood under the frame); it rises again only after the foe has stood past 2.2 m for 0.75 s,
  so footwork never bobs it (`WALL_CLOSE`). Beasts keep the lifted view, which shows a boar's whole body.
- Aiming (a drawn bow, a chant) at a locked foe pressed against you, the aim framing's eye comes in toward your
  shoulder, its side offset at most 0.6 of the foe's distance, so the crosshair lands on the foe and its line still
  passes clear of your body; the view turns as far as it must (about 37° off the foe at the closest).
- Locked with the foe pressed against you, the close view turns up to 30° left of it (`nearTurnRad`, dev flag
  `cam.nearturn` in degrees), all of it from 0.8 m in and none from 2 m, so the foe stands beyond your right shoulder
  (at least about 10° from your head) instead of behind it; walking still goes straight at the foe.
- A locked battle camera turns at most 420°/s, and never swings the eye round you faster than 18 m/s (in the close
  view the angle cap binds; far views the eye's), with the look toward the target carried round with it
  (`CAMERA_SWING`): a dodge through the foe or the lock moving on after a kill eases round in about half a second
  instead of jumping 30° in a frame, while circling a foe a metre off at a full run (about 340°/s) still keeps up.
- Near the arena wall the battle camera comes in quickly but over a few frames (eased, at most 15 m/s,
  `CAMERA_SWING.wallPullIn*`), cutting into the wall's 0.4 m margin meanwhile but never within 0.15 m of the wall (the
  stones stand past it), so a turn at the wall no longer snaps the eye in 1.4 m in a frame; it goes back out at most
  4 m/s, eased (`CAMERA_SWING.wallLetOutMPerSec`), so strafing along the wall no longer pumps the eye between your
  head and two metres back; the lift over your head follows the eased distance.
- Circling the locked foe, the battle camera's turn leads by its damping's lag (from the smoothed rate the way to the
  foe turns, at most 25°, dropping quickly on stopping, ignoring jumps such as a new lock), so circling right frames
  the foe beyond your shoulder as circling left and standing do, instead of behind your head.
- When a locked foe darts round you faster than the close view may turn (a wolf's lunge while you circle right), the
  eye steps out to your right, up to a metre and its look point with it so the view doesn't turn, as far as keeps the
  foe clear of your head, then eases back (`SIDESTEP`); not in a dodge, an aim or first person, and the turn caps stay.
- Aiming backed to the wall, the aim's turn onto the locked foe counts only the shoulder offset the wall leaves the
  eye, so the crosshair stays on the foe (the lift's height is kept, as picked before).
- A bow's draw button held through a dodge (which breaks the draw off) starts a fresh draw as the dodge ends, the way
  a buffered attack does; let go during the dodge, it doesn't.
- In first person a dodge zooms out to the shoulder view only where the wall leaves 2 m behind you; backed to the wall
  it stays first person (arms in view), instead of stopping halfway with neither your arms nor your body drawn.
- A first person dodge zooms out to the close view's framing (not the old far shoulder view) and never lifts over your
  head; it eases out and back in over 0.3 s, smoothstepped, so it sets off and lands gently (`DODGE_ZOOM_TIME`).
- A locked battle camera's turn speeds up at most 3500°/s² (it may slow at once), so a big turn, such as letting go of
  an aim turned off the lock, sets off at about 1° a frame and reaches the 420°/s cap in about 0.12 s.
- The close view's turn off a pressed foe is part of the locked view's goal, so both turn caps cover it: a foe
  stepping in, or letting go of a close aim (about 37° off), eases round like any other big turn. Easing into an aim
  stays uncapped, since aiming frees the camera (it turns at most about 2° a frame anyway).
- The crosshair counts a foe's body at any distance ahead of you (the 1 m minimum is for the floor and wall only), so
  an arrow or Bolt at a foe pressed close goes where the crosshair meets it, not to the floor behind it.
- A talk that finishes a "talk to" step goes straight on, in the same conversation, into what that NPC says next
  when it offers a quest or a handover (Ilse's Rook lines run into her own intro and quest), so it isn't missed.

## Build

- The physics engine (Rapier, its WASM inlined) is its own chunk, cached across deploys; Babylon keeps Rolldown's
  default split, since one Babylon chunk would also swallow the shaders and loaders it loads only on demand. Babylon
  is imported by subpath, its side-effect-only modules gathered in `client/src/visuals/babylonSideEffects.ts`.

## Graphics quality

- One Graphics setting (Auto, Low, Medium, High, Ultra), saved with the others; Low looks and costs like the game
  before the tiers. Auto starts at High on a desktop (Medium on four cores or a phone, Low on two), never Ultra, and
  steps down one tier when 3 s of frames average past about 45 fps, waiting 2 s after each step; it never steps back
  up in a session, so it can't flap. Fades and hidden tabs aren't judged. `?quality=<tier>` overrides it in dev.
- The air: on Medium and up every material fades into a height fog that glows toward the sun or moon, so distance
  warms instead of greying; High and Ultra add light shafts marched through the sun's shadow map at half size. The
  overworld's mist is light (thick enough for beams through Mistwood, not so thick the Grass Field goes milky); the
  arena keeps the air off within sword reach, so the foe stays crisp and the haze and beams sit past it. High and
  Ultra soften the sun's shadow edges, Ultra with a finer map, set only when a scene is built. `?air=0` turns it off.
- Fighters stand on the ground: on Medium and up a small, faint, soft dark patch lies under every fighter (players,
  allies, foes, beasts), sized to its footprint, fading out as it leaves the ground and going with the body; black and
  the same at every moment, so it's never a tell. One shared instanced mesh. The sun's shadow bias is lower, so its
  shadow starts at the feet without speckling. Far away, the shafts never lift the sky: it stays the horizon's colour.
- A lit surface's brightest channel bends softly toward a ceiling under the bloom threshold (toon/cap.ts), so a pale
  colour in full sun keeps its hue and cel bands instead of clipping to white and glowing; fighters by their fully lit
  colour (bands keep their ratio), scenery per pixel; every tier, Low included, since Low clipped the same way. Only
  real light (sun, fire, spells, glints) blooms. The arena's old sprite blob shadow shows only on Low, where the contact
  patch isn't drawn. The overworld's air starts a few metres past the player, so the ground, sprites and fires near
  them keep their colour; the arena's sun glow and shafts are gentler, so the sunny side at dusk keeps its silhouettes.
- The sky by tier: low keeps the old sky; medium paints two flat cloud layers with fake light; high raymarches clouds at a quarter resolution, ultra at 0.4 with more light samples. Clouds drift with the land's wind; each place sets its cover and colour, blended as you walk. Clouds' shadows slide over every lit thing and the overworld sprites, smaller and slower on the overworld (seen from high up), capped in arenas so the darkest patch costs the floor about a tenth of its light on screen; the moon and stars stay under bloom's threshold so they never flare into a cross, and stars hide behind any half-solid cloud. The quarry's and the city's clouds lean cool against their warm sun and air, so they read cream and grey, not mud. The march starts each pixel at a random share of a step and the dome blurs it a texel out: soft painted edges over a crisper but streaky look. The arena outline ignores a floor deepening evenly, so the far ground fades into the horizon instead of a black edge.
- Sky at dusk (n2-lightsky): the rich dome softly caps its own colour (skyCap.ts) and the sun rays are laid on like a screen, so a dusk sky toward the sun stays coloured instead of flat white; Low keeps its old sky.
- Ambient world effects (overworld only) by tier: none on Low; Medium has the campfires (a pixel-stepped flame laid
  over the pixel fire, embers, smoke, a ground pool) and the lamp, window and forge glow; High and Ultra add air life
  by place (fireflies over tall grass and in Mistwood by night, pollen in Grass Field by day, leaves under trees, dust
  in Old Quarry), chimney smoke, the pad's shimmer and wake flourish, and footstep dust. Lamps
  light from dusk, fully by night. Firelight on people is the campfire's existing light in `sky.tintAt`, unchanged.
  `window.ambient(false)` turns it all off in `?debug`.
- Ambient light pools brighten the ground under them (its colour times 1 + the light, plus a faint warmth) rather than paint on it; lamps also follow the sunset glow, so they're lit by sundown; Mistwood's own mist wisps are off (n2-light's low mist covers it).
- Fire is its own light: the campfire sprite draws its flame as a separate layer kept out of the fog (on every tier, Low too, at the cost of one quad a fire), and on Medium and up the cel flame covers it where one is drawn, so each fire shows one flame.
- Fight effects (n2-fightfx), drawing only: each contact has its own shape and colour, a red slash streak for a hit
  (wider for a heavy, a short point for a stab), a dull dust thud for a block, a gold star and ring for a perfect block,
  a cold blue-white double ring for a swing parry, white sparks for blades meeting, flying red shards for a guard
  break, an amber ground ring for a poise break, a white-gold flash and ground ring for a kill, then the foe's essence
  drifting into you as it dissolves. None lasts past half a second. Dodges, rushes and landings kick up each arena's
  floor (mire splash, forest leaves, quarry grit, ruins dust). Trails taper to a point with a hot edge. Skills pool
  their element's light on the floor (a cloud's pool stays inside where it hurts), a bolt leaves a wake, each element
  lands its own hit, and the chant draws light in. Low tier draws none of it; "Reduce flashes and shake" dims flashes
  to under a third and cuts shake and the camera's punch to a quarter. A perfect block's and a parry's rings end about
  a chest's width across and fade within a fifth of a second, so the foe's arm and a neighbour stay readable. A hit on
  you is a small slanted cut, off to one side of the view in first person and on your near shoulder seen from behind,
  never on the floor or over the foe. Dust (footwork and a block's thud) is lumpy cel puffs in the floor's colour, lit
  on top, breaking up as they fade.

## Menus

- The bag lays out in two columns: what's worn (or the shop) over the selected item, and the bag, backpack and quiver
  over the cloth and an open pile, so it seldom has to shrink to fit; a tall-screen layout is unchanged.
- An item's tooltip weighs it against what's worn where it would go (a weapon against the one in hand, the right
  hand's first): only what differs, as signed changes, better in green, worse in red.
- While an item is dragged, the gear slots that could wear it light up and the rest dim; strength and free hands stay
  the drop's own check.
- A shop price you can't afford shows in red, its Buy greyed.
- An item's tooltip shows after the pointer rests on it about a third of a second.
- Settings are in tabs (Controls, Display, Sound, Keys), reopening on the last one; a setting of two to five short
  choices is a segmented row, not a dropdown.
- Menus open in about 160-180 ms by fade and a small lift (none with reduced motion) and close at once; modals keep Tab
  inside while open.
- The creation screen shows a soft light over the typed name, not an avatar or portrait.

## The land (night 2)

- One wind for every plant (wind.ts): a steady lean plus gust bands travelling the way it blows; grass, flowers,
  reeds, sprite plants and tree crowns all read it, so a gust crosses a field and its trees together.
- Grass is thin-instanced tufts of tapered blades on lawns and in tall grass (none on Low). Short grass stays under a
  walker's ankles so it hides nobody; tall grass is knee-to-hip high, darker and cooler with pale seed heads, so the two
  never read alike. Blades take light through toward the sun, share the ground's colour patches, part round walkers'
  feet and shrink away with distance; they cast no shadows. The old pictured tufts go where blades grow.
- A chunk's ground is finished once as it's built (Medium up): soft dithered edges between soft grounds (not the pad,
  bridges, tall grass, carpet or marble), occlusion at the feet of walls, rocks, trees and stalls, a faint green bounce
  from lawns onto stone and earth. On High up a ground shader adds land-wide colour patches, bumps from the picture's
  light and dark plus a gentle roll, and damp hollows with a sheen in the Mistwood and the mire arena.
- Highmere's paving is mid-pale hand-cut ashlar laid in courses that run across tile edges, with soft row contrast and a gentle ground bump so the moon doesn't light its joints up as blue lines; its cobbles stay darker than the slabs.
- Tree crowns (Medium up): shaded underside, sun through the edges looking toward it, a lean of a few centimetres in
  the wind, kept small so the still shadow under it doesn't show.
- Arenas take the same ground shader and grass round the outside (forest clearing and ruins), sedge round the mire,
  never inside the fight's ring.
- Water banks are soft slopes (the ground sinks by how wet the tiles round it are), so shores round off at every
  corner with no tile step; only a bridge's deck keeps a wall. The waterline sits a little outside the water tiles
  (every water tile is wholly under the surface), so the ground keeps its own paint and the bed's never shows above
  the water. Where you can walk is unchanged. Land sunk under the water takes the bed's colour by depth, so the
  tiles' square edge doesn't show through the shallows.
- No water tier draws the scene twice: a planar mirror measured several ms a frame, so water reflects a sky gradient by
  direction (one shader function, ready for the shared sky colour). Medium and up add the detail; low is as before.
- The water's sun glitter is capped just under the bloom threshold, so a sparkle stays a small bright point and never
  blooms into a round orb that could read as a firefly or a pickup.
- Your own hit flash peaks at half strength (a white wash your colours read through, not flat white), and the Reduce
  flashes and shake setting scales both yours and the enemies' hit flash by its flash share; off, the enemies' is as it was.
- A statue fades with its plinth (same rate, same see-through), also when only the figure above the plinth hides the walker; each statue gets its own cutout material that blends only while faded.
- The mire's glowing caps are small unlit mushrooms (domed cap dark on top, glowing rim and gills, pale stem, varied sizes), painted under 1 so they stay dimmer than the foe and the aim ring.
- **Hair stripes (n2-hair):** the hair shell takes its stripe u from Babylon's sphere u (× 6 + 4.5, the same layout as before) rather than atan2, so no triangle wraps; `?hairseam=old` brings the wrap back for before/after pictures.
- Backed to the wall, a boar pressed in close still sits under the lifted view (its back fills the lower frame, its head
  below the edge; open ground is fine). Tipping the look down onto it was tried and read worse (top-down, all hide); the
  failing case stays as a test to-do until a framing is picked (first person with the look tipped down, or the eye
  stepped to the side along the wall).
- A low sun counts against the evening lift by its height (falloff power 1), a low moon steeply as before (power 4): the sun's own shadows are drawn, so Grass Field's bright moon no longer lifts the shadowless sky light at sunset and washes the shadows out; on screen the floor at dusk and dawn stays brighter than midnight.
