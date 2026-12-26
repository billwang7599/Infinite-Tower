import { useEffect, useState } from "react";

const size = () => ({ width: innerWidth, height: innerHeight });

/** The whole window's size: this screen fills it, past the 16:9 stage the rest of the UI keeps to. */
export function useWindowSize(): { width: number; height: number } {
  const [now, setNow] = useState(size);
  useEffect(() => {
    const resized = () => setNow(size());
    addEventListener("resize", resized);
    return () => removeEventListener("resize", resized);
  }, []);
  return now;
}
