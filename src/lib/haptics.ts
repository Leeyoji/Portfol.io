/** A short vibration on devices that support it (most Android phones); a no-op elsewhere. */
export const haptic = (ms = 10) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // Some browsers throw when vibration is blocked by permissions policy.
  }
};
