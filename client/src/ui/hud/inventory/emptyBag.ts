/**
 * The line under an empty bag. "Boars drop things" is a first-time hint: it's for a player whose story hasn't begun.
 * The questbook is the sign, since it's kept on every death, while the bag empties on one.
 */
export function emptyBagHint({ empty, questsKnown }: { empty: boolean; questsKnown: number }): string {
  return empty && questsKnown === 0 ? "Nothing in the bag yet. Boars sometimes drop things." : "";
}
