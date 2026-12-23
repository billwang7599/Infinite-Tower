/**
 * Dev only: `?nolight=ao,soft,...` (or `?nolight=all`) turns the named lighting effects off, so the same running
 * game can be pictured and timed with and without each one, back to back. Production never reads the address.
 */
const asked: ReadonlySet<string> = (() => {
  if (typeof location === "undefined" || !import.meta.env?.DEV) return new Set<string>();
  return new Set((new URLSearchParams(location.search).get("nolight") ?? "").split(",").filter(Boolean));
})();

export function lightOff(effect: string): boolean {
  return asked.has("all") || asked.has(effect);
}
