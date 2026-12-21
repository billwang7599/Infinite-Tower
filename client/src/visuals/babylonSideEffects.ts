// Babylon is imported by subpath so the bundle drops what the game never uses. The modules below only patch
// Babylon's classes (scene components, prototype methods, engine extensions); nothing names them, so they're
// imported here once, before any scene is made. A missing one fails only at runtime, with Babylon's
// "... needs to be imported before as it contains a side-effect required by your code".
import "@babylonjs/core/Culling/ray.js";
import "@babylonjs/core/Engines/Extensions/engine.dynamicTexture.js";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js";
import "@babylonjs/core/Meshes/instancedMesh.js";
import "@babylonjs/core/Meshes/thinInstanceMesh.js";
import "@babylonjs/core/Particles/particleSystemComponent.js";
import "@babylonjs/core/Rendering/geometryBufferRendererSceneComponent.js";
import "@babylonjs/core/Rendering/outlineRenderer.js";
