import { flushSync } from 'react-dom';

type DocumentWithTransitions = Document & {
  startViewTransition?: (update: () => void) => unknown;
};

/**
 * Runs a UI update inside a View Transition so the browser cross-fades the
 * old and new screens. Falls back to an instant update where unsupported or
 * when the visitor prefers reduced motion.
 */
export const withViewTransition = (update: () => void) => {
  const doc = typeof document === 'undefined' ? null : (document as DocumentWithTransitions);
  const reduced =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!doc?.startViewTransition || reduced) {
    update();
    return;
  }
  doc.startViewTransition(() => flushSync(update));
};
