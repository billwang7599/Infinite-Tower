/** Overworld people and monsters drawn with no screen, a frame at a time. */
import { NullEngine, Scene, StandardMaterial, UniversalCamera, Vector3, VertexBuffer, type Mesh } from "@babylonjs/core";
import { PLAYER_LOOK, World, type Entity, type Heading, type WornGear } from "@infinite-tower/shared";
import { OverworldActor, OverworldPos, Speech, type OverworldActorData } from "../../src/modes/overworld/components.js";
import { ENEMY_LOOKS } from "../../src/visuals/enemies/index.js";
import { LookCache } from "../../src/visuals/overworld/lookCache.js";
import { spritePictures, type OverworldScene } from "../../src/visuals/overworld/scene.js";
import { WALKERS } from "../../src/visuals/overworld/walker.js";
import { stubCanvas } from "./canvas.js";

export const FRAME_TIME = 1 / 60;

export function overworldView(gear: WornGear = {}) {
  stubCanvas();
  const scene = new Scene(new NullEngine()), world = new World();
  const material = (name: string) => new StandardMaterial(name, scene);
  const dropped: string[] = [];
  const cache = (keep?: number) => new LookCache<StandardMaterial>((m) => { dropped.push(m.name); m.dispose(true, true); }, keep);
  const view = {
    scene, camera: new UniversalCamera("camera", new Vector3(0, 8, -8), scene),
    sky: { blobs: () => ({ place() {}, dispose() {} }), tintAt: () => {} },
    materials: {
      enemies: Object.fromEntries(Object.entries(ENEMY_LOOKS).map(([id, { sprite }]) =>
        [id, spritePictures(scene, id, { ...sprite.views, side: sprite.draw })])),
      alert: material("alert"), fighting: material("fighting"), pile: material("pile"), bedroll: material("bedroll"),
      blob: material("blob"), looks: cache(), strides: cache(0), names: new Map(),
    },
    state: { world, player: -1, playerFrom: { x: 0, z: 0 }, stepFraction: 1 },
    look: () => PLAYER_LOOK, worn: () => gear, yawRad: 0, leanRad: 0.3, spread: new Map(),
  };
  return { view: view as unknown as OverworldScene, world, scene, dropped };
}

/** Someone on the map, walked straight along at the map's walking speed unless told otherwise. */
export function someone(kind: OverworldActorData["kind"], gear: WornGear = {}, heading: Heading = "south") {
  const { view, world, scene, dropped } = overworldView(gear), e: Entity = world.spawn();
  if (kind === "player") view.state.player = e;
  const pos = world.add(e, OverworldPos, { x: 0, z: 0 });
  const actor = world.add(e, OverworldActor, { kind, vx: 0, vz: 0, heading, alert: false });
  const drawing = WALKERS[kind], walker = drawing.spawn(view, world, e), mesh = scene.getMeshByName("overworld-actor") as Mesh;
  return {
    view, scene, dropped, mesh, dispose: () => drawing.dispose(walker),
    say: (text: string) => world.add(e, Speech, { text, remainingTime: 9 }),
    /** One frame, going at this velocity. */
    frame(vx = 0, vz = 0): void {
      Object.assign(actor, { vx, vz });
      view.state.playerFrom = { x: pos.x, z: pos.z };
      pos.x += vx * FRAME_TIME;
      pos.z += vz * FRAME_TIME;
      drawing.frame(walker, world, e, FRAME_TIME);
    },
    /** How high its picture's corners are, along the picture, top first. */
    heights: (): number[] => {
      const at = mesh.getVerticesData(VertexBuffer.PositionKind)!;
      return [...new Set(Array.from({ length: at.length / 3 }, (_, i) => at[i * 3 + 1]! + mesh.position.y))].sort((a, b) => b - a);
    },
  };
}
