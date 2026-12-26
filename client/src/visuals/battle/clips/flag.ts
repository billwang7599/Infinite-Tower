/** The Blender-made swing clips play where there's one, unless `?motion=code` asks for the swings made in code. */
export const motionClipsIn = (search: string): boolean => new URLSearchParams(search).get("motion") !== "code";
