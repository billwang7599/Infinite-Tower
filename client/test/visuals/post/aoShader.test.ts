import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Effect } from "@babylonjs/core/Materials/effect.js";
import "../../../src/visuals/post/aoShader.js";

const pass = () => Effect.ShadersStore["aoPassFragmentShader"]!;

describe("ambient occlusion pass", () => {
  test("its half-size pixel centres land on the full-size depth's texel edges, so plain rounding picks rows by chance", () => {
    // What the old shader did: ivec2(uv * depthSize), in 32-bit floats as the GPU works.
    const depthHeight = 720, halfHeight = 360, f = Math.fround;
    const rows = Array.from({ length: halfHeight }, (_, i) => Math.floor(f(f(f(i + 0.5) / halfHeight) * depthHeight)));
    assert.ok(rows.some((row, i) => row !== 2 * i + 1), "some rows read the texel beside the one their uv names");
  });

  test("places every point at the centre of the depth texel it reads, never at a raw uv", () => {
    const src = pass();
    assert.match(src, /vec2 texelAt\(vec2 uv\) \{ return \(floor\([^;]*\* depthSize\) \+ 0\.5\) \/ depthSize; \}/);
    const fetches = src.match(/texelFetch\([^;]*;/g) ?? [];
    assert.equal(fetches.length, 1, "one depth read, through depthAt");
    assert.ok(!/depthAt\(vUV|depthAt\(uv \+|viewAt\(vUV/.test(src), "no depth read or point placed at an unsnapped uv");
    assert.match(src, /vec2 uv = texelAt\(/, "the spiral's samples are snapped too");
  });
});
