import { useEffect, useState } from "react";

/**
 * A message's life on screen: it holds for `holdMs`, then is `leaving` (fading out) for `fadeMs`, then dismissed.
 * `leave()` (a notice's ×) and `pushedOut` (newer ones took its place) skip the hold; while `held` (out of sight)
 * the hold waits, and starts over once it's let go. `dismiss` must be stable.
 */
export function useFadeOut(
  id: number, dismiss: (id: number) => void, holdMs: number, fadeMs: number, pushedOut = false, held = false,
) {
  const [timedOut, setTimedOut] = useState(false);
  const leaving = pushedOut || timedOut;

  useEffect(() => {
    if (held && !leaving) return;
    const timer = leaving ? setTimeout(() => dismiss(id), fadeMs) : setTimeout(() => setTimedOut(true), holdMs);
    return () => clearTimeout(timer);
  }, [leaving, held, id, dismiss, holdMs, fadeMs]);

  return { leaving, leave: () => setTimedOut(true) };
}
