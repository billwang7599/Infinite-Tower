/** The first floor's new art is on unless `?floor=0` asks for the overworld as it was drawn before it, for comparing. */
export const floorIn = (search: string): boolean => new URLSearchParams(search).get("floor") !== "0";

export const FLOOR_ON = typeof location === "undefined" || floorIn(location.search);
