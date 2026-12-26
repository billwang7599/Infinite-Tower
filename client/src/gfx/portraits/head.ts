/** The shape of the face on your conversation bust. */

/** A face given row by row, since at this size one pixel is a jaw corner: its top row, then the first and last pixel of each. */
export interface FaceRows { top: number; rows: string }

export const PLAYER_FACE: FaceRows = {
  top: 18,
  rows: `22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 22-43 21-43 21-43 21-43 22-43 22-43 22-43 22-43 22-42 22-42 22-41
    23-40 24-39 25-38 26-37 28-36 29-34`,
};

export const rowSpans = ({ rows }: FaceRows): (readonly [from: number, to: number])[] =>
  rows.trim().split(/\s+/).map((row) => row.split("-").map(Number) as [number, number]);
