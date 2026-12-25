/**
 * The drawing table for conversation portraits: shapes and lines given as a few points, put down on a small grid with
 * hard edges, one colour a pixel and nothing blended. Later marks cover earlier ones.
 */

/** Points as text, "x,y x,y ...": a curve runs through them all, but a point ending in `!` is a sharp corner. */
export type Path = string;
type Point = readonly [x: number, y: number];

/** The pixels a shape covers: 1 where it does. */
export type Mask = Uint8Array;

/** Straight pieces along each curved step. */
const STEPS = 10;

function parse(path: Path): { at: Point; sharp: boolean }[] {
  return path.trim().split(/\s+/).map((word) => {
    const sharp = word.endsWith("!");
    const [x, y] = (sharp ? word.slice(0, -1) : word).split(",").map(Number);
    if (x === undefined || y === undefined || !Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`Bad point "${word}"`);
    return { at: [x, y], sharp };
  });
}

/** The path as many short straight pieces (a Catmull-Rom curve, broken at its sharp points). */
export function trace(path: Path, closed: boolean): Point[] {
  const points = parse(path), n = points.length, out: Point[] = [];
  const get = (i: number) => points[closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i))]!;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = get(i), b = get(i + 1);
    const before = a.sharp ? a : get(i - 1), after = b.sharp ? b : get(i + 2);
    for (let step = 0; step < STEPS; step++) {
      const t = step / STEPS;
      const along = (k: 0 | 1) => {
        const p0 = before.at[k], p1 = a.at[k], p2 = b.at[k], p3 = after.at[k];
        return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3);
      };
      out.push([along(0), along(1)]);
    }
  }
  if (!closed) out.push(points[n - 1]!.at);
  return out;
}

export class Canvas {
  /** A colour each, row by row; null where nothing is drawn. */
  readonly pixels: (string | null)[];

  constructor(readonly width: number, readonly height: number) {
    this.pixels = new Array<string | null>(width * height).fill(null);
  }

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  /** What a closed outline covers: every pixel whose middle is inside it. */
  cover(outline: readonly Point[]): Mask {
    const mask = new Uint8Array(this.width * this.height), n = outline.length;
    for (let y = 0; y < this.height; y++) {
      const crossings: { x: number; way: number }[] = [], mid = y + 0.5;
      for (let i = 0; i < n; i++) {
        const [ax, ay] = outline[i]!, [bx, by] = outline[(i + 1) % n]!;
        if (ay <= mid === by <= mid) continue;
        crossings.push({ x: ax + ((mid - ay) / (by - ay)) * (bx - ax), way: by > ay ? 1 : -1 });
      }
      crossings.sort((a, b) => a.x - b.x);
      let winding = 0;
      crossings.forEach((from, i) => {
        winding += from.way;
        const to = crossings[i + 1];
        if (!to || winding === 0) return;
        const first = Math.max(0, Math.ceil(from.x - 0.5)), end = Math.min(this.width, Math.ceil(to.x - 0.5));
        for (let x = first; x < end; x++) mask[y * this.width + x] = 1;
      });
    }
    return mask;
  }

  paint(mask: Mask, colour: string, within?: Mask): Mask {
    mask.forEach((on, i) => { if (on && (!within || within[i])) this.pixels[i] = colour; });
    return mask;
  }

  /** A filled shape; `within` keeps it on top of an earlier one. */
  fill(path: Path, colour: string, within?: Mask): Mask {
    return this.paint(this.cover(trace(path, true)), colour, within);
  }

  dot(x: number, y: number, colour: string, within?: Mask): void {
    if (this.inside(x, y) && (!within || within[y * this.width + x])) this.pixels[y * this.width + x] = colour;
  }

  /** A line one pixel wide, with no doubled corners. */
  line(path: Path, colour: string, within?: Mask): void {
    const cells: [number, number][] = [];
    for (const [fx, fy] of trace(path, false)) {
      const to: [number, number] = [Math.floor(fx), Math.floor(fy)];
      for (let last = cells.at(-1); last; last = cells.at(-1)!) {
        const dx = to[0] - last[0], dy = to[1] - last[1];
        if (Math.max(Math.abs(dx), Math.abs(dy)) <= 1) break;
        cells.push([last[0] + Math.sign(dx), last[1] + Math.sign(dy)]);
      }
      const last = cells.at(-1);
      if (!last || last[0] !== to[0] || last[1] !== to[1]) cells.push(to);
    }
    for (let i = cells.length - 2; i > 0; i--) {
      const [ax, ay] = cells[i - 1]!, [bx, by] = cells[i + 1]!;
      if (Math.abs(ax - bx) === 1 && Math.abs(ay - by) === 1) cells.splice(i, 1);
    }
    for (const [x, y] of cells) this.dot(x, y, colour, within);
  }

  /** A shape's own outermost pixels (the picture's sides don't count), all round or only toward one side. */
  edge(mask: Mask, colour: string, sides: "all" | "left" | "right" | "down" = "all"): void {
    const ways = { left: [[-1, 0]], right: [[1, 0]], down: [[0, 1]], all: [[-1, 0], [1, 0], [0, -1], [0, 1]] }[sides];
    mask.forEach((on, i) => {
      if (!on) return;
      const x = i % this.width, y = Math.floor(i / this.width);
      if (ways.some(([dx, dy]) => this.inside(x + dx!, y + dy!) && !mask[(y + dy!) * this.width + x + dx!])) this.pixels[i] = colour;
    });
  }

  /** The outline against what's behind the whole figure: a shape's pixels that touch one with nothing drawn on it. */
  rim(mask: Mask, colour: string): void {
    const bare = (x: number, y: number) => this.inside(x, y) && this.pixels[y * this.width + x] === null;
    mask.forEach((on, i) => {
      const x = i % this.width, y = Math.floor(i / this.width);
      if (on && (bare(x - 1, y) || bare(x + 1, y) || bare(x, y - 1) || bare(x, y + 1))) this.pixels[i] = colour;
    });
  }

  /** Pixels placed by hand: a letter each, coloured by `key`; a dot or a space leaves what's there. */
  stamp(x: number, y: number, rows: readonly string[], key: Readonly<Record<string, string>>): void {
    rows.forEach((row, dy) => [...row].forEach((letter, dx) => {
      if (letter === "." || letter === " ") return;
      const colour = key[letter];
      if (!colour) throw new Error(`No colour for "${letter}"`);
      this.dot(x + dx, y + dy, colour);
    }));
  }
}
