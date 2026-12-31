'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

const DUST = '█▓▒░';

/**
 * Text that settles out of pixel dust, left to right. It plays when `play` turns true and again
 * whenever the pointer enters it. The real words are always there for screen readers and layout.
 */
export const PixelText: React.FC<{ text: string; play?: boolean; delay?: number; hover?: boolean }> = ({
  text,
  play = true,
  delay = 0,
  hover = false,
}) => {
  const reduced = useReducedMotion();
  const [settled, setSettled] = useState(play && !reduced ? -1 : text.length);
  const timer = useRef(0);

  const run = useCallback(
    (wait: number) => {
      window.clearInterval(timer.current);
      const started = performance.now() + wait;
      const perLetter = Math.max(14, Math.min(38, 420 / text.length));
      timer.current = window.setInterval(() => {
        const at = Math.floor((performance.now() - started) / perLetter);
        setSettled(Math.min(at, text.length));
        if (at >= text.length) window.clearInterval(timer.current);
      }, 30);
    },
    [text]
  );

  useEffect(() => {
    if (play && !reduced) run(delay);
    return () => window.clearInterval(timer.current);
  }, [play, delay, reduced, run]);

  const done = settled >= text.length;
  return (
    <span className="relative inline-block" onPointerEnter={hover && !reduced ? () => run(0) : undefined}>
      <span className={done ? '' : 'opacity-0'}>{text}</span>
      {!done && (
        <span aria-hidden="true" className="absolute inset-0 whitespace-pre">
          {Array.from(text, (letter, i) =>
            i < settled ? letter : i < settled + 4 && letter !== ' ' ? DUST[(i * 7 + settled) % 4] : ' '
          ).join('')}
        </span>
      )}
    </span>
  );
};
