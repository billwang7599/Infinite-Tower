/**
 * A fighter that can't be hurt again yet blinks out and back, so others see the window. Your own body doesn't: from
 * behind it would vanish from your view, and its hit flash already shows the hit.
 */
const BLINKS_PER_SEC = 8;

export const blinkedOut = (alive: boolean, invulnTime: number, own: boolean): boolean =>
  !own && alive && invulnTime > 0 && Math.floor(invulnTime * BLINKS_PER_SEC * 2) % 2 === 1;
