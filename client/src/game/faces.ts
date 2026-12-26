/**
 * The townspeople's portraits, loaded as you come near someone, so a conversation opens with its picture already there.
 * One still on its way holds the conversation back a moment; one that can't be had leaves the anonymous picture.
 */
import type { NpcId, PlacedNpc, Vec2 } from "@infinite-tower/shared";
import { distXZ } from "@infinite-tower/shared";
import { portraitUrl } from "../gfx/portraits/pictures.js";

/** A few seconds' walk off. */
export const NEAR_TILES = 16;
/** The longest a conversation waits for its picture. */
export const FACE_WAIT_MS = 800;

type Load<Face> = (url: string) => Promise<Face>;

export class Faces<Face = HTMLImageElement> {
  private readonly loaded = new Map<NpcId, Face>();
  private readonly loading = new Map<NpcId, Promise<Face | null>>();
  /** Not asked for again just for being near; talking to them tries once more. */
  private readonly failed = new Set<NpcId>();

  constructor(private readonly load: Load<Face>) {}

  near(npcs: readonly PlacedNpc[], me: Vec2): void {
    for (const { npc, at } of npcs) {
      if (this.loaded.has(npc) || this.failed.has(npc) || distXZ(at, me) > NEAR_TILES) continue;
      void this.fetch(npc);
    }
  }

  /** At once if it's here. */
  get(npc: NpcId): Face | null {
    return this.loaded.get(npc) ?? null;
  }

  async wait(npc: NpcId): Promise<Face | null> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), FACE_WAIT_MS); });
    const face = await Promise.race([this.fetch(npc), late]);
    clearTimeout(timer);
    return face;
  }

  private fetch(npc: NpcId): Promise<Face | null> {
    let on = this.loading.get(npc);
    if (!on) {
      on = this.load(portraitUrl(npc)).then(
        (face) => {
          this.loaded.set(npc, face);
          this.failed.delete(npc);
          return face;
        },
        () => {
          this.failed.add(npc);
          return null;
        },
      ).finally(() => this.loading.delete(npc));
      this.loading.set(npc, on);
    }
    return on;
  }
}

/** Decoded too, so its first drawing doesn't wait. */
export async function loadPicture(url: string): Promise<HTMLImageElement> {
  const picture = new Image();
  picture.src = url;
  await picture.decode();
  return picture;
}
