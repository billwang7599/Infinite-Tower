import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { damp, distXZ, playerLook, type EnemyId, type Entity, type Look, type World, type WornGear } from "@infinite-tower/shared";
import { VIEWS } from "../../gfx/look/art.js";
import { drawingFor, type SpriteView } from "../../gfx/views.js";
import type { DrawnLook } from "../../gfx/look/look.js";
import {
  Npc, OverworldActor, OverworldPos, Peer, Speech, type OverworldActorData,
} from "../../modes/overworld/components.js";
import { byEnemy } from "../enemies/index.js";
import { NPC_LOOKS } from "../npcs/index.js";
import type { Blobs } from "../sky/blobs.js";
import type { Visual } from "../visuals.js";
import { ALERT_TILES, alertSpot } from "./alert.js";
import { speechBubble, type Bubble } from "./bubble.js";
import { MARKER_TILES, NAME_HEIGHT_TILES, namedExtras, type Named } from "./names.js";
import {
  breathLiftTiles, footAhead, glide, hopTiles, newStride, passing, stepHop, stepped, stride, type Glide, type Stride,
} from "./motion.js";
import { setGlass } from "./glass.js";
import { leftOf, TALK_FADE, TalkFade } from "./talkFade.js";
import { FIGURE_VERTICES, figureQuad, PERSON_FOOT_SHARE, raiseFigure } from "./figure.js";
import type { Pictures } from "./pictures.js";
import { FOOT_SHARE, labelScale, overHead, type OverworldScene } from "./scene.js";
import { standingQuad } from "./cards.js";
import { lookKey, personPictures, Steps } from "./steps.js";
import { isTurning, MOVING_SPEED, newTurning, seenFrom, turnTo, viewFor, type Turning } from "./turning.js";

/** The local player drawn between fixed steps, unless the server moved them further (respawn, teleport). */
const SNAP_DIST_TILES = 3;

const BLOB_LENGTH_SHARE = 0.6;
const BLOB_WIDTH_SHARE = 0.4;
const PLAYER_SIZE_TILES = 1.6;
/** A person's name is this share of their picture's height over its top: clear of a tall cap on someone risen a pixel. */
const NAME_GAP_SHARE = 0.05;
const PILE_SIZE_TILES = 1.4;
const BEDROLL_SIZE_TILES = 1.4;
/**
 * A thing is drawn this much further from the camera than it is. Someone standing right on it leans and turns as it
 * does, so the two pictures were in one plane and showed through each other in stripes. Too little to see, or to put it
 * behind someone who's behind it.
 */
const THING_BEHIND_TILES = 0.02;
/** How quickly a spread player (spread.ts) slides to their place, per second. */
const SPREAD_RATE = 8;
/** The server sends who's about as far as this (its VIEW_RADIUS_TILES); they fade in over the last of it. */
const SENT_TILES = 40, FADE_TILES = 5;
/** Further than this their small shadows aren't drawn. */
const BLOBS_TILES = 26;
export const QUARTER_TURN_RAD = Math.PI / 2;

interface Walker {
  view: OverworldScene;
  mesh: Mesh;
  blobs: Blobs;
  tint: Float32Array;
  /** One for each view; null for a thing, drawn one way only. */
  pictures: Pictures<StandardMaterial> | null;
  /** Where they're kept (lookCache.ts), to let them go. */
  lookKey: string | null;
  /** A player's look and worn gear, as their pictures were drawn with. */
  look: Look | null;
  gear: WornGear | null;
  /** Drawn this far along the screen's right of where they are (spread.ts). */
  spreadTiles: number;
  alert: Mesh | null;
  /** The head's top row in a monster's pictures, which the "!" goes over. */
  headTopPx: number;
  named: Named | null;
  bubble: Bubble | null;
  sizeTiles: number;
  person: Person | null;
  drawn: Glide;
  glide: boolean;
  breathes: boolean;
  hopPhase: number;
  time: number;
  turning: Turning;
  /** A sprite with only a side view keeps its last side while it goes toward or away from the camera. */
  mirror: 1 | -1;
  /** Your own only: you fade while you hide whoever you talk to. */
  talkFade: TalkFade | null;
}

interface Person {
  look: DrawnLook;
  stride: Stride;
  steps: Steps;
  /** How far up they're drawn over their boots (figure.ts). */
  riseTiles: number;
}

function walker(spec: {
  /** A thing's one picture. */
  material?: (view: OverworldScene) => StandardMaterial;
  enemy?: EnemyId;
  sizeTiles: number;
  glide: boolean;
  breathes?: boolean;
  /** Has an "!" over its head (this many rows down its pictures) while it sees you. */
  headTopPx?: number;
  person?: boolean;
}): Visual<Walker, OverworldScene> {
  return {
    spawn(view, world, e) {
      const pos = world.require(e, OverworldPos), { heading } = world.require(e, OverworldActor);
      const { scene, materials } = view, size = spec.sizeTiles;
      const person = spec.person ?? false;
      const mesh = person ? figureQuad(scene, "overworld-actor", size)
        : standingQuad(scene, "overworld-actor", size, size, FOOT_SHARE);
      const tint = new Float32Array(4 * (person ? FIGURE_VERTICES : 4)).fill(1);
      mesh.setVerticesData(VertexBuffer.ColorKind, tint, true);
      const blobs = view.sky.blobs(materials.blob, size * BLOB_LENGTH_SHARE, size * BLOB_WIDTH_SHARE);
      let alert: Mesh | null = null;
      if (spec.headTopPx !== undefined) {
        alert = standingQuad(scene, "overworld-alert", ALERT_TILES, ALERT_TILES);
        alert.material = materials.alert;
        alert.setEnabled(false);
      }
      const npc = world.get(e, Npc);
      const npcLook = npc ? NPC_LOOKS[npc.id] : null, look = lookOf(view, world, e);
      const name = world.get(e, Peer)?.character.name ?? npcLook?.name, drawnLook = look ?? npcLook?.look;
      const named = name ? namedExtras(view, name) : null;
      const gear = wornBy(view, world, e);
      const own = drawnLook ? lookPictures(view, drawnLook, gear ?? {}) : null;
      const pictures = own?.pictures ?? (spec.enemy ? materials.enemies[spec.enemy] : null);
      mesh.material = spec.material?.(view) ?? null;
      return {
        view, mesh, blobs, tint, alert, headTopPx: spec.headTopPx ?? 0, named, bubble: null, mirror: 1, pictures, lookKey: own?.key ?? null, look,
        turning: newTurning(heading), gear, spreadTiles: 0,
        sizeTiles: size, person: person && drawnLook ? { look: drawnLook, stride: newStride(), steps: new Steps(view), riseTiles: 0 } : null,
        drawn: { drawn: { x: pos.x, z: pos.z }, last: { x: pos.x, z: pos.z }, sinceSnapTime: 0 }, glide: spec.glide,
        breathes: spec.breathes ?? true, hopPhase: 0, time: 0, talkFade: e === view.state.player ? new TalkFade() : null,
      };
    },
    frame: drawWalker,
    dispose(w) {
      w.mesh.dispose();
      w.blobs.dispose();
      w.alert?.dispose();
      w.bubble?.dispose();
      if (w.lookKey !== null) w.view.materials.looks.release(w.lookKey);
      w.person?.steps.letGo();
      if (!w.named) return;
      w.named.name.dispose();
      w.named.fighting.dispose();
    },
  };
}

export const WALKERS: Record<OverworldActorData["kind"], Visual<Walker, OverworldScene>> = {
  player: walker({ sizeTiles: PLAYER_SIZE_TILES, glide: false, person: true }),
  peer: walker({ sizeTiles: PLAYER_SIZE_TILES, glide: true, person: true }),
  npc: walker({ sizeTiles: PLAYER_SIZE_TILES, glide: false, person: true }),
  pile: walker({ material: (v) => v.materials.pile, sizeTiles: PILE_SIZE_TILES, glide: false, breathes: false }),
  trace: walker({ material: (v) => v.materials.bedroll, sizeTiles: BEDROLL_SIZE_TILES, glide: false, breathes: false }),
  ...byEnemy(({ sprite }, id) => walker({ enemy: id, sizeTiles: sprite.sizeTiles, glide: true, headTopPx: sprite.headTopPx })),
};

/** A player's look, as others see it; null for anyone else. */
const lookOf = (view: OverworldScene, world: World, e: Entity): Look | null => {
  const peer = world.get(e, Peer);
  return peer ? playerLook(peer.character) : e === view.state.player ? view.look() : null;
};

/** What a player wears, as others see it; null for anyone else. */
const wornBy = (view: OverworldScene, world: World, e: Entity): WornGear | null =>
  e === view.state.player ? view.worn() : world.get(e, Peer)?.gear ?? null;

/** Drawn once for each look and gear: everyone wearing the same shares them (lookCache.ts), until each lets go of `key`. */
function lookPictures(view: OverworldScene, look: DrawnLook, gear: WornGear): { key: string; pictures: Pictures<StandardMaterial> } {
  const key = lookKey(look, gear);
  return { key, pictures: view.materials.looks.take(key, () => personPictures(view, look, gear)) };
}

function placeWalker(w: Walker, world: World, e: Entity, dt: number): { actor: OverworldActorData; liftTiles: number } {
  const pos = world.require(e, OverworldPos), actor = world.require(e, OverworldActor), g = w.drawn;
  const { state } = w.view, was = { ...g.drawn };
  if (w.glide) glide(g, pos, actor, dt);
  else if (e === state.player && distXZ(state.playerFrom, pos) < SNAP_DIST_TILES) {
    g.drawn = stepped(state.playerFrom, pos, state.stepFraction);
  } else g.drawn = { x: pos.x, z: pos.z };
  const moving = Math.hypot(actor.vx, actor.vz) > MOVING_SPEED;
  w.time += dt;
  if (w.person) {
    walk(w, w.person, moving, distXZ(was, g.drawn), e, dt);
    return { actor, liftTiles: 0 };
  }
  w.hopPhase = stepHop(w.hopPhase, moving, dt);
  const breath = w.breathes && w.hopPhase === 0 ? breathLiftTiles(w.time, e, w.sizeTiles, moving) : 0;
  return { actor, liftTiles: hopTiles(w.hopPhase) + breath };
}

/** A frame of someone's steps, or of their breath. Their soles stay on the ground: only what's over them rises. */
function walk({ mesh, sizeTiles, time }: Walker, p: Person, moving: boolean, movedTiles: number, e: Entity, dt: number): void {
  stride(p.stride, moving, movedTiles > SNAP_DIST_TILES ? 0 : movedTiles, dt);
  const rise = passing(p.stride) ? sizeTiles / VIEWS.chibi.height : breathLiftTiles(time, e, sizeTiles, p.stride.tiles !== null);
  if (rise === p.riseTiles) return;
  p.riseTiles = rise;
  raiseFigure(mesh, sizeTiles, rise);
}

const tint = new Color3();

/** A player's hair or gear, when it's changed since their pictures were drawn. */
function rewear(w: Walker, world: World, e: Entity): void {
  const gear = wornBy(w.view, world, e), look = lookOf(w.view, world, e);
  if (!gear || !look || (gear === w.gear && look === w.look)) return;
  const was = w.lookKey, { key, pictures } = lookPictures(w.view, look, gear);
  Object.assign(w, { gear, look, pictures, lookKey: key });
  if (was !== null) w.view.materials.looks.release(was);
  if (!w.person) return;
  w.person.look = look;
  w.person.steps.letGo();
}

/** Turns them a frame's worth, and shows the drawing for the way round they're seen. */
function showTurned(w: Walker, actor: OverworldActorData, yaw: number, dt: number): void {
  turnTo(w.turning, actor, dt);
  w.turning.seen = viewFor(seenFrom(w.turning.wayRad, yaw), w.turning.seen);
  const { view, side } = drawingFor(w.turning.seen);
  if (!w.pictures) return;
  const { picture, mirror } = stepping(w, view, side, dt) ?? w.pictures.of(view, side);
  if (mirror !== 0) w.mirror = mirror;
  w.mesh.scaling.x = w.mirror;
  if (w.mesh.material !== picture) w.mesh.material = picture;
}

/** Their picture with a foot ahead, if they have one. */
function stepping({ person, gear, turning }: Walker, view: SpriteView, side: 1 | -1 | 0, dt: number) {
  if (!person) return null;
  const foot = footAhead(person.stride);
  if (foot) return person.steps.of(person.look, gear ?? {}, foot, view, side, isTurning(turning));
  if (person.stride.tiles === null) person.steps.rest(dt);
  return null;
}

function drawWalker(w: Walker, world: World, e: Entity, dt: number): void {
  const { actor, liftTiles } = placeWalker(w, world, e, dt), { sky, yawRad: yaw, leanRad } = w.view;
  rewear(w, world, e);
  const spread = w.view.spread.get(e) ?? 0;
  w.spreadTiles = spread === 0 && Math.abs(w.spreadTiles) < 1e-3 ? 0 : damp(w.spreadTiles, spread, SPREAD_RATE, dt);
  const at = w.spreadTiles === 0 ? w.drawn.drawn
    : { x: w.drawn.drawn.x + w.spreadTiles * Math.cos(yaw), z: w.drawn.drawn.z - w.spreadTiles * Math.sin(yaw) };
  w.mesh.position.set(at.x, liftTiles, at.z);
  if (!w.pictures) w.mesh.position.addInPlace(w.mesh.position.subtract(w.view.camera.position).normalize().scaleInPlace(THING_BEHIND_TILES));
  w.mesh.rotation.y = yaw;
  w.mesh.rotation.x = leanRad;
  const here = world.get(w.view.state.player, OverworldPos) ?? at;
  const seen = Math.min(1, Math.max(0, (SENT_TILES - distXZ(at, here)) / FADE_TILES));
  for (const m of [w.mesh, w.alert, w.named?.name, w.named?.fighting]) if (m) m.visibility = seen;
  const faded = w.talkFade?.frame(w.view, at, w.view.state.talkingTo, w.sizeTiles, dt) ?? 0;
  if (faded > 0) w.mesh.visibility = leftOf(faded, TALK_FADE.shown);
  sky.tintAt({ x: at.x, y: w.sizeTiles / 2, z: at.z }, tint);
  for (let i = 0; i < w.tint.length; i += 4) w.tint.set([tint.r, tint.g, tint.b], i);
  w.mesh.updateVerticesData(VertexBuffer.ColorKind, w.tint);
  w.blobs.place(distXZ(at, here) < BLOBS_TILES ? { x: at.x, y: 0, z: at.z } : null, w.sizeTiles / 2, 1, leftOf(faded, TALK_FADE.shadowShown));
  showTurned(w, actor, yaw, dt);
  if (w.talkFade) setGlass(w.mesh, faded > 0);
  // What's over their head goes with it as they lean further than usual (the camera high over them).
  const over = (mesh: Mesh, { back, up }: { back: number; up: number }, sideTiles = 0) => {
    mesh.position.set(
      at.x + sideTiles * Math.cos(yaw) + back * Math.sin(yaw), up, at.z - sideTiles * Math.sin(yaw) + back * Math.cos(yaw));
    mesh.rotation.x = leanRad;
    mesh.rotation.y = yaw;
  };
  if (w.alert) {
    w.alert.setEnabled(actor.alert);
    if (actor.alert) {
      const { back, up } = alertSpot(w.sizeTiles, w.headTopPx, leanRad);
      over(w.alert, { back, up: up + liftTiles }, 0.2 * w.mirror);
    }
  }
  const eye = w.view.camera.position, scale = labelScale(Math.hypot(eye.x - at.x, eye.y - w.sizeTiles, eye.z - at.z));
  let overHeadY = w.sizeTiles * (1 - (w.person ? PERSON_FOOT_SHARE : FOOT_SHARE) + NAME_GAP_SHARE);
  if (w.named) {
    const fighting = world.get(e, Peer)?.fighting ?? false;
    over(w.named.name, overHead(overHeadY, leanRad));
    w.named.fighting.setEnabled(fighting);
    over(w.named.fighting, overHead(overHeadY + NAME_HEIGHT_TILES * scale, leanRad));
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
  over(w.bubble.mesh, overHead(overHeadY, leanRad));
  w.bubble.mesh.scaling.setAll(scale);
  w.bubble.mesh.visibility = leftOf(faded, TALK_FADE.shown);
}
