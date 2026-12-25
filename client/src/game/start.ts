/**
 * The game, built once behind the title and joined once per session. Its own lazily loaded chunk: Babylon and the
 * arena's physics are nearly all of the download.
 */
import { playerLook, sameWorn, World, wornGear, type Equipment, type WornGear } from "@infinite-tower/shared";
import { initPhysics } from "@infinite-tower/shared/fight";
import { createAudio } from "../audio/audio.js";
import type { Actions } from "../core/actions.js";
import { createBattle } from "../modes/battle/battle.js";
import { createOverworld } from "../modes/overworld/overworld.js";
import type { Settings } from "../settings/settings.js";
import type { UiState } from "../ui/state.js";
import { createDrawing } from "../visuals/visuals.js";
import { createGame, type Game } from "./game.js";

export async function prepareGame(ui: UiState, settings: Settings, actions: Actions): Promise<Game> {
  // Rapier loads here, behind the title, so a fight never waits for it.
  const physicsLoaded = initPhysics();
  const battle = createBattle({
    actions, settings, hud: ui.battle, skills: ui.skills, chant: ui.chant, panel: ui.panel,
    onLeave: () => game.leaveBattle(),
  });
  const overworld = createOverworld({
    world: new World(), actions, hud: ui.overworld, you: ui.you, camera: settings.camera,
  });
  const canvas = (id: string) => document.getElementById(id) as HTMLCanvasElement;
  const drawing = createDrawing(canvas("game"), canvas("overlay"), {
    look: () => {
      const { character } = ui.you.get();
      return character && playerLook(character);
    },
    worn: wornOf(ui),
    battle: battle.ctx,
    overworld: overworld.state,
  });
  const audio = createAudio({
    volumes: settings.audio, notifications: ui.notifications, battle: battle.ctx, overworld: overworld.state,
  });
  const game = createGame({ drawing, audio, actions, ui, settings, battle, overworld });
  await physicsLoaded;
  return game;
}

/** What you wear, kept the same object while what shows doesn't change. */
function wornOf(ui: UiState): () => WornGear {
  let from: Equipment | null = null, worn: WornGear = {};
  return () => {
    const { equipment } = ui.you.get().gear;
    if (equipment === from) return worn;
    from = equipment;
    const now = wornGear(equipment);
    if (!sameWorn(now, worn)) worn = now;
    return worn;
  };
}
