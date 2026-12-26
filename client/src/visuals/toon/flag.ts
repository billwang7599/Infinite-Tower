/** The cel look is on unless `?toon=0` asks for the fighters as they were drawn before it, for comparing. */
export const toonIn = (search: string): boolean => new URLSearchParams(search).get("toon") !== "0";

export const TOON_ON = typeof location === "undefined" || toonIn(location.search);
