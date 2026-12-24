/** `?people=new` draws people and foes in the new style, those that have one (gfx/people/cast.ts). */
export const newPeopleIn = (search: string): boolean => new URLSearchParams(search).get("people") === "new";

export const NEW_PEOPLE = typeof location !== "undefined" && newPeopleIn(location.search);
