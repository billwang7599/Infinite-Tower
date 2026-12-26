import { Constants } from "@babylonjs/core/Engines/constants.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { BLENDED, BLENDED_EVENLY } from "../toon/dither.js";
import { ON_TOP_GROUP, SHARP_GROUP } from "./pixel.js";

/** A part seen through: how whole it is (under 1). */
export interface SeenPart {
  mesh: AbstractMesh; seen: number;
  /** Faded further than the body it's on, for being at the lens: laid over that body, which shows through it. */
  atLens?: boolean;
}

/**
 * Parts blended over what's behind them as one surface: drawn by hand once everything solid is (a foe's blade too, so
 * it shows through), first their depth alone, then their colour where it's the nearest. So nothing inside shows, and
 * there's no dot pattern. Their shadow and the outline's depth take them as see-through, as any faded part's
 * (toon/ditherPass.ts). They draw with the shaders they have, so nothing compiles as they fade. Several at once (your
 * head, a foe before it) are drawn farthest first, each seen through the next.
 */
export interface SeeThrough {
  /** Every part seen through now; one no longer among them, or all of them (null), is drawn as usual again. */
  show(parts: readonly SeenPart[] | null): void;
  dispose(): void;
}

/** No camera draws this layer: a part on it is left to `draw`, but still casts its shadow (shadow maps take all). */
const BY_HAND_LAYER = 0x10000000;

interface Glass { parts: readonly SeenPart[]; blended: number }
/** Every scene's, all drawn by one hook: the sharp group has room for a single one. */
const drawnIn = new WeakMap<Scene, { all: Set<Glass>; stop(): void }>();

const isDrawn = ({ mesh, seen }: SeenPart): boolean =>
  seen > 0 && !mesh.isDisposed() && mesh.isEnabled() && mesh.isVisible;

/** One surface: all its depth, by blending in none of its colour, then its colour. */
function drawSurface(parts: readonly SeenPart[], blended: number): void {
  // For every surface: drawing the last one's colour blended turned depth writes off again.
  const engine = parts[0]!.mesh.getScene().getEngine();
  engine.setAlphaMode(Constants.ALPHA_COMBINE);
  engine.setDepthWrite(true);
  // Turning colour writes off instead makes Babylon swap in a depth-only shader, which the second pass in the same
  // frame would then draw with: a black head.
  for (const { mesh } of parts) {
    mesh.visibility = BLENDED;
    for (const sub of mesh.subMeshes) sub.render(false);
  }
  for (const { mesh, seen } of parts) {
    mesh.visibility = blended + seen;
    for (const sub of mesh.subMeshes) sub.render(true);
  }
  for (const { mesh, seen } of parts) mesh.visibility = seen;
}

const nearestM = (parts: readonly SeenPart[], eye: Vector3): number =>
  Math.min(...parts.map(({ mesh }) => Vector3.Distance(mesh.getBoundingInfo().boundingSphere.centerWorld, eye)));

function drawAll(scene: Scene, all: ReadonlySet<Glass>): void {
  const eye = scene.activeCamera?.globalPosition ?? Vector3.ZeroReadOnly;
  const shown = [...all].map((g) => ({ blended: g.blended, parts: g.parts.filter(isDrawn) })).filter((g) => g.parts.length > 0);
  if (shown.length === 0) return;
  if (shown.length > 1) {
    const far = new Map(shown.map((g) => [g, nearestM(g.parts, eye)]));
    shown.sort((a, b) => far.get(b)! - far.get(a)!);
  }
  for (const { parts, blended } of shown) {
    const body = parts.filter((p) => !p.atLens), atLens = parts.filter((p) => p.atLens);
    if (body.length > 0) drawSurface(body, blended);
    if (atLens.length > 0) drawSurface(atLens, blended);
  }
  scene.getEngine().setAlphaMode(Constants.ALPHA_DISABLE);
}

function drawIn(scene: Scene): { all: Set<Glass>; stop(): void } {
  const known = drawnIn.get(scene);
  if (known) return known;
  const all = new Set<Glass>();
  let pending = false;
  const draw = () => {
    if (!pending) return;
    pending = false;
    drawAll(scene, all);
  };
  // After the solid blades and before what's see-through among them; with none of either, before what's drawn over all.
  const start = scene.onBeforeDrawPhaseObservable.add(() => { pending = all.size > 0; });
  const sharp = scene.renderingManager.getRenderingGroup(SHARP_GROUP);
  sharp.onBeforeTransparentRendering = draw;
  const top = scene.onBeforeRenderingGroupObservable.add(({ renderingGroupId, renderingManager }) => {
    if (renderingGroupId === ON_TOP_GROUP && renderingManager === scene.renderingManager) draw();
  });
  const end = scene.onAfterDrawPhaseObservable.add(draw);
  const hook = {
    all,
    stop() {
      drawnIn.delete(scene);
      scene.onBeforeDrawPhaseObservable.remove(start);
      scene.onBeforeRenderingGroupObservable.remove(top);
      scene.onAfterDrawPhaseObservable.remove(end);
      if (sharp.onBeforeTransparentRendering === draw) sharp.onBeforeTransparentRendering = () => {};
    },
  };
  drawnIn.set(scene, hook);
  return hook;
}

/** `evenly`: going all the way to nothing (toon/dither.ts' BLENDED_EVENLY), as a foe does. */
export function seeThrough(scene: Scene, { evenly = false } = {}): SeeThrough {
  const layers = new Map<AbstractMesh, number>(), glass: Glass = { parts: [], blended: evenly ? BLENDED_EVENLY : BLENDED };
  const hook = drawIn(scene);
  hook.all.add(glass);

  const show: SeeThrough["show"] = (next) => {
    glass.parts = next ?? [];
    const kept = new Set(glass.parts.map((p) => p.mesh));
    for (const [mesh, layer] of layers) {
      if (kept.has(mesh)) continue;
      mesh.layerMask = layer;
      mesh.visibility = 1;
      layers.delete(mesh);
    }
    for (const { mesh, seen } of glass.parts) {
      if (!layers.has(mesh)) layers.set(mesh, mesh.layerMask);
      mesh.layerMask = BY_HAND_LAYER;
      mesh.visibility = seen;
    }
  };

  return {
    show,
    dispose() {
      show(null);
      hook.all.delete(glass);
      if (hook.all.size === 0) hook.stop();
    },
  };
}
