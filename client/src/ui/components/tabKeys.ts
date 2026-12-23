/** Which tab a key moves to from `current`, or null if the key isn't one tabs answer. Arrows wrap round. */
export function stepTab<T>(ids: readonly T[], current: T, key: string): T | null {
  const at = ids.indexOf(current);
  if (at < 0 || ids.length === 0) return null;
  switch (key) {
    case "ArrowRight": return ids[(at + 1) % ids.length]!;
    case "ArrowLeft": return ids[(at - 1 + ids.length) % ids.length]!;
    case "Home": return ids[0]!;
    case "End": return ids[ids.length - 1]!;
    default: return null;
  }
}
