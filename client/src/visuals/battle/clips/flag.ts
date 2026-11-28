/** `?motion=clip` plays the Blender-made swing clips where there's one; anything else, the swings made in code. */
export const motionClipsIn = (search: string): boolean => new URLSearchParams(search).get("motion") === "clip";
