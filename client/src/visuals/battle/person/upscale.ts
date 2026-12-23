import type { Picture } from "../../../gfx/look/art.js";

/**
 * Scale2x (EPX): each pixel becomes four, a corner taking its neighbours' colour where two of them agree, so pixel
 * art's diagonals and curves come out smooth and its colours stay exactly its own (no blur, no new tones).
 */
export function scale2x(pic: Picture): Picture {
  const { width: w, height: h, rgba } = pic, out = new Uint8ClampedArray(w * h * 16);
  const id = (x: number, y: number) => {
    const i = (Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4;
    return (rgba[i]! << 24 | rgba[i + 1]! << 16 | rgba[i + 2]! << 8 | rgba[i + 3]!) >>> 0;
  };
  const put = (x: number, y: number, from: [number, number]) => {
    const i = (Math.min(h - 1, Math.max(0, from[1])) * w + Math.min(w - 1, Math.max(0, from[0]))) * 4;
    out.set(rgba.subarray(i, i + 4), (y * w * 2 + x) * 4);
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = id(x, y - 1), b = id(x + 1, y), c = id(x - 1, y), d = id(x, y + 1);
    const self: [number, number] = [x, y];
    put(2 * x, 2 * y, c === a && c !== d && a !== b ? [x - 1, y] : self);
    put(2 * x + 1, 2 * y, a === b && a !== c && b !== d ? [x + 1, y] : self);
    put(2 * x, 2 * y + 1, d === c && d !== b && c !== a ? [x - 1, y] : self);
    put(2 * x + 1, 2 * y + 1, b === d && b !== a && d !== c ? [x + 1, y] : self);
  }
  return { width: w * 2, height: h * 2, rgba: out };
}

/**
 * A soft blur, [1 4 6 4 1] each way: Scale2x's stair-steps become ink-like curves, sampled smooth on the head. Flat
 * colour stays exactly as it was.
 */
export function soften(pic: Picture): Picture {
  const { width: w, height: h } = pic, K = [1, 4, 6, 4, 1];
  const pass = (src: Uint8ClampedArray, dx: number, dy: number): Uint8ClampedArray => {
    const out = new Uint8ClampedArray(src.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (let k = -2; k <= 2; k++) {
        const sx = Math.min(w - 1, Math.max(0, x + k * dx)), sy = Math.min(h - 1, Math.max(0, y + k * dy));
        sum += src[(sy * w + sx) * 4 + c]! * K[k + 2]!;
      }
      out[(y * w + x) * 4 + c] = Math.round(sum / 16);
    }
    return out;
  };
  return { width: w, height: h, rgba: pass(pass(pic.rgba, 1, 0), 0, 1) };
}
