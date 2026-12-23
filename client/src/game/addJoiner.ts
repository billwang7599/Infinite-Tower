import type { FightSetup, PlayerSetup } from "@infinite-tower/shared/fight";

/** Someone joined a fight that isn't built here yet: they come in after its enemies, as they did on the server. */
export function addJoiner(setup: FightSetup, player: PlayerSetup): void {
  setup.players.push(player);
  setup.joiners = (setup.joiners ?? 0) + 1;
}
