# Sounds

Every sound file in `client/src/audio/sounds/` and every music track in `client/src/audio/music/`, where it came
from, who made it and its licence. All of them are CC0 (public domain): no credit is required, but it's given here.
Each pack's page was checked to say CC0 before use; packs licensed CC-BY or behind a login were skipped.

Each sound file is the original trimmed of silence, made mono (the game pans it), evened out in loudness and saved as
Ogg Vorbis. The campfire is a 10 s stretch of its recording, its ends crossfaded so it loops. The `hit-blade` files start at
their loudest cut (each recording held two, the louder up to 0.25 s late), so the cut lands on the contact's frame.
`client/src/audio/sounds.ts` says which sound plays which files, and how loud and how high.

A new sound: a CC0 file only, named `<sound>-<n>.ogg`, its row in `SOUNDS`, and its row here.

## Made in code

These have no file: `client/src/audio/synth.ts` makes them when sound unlocks (sines, ringing partials and filtered
noise), so they're the project's own and CC0 like the rest. They're layers under the fight's contacts
(`client/src/audio/contact.ts`).

| Sound | What it is |
|---|---|
| `thump` | a deep falling sine with a click: the body under a heavy blow |
| `bell` | bright ringing partials: a perfect block |
| `crack` | a burst of noise, crackle and a low drop: a guard giving way |
| `grind` | rattling band of noise over a faint ring: two heavies grinding |
| `toll` | a deep drop under a low bell: a kill |

## Packs

| Pack | Author | Page |
|---|---|---|
| RPG Audio | Kenney | https://kenney.nl/assets/rpg-audio |
| Impact Sounds | Kenney | https://kenney.nl/assets/impact-sounds |
| UI Audio | Kenney | https://kenney.nl/assets/ui-audio |
| Interface Sounds | Kenney | https://kenney.nl/assets/interface-sounds |
| 80 CC0 RPG SFX | rubberduck | https://opengameart.org/content/80-cc0-rpg-sfx |
| 100 CC0 SFX | rubberduck | https://opengameart.org/content/100-cc0-sfx |
| 100 CC0 SFX #2 | rubberduck | https://opengameart.org/content/100-cc0-sfx-2 |
| 30 CC0 SFX loops | rubberduck | https://opengameart.org/content/30-cc0-sfx-loops |
| RPG Sound Pack | artisticdude | https://opengameart.org/content/rpg-sound-pack |
| Swishes Sound Pack | artisticdude | https://opengameart.org/content/swishes-sound-pack |
| 20 Sword Sound Effects (Attacks and Clashes) | StarNinjas | https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes |
| Magic Spell SFX | jaggedstone | https://opengameart.org/content/magic-spell-sfx |
| Catching fire | themightyglider | https://opengameart.org/content/catching-fire |
| Fireplace Sound loop | PagDev | https://opengameart.org/content/fireplace-sound-loop |

## Files

| File | From | Author | Licence |
|---|---|---|---|
| `bag-1.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `beltHandle1.ogg` | Kenney (kenney.nl) | CC0 |
| `bag-2.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `beltHandle2.ogg` | Kenney (kenney.nl) | CC0 |
| `block-1.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactMetal_heavy_000.ogg` | Kenney (kenney.nl) | CC0 |
| `block-2.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactMetal_heavy_001.ogg` | Kenney (kenney.nl) | CC0 |
| `block-3.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactMetal_heavy_002.ogg` | Kenney (kenney.nl) | CC0 |
| `block-4.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactMetal_heavy_003.ogg` | Kenney (kenney.nl) | CC0 |
| `block-5.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactMetal_heavy_004.ogg` | Kenney (kenney.nl) | CC0 |
| `boar-death-1.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `mnstr14.wav` | artisticdude | CC0 |
| `boar-hurt-1.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `mnstr1.wav` | artisticdude | CC0 |
| `boar-hurt-2.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `mnstr2.wav` | artisticdude | CC0 |
| `boar-hurt-3.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `mnstr3.wav` | artisticdude | CC0 |
| `boar-hurt-4.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `mnstr12.wav` | artisticdude | CC0 |
| `boar-hurt-5.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `mnstr15.wav` | artisticdude | CC0 |
| `boar-windup-1.ogg` | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx): `creature_monster_03.ogg` | rubberduck | CC0 |
| `boar-windup-2.ogg` | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx): `creature_monster_04.ogg` | rubberduck | CC0 |
| `bolt-hum-1.ogg` | [30 CC0 SFX loops](https://opengameart.org/content/30-cc0-sfx-loops): `noise_02.ogg` | rubberduck | CC0 |
| `bolt-water-1.ogg` | [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2): `sfx100v2_loop_water_01.ogg` | rubberduck | CC0 |
| `campfire-1.ogg` | [Fireplace Sound loop](https://opengameart.org/content/fireplace-sound-loop): `fire.wav` | PagDev | CC0 |
| `cast-fire-1.ogg` | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx): `spell_fire_01.ogg` | rubberduck | CC0 |
| `cast-fire-2.ogg` | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx): `spell_fire_02.ogg` | rubberduck | CC0 |
| `cast-fire-3.ogg` | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx): `spell_fire_06.ogg` | rubberduck | CC0 |
| `cast-fire-4.ogg` | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx): `spell_fire_07.ogg` | rubberduck | CC0 |
| `cast-magic-1.ogg` | [Magic Spell SFX](https://opengameart.org/content/magic-spell-sfx): `magical_1.ogg` | jaggedstone | CC0 |
| `cast-magic-2.ogg` | [Magic Spell SFX](https://opengameart.org/content/magic-spell-sfx): `magical_2.ogg` | jaggedstone | CC0 |
| `cast-magic-3.ogg` | [Magic Spell SFX](https://opengameart.org/content/magic-spell-sfx): `magical_3.ogg` | jaggedstone | CC0 |
| `cast-magic-4.ogg` | [Magic Spell SFX](https://opengameart.org/content/magic-spell-sfx): `magical_4.ogg` | jaggedstone | CC0 |
| `cast-magic-5.ogg` | [Magic Spell SFX](https://opengameart.org/content/magic-spell-sfx): `magical_5.ogg` | jaggedstone | CC0 |
| `click-1.ogg` | [Kenney: UI Audio](https://kenney.nl/assets/ui-audio): `click1.ogg` | Kenney (kenney.nl) | CC0 |
| `click-2.ogg` | [Kenney: UI Audio](https://kenney.nl/assets/ui-audio): `click2.ogg` | Kenney (kenney.nl) | CC0 |
| `click-3.ogg` | [Kenney: UI Audio](https://kenney.nl/assets/ui-audio): `click3.ogg` | Kenney (kenney.nl) | CC0 |
| `defeat-1.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx): `gong_02.ogg` | rubberduck | CC0 |
| `dodge-1.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `cloth1.ogg` | Kenney (kenney.nl) | CC0 |
| `dodge-2.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `cloth2.ogg` | Kenney (kenney.nl) | CC0 |
| `dodge-3.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `cloth3.ogg` | Kenney (kenney.nl) | CC0 |
| `dodge-4.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `cloth4.ogg` | Kenney (kenney.nl) | CC0 |
| `draw-blade-1.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `drawKnife1.ogg` | Kenney (kenney.nl) | CC0 |
| `draw-blade-2.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `drawKnife2.ogg` | Kenney (kenney.nl) | CC0 |
| `draw-blade-3.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `drawKnife3.ogg` | Kenney (kenney.nl) | CC0 |
| `drop-1.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `dropLeather.ogg` | Kenney (kenney.nl) | CC0 |
| `eat-1.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `bite-small.wav` | artisticdude | CC0 |
| `eat-2.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `bite-small2.wav` | artisticdude | CC0 |
| `eat-3.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `bite-small3.wav` | artisticdude | CC0 |
| `encounter-1.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `sword-unsheathe3.wav` | artisticdude | CC0 |
| `encounter-2.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `sword-unsheathe4.wav` | artisticdude | CC0 |
| `encounter-3.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `sword-unsheathe5.wav` | artisticdude | CC0 |
| `equip-1.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `sword-unsheathe.wav` | artisticdude | CC0 |
| `equip-2.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `sword-unsheathe2.wav` | artisticdude | CC0 |
| `fall-1.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactSoft_heavy_000.ogg` | Kenney (kenney.nl) | CC0 |
| `fall-2.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactSoft_heavy_001.ogg` | Kenney (kenney.nl) | CC0 |
| `fall-3.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactSoft_heavy_002.ogg` | Kenney (kenney.nl) | CC0 |
| `goblin-death-1.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `giant2.wav` | artisticdude | CC0 |
| `goblin-hurt-1.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `giant1.wav` | artisticdude | CC0 |
| `goblin-hurt-2.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `giant3.wav` | artisticdude | CC0 |
| `goblin-hurt-3.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `giant4.wav` | artisticdude | CC0 |
| `guard-break-1.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactPlate_heavy_000.ogg` | Kenney (kenney.nl) | CC0 |
| `guard-break-2.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactPlate_heavy_001.ogg` | Kenney (kenney.nl) | CC0 |
| `guard-break-3.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactPlate_heavy_002.ogg` | Kenney (kenney.nl) | CC0 |
| `hit-blade-1.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `knifeSlice.ogg` | Kenney (kenney.nl) | CC0 |
| `hit-blade-2.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `knifeSlice2.ogg` | Kenney (kenney.nl) | CC0 |
| `hit-blade-3.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `chop.ogg` | Kenney (kenney.nl) | CC0 |
| `hit-body-1.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactPunch_heavy_000.ogg` | Kenney (kenney.nl) | CC0 |
| `hit-body-2.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactPunch_heavy_001.ogg` | Kenney (kenney.nl) | CC0 |
| `hit-body-3.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactPunch_heavy_002.ogg` | Kenney (kenney.nl) | CC0 |
| `hit-body-4.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactPunch_heavy_003.ogg` | Kenney (kenney.nl) | CC0 |
| `hit-body-5.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactPunch_heavy_004.ogg` | Kenney (kenney.nl) | CC0 |
| `impact-air-1.ogg` | [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2): `sfx100v2_air_02.ogg` | rubberduck | CC0 |
| `impact-air-2.ogg` | [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2): `sfx100v2_air_03.ogg` | rubberduck | CC0 |
| `impact-earth-1.ogg` | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx): `stones_01.ogg` | rubberduck | CC0 |
| `impact-earth-2.ogg` | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx): `stones_04.ogg` | rubberduck | CC0 |
| `impact-earth-3.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactMining_000.ogg` | Kenney (kenney.nl) | CC0 |
| `impact-fire-1.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx): `explosion.ogg` | rubberduck | CC0 |
| `impact-fire-2.ogg` | [Catching fire](https://opengameart.org/content/catching-fire): `flame.ogg` | themightyglider | CC0 |
| `impact-magic-1.ogg` | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx): `spell_01.ogg` | rubberduck | CC0 |
| `impact-magic-2.ogg` | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx): `spell_02.ogg` | rubberduck | CC0 |
| `impact-water-1.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx): `splash_01.ogg` | rubberduck | CC0 |
| `impact-water-2.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx): `splash_02.ogg` | rubberduck | CC0 |
| `jump-1.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `clothBelt.ogg` | Kenney (kenney.nl) | CC0 |
| `jump-2.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `clothBelt2.ogg` | Kenney (kenney.nl) | CC0 |
| `kobold-death-1.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `shade12.wav` | artisticdude | CC0 |
| `kobold-hurt-1.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `shade1.wav` | artisticdude | CC0 |
| `kobold-hurt-2.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `shade2.wav` | artisticdude | CC0 |
| `kobold-hurt-3.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `shade3.wav` | artisticdude | CC0 |
| `kobold-hurt-4.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `shade14.wav` | artisticdude | CC0 |
| `kobold-hurt-5.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `shade15.wav` | artisticdude | CC0 |
| `land-1.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactSoft_medium_000.ogg` | Kenney (kenney.nl) | CC0 |
| `land-2.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactSoft_medium_001.ogg` | Kenney (kenney.nl) | CC0 |
| `land-3.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `impactSoft_medium_002.ogg` | Kenney (kenney.nl) | CC0 |
| `mire-1.ogg` | [30 CC0 SFX loops](https://opengameart.org/content/30-cc0-sfx-loops): `water_boiling.ogg` | rubberduck | CC0 |
| `notice-1.ogg` | [Kenney: Interface Sounds](https://kenney.nl/assets/interface-sounds): `bong_001.ogg` | Kenney (kenney.nl) | CC0 |
| `page-1.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `bookFlip1.ogg` | Kenney (kenney.nl) | CC0 |
| `page-2.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `bookFlip2.ogg` | Kenney (kenney.nl) | CC0 |
| `page-3.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `bookFlip3.ogg` | Kenney (kenney.nl) | CC0 |
| `parry-1.ogg` | [20 Sword Sound Effects (Attacks and Clashes)](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes): `sword_clash.1.ogg` | StarNinjas | CC0 |
| `parry-2.ogg` | [20 Sword Sound Effects (Attacks and Clashes)](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes): `sword_clash.2.ogg` | StarNinjas | CC0 |
| `parry-3.ogg` | [20 Sword Sound Effects (Attacks and Clashes)](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes): `sword_clash.3.ogg` | StarNinjas | CC0 |
| `parry-4.ogg` | [20 Sword Sound Effects (Attacks and Clashes)](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes): `sword_clash.5.ogg` | StarNinjas | CC0 |
| `parry-5.ogg` | [20 Sword Sound Effects (Attacks and Clashes)](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes): `sword_clash.10.ogg` | StarNinjas | CC0 |
| `pickup-1.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `handleSmallLeather.ogg` | Kenney (kenney.nl) | CC0 |
| `pickup-2.ogg` | [Kenney: RPG Audio](https://kenney.nl/assets/rpg-audio): `handleSmallLeather2.ogg` | Kenney (kenney.nl) | CC0 |
| `rest-1.ogg` | [Magic Spell SFX](https://opengameart.org/content/magic-spell-sfx): `magical_3.ogg` | jaggedstone | CC0 |
| `river-1.ogg` | [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2): `sfx100v2_loop_water_02.ogg` | rubberduck | CC0 |
| `slam-1.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx): `slam_02.ogg` | rubberduck | CC0 |
| `slam-2.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx): `slam_03.ogg` | rubberduck | CC0 |
| `step-grass-1.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `footstep_grass_000.ogg` | Kenney (kenney.nl) | CC0 |
| `step-grass-2.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `footstep_grass_001.ogg` | Kenney (kenney.nl) | CC0 |
| `step-grass-3.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `footstep_grass_002.ogg` | Kenney (kenney.nl) | CC0 |
| `step-grass-4.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `footstep_grass_003.ogg` | Kenney (kenney.nl) | CC0 |
| `step-grass-5.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `footstep_grass_004.ogg` | Kenney (kenney.nl) | CC0 |
| `step-stone-1.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `footstep_concrete_000.ogg` | Kenney (kenney.nl) | CC0 |
| `step-stone-2.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `footstep_concrete_001.ogg` | Kenney (kenney.nl) | CC0 |
| `step-stone-3.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `footstep_concrete_002.ogg` | Kenney (kenney.nl) | CC0 |
| `step-stone-4.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `footstep_concrete_003.ogg` | Kenney (kenney.nl) | CC0 |
| `step-stone-5.ogg` | [Kenney: Impact Sounds](https://kenney.nl/assets/impact-sounds): `footstep_concrete_004.ogg` | Kenney (kenney.nl) | CC0 |
| `step-wet-1.ogg` | [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2): `sfx100v2_footstep_wet_01.ogg` | rubberduck | CC0 |
| `step-wet-2.ogg` | [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2): `sfx100v2_footstep_wet_02.ogg` | rubberduck | CC0 |
| `step-wet-3.ogg` | [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2): `sfx100v2_footstep_wet_03.ogg` | rubberduck | CC0 |
| `swing-1.ogg` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack): `swish-1.wav` | artisticdude | CC0 |
| `swing-2.ogg` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack): `swish-3.wav` | artisticdude | CC0 |
| `swing-3.ogg` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack): `swish-5.wav` | artisticdude | CC0 |
| `swing-4.ogg` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack): `swish-7.wav` | artisticdude | CC0 |
| `swing-5.ogg` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack): `swish-9.wav` | artisticdude | CC0 |
| `victory-1.ogg` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx): `gong_01.ogg` | rubberduck | CC0 |
| `windup-magic-1.ogg` | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack): `magic1.wav` | artisticdude | CC0 |
| `wolf-death-1.ogg` | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx): `creature_die_01.ogg` | rubberduck | CC0 |
| `wolf-growl-1.ogg` | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx): `creature_roar_01.ogg` | rubberduck | CC0 |
| `wolf-growl-2.ogg` | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx): `creature_roar_02.ogg` | rubberduck | CC0 |
| `wolf-hurt-1.ogg` | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx): `creature_hurt_01.ogg` | rubberduck | CC0 |
| `wolf-hurt-2.ogg` | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx): `creature_hurt_02.ogg` | rubberduck | CC0 |

## Music

Each track is a seamless loop: its ends crossfaded over 20 ms so the loop point doesn't click, evened out to the same
loudness (-18 LUFS), and saved as stereo Ogg Vorbis at about 75 kbps. 4.9 MB in all; a track is only fetched when it's
about to play. `client/src/audio/music.ts` says where each plays (`MUSIC`) and how loud (`TRACKS`).

A new track: a CC0 loop only, named `<track>.ogg`, its row in `TRACKS`, and its row here.

| File | Plays | From | Author | Licence |
|---|---|---|---|---|
| `title.ogg` | the title, making a character | [JRPG Music Pack #4 (Calm)](https://opengameart.org/content/jrpg-pack-4-calm): `Calm6 - Innocence.ogg` | Juhani Junkala (SubspaceAudio) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `grass-field.ogg` | the Grass Field | [Forest Whisper Theme](https://opengameart.org/content/forest-whisper-theme): `Forest Whisper.ogg` | Cleyton Kauffman | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `mistwood.ogg` | the Mistwood | [Dark Forest Theme](https://opengameart.org/content/dark-forest-theme): `GameMusic_ForestTheme_24_0.mp3` | cynicmusic | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `battle.ogg` | fights in the forest clearing, the stone ruins and the quarry | [JRPG Music Pack #5 (Action)](https://opengameart.org/content/jrpg-pack-5-action): `Action2 - Army Approaching.ogg` | Juhani Junkala (SubspaceAudio) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `battle-mire.ogg` | fights in the mire | [JRPG Music Pack #5 (Action)](https://opengameart.org/content/jrpg-pack-5-action): `Action1 - Encounter With The Witches.ogg` | Juhani Junkala (SubspaceAudio) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `quarry.ogg` | the Old Quarry | [JRPG Music Pack #1 (Exploration)](https://opengameart.org/content/jrpg-pack-1-exploration): `Exploration3 - Tha'el Mines.ogg` | Juhani Junkala (SubspaceAudio) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
