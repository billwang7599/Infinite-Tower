/** Who stands on which end of the box: you on the left, whoever you're talking to on the right, face to face. */
export type Who = "you" | "them";
export type Side = "left" | "right";

export const SIDE_OF: Readonly<Record<Who, Side>> = { you: "left", them: "right" };

/** Every bust is drawn facing the screen's left, so only one on the left has to be turned to face the other. */
export const isMirrored = (who: Who): boolean => SIDE_OF[who] === "left";
