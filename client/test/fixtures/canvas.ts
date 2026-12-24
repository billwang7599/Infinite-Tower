import { AbstractEngine } from "@babylonjs/core";

// Node has no canvas: one that draws nothing is enough to build meshes that paint their own textures.
export function stubCanvas(): void {
  Object.assign(AbstractEngine, {
    _CreateCanvas: (width: number, height: number) => {
      const context: object = new Proxy({}, {
        get: (_, key) => key === "getImageData" || key === "createImageData"
          ? (...size: number[]) => {
            const [w, h] = key === "getImageData" ? [width, height] : [size[0] ?? width, size[1] ?? height];
            return { data: new Uint8ClampedArray(w * h * 4) };
          }
          : () => context,
        set: () => true,
      });
      return { width, height, getContext: () => context };
    },
  });
}
