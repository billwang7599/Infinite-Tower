# ART.md

How the game's art should look, and how to make it. Characters and most of the world's shapes are drawn in code;
scenery models (trees, rocks, props) are made by Blender scripts as GLB files ([Models](#models-blender)); the
portrait is traced from Stable Diffusion pictures (`client/art/sd/`, dev only) into tone grids in the source.
Environment pictures (skies, HDRIs, ground and material textures) may be image files, CC0 only, each logged in
[Image assets](#image-assets). Hand-drawn art by an artist is a plan for later ([plan/art.md](plan/art.md)).

## Direction

- **Stylized 3D, anime cel-shaded people in a stylized-PBR world** (Bill's pick, with Arknights' taste: think
  Arknights: Endfield and Genshin). Clean anime faces, big eyes, tiny noses and mouths, bodies long-limbed under a slightly big head, never heavy;
  clothes muted with one accent; the eyes the brightest thing on a character. The world is lit, not painted: real
  light and shadow, fog for depth, a colour grade on top.
- **Minecraft with shaders** (Bill's decision): simple, cartoonish assets; the light is what makes them beautiful. When choosing between a more detailed model and better light on a simple one, choose the light.
- **Foliage is the exception: high fidelity** (Bill: "make the trees look more realistic/better. i think foliage should
  be high fidelity"). Trees have irregular crowns of real leaf clusters with sky between them, limbs that branch and
  taper, barked trunks with flared roots; lush, in the world's palette and light, never photo-scanned or plastic.
- **The overworld is a smooth painted world, and its people stay pixel sprites** (Bill's pick). Fights stay smooth 3D, in the colours, light and plants of the place they started in.
- **Never one tone** (Bill: "we can have a bright-fantasy world too. just a mixure of both so we're no locked in"): a
  sunlit meadow or a pale city in warm light sits beside a drowned wood under grey cloud. Each place picks a **mood**
  (`client/src/visuals/mood/`): its sky, sun, fill, fog and colour grade together. A new floor or place picks the mood
  it needs, or adds one; moods blend as you walk between places, never pop.
- **One light everywhere**: a warm key (the sun, or a fire) over a cool fill (the sky), so light and shade read as
  two clear shapes, warm on cool. Shade is the sky's colour, never black. Far things fade into the mood's own air.
  A darker stone beside a warm one leans as warm as it does: a true grey draws violet or blue in the cool shade.
- **Restrained post**: one tone mapper for every place, bloom only on what's brighter than lit white (the sun, fire,
  glints, skill light), a light vignette. Pretty, not realistic: no lens dirt, chromatic aberration or film grain.
- **3D fighters are cel shaded** (`visuals/toon/`): a few flat bands of the mood's own light, a thin rim, and an
  outline hull in each material's darkest tone; metal is worn or clean, never chrome.
- **Outlines** stay: the darkest tone of their own colour in pixel art and on 3D fighters, a thin depth-and-crease
  line on the rest of the arena.
- **Feel over looks in the arena** ([plan/vision.md](plan/vision.md)): the 3D people's work goes into the skeleton,
  motion and physics, not heads, faces or hats; the one default body must still look decent.
- **Graphics tiers**: one Graphics setting (Auto, Low to Ultra). Low looks and costs like the game before the tiers;
  anything heavy goes on a higher tier, and nothing may cost the fight its frame rate.
- **Over the shoulder**: a fight has one view, from close behind your shoulder, your whole body in view; it's tuned
  to read from there.

## Characters

Every character is one look drawn several ways. Players all wear the same one (`PLAYER_LOOK`) under their own hair
(`playerLook`) and worn gear; only NPCs have looks of their own.

- **Profile picture**: one anonymous cameo (a bust in a stone medallion) for every player, wherever a screen shows
  one, but for conversations, and creation and the barber, which show yours.
- **Conversation bust**: a large three-quarter pixel bust of each of the two talking, you on the left and them on the
  right, face to face, standing free behind the dialogue box (`client/src/gfx/portraits/`). Yours is
  one painted body with a girl's or a boy's face and four haircuts, coloured in code from the pictures in
  `client/art/player-portrait/` (change one, then `npm run player-portrait`); the
  townspeople's are picture files (`client/public/portraits/`), made on Bill's own server and put in with
  `npm run portraits`; one that runs off its side is rounded off when drawn, never in the file.
- **Chibi**: the overworld sprite, about 1.7 heads tall, drawn from
  five views (front, a quarter turned, side, a quarter from behind, back), mirrored for the other side: eight ways round.
  A townsperson may have a haircut of their own there, to match their bust (`gfx/look/hair/folk.ts`).
- **Battle sprite**: the arena's 2D figure from behind or the front, in a few poses.
- **3D person**: in the arena, players and people are simple 3D models built from the look's colours and the battle
  sprite's proportions, posed in code; enemies are lofted 3D models.

**Colours are ramps.** Every material is a ramp of six tones (`gfx/look/palette.ts`); pictures record each pixel's
material and tone and are coloured last, so a new hair colour or dye is a new ramp and nothing else.

**How a character is built.** Everything visible is an `Art` (`gfx/look/art.ts`): per view, a draw function per layer
it shows on, drawn bottom to top, then outlined and coloured. One head is shared by everyone; face shapes change only
the jaw; body types are frames with the same named shapes and landmarks. Gear is drawn against the frame, never at
fixed pixels, so one drawing fits every body. The portrait's tone grids are generated by a script from the Stable
Diffusion pictures: change a picture and rerun it, never edit the grids by hand.

**What to draw** multiplies: a wrap-around piece needs a drawing for every body type, view, facing and battle pose;
a pinned piece (a helmet, a weapon) one per view; face shapes, hair, eyes and mouths only their own views. Gender
changes only the portrait's face, and colour options cost no drawings. Keep body types, views and poses few for that reason.

**The 3D people** share one rig (`SKELETON`, joints named as in Blender) and one body lofted to the sprite's
proportions; the creator's face is painted on the head; hair and clothes are swappable parts; worn gear shows on
them. The face is drawn as smooth shapes for each eye and mouth type, not the sprite's pixels scaled up. Poses are
data (`CLIPS`), written for the right hand and mirrored. Motion matters most: keys reached and then crept, swings
along one arc, feet planted, every change of pose eased so nothing pops. Your own body is always drawn (the eye is never
in your head); a fighter's parts that pass right by the lens fade, and a held weapon is cut there, never hidden whole.

**The 3D fighters are one family**: smooth shapes that grow into each other (shoulders, hips, haunches, snouts), with
clean normals so the light bands run smooth, each foe in muted colours from one file of light / mid / shade ramps
(`visuals/toon/palette.ts`) with one accent, outlined in each material's own darkest tone. The overworld sprites of
the same foes take their colours from those ramps.

**Adding a look option, gear, a body type or a pose**: add it to its table (`LOOK_OPTIONS`, the Art lists,
`BODY_TYPES`, `POSES`) with a piece for every view; it won't compile until the art exists. Check it in the art lab's
Characters tab, from the front too.

## Other art

- **Title screen**: a low-poly glowing white and gold tower in a dark-fantasy night, drawn on a 2D canvas.
- **HUD and menus**: "Inscribed" (Bill's pick): inscriptions cut into stone, sharp over the world. Carved bars
  with pointed ends, cut corners, Gill Sans capitals, bone text and a cinnabar accent, the foe's bar red. The tokens
  are in `client/src/ui/styles.css`.
- **The overworld**: 3D ground under the place's mood. Anything built or solid is a 3D volume, its depth from
  geometry, never painted shading: houses, walls, statues, fences, carts, ruins, trees and rocks in smooth painted
  colours from one palette; people are pixel sprites. It lives by small motion: plants lean in the
  wind, people standing breathe, and anything that moves or turns is eased, never snapped.
- **Ground plants are high fidelity** too, in fights as well: dense, soft grass, wildflowers, ferns and bushes
  grown in 3D by code (`client/src/visuals/overworld/plants/`), in the land's own colours. Tall grass, where monsters hide, stands taller and brighter than any lawn at every hour and quality.
- **The arena**: smooth, outlined 3D under its mood (the old pixel-art render is `?pixel=3`). What reads as HUD (the aim
  ring, crosshair, lock-on, chant words) is drawn sharp over it. An arena is the
  real land where the fight began, at 2 m a tile: the ring keeps its ground, cropped short and clear, and everything
  outside it stands where it does on the map.
- **Items**: one bag picture each, a fixed pixel size per bag cell, in the same kit and rules as the characters.

## Don'ts

- No pure black, no pure-white outlines; in pixel art no colours outside a ramp and no half-pixels.
- No gear drawn per character, or that fits only one hair style or body type.
- No bright, clean, saturated clothes or shiny new metal; brightness belongs to places and light, not to costumes.
- No image file that isn't CC0 and logged below.

## The art lab

`npm run art`, then http://localhost:5175. A dev tool, never shipped: nothing it makes goes into the game yet, and
nothing is kept in the browser, so save drawings as files.

- **Characters tab**: every look option in every view, pose and facing, a mock dialogue and random looks; the place to
  check new art.
- **Pixel editor tab**: draw sprites, tiles or animations on the game's canvas sizes (or any size), with Aseprite-like
  tools and fixed shortcuts (pencil, eraser, fill, eyedropper, line, rectangle, select; undo and redo), the game's
  colour ramps, and layers.
- **Tiles mode** previews a tile repeated so seams show; **Animation mode** has frames, onion skin and playback. Both
  export a sheet PNG with a JSON of its cells.
- **Templates and parts** start a drawing from the art the game draws today, in layers per part, or one part alone on
  a base model underlay, so new art fits the game's.
- **Your own pictures**: open PNGs pixel for pixel, or import a photo snapped to the game's ramps to trace over.
- **Saving** writes `name.json` and `name.png` into `art-lab/files/` (committed to git; `ART_LAB_FILES_DIR` points
  elsewhere). There's no autosave.

## Motion clips (Blender)

Swings can be authored in Blender as motion only, never meshes: `art-lab/blender/swing_clips.py` (run headless; how is
in its header) keys them on a rig of the game's own skeleton, from the keys in `swing_keys.py` (plain Python, or a scene
edited in Blender), and bakes them to a data file the client plays on the bodies it already builds. A clip only shapes a
swing's motion: the client stretches each of its phases to the swing's own timings, so tells stay true at every weapon
and strength. Clips are the default (Bill kept them over motion made in code); `?motion=code` plays the swings made in
code instead, for comparing. One blade held in both hands plays two-handed cuts of its own, made from the same keys (the
hilt where both arms reach it). Which swings have clips is in `client/src/visuals/battle/clips/`.

Held and interrupted motions (the block, the dodge, a stagger, a daze, a guard's reactions) are made the same way by
`art-lab/blender/held_clips.py` from `held_keys.py`: a clip moves the body and carries what's held as one, and is
timed by what it shows (a guard's raise, a dodge's or a stagger's length), held ones looping while they last.

Under a player's clip lies their weight (`person/weight.ts`, its keys in `weightKeys.ts`): feet planted on the ground, hips,
back and free arm driving the blow. It only ever moves the body behind the hands: whatever is held stays exactly where
the clip and the fight have it, and a test holds every blade to its path.

## Models (Blender)

Scenery is modelled by `art-lab/blender/scenery.py` (run headless; how is in its header), which writes one GLB per
model into `client/public/models/` and can render a turntable of each. Models are made in code, never edited by hand:
low poly, one flat colour per part and no textures, so the game's cel look and outline (`visuals/toon/`) give them the
fighters' finish. A part's material is named `<thing>-<part>`, and the name says what it is: `-iron` and the other
metals are worn metal, `-glow` shines unlit. `client/src/visuals/models/` loads them and places them. On the overworld
a model stands only on a tile the server already counts as solid (a tree, a rock, the forge), so what looks in the way
is what blocks; in an arena they stand outside the ring. The trees are apart: `art-lab/blender/trees/trees.py` (how is
in its header) grows each from a seed and draws their pictures too (leaf clusters, bark and its relief), the one place
models have textures. Each has a fine shape, a middling one and a picture of itself for far off, faded into each other
by dither (`client/src/visuals/trees/`). A tree's trunk is what blocks; its crown may hang over the tiles round it.

The person who fights is apart too: `art-lab/person/build.py` (numpy only, no Blender) writes their body, clothes, head
and hair styles as one skinned mesh on the game's own joints, which `client/src/visuals/battle/person/` bends, colours by
the look and fades by region. The joints, the reach and the poses stay the game's. `?body=loft` draws the older body made
in code, to compare.

Being made here, models are no licence row; a bought or downloaded model would be one, CC0 only.

## Image assets

A licence ledger, like [SOUNDS.md](SOUNDS.md): CC0 only. Every image file added to or removed from the game changes a
row here (file, what it is, source and author, licence). Code-drawn art and the dev-only Stable Diffusion pictures
aren't rows.

| File | What | Source | Licence |
| --- | --- | --- | --- |
| (none yet) | The sky is procedural; the first HDRI or texture adds the first row. | | |
