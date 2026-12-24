import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { damp, dampFactor, wrapAngle } from "@infinite-tower/shared";
import { OverworldPos } from "../../modes/overworld/components.js";
import { roomAhead } from "../../modes/overworld/cameraRoom.js";
import { cameraSteady } from "../../modes/overworld/cameraSteady.js";
import { floorReach, orbitBack } from "../../modes/orbit.js";
import { CAMERA, leanFor, type OverworldScene } from "./scene.js";
import { worldDrawing, type WorldDrawing } from "./chunks.js";
import { terrainArt, type TerrainArt } from "./terrainArt.js";
import { stepped } from "./motion.js";
import { QUARTER_TURN_RAD } from "./walker.js";
import { createAmbient } from "./ambient/ambient.js";
import { noteWaders } from "../water/wading.js";

const CAMERA_FOLLOW_RATE = 10;
/** Turning and tilting ease in over a few frames, so key turns stepped at the fixed rate don't judder. */
const CAMERA_TURN_RATE = 20;
const ZOOM_RATE = 6;
/** Tilted under, the camera stays this far above the ground. */
const FLOOR_MARGIN_TILES = 0.15;

export interface OverworldStage {
  /** `covered`: the world isn't seen yet, so the ground round you is built bit by bit (chunks.ts buildPlan). */
  frame(dt: number, fresh: boolean, covered?: boolean): void;
  /** Nothing missing round you: see WorldDrawing.groundBuilt. */
  groundBuilt(): boolean;
  /** While a fight is on: the chunks round where you'll come back to are built ahead. */
  warm(): void;
}

export function overworldStage(view: OverworldScene): OverworldStage {
  let art: TerrainArt | null = null, world: WorldDrawing | null = null;
  const target = new Vector3(0, CAMERA.pivotTiles, 0), feet = { x: 0, y: 0, z: 0 };
  const ambient = createAmbient(view);
  let facedYaw = NaN, distanceTiles = view.state.cameraDistanceTiles, pitchRad = view.state.cameraPitchRad;
  const steady = cameraSteady(), look = new Vector3();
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
    distanceTiles = fresh ? state.cameraDistanceTiles : damp(distanceTiles, state.cameraDistanceTiles, ZOOM_RATE, dt);
    // What the player chose, less what a wall in the way takes from it.
    const out = orbitBack(view.yawRad, 0), wish = { pitchRad, distanceTiles };
    const drawn = steady.step(roomAhead(world.solids(), target, player, out, wish), pitchRad, dt, fresh);
    view.leanRad = leanFor(drawn.pitchRad);
    const back = orbitBack(view.yawRad, drawn.pitchRad);
    const dist = floorReach(CAMERA.pivotTiles, back.y, 0, Math.min(distanceTiles, drawn.distanceTiles), FLOOR_MARGIN_TILES);
    look.set(target.x - out.x * drawn.shiftTiles, target.y, target.z - out.z * drawn.shiftTiles);
    camera.position.set(look.x + back.x * dist, look.y + back.y * dist, look.z + back.z * dist);
    camera.setTarget(look);
    view.sky.frame(Date.now(), camera.position, look);
    feet.x = target.x;
    feet.z = target.z;
    world.frame(dt, camera.position, feet, covered);
    ambient.frame(dt, feet, player);
    noteWaders(state, target, dt);
  };
  return { frame, warm, groundBuilt: () => world?.groundBuilt() ?? false };
}
