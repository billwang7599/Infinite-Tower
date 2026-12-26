import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ShaderStore } from "@babylonjs/core/Engines/shaderStore.js";
import { shadowsFragmentFunctions } from "@babylonjs/core/Shaders/ShadersInclude/shadowsFragmentFunctions.js";
import { softened } from "../../../src/visuals/post/softEdge.js";

describe("an arena's soft shadow edges", () => {
  test("only the plain contact-hardening filter is changed, and each change is off without a negative falloff", () => {
    const was = shadowsFragmentFunctions.shader, now = softened(was);
    const at = was.indexOf("float computeShadowWithPCSS("), after = was.indexOf("#define inline", at);
    assert.equal(now.slice(0, at), was.slice(0, at));
    assert.ok(now.endsWith(was.slice(after)));
    assert.equal(now.slice(at).split("if (softEdge>0.0)").length, 4, "the search, the width and the gain, each switched");
  });

  test("the patched functions are the ones every material compiles with", () => {
    assert.ok(ShaderStore.IncludesShadersStore.shadowsFragmentFunctions!.includes("softEdge"));
  });

  test("a Babylon upgrade that moves the filter is caught, not drawn wrong", () => {
    assert.throws(() => softened("float computeShadow(){}"));
  });
});
