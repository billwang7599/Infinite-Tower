# Art that can grow, and the art lab

Status: **later**. Bill: "add it as a plan. for now, we'll just go with the code-first approach." Art stays drawn in
code and Blender scripts (ART.md). This is the plan for hand-drawn gear and bodies once there's an artist, without the
art becoming a pile of special cases. Nothing here is scheduled.

## The look's order (drafts; Bill gave agents full creative control over looks)

Done: moods per place, toon shading and outlines on the fighters, Blender scenery, graphics tiers (sky, water, grass,
fog, light shafts), fight effects. Next, cheapest change to the whole picture first:

1. **The overworld's solid things in 3D** (Bill's rule): statues, fences, carts, shacks, cranes and ruins become 3D
   with pixel-art textures, like Highmere's houses and walls. People and small plants stay pixel sprites for good.
2. **Materials**: texture-backed ground and stone where code isn't enough (CC0, logged in ART.md).

Nothing may cost the fight its frame rate: anything heavy goes behind the Graphics setting.

## Decided by Bill

- **A human artist draws the hand-made art**, not an agent, in a pixel editor such as Aseprite, in a fixed palette,
  on templates the game exports.
- **New gear is pictures**, uploaded by the artist; today's code-drawn pieces stay code until pictures replace them,
  and both draw into the same picture: a material palette (each reserved colour one material and tone), a loader that
  turns a picture into the same material and tone pixels the code paints (a colour off the palette is an error), and
  landmarks a picture is pinned to.
- **Never stretch.** A picture is never scaled to a body. Pinned pieces (head, hands, held) are one picture per view;
  wrap-around pieces are drawn per body type, view and pose on artist templates.
- **Hair shows under helmets**: a helmet hides only the hair inside its mask.
- **Animation from a skeleton** of joint angles; pinned pictures attach to a bone, drawn at a few angles, never
  rotated in code (rotating pixel art smears it).
- **Hand-drawn bodies later**, as layers (body, face shape, eyes, mouth, hair), in the reserved colours. Order: the
  portrait, then the chibi, then battle.
- **Levels stay in code** for now ("maybe i can make levels by code level changes, that might be fine too"); a level
  editor may come later.

## The art lab: what's next

The lab (ART.md) draws sprites, tiles and animations and saves files; nothing it makes is in the game yet.

- **Wiring drawings into the game**: a part drawn in the lab replacing that part's code-drawn piece, so a new hair
  style or tunic can be drawn instead of coded.
- **Tiles that join**: edge and corner variants and a side-by-side preview.
- **Animations**: a duration per frame, and playback on the canvas.
- **Selections**: flip and rotate; copying through the system clipboard; pastes on their own layer.

## Open

- Animation per view for sprites: frame by frame (best look, drawings multiply) or a baked skeleton. The draft: the
  chibi gets a short frame-by-frame step.
- The picture format (Bill: "png or svg or something"); pixel art is naturally a PNG at the view's size.
- Gear mechanics, for Bill: stats, weight per piece, durability, dyes, which slots get hand-drawn art first.
- Drawing is synchronous and tests run without Vite, so pictures become checked-in modules or are decoded before the
  first draw.
