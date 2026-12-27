import type { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { clamp, damp, dampFactor, wrapAngle, type Rect } from "@infinite-tower/shared";
import { OverworldPos } from "../../modes/overworld/components.js";
import { cameraRoom, roomAhead, tightest } from "../../modes/overworld/cameraRoom.js";
import { cameraSteady } from "../../modes/overworld/cameraSteady.js";
import { placeCamera } from "../../modes/overworld/cameraPlace.js";
import { orbitFor } from "../../modes/overworld/lens.js";
import { pairOf, TALK, TalkEase, talkFov, talkPitch } from "../../modes/overworld/talkView.js";
import { orbitBack } from "../../modes/orbit.js";
import { leanFor, type OverworldScene } from "./scene.js";
import { worldDrawing, type WorldDrawing } from "./chunks.js";
import { terrainArt, type TerrainArt } from "./terrainArt.js";
import { stepped } from "./motion.js";
import { QUARTER_TURN_RAD } from "./walker.js";
import { createAmbient } from "./ambient/ambient.js";
import { noteWaders } from "../water/wading.js";

const CAMERA_FOLLOW_RATE = 10;
/** Turning and tilting answer the hand at once: eased over a frame or two, so key turns at the fixed rate don't judder. */
const CAMERA_TURN_RATE = 50;
const ZOOM_RATE = 8;
/** Looking out level, most of what's in view is ahead: the sun's shadows are fitted round a point this far on. */
const SHADOWS_AHEAD = { tiles: 12, fromRad: 0.9, toRad: 0.2 };

export interface OverworldStage {
  /** `covered`: the world isn't seen yet, so the ground round you is built bit by bit (chunks.ts buildPlan). */
  frame(dt: number, fresh: boolean, covered?: boolean): void;
  /** Nothing missing round you: see WorldDrawing.groundBuilt. */
  groundBuilt(): boolean;
  /** See WorldDrawing.groundOf. */
  groundOf(chunk: Rect): DynamicTexture | null;
  /** While a fight is on: the chunks round where you'll come back to are built ahead. */
  warm(): void;
}

export function overworldStage(view: OverworldScene): OverworldStage {
  let art: TerrainArt | null = null, world: WorldDrawing | null = null;
  const target = new Vector3(), feet = { x: 0, y: 0, z: 0 };
  const ambient = createAmbient(view);
  let facedYaw = NaN, distanceTiles = view.state.cameraDistanceTiles, pitchRad = view.state.cameraPitchRad;
  const steady = cameraSteady(), talkEase = new TalkEase(), look = new Vector3(), lit = new Vector3();
  const follow = () => {
    if (view.state.map === world?.map) return false;
    world?.dispose();
    world = view.state.map && worldDrawing(view, view.state, art ??= terrainArt(view.scene));
    facedYaw = NaN;
    return true;
  };
  const warm = () => {
    follow();
    const at = view.state.world.get(view.state.player, OverworldPos);
    if (world && at) world.warm({ x: at.x, y: 0, z: at.z });
  };
  const frame = (dt: number, fresh: boolean, covered = false) => {
    const { state, camera } = view;
    if (follow()) fresh = true;
    if (!world) return;
    const wantedRad = state.cameraTurns * QUARTER_TURN_RAD;
    const turnK = fresh ? 1 : dampFactor(CAMERA_TURN_RATE, dt);
    view.yawRad += wrapAngle(wantedRad - view.yawRad) * turnK;
    if (Math.abs(wrapAngle(wantedRad - view.yawRad)) < 1e-4) view.yawRad = wantedRad;
    pitchRad += (state.cameraPitchRad - pitchRad) * turnK;
    if (view.yawRad !== facedYaw) world.face(facedYaw = view.yawRad);
    const player = stepped(state.playerFrom, state.world.require(state.player, OverworldPos), state.stepFraction);
    const k = fresh ? 1 : dampFactor(CAMERA_FOLLOW_RATE, dt);
    target.x += (player.x - target.x) * k;
    target.z += (player.z - target.z) * k;
    // Zoomed by shares, so a notch eases the same close up and far out.
    distanceTiles = fresh ? state.cameraDistanceTiles
      : Math.exp(damp(Math.log(distanceTiles), Math.log(state.cameraDistanceTiles), ZOOM_RATE, dt));
    // What the player chose, less what a wall in the way takes from it.
    const talk = talkEase.step(state.talkingTo, player, dt, fresh);
    const pair = talk && pairOf(player, talk.them, view.yawRad), share = talk?.share ?? 0;
    const mix = (from: number, to: number) => from + (to - from) * share;
    const aside = pair ? { x: (pair.middle.x - player.x) * share, z: (pair.middle.z - player.z) * share } : { x: 0, z: 0 };
    const focus = { x: target.x + aside.x, y: target.y, z: target.z + aside.z };
    const walker = { x: player.x + aside.x, z: player.z + aside.z };
    const wishRad = pair ? mix(pitchRad, talkPitch(pitchRad, pair)) : pitchRad;
    const out = orbitBack(view.yawRad, 0), orbit = orbitFor(wishRad, mix(distanceTiles, Math.max(distanceTiles, TALK.nearTiles)));
    orbit.pivotTiles = mix(orbit.pivotTiles, Math.min(orbit.pivotTiles, TALK.pivotTiles));
    const solids = world.solids(), rooms = [roomAhead(solids, focus, walker, out, orbit)];
    // Nothing may stand before either of the two talking, nor before what's between them.
    if (talk && state.talkingTo) for (const at of [player, talk.them]) rooms.push(cameraRoom(solids, at, out, orbit));
    const drawn = steady.step(tightest(rooms), orbit, dt, fresh);
    const placed = placeCamera(focus, view.yawRad, wishRad, orbit, drawn), { eye, viewRad } = placed;
    const reachTiles = Math.min(drawn.distanceTiles, orbit.distanceTiles);
    const fovRad = pair ? mix(placed.fovRad, talkFov(placed.fovRad, pair, reachTiles, viewRad, orbit.pivotTiles)) : placed.fovRad;
    view.leanRad = leanFor(viewRad);
    const ahead = orbitBack(view.yawRad, viewRad);
    camera.position.set(eye.x, eye.y, eye.z);
    camera.fov = fovRad;
    // As far on as the walker is: what the air takes for how near they are (post/air.ts).
    const { distanceTiles: dist } = drawn;
    camera.setTarget(look.set(eye.x - ahead.x * dist, eye.y - ahead.y * dist, eye.z - ahead.z * dist));
    const { tiles, fromRad, toRad } = SHADOWS_AHEAD, on = tiles * clamp((fromRad - viewRad) / (fromRad - toRad), 0, 1);
    view.sky.frame(Date.now(), camera.position, lit.set(target.x - out.x * on, 0, target.z - out.z * on));
    feet.x = target.x;
    feet.z = target.z;
    const outTiles = Math.hypot(eye.x - target.x, eye.z - target.z);
    world.frame(dt, { eye: camera.position, eyeY: eye.y, outTiles, viewRad, fovRad }, feet, covered);
    ambient.frame(dt, feet, player);
    noteWaders(state, target, dt);
  };
  return { frame, warm, groundOf: (chunk) => world?.groundOf(chunk) ?? null, groundBuilt: () => world?.groundBuilt() ?? false };
}
