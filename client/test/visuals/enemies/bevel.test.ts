import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { CreateBoxVertexData } from "@babylonjs/core/Meshes/Builders/boxBuilder.js";
import type { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { bevelBoxData } from "../../../src/visuals/enemies/bevel.js";

/** Each triangle's winding normal dotted with its stored normal: one sign means one front-face convention. */
function windSigns(d: VertexData): number[] {
  const p = d.positions!, n = d.normals!, i = d.indices!;
  const v = (k: number) => [p[3 * k]!, p[3 * k + 1]!, p[3 * k + 2]!];
  const out: number[] = [];
  for (let t = 0; t < i.length; t += 3) {
    const [a, b, c] = [v(i[t]!), v(i[t + 1]!), v(i[t + 2]!)];
    const u = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!], w = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
    const x = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
    const k = i[t]!;
    out.push(Math.sign(x[0]! * n[3 * k]! + x[1]! * n[3 * k + 1]! + x[2]! * n[3 * k + 2]!));
  }
  return out;
}

describe("a bevelled box", () => {
  const d = bevelBoxData(2, 1, 0.6, 0.1);

  test("fills the same box as an unbevelled one", () => {
    const p = d.positions!;
    for (const [axis, half] of [[0, 1], [1, 0.5], [2, 0.3]] as const) {
      const vals = Array.from(p).filter((_, k) => k % 3 === axis);
      assert.ok(Math.abs(Math.max(...vals) - half) < 1e-9 && Math.abs(Math.min(...vals) + half) < 1e-9);
    }
  });

  test("is 44 triangles: six faces, twelve edge strips and eight corners", () => {
    assert.equal(d.indices!.length / 3, 44);
  });

  test("faces every triangle outward, wound the way Babylon's own box is", () => {
    const babylon = new Set(windSigns(CreateBoxVertexData({ size: 1 })));
    assert.equal(babylon.size, 1);
    assert.deepEqual(new Set(windSigns(d)), babylon);
    const p = d.positions!, n = d.normals!;
    for (let k = 0; k < p.length; k += 3) assert.ok(p[k]! * n[k]! + p[k + 1]! * n[k + 1]! + p[k + 2]! * n[k + 2]! > 0);
  });

  test("never cuts more than a thin block can spare", () => {
    const thin = Array.from(bevelBoxData(1, 0.1, 1, 0.5).positions!);
    const ys = new Set(thin.filter((_, k) => k % 3 === 1).map((y) => y.toFixed(6)));
    assert.equal(ys.size, 4, "top, bottom and the two bevel lines between them");
  });
});
