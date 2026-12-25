import { Bone } from "@babylonjs/core/Bones/bone.js";
import { Skeleton } from "@babylonjs/core/Bones/skeleton.js";
import { BoundingBox } from "@babylonjs/core/Culling/boundingBox.js";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { smoothstep, type Look } from "@infinite-tower/shared";
import { BATTLE_BUILDS } from "../../../gfx/look/body.js";
import type { PersonMesh, PersonPart, Region } from "./mesh.js";
import { restInModel, type JointName, type Joints } from "./skeleton.js";

/** The arms are modelled swung out this far (art-lab/person/body.py), so sleeves and coat don't fuse. */
const BIND_RAD = (42 * Math.PI) / 180;
const DOWN = new Vector3(0, -1, 0), INFLUENCES = 4;

/**
 * The bones that bend the mesh: some of the joints, and others placed between them each frame, so nothing pinches. A
 * sleeve turns by the shortest way (an arm's own twist never wrings it), with a bone halfway at the shoulder and the
 * elbow; so does a trouser leg; the coat's front goes forward with a thigh and its back goes back with it.
 */
const SIDES = ["R", "L"] as const;
type Side = (typeof SIDES)[number];
type Between = "shoulder" | "upper" | "elbow" | "fore" | "hip" | "knee" | "skirtF" | "skirtB";
type BoneName = JointName | `${Between}.${Side}`;

/** How much of a thigh's swing the coat's panel on the other side of it takes. */
const SKIRT_FOLLOW = 0.2;
/**
 * The coat hangs by its own weight. Lying face down, its back sinks (rad) onto the legs and its front is pressed up to
 * them, the whole of it flatter and wider (a share); a thigh pushing a panel out by `heldRad` holds it there. Kneeling,
 * the calves folded under it (from `from` to `to` rad at the knee, the thighs upright) spread its back out behind.
 */
const HANG = { backRad: 0.3, frontRad: 0.14, flat: 0.3, wide: 0.14, heldRad: 0.35 } as const;
const KNEELT = { from: 0.95, to: 1.4, backRad: 0.4, frontRad: 0.12 } as const;

const turn = new Quaternion(), half = new Quaternion(), swung = new Vector3(), was = new Vector3();
const halved = (q: Quaternion): Quaternion => Quaternion.SlerpToRef(Quaternion.Identity(), q, 0.5, half);
const arc = (from: Vector3, to: Vector3): Quaternion => Quaternion.FromUnitVectorsToRef(from, to, turn, 1e-9);

/** One person's skeleton: its bones follow the joints, worked out once a frame. */
export class PersonSkin extends Skeleton {
  /** Each bone where it is now, in the holder's frame. */
  readonly at: Matrix[];
  private readonly names: BoneName[];
  private readonly bind: Matrix[];
  private readonly unbind: Matrix[];
  private readonly widths: Matrix[];
  private readonly index = new Map<BoneName, number>();
  private readonly toHolder = new Matrix();
  private readonly inHolder = {} as Record<JointName, Matrix>;

  constructor(scene: Scene, readonly holder: TransformNode, private readonly joints: Joints, names: string[], body: Look["body"]) {
    super("person-skin", "person-skin", scene);
    this.names = names as BoneName[];
    this.names.forEach((n, i) => this.index.set(n, i));
    this.bind = this.names.map(bindOf);
    this.unbind = this.bind.map((m) => Matrix.Invert(m));
    this.widths = this.names.map((n) => widthOf(n, body));
    this.at = this.names.map(() => new Matrix());
    for (const n of names) new Bone(n, this, null, Matrix.Identity());
    for (const j of Object.keys(joints) as JointName[]) this.inHolder[j] = new Matrix();
  }

  override prepare(dontCheckFrameId = false): void {
    this.follow();
    this._markAsDirty();
    super.prepare(dontCheckFrameId);
  }

  /** Puts every bone where the joints are now. */
  follow(): void {
    this.holder.computeWorldMatrix(true).invertToRef(this.toHolder);
    for (const [name, node] of Object.entries(this.joints) as [JointName, TransformNode][]) {
      node.computeWorldMatrix(true).multiplyToRef(this.toHolder, this.inHolder[name]);
    }
    for (const side of SIDES) {
      this.arm(side);
      this.leg(side);
    }
    this.names.forEach((n, i) => {
      if (n in this.inHolder) this.at[i]!.copyFrom(this.inHolder[n as JointName]);
      this.unbind[i]!.multiplyToRef(this.widths[i]!, spare).multiplyToRef(this.at[i]!, this.bones[i]!.getLocalMatrix());
    });
  }

  /** Bone `i`'s move of the mesh as modelled, in the holder's frame. */
  move(i: number): Matrix { return this.bones[i]!.getLocalMatrix(); }
  bindOf(i: number): Matrix { return this.bind[i]!; }
  widthOf(i: number): Matrix { return this.widths[i]!; }

  /** A bone at `at`, turned by `first` and then with `frame`. */
  private put(name: `${Between}.${Side}`, first: Matrix, by: Quaternion, frame: Matrix, at: Vector3): void {
    const i = this.index.get(name);
    if (i === undefined) return;
    Matrix.FromQuaternionToRef(by, turned);
    first.multiplyToRef(turned, spare).multiplyToRef(frame, this.at[i]!);
    this.at[i]!.setTranslation(at);
  }

  private arm(side: Side): void {
    const chest = rotationOf(this.inHolder.chest, frameTurn), s = side === "R" ? 1 : -1;
    const shoulder = this.inHolder[`upper_arm.${side}`].getTranslation(), elbow = this.inHolder[`forearm.${side}`].getTranslation();
    const wrist = this.inHolder[`hand.${side}`].getTranslation();
    was.set(s * Math.sin(BIND_RAD), -Math.cos(BIND_RAD), 0);
    const first = Matrix.RotationZToRef(s * BIND_RAD, bound);
    within(chest, elbow.subtract(shoulder), swung);
    arc(was, swung);
    this.put(`shoulder.${side}`, first, halved(turn), chest, shoulder);
    this.put(`upper.${side}`, first, turn, chest, shoulder);
    first.multiplyToRef(Matrix.FromQuaternionToRef(turn, turned), carried);
    was.copyFrom(swung);
    within(chest, wrist.subtract(elbow), swung);
    arc(was, swung);
    this.put(`elbow.${side}`, carried, halved(turn), chest, elbow);
    this.put(`fore.${side}`, carried, turn, chest, elbow);
  }

  private leg(side: Side): void {
    const hips = rotationOf(this.inHolder.hips, frameTurn), hip = this.inHolder[`thigh.${side}`].getTranslation();
    const knee = this.inHolder[`shin.${side}`].getTranslation(), ankle = this.inHolder[`foot.${side}`].getTranslation();
    const first = Matrix.IdentityToRef(bound);
    within(hips, knee.subtract(hip), swung);
    arc(DOWN, swung);
    this.put(`hip.${side}`, first, halved(turn), hips, hip);
    const lies = Math.max(-1, Math.min(1, within(hips, DOWN, was).z));
    const flat = Matrix.ScalingToRef(1 + HANG.wide * Math.abs(lies), 1, 1 - HANG.flat * Math.abs(lies), flattened);
    const ahead = Math.atan2(swung.z, -swung.y), out = Math.asin(Math.max(-1, Math.min(1, swung.x)));
    const thigh = rotationOf(this.inHolder[`thigh.${side}`], thighTurn);
    within(thigh, ankle.subtract(knee), was);
    const knelt = smoothstep(KNEELT.from, KNEELT.to, Math.acos(Math.max(-1, Math.min(1, -was.y))))
      * (1 - Math.abs(lies)) * (1 - smoothstep(0.3, 0.7, Math.abs(ahead)));
    for (const [panel, way] of [["skirtF", 1], ["skirtB", -1]] as const) {
      const pushed = ahead * way > 0, free = pushed ? 1 - smoothstep(0, HANG.heldRad, Math.abs(ahead)) : 1;
      // Face down (or on its back), the panel above falls onto the legs, the one below is pressed against them.
      const hang = -way * Math.abs(lies) * (lies * way < 0 ? HANG.backRad : HANG.frontRad);
      const a = (pushed ? ahead : ahead * SKIRT_FOLLOW) + free * hang + way * knelt * (way < 0 ? KNEELT.backRad : KNEELT.frontRad);
      was.set(Math.sin(out), -Math.cos(out) * Math.cos(a), Math.cos(out) * Math.sin(a));
      this.put(`${panel}.${side}`, flat, arc(DOWN, was), hips, hip);
    }
    within(thigh, ankle.subtract(knee), swung);
    this.put(`knee.${side}`, first, halved(arc(DOWN, swung)), thigh, knee);
  }
}

const spare = new Matrix(), turned = new Matrix(), bound = new Matrix(), carried = new Matrix(), frameTurn = new Matrix();
const flattened = new Matrix(), thighTurn = new Matrix();
const back = new Matrix();

const rotationOf = (m: Matrix, out: Matrix): Matrix => m.getRotationMatrixToRef(out);
function within(frame: Matrix, way: Vector3, out: Vector3): Vector3 {
  frame.transposeToRef(back);
  return Vector3.TransformNormalToRef(way, back, out).normalize();
}

/** The joint each bone turns about. */
const PIVOT: Record<Between, "upper_arm" | "forearm" | "thigh" | "shin"> = {
  shoulder: "upper_arm", upper: "upper_arm", elbow: "forearm", fore: "forearm", hip: "thigh", knee: "shin",
  skirtF: "thigh", skirtB: "thigh",
};
const jointAt = (name: BoneName): JointName => {
  const [part, side] = name.split(".") as [string, Side | undefined];
  return part in PIVOT ? `${PIVOT[part as Between]}.${side!}` : name as JointName;
};

/** A bone's place in the pose the mesh was modelled in: at rest, but for the arms swung out. */
function bindOf(name: BoneName): Matrix {
  const joint = jointAt(name), at = restInModel(joint, "medium"), arm = /^(upper_arm|forearm|hand)\.(R|L)$/.exec(joint);
  const m = Matrix.Identity();
  if (arm) {
    const shoulder = restInModel(`upper_arm.${arm[2] as Side}`, "medium"), s = arm[2] === "R" ? 1 : -1, l = shoulder.y - at.y;
    Matrix.RotationZToRef(s * BIND_RAD, m);
    m.setTranslationFromFloats(shoulder.x + s * Math.sin(BIND_RAD) * l, shoulder.y - Math.cos(BIND_RAD) * l, 0);
  } else m.setTranslationFromFloats(at.x, at.y, at.z);
  return m;
}

/** A body type's girth: each bone's part drawn wider about the bone. */
function widthOf(name: BoneName, body: Look["body"]): Matrix {
  const b = BATTLE_BUILDS[body], m = BATTLE_BUILDS.medium, [part] = name.split(".") as [string];
  const by = part === "chest" ? b.shoulder / m.shoulder : part === "spine" ? b.waist / m.waist
    : ["hips", "skirtF", "skirtB", "hip", "thigh", "knee", "shin", "foot"].includes(part) ? b.hip / m.hip
    : ["shoulder", "upper", "elbow", "fore"].includes(part) ? b.arm / m.arm : 1;
  return Matrix.Scaling(by, 1, by);
}

/** A bent mesh's own places: which bone each stretch of it follows, for what must know where it is as posed. */
interface Bent { skin: PersonSkin; region: Region; boxes: { bone: number; box: BoundingBox }[]; low: Sample[] }
interface Sample { at: Vector3; bones: number[]; weights: number[] }
const bent = new WeakMap<AbstractMesh, Bent>();
const bentOf = (mesh: AbstractMesh): Bent | undefined => bent.get(mesh);

export const regionOf = (mesh: AbstractMesh): Region | null => bentOf(mesh)?.region ?? null;

/** Puts each skin among these meshes where its joints are now, once: before asking where bent meshes are. */
export function followJoints(meshes: Iterable<AbstractMesh>): void {
  for (const skin of new Set([...meshes].map((m) => m.skeleton))) if (skin instanceof PersonSkin) skin.follow();
}

const world = new Matrix();
/** A bent mesh's boxes as last followed, one a bone it follows; null for a rigid one (its own box is right). */
export function posedBoxes(mesh: AbstractMesh): BoundingBox[] | null {
  const b = bentOf(mesh);
  if (!b) return null;
  const holder = mesh.computeWorldMatrix(true);
  return b.boxes.map(({ bone, box }) => {
    b.skin.widthOf(bone).multiplyToRef(b.skin.at[bone]!, world);
    box._update(world.multiplyToRef(holder, world));
    return box;
  });
}

const placed = new Vector3(), sum = new Vector3();
/** A bent mesh's outermost points as last followed, in the holder's frame; null for a rigid one. */
export function posedPoints(mesh: AbstractMesh): Vector3[] | null {
  const b = bentOf(mesh);
  if (!b) return null;
  return b.low.map(({ at, bones, weights }) => {
    sum.setAll(0);
    bones.forEach((bone, i) => sum.addInPlace(Vector3.TransformCoordinatesToRef(at, b.skin.move(bone), placed).scaleInPlace(weights[i]!)));
    return sum.clone();
  });
}

const WAYS = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => new Vector3(x, y, z))))
  .filter((v) => v.lengthSquared() > 0);

/** What the part's geometry says of its bones, the same for every person: found once a part. */
interface Shape { boxes: { bone: number; min: Vector3; max: Vector3 }[]; low: Sample[] }
const shapes = new WeakMap<PersonPart, Shape>();
function shapeOf(part: PersonPart, skin: PersonSkin): Shape {
  let shape = shapes.get(part);
  if (shape) return shape;
  const joints = part.joints!, weights = part.weights!, count = part.positions.length / 3;
  const byBone = new Map<number, number[]>();
  for (let v = 0; v < count; v++) {
    let main = 0;
    for (let i = 1; i < INFLUENCES; i++) if (weights[v * INFLUENCES + i]! > weights[v * INFLUENCES + main]!) main = i;
    const bone = joints[v * INFLUENCES + main]!;
    if (!byBone.has(bone)) byBone.set(bone, []);
    byBone.get(bone)!.push(v);
  }
  shape = { boxes: [], low: [] };
  const chosen = new Set<number>();
  for (const [bone, points] of byBone) {
    const from = Matrix.Invert(skin.bindOf(bone));
    const own = points.map((v) => Vector3.TransformCoordinates(Vector3.FromArray(part.positions, v * 3), from));
    const min = own[0]!.clone(), max = own[0]!.clone();
    for (const p of own) { min.minimizeInPlace(p); max.maximizeInPlace(p); }
    shape.boxes.push({ bone, min, max });
    for (const way of WAYS) {
      let most = 0;
      own.forEach((p, i) => { if (Vector3.Dot(p, way) > Vector3.Dot(own[most]!, way)) most = i; });
      chosen.add(points[most]!);
    }
  }
  for (const v of chosen) {
    const at = Array.from({ length: INFLUENCES }, (_, i) => v * INFLUENCES + i).filter((i) => weights[i]! > 0);
    shape.low.push({ at: Vector3.FromArray(part.positions, v * 3), bones: at.map((i) => joints[i]!), weights: at.map((i) => weights[i]!) });
  }
  shapes.set(part, shape);
  return shape;
}

/** Whether a point hangs with the coat's skirt, whatever its colour: the thread down its slit is the trousers' own. */
export function hangsWithCoat({ joints, weights }: PersonPart, bones: readonly string[]): (v: number) => boolean {
  return (v) => Array.from({ length: INFLUENCES }, (_, k) => v * INFLUENCES + k)
    .some((i) => (weights?.[i] ?? 0) > 0 && bones[joints![i]!]!.startsWith("skirt"));
}

/** Under the coat (from `fromM` up the body as modelled, wholly by `toM`) the trousers are drawn this share slimmer, so a
 * thigh swung far out in a lunge never comes through the cloth over it. */
const UNDER_COAT = { fromM: 0.44, toM: 0.58, slim: 0.6 } as const;
function underCoat(part: PersonPart, bones: readonly string[]): Float32Array {
  const { material, region, positions } = part;
  if (material !== "wool") return positions;
  const slim = Float32Array.from(positions), hangs = hangsWithCoat(part, bones);
  for (let i = 0; i < slim.length; i += 3) {
    if (hangs(i / 3)) continue;
    const by = 1 - UNDER_COAT.slim * smoothstep(UNDER_COAT.fromM, UNDER_COAT.toM, slim[i + 1]!);
    const axis = region === "torso" ? 0 : restInModel(region === "leg.R" ? "thigh.R" : "thigh.L", "medium").x;
    slim[i] = axis + (slim[i]! - axis) * by;
    slim[i + 2]! *= by;
  }
  return slim;
}

/** Each part's mesh, kept out of its scene: a person's own are clones, sharing its buffers. */
const molds = new WeakMap<Scene, Map<PersonPart, Mesh>>();
export function partMesh(scene: Scene, name: string, part: PersonPart, bones: readonly string[]): Mesh {
  let kept = molds.get(scene);
  if (!kept) molds.set(scene, kept = new Map());
  let mold = kept.get(part);
  if (!mold) {
    mold = new Mesh(name, scene);
    const { normals, indices, uvs, joints, weights } = part;
    Object.assign(new VertexData(), { positions: underCoat(part, bones), normals, indices, ...(uvs && { uvs }),
      ...(joints && { matricesIndices: joints, matricesWeights: weights }) }).applyToMesh(mold);
    scene.removeMesh(mold);
    kept.set(part, mold);
  }
  return mold.clone(name, null);
}

/** Hangs a bending part on the skin. */
export function bend(mesh: Mesh, part: PersonPart, skin: PersonSkin): void {
  const { boxes, low } = shapeOf(part, skin);
  bendWith(mesh, skin);
  bent.set(mesh, { skin, region: part.region, low, boxes: boxes.map(({ bone, min, max }) => ({ bone, box: new BoundingBox(min, max) })) });
}

function bendWith(mesh: Mesh, skin: Skeleton): void {
  mesh.skeleton = skin;
  mesh.numBoneInfluencers = INFLUENCES;
  // Its own box is where it was modelled, not where it's posed.
  mesh.alwaysSelectAsActiveMesh = true;
}

/** An outline hull bends with the part it's round. */
export function bendHull(hull: Mesh, part: Mesh): void {
  if (!part.skeleton) return;
  for (const kind of ["matricesIndices", "matricesWeights"]) hull.setVerticesData(kind, part.getVerticesData(kind)!, false, INFLUENCES);
  bendWith(hull, part.skeleton);
  const own = bentOf(part);
  if (own) bent.set(hull, own);
}

export function buildSkin(scene: Scene, holder: TransformNode, joints: Joints, { bones }: PersonMesh, body: Look["body"]): PersonSkin {
  return new PersonSkin(scene, holder, joints, bones, body);
}

/** A band lofted on a joint of the trunk bends as the coat under it does, instead of sinking into it as the waist turns. */
export function bendLike(mesh: Mesh, joint: JointName, { parts }: PersonMesh, skin: PersonSkin): void {
  const coat = parts.find((p) => p.region === "torso" && p.material === "cloth")!, at = restInModel(joint, "medium");
  const positions = Float32Array.from(mesh.getVerticesData("position")!), count = positions.length / 3;
  const joints = new Float32Array(count * INFLUENCES), weights = new Float32Array(count * INFLUENCES);
  for (let v = 0; v < count; v++) {
    const x = positions[v * 3]! += at.x, y = positions[v * 3 + 1]! += at.y, z = positions[v * 3 + 2]! += at.z;
    let near = 0, least = Infinity;
    for (let c = 0; c < coat.positions.length; c += 3) {
      const d = (coat.positions[c]! - x) ** 2 + (coat.positions[c + 1]! - y) ** 2 + (coat.positions[c + 2]! - z) ** 2;
      if (d < least) [least, near] = [d, c / 3];
    }
    for (let i = 0; i < INFLUENCES; i++) {
      joints[v * INFLUENCES + i] = coat.joints![near * INFLUENCES + i]!;
      weights[v * INFLUENCES + i] = coat.weights![near * INFLUENCES + i]!;
    }
  }
  mesh.setVerticesData("position", positions);
  mesh.setVerticesData("matricesIndices", joints, false, INFLUENCES);
  mesh.setVerticesData("matricesWeights", weights, false, INFLUENCES);
  mesh.parent = skin.holder;
  bend(mesh, { material: "", region: "torso", name: mesh.name, positions, normals: positions, indices: new Uint32Array(), uvs: null, joints, weights }, skin);
}
