import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { damp, distXZ, PLAYER_LOOK, type Entity, type Look, type World, type WornGear } from "@infinite-tower/shared";
import { wornKey } from "../../gfx/look/worn/index.js";
import { CHIBI_FACINGS, type ChibiFacing } from "../../gfx/look/look.js";
import {
  Npc, OverworldActor, OverworldPos, Peer, Speech, type OverworldActorData,
} from "../../modes/overworld/components.js";
import { facingOnScreen, mirrorFor, type Facing } from "../../modes/overworld/facing.js";
import { chibiDraw } from "../characters.js";
import { byEnemy } from "../enemies/index.js";
import { NPC_LOOKS } from "../npcs/index.js";
import type { Blobs } from "../sky/blobs.js";
import { spriteMaterial } from "../sprites.js";
import type { Visual } from "../visuals.js";
import { speechBubble, type Bubble } from "./bubble.js";
import { MARKER_TILES, NAME_HEIGHT_TILES, namedExtras, type Named } from "./names.js";
import { breathLiftTiles, glide, hopTiles, stepHop, stepped, type Glide } from "./motion.js";
import { inCast, type CastId } from "../../gfx/people/cast.js";
import { drawFigure, dressFigure, dropFigure, needsStandIn, newFigure, type Figure } from "./people/figure.js";
import { NEW_PEOPLE } from "./people/flag.js";
import { labelScale, overHead, standingQuad, type OverworldScene } from "./scene.js";

/** Slower than this (tiles/s) counts as standing: no walk hop. */
const MOVING_SPEED = 0.1;
/** The local player drawn between fixed steps, unless the server moved them further (respawn, teleport). */
const SNAP_DIST_TILES = 3;

/** The feet sit this share of a sprite's height above its bottom edge. */
const FOOT_SHARE = 0.1;
const BLOB_LENGTH_SHARE = 0.6;
const BLOB_WIDTH_SHARE = 0.4;
const PLAYER_SIZE_TILES = 1.6;
const PILE_SIZE_TILES = 1.4;
const BEDROLL_SIZE_TILES = 1.4;
/** How quickly a spread player (spread.ts) slides to their place, per second. */
const SPREAD_RATE = 8;
/** The server sends who's about as far as this (its VIEW_RADIUS_TILES); they fade in over the last of it. */
const SENT_TILES = 40, FADE_TILES = 5;
/** Further than this their small shadows aren't drawn. */
const BLOBS_TILES = 26;
export const QUARTER_TURN_RAD = Math.PI / 2;

/** The chibi's picture for each way it walks: the front faces the camera, "down" the screen. */
const CHIBI_FACING = {
  down: "front", up: "back", left: "side", right: "side",
} as const satisfies Record<Facing, ChibiFacing>;

interface Walker {
  view: OverworldScene;
  mesh: Mesh;
  blobs: Blobs;
  tint: Float32Array;
  facings: Record<ChibiFacing, StandardMaterial> | null;
  /** Drawn in the new style (people/), if they have one and it's on; then `facings` go unused. */
  figure: Figure | null;
  /** A player's worn gear, as their facings were drawn with. */
  gear: WornGear | null;
  /** Drawn this far along the screen's right of where they are (spread.ts). */
  spreadTiles: number;
  alert: Mesh | null;
  named: Named | null;
  bubble: Bubble | null;
  sizeTiles: number;
  drawn: Glide;
  glide: boolean;
  breathes: boolean;
  hopPhase: number;
  time: number;
  /** Side-only pictures keep their last side while walking toward or away from the camera. */
  mirror: 1 | -1;
}

function walker(spec: {
  material: (view: OverworldScene) => StandardMaterial;
  facings?: (view: OverworldScene) => Record<ChibiFacing, StandardMaterial>;
  sizeTiles: number;
  glide: boolean;
  breathes?: boolean;
  alert?: boolean;
}): Visual<Walker, OverworldScene> {
  return {
    spawn(view, world, e) {
      const pos = world.require(e, OverworldPos), { scene, materials } = view, size = spec.sizeTiles;
      const mesh = standingQuad(scene, "overworld-actor", size, size, FOOT_SHARE);
      const tint = new Float32Array(16).fill(1);
      mesh.setVerticesData(VertexBuffer.ColorKind, tint, true);
      const blobs = view.sky.blobs(materials.blob, size * BLOB_LENGTH_SHARE, size * BLOB_WIDTH_SHARE);
      let alert: Mesh | null = null;
      if (spec.alert) {
        alert = standingQuad(scene, "overworld-alert", 0.9, 0.9);
        alert.material = materials.alert;
        alert.setEnabled(false);
      }
      const npc = world.get(e, Npc);
      // Other players all wear the one player look; an NPC its own.
      const peer = world.get(e, Peer)?.character, npcLook = npc ? NPC_LOOKS[npc.id] : null;
      const name = peer?.name ?? npcLook?.name, look = peer ? PLAYER_LOOK : npcLook?.look;
      const named = name ? namedExtras(view, name) : null;
      const gear = world.get(e, Peer)?.gear ?? null;
      const cast = NEW_PEOPLE ? castOf(world, e) : null;
      const figure = cast && newFigure(view, cast, gear ?? (cast === "player" ? view.worn() : {}));
      const facings = figure ? null : look ? lookFacings(view, look, gear ?? {}) : spec.facings?.(view) ?? null;
      mesh.material = facings?.front ?? spec.material(view);
      return {
        view, mesh, blobs, tint, alert, named, bubble: null, mirror: 1, facings, figure, gear, spreadTiles: 0, sizeTiles: size,
        drawn: { drawn: { x: pos.x, z: pos.z }, last: { x: pos.x, z: pos.z }, sinceSnapTime: 0 }, glide: spec.glide,
        breathes: spec.breathes ?? true, hopPhase: 0, time: 0,
      };
    },
    frame: drawWalker,
    dispose(w) {
      w.mesh.dispose();
      w.blobs.dispose();
      if (w.figure) dropFigure(w.figure);
      w.alert?.dispose();
      w.bubble?.dispose();
      if (!w.named) return;
      w.named.name.dispose();
      w.named.fighting.dispose();
    },
  };
}

export const WALKERS: Record<OverworldActorData["kind"], Visual<Walker, OverworldScene>> = {
  player: walker({
    material: (v) => v.materials.player.front, facings: (v) => v.materials.player, sizeTiles: PLAYER_SIZE_TILES,
    glide: false,
  }),
  peer: walker({ material: (v) => v.materials.player.front, sizeTiles: PLAYER_SIZE_TILES, glide: true }),
  npc: walker({ material: (v) => v.materials.player.front, sizeTiles: PLAYER_SIZE_TILES, glide: false }),
  pile: walker({ material: (v) => v.materials.pile, sizeTiles: PILE_SIZE_TILES, glide: false, breathes: false }),
  trace: walker({ material: (v) => v.materials.bedroll, sizeTiles: BEDROLL_SIZE_TILES, glide: false, breathes: false }),
  ...byEnemy(({ sprite }, id) => walker({
    material: (v) => v.materials.enemies[id], sizeTiles: sprite.sizeTiles, glide: true, alert: true,
  })),
};

/** Who they are in the new style, if they're drawn in it. */
function castOf(world: World, e: Entity): CastId | null {
  const { kind } = world.require(e, OverworldActor), who = kind === "peer" ? "player" : world.get(e, Npc)?.id ?? kind;
  return inCast(who) ? who : null;
}

/** Drawn once for each look and gear: everyone wearing the same shares them. */
function lookFacings(
  { scene, materials }: OverworldScene, look: Look, gear: WornGear,
): Record<ChibiFacing, StandardMaterial> {
  const key = `${JSON.stringify(look)}|${wornKey(gear)}`;
  let facings = materials.looks.get(key);
  if (!facings) {
    facings = Object.fromEntries(CHIBI_FACINGS.map((facing) =>
      [facing, spriteMaterial(scene, `overworld-look-${facing}`, chibiDraw(look, facing, gear))])) as
      Record<ChibiFacing, StandardMaterial>;
    materials.looks.set(key, facings);
  }
  return facings;
}

function placeWalker(w: Walker, world: World, e: Entity, dt: number): { actor: OverworldActorData; liftTiles: number } {
  const pos = world.require(e, OverworldPos), actor = world.require(e, OverworldActor), g = w.drawn;
  const { state } = w.view;
  if (w.glide) glide(g, pos, actor, dt);
  else if (e === state.player && distXZ(state.playerFrom, pos) < SNAP_DIST_TILES) {
    g.drawn = stepped(state.playerFrom, pos, state.stepFraction);
  } else g.drawn = { x: pos.x, z: pos.z };
  const moving = Math.hypot(actor.vx, actor.vz) > MOVING_SPEED;
  w.time += dt;
  if (w.figure) return { actor, liftTiles: 0 };
  w.hopPhase = stepHop(w.hopPhase, moving, dt);
  const breath = w.breathes && w.hopPhase === 0 ? breathLiftTiles(w.time, e, w.sizeTiles, moving) : 0;
  return { actor, liftTiles: hopTiles(w.hopPhase) + breath };
}

const tint = new Color3();

/** A player's gear, when it's changed since their facings were drawn. */
function rewear(w: Walker, world: World, e: Entity): void {
  const gear = world.get(e, Peer)?.gear ?? (w.figure?.id === "player" ? w.view.worn() : undefined);
  if (!gear || gear === w.gear) return;
  w.gear = gear;
  if (w.figure) {
    w.facings = null;
    return dressFigure(w.figure, gear);
  }
  w.facings = lookFacings(w.view, PLAYER_LOOK, gear);
}

/** The old sprite in a new figure's place, while there's no drawing of it. */
function standIn(w: Walker, world: World, e: Entity, on: boolean): void {
  if (!on) {
    w.facings = null;
    w.mesh.scaling.x = 1;
    return;
  }
  const npc = world.get(e, Npc), look = w.figure!.id === "player" ? PLAYER_LOOK : npc && NPC_LOOKS[npc.id].look;
  if (look) w.facings ??= lookFacings(w.view, look, w.gear ?? {});
  w.mesh.scaling.x = w.mirror;
  w.mesh.setEnabled(true);
}

function drawWalker(w: Walker, world: World, e: Entity, dt: number): void {
  const { actor, liftTiles } = placeWalker(w, world, e, dt), { sky, yawRad: yaw, leanRad } = w.view;
  rewear(w, world, e);
  const spread = w.view.spread.get(e) ?? 0;
  w.spreadTiles = spread === 0 && Math.abs(w.spreadTiles) < 1e-3 ? 0 : damp(w.spreadTiles, spread, SPREAD_RATE, dt);
  const at = w.spreadTiles === 0 ? w.drawn.drawn
    : { x: w.drawn.drawn.x + w.spreadTiles * Math.cos(yaw), z: w.drawn.drawn.z - w.spreadTiles * Math.sin(yaw) };
  const facing = facingOnScreen(actor.heading, Math.round(yaw / QUARTER_TURN_RAD));
  if (w.facings || facing === "left" || facing === "right") w.mirror = mirrorFor(facing);
  w.mesh.position.set(at.x, liftTiles, at.z);
  w.mesh.rotation.y = yaw;
  w.mesh.rotation.x = leanRad;
  if (!w.figure) w.mesh.scaling.x = w.mirror;
  const here = world.get(w.view.state.player, OverworldPos) ?? at;
  const seen = Math.min(1, Math.max(0, (SENT_TILES - distXZ(at, here)) / FADE_TILES));
  for (const m of [w.mesh, w.alert, w.named?.name, w.named?.fighting]) if (m) m.visibility = seen;
  sky.tintAt({ x: at.x, y: w.sizeTiles / 2, z: at.z }, tint);
  for (let i = 0; i < w.tint.length; i += 4) w.tint.set([tint.r, tint.g, tint.b], i);
  w.mesh.updateVerticesData(VertexBuffer.ColorKind, w.tint);
  w.blobs.place(distXZ(at, here) < BLOBS_TILES ? { x: at.x, y: 0, z: at.z } : null, w.sizeTiles / 2);
  if (w.figure) {
    drawFigure(w.figure, w.mesh, w.view, { at: w.drawn.drawn, vx: actor.vx, vz: actor.vz, heading: actor.heading }, e, w.time, dt);
    standIn(w, world, e, needsStandIn(w.figure));
  }
  if (w.facings) {
    const material = w.facings[CHIBI_FACING[facing]];
    if (w.mesh.material !== material) w.mesh.material = material;
  }
  // What's over their head goes with it as they lean further than usual (the camera high over them).
  const over = (mesh: Mesh, upTiles: number, sideTiles = 0) => {
    const { back, up } = overHead(upTiles, leanRad);
    mesh.position.set(
      at.x + sideTiles * Math.cos(yaw) + back * Math.sin(yaw), up, at.z - sideTiles * Math.sin(yaw) + back * Math.cos(yaw));
    mesh.rotation.x = leanRad;
    mesh.rotation.y = yaw;
  };
  if (w.alert) {
    w.alert.setEnabled(actor.alert);
    if (actor.alert) over(w.alert, w.sizeTiles * 0.9, 0.2 * w.mirror);
  }
  const eye = w.view.camera.position, scale = labelScale(Math.hypot(eye.x - at.x, eye.y - w.sizeTiles, eye.z - at.z));
  let overHeadY = w.sizeTiles * 0.95;
  if (w.named) {
    const fighting = world.get(e, Peer)?.fighting ?? false;
    over(w.named.name, overHeadY);
    w.named.fighting.setEnabled(fighting);
    over(w.named.fighting, overHeadY + NAME_HEIGHT_TILES * scale);
    w.named.name.scaling.setAll(scale);
    w.named.fighting.scaling.setAll(scale);
    overHeadY += (NAME_HEIGHT_TILES + (fighting ? MARKER_TILES : 0)) * scale;
  }
  const said = world.get(e, Speech)?.text ?? null;
  if (said !== (w.bubble?.text ?? null)) {
    w.bubble?.dispose();
    w.bubble = said === null ? null : speechBubble(w.view.scene, said);
  }
  if (!w.bubble) return;
  over(w.bubble.mesh, overHeadY);
  w.bubble.mesh.scaling.setAll(scale);
}
