/**
 * The person's body as made in Blender (art-lab/blender/person/): read from its GLB once, before the first fight, and
 * kept as plain arrays every fighter is built from (skin.ts). Until it's in, a person is drawn as lofts (model.ts).
 */
export const REGIONS = ["torso", "neck", "arm.R", "arm.L", "leg.R", "leg.L", "head", "hair"] as const;
export type Region = (typeof REGIONS)[number];

export interface PersonPart {
  /** The palette's ramp it's drawn in, or the face's or hair's picture. */
  material: string;
  region: Region;
  /** For hair: `<style>-still`, `<style>-sway` or `<style>-tie`. */
  name: string;
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  uvs: Float32Array | null;
  /** Four joints and weights a point, for what bends; none on the head's rigid parts. */
  joints: Float32Array | null;
  weights: Float32Array | null;
}
export interface PersonMesh { parts: PersonPart[]; bones: string[] }

const TYPES = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array } as const;
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as const;
interface Gltf {
  accessors: { bufferView: number; byteOffset?: number; componentType: keyof typeof TYPES; count: number; type: keyof typeof SIZES }[];
  bufferViews: { byteOffset?: number }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  nodes: { name: string; mesh?: number }[];
  skins: { joints: number[] }[];
}

/** Our own exporter's GLB (one buffer, tightly packed, nothing placed by its nodes) in the game's left-handed axes. */
export function readPersonMesh(bytes: Uint8Array): PersonMesh {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), jsonLength = view.getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLength))) as Gltf;
  const data = bytes.slice(28 + jsonLength).buffer;
  const read = (i: number) => {
    const { bufferView, byteOffset = 0, componentType, count, type } = gltf.accessors[i]!;
    return new TYPES[componentType](data, (gltf.bufferViews[bufferView]!.byteOffset ?? 0) + byteOffset, count * SIZES[type]);
  };
  const mirrored = (from: ArrayLike<number>): Float32Array => {
    const out = Float32Array.from(from);
    for (let i = 0; i < out.length; i += 3) out[i] = -out[i]!;
    return out;
  };
  const parts = gltf.nodes.flatMap(({ name, mesh }): PersonPart[] => {
    if (mesh === undefined) return [];
    const [material, region, part] = name.split("|") as [string, Region, string];
    const { attributes: a, indices } = gltf.meshes[mesh]!.primitives[0]!;
    const optional = (key: string) => a[key] === undefined ? null : Float32Array.from(read(a[key]));
    // glTF's counter-clockwise faces, mirrored, are clockwise: Babylon's fronts.
    return [{ material, region, name: part, positions: mirrored(read(a.POSITION!)), normals: mirrored(read(a.NORMAL!)),
      indices: Uint32Array.from(read(indices)), uvs: optional("TEXCOORD_0"), joints: optional("JOINTS_0"),
      weights: optional("WEIGHTS_0") }];
  });
  return { parts, bones: gltf.skins[0]!.joints.map((n) => gltf.nodes[n]!.name) };
}

let kept: PersonMesh | null = null;
let loading: Promise<void> | null = null;

/** The body, once it's in. */
export const personMesh = (): PersonMesh | null => kept;
export const keepPersonMesh = (mesh: PersonMesh | null): void => { kept = mesh; };

/** Starts reading it; a failure leaves the lofted body. `?body=loft` keeps that one, to compare. */
export function loadPersonMesh(search = ""): Promise<void> {
  if (new URLSearchParams(search).get("body") === "loft") return Promise.resolve();
  return loading ??= fetch(`${import.meta.env?.BASE_URL ?? "/"}models/person.glb`).then(async (r) => {
    if (!r.ok) throw new Error(`${r.status}`);
    keepPersonMesh(readPersonMesh(new Uint8Array(await r.arrayBuffer())));
  }).catch((error) => { console.warn("the person's body didn't load", error); });
}
