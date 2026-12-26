/** Small pictures as PNG files, read and written by the art scripts and their tests. */
import { readFileSync } from "node:fs";
import { crc32, deflateSync, inflateSync } from "node:zlib";

export interface Image {
  width: number;
  height: number;
  rgba: Uint8Array;
}

export function readPng(path: string): Image {
  const file = readFileSync(path);
  let width = 0, height = 0, depth = 0, type = 0, palette: Buffer | null = null, clear: Buffer | null = null;
  const data: Buffer[] = [];
  for (let at = 8; at < file.length;) {
    const length = file.readUInt32BE(at), kind = file.toString("latin1", at + 4, at + 8);
    const body = file.subarray(at + 8, at + 8 + length);
    if (kind === "IHDR") {
      width = body.readUInt32BE(0); height = body.readUInt32BE(4); depth = body[8]!; type = body[9]!;
      if (body[12]) throw new Error(`${path}: interlaced PNGs aren't read`);
    } else if (kind === "PLTE") palette = body;
    else if (kind === "tRNS") clear = body;
    else if (kind === "IDAT") data.push(body);
    at += 12 + length;
  }
  if (depth !== 8) throw new Error(`${path}: only 8-bit PNGs are read`);
  const channels = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[type];
  if (!channels) throw new Error(`${path}: PNG color type ${type}`);
  const raw = inflateSync(Buffer.concat(data)), stride = width * channels;
  const pixels = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]!;
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x]!;
      const a = x >= channels ? pixels[y * stride + x - channels]! : 0;
      const b = y > 0 ? pixels[(y - 1) * stride + x]! : 0;
      const c = x >= channels && y > 0 ? pixels[(y - 1) * stride + x - channels]! : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const predicted = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter]!;
      pixels[y * stride + x] = (v + predicted) & 255;
    }
  }
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const p = pixels.subarray(i * channels, (i + 1) * channels);
    const rgb = type === 3 ? [...palette!.subarray(p[0]! * 3, p[0]! * 3 + 3)]
      : channels < 3 ? [p[0]!, p[0]!, p[0]!] : [...p.subarray(0, 3)];
    const alpha = channels === 4 ? p[3]! : channels === 2 ? p[1]! : type === 3 ? clear?.[p[0]!] ?? 255 : 255;
    rgba.set([...rgb, alpha], i * 4);
  }
  return { width, height, rgba };
}

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function chunk(kind: string, body: Uint8Array): Buffer {
  const named = Buffer.concat([Buffer.from(kind, "latin1"), body]), size = Buffer.alloc(4), sum = Buffer.alloc(4);
  size.writeUInt32BE(body.length);
  sum.writeUInt32BE(crc32(named));
  return Buffer.concat([size, named, sum]);
}

/** As a palette, one byte a pixel: pixel art has few colours, so it's far smaller than full colour. */
export function writePng({ width, height, rgba }: Image): Buffer {
  const seen = new Map<number, number>(), pixels = Buffer.from(rgba), rows = Buffer.alloc(height * (width + 1));
  for (let i = 0; i < width * height; i++) {
    const colour = pixels.readUInt32BE(i * 4);
    if (!seen.has(colour)) seen.set(colour, seen.size);
    rows[i + Math.floor(i / width) + 1] = seen.get(colour)!;
  }
  if (seen.size > 256) throw new Error(`${seen.size} colours: 256 at most`);
  const colours = [...seen.keys()], header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 3], 8);
  return Buffer.concat([
    SIGNATURE, chunk("IHDR", header),
    chunk("PLTE", Buffer.from(colours.flatMap((c) => [c >>> 24, (c >>> 16) & 255, (c >>> 8) & 255]))),
    chunk("tRNS", Buffer.from(colours.map((c) => c & 255))),
    chunk("IDAT", deflateSync(rows, { level: 9 })), chunk("IEND", Buffer.alloc(0)),
  ]);
}
