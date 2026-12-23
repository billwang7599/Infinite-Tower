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

/** Dev only: `?cloudsAt=<seconds>` holds the clouds where they are that many seconds in, so pictures repeat. */
export const cloudsHeldAt: number | null = (() => {
  if (typeof location === "undefined" || !import.meta.env?.DEV) return null;
  const v = new URLSearchParams(location.search).get("cloudsAt");
  return v === null || Number.isNaN(Number(v)) ? null : Number(v);
})();

/** Dev only: the scenes the atmosphere runs in, as `window.lightScenes`, for probing lights from the console. */
export function exposeScene(scene: object): void {
  if (typeof window === "undefined" || !import.meta.env?.DEV) return;
  const w = window as unknown as { lightScenes?: object[] };
  (w.lightScenes ??= []).push(scene);
}
