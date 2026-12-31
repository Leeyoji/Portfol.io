import { useEffect, useRef } from 'react';

/** Moves keyboard focus into a flyout when it opens. Give the element `tabIndex={-1}`. */
export const useFocusOnMount = <T extends HTMLElement>() => {
  const ref = useRef<T>(null);

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);

  return ref;
};
