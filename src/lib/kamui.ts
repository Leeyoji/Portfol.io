/*
 * Travelling into and out of Projects, the way Kamui does it: everything winds into the pupil and is gone, then the
 * other place unwinds out of the same spot. The desk (LiveWallpaper, Desktop), the window (WindowFrame) and the world
 * (eyeScene) each play their part, so they share these times. In seconds.
 */

/** One side winding in, until nothing is left. */
export const WIND_IN = 0.75;
/** The window covering (or uncovering) the desk, while both are black. */
export const COVER = 0.12;
/** The world winding in on the way out. */
export const WIND_OUT = 0.62;

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
