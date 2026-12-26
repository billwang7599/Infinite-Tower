import type { GameServer } from "@infinite-tower/shared";
import { keepFocus } from "../../components/noFocus.js";

interface ServerListProps {
  servers: GameServer[];
  picked: string | null;
  disabled: boolean;
  pick(socket: string): void;
}

export function ServerList({ servers, picked, disabled, pick }: ServerListProps) {
  return (
    <ul id="title-servers" aria-label="Servers" className="flex w-72 flex-col gap-1">
      {servers.map((server) => {
        const chosen = server.socket === picked;
        const full = server.players >= server.maxPlayers;
        return (
          <li key={server.socket}>
            <button
              type="button" aria-pressed={chosen} disabled={disabled} onMouseDown={keepFocus}
              onClick={() => pick(server.socket)}
              className={
                "flex w-full cursor-pointer items-center justify-between gap-3 bg-pit/55 px-3 py-2 text-sm "
                + "transition-[color,box-shadow] duration-150 disabled:cursor-default "
                + (chosen
                  ? "text-bone inset-ring inset-ring-bone/30 shadow-[inset_3px_0_0_var(--color-cinnabar)]"
                  : "text-bone/60 inset-ring inset-ring-bone/12 hover:text-bone hover:inset-ring-bone/30")
              }
            >
              <span className="flex items-center gap-2.5">
                <span aria-hidden className={`size-1.5 rounded-full ${full ? "bg-error" : "bg-ping-good"}`} />
                {server.name}
              </span>
              <span className={`tabular-nums ${full ? "text-error" : "text-bone/50"}`}>
                {full ? "Full" : `${server.players} / ${server.maxPlayers}`}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
