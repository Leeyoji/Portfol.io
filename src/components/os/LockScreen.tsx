'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useOSStore } from '@/store/useOSStore';
import { portfolioConfig } from '@/config/portfolio';
import { playSound } from '@/lib/sounds';
import { useMinuteClock } from '@/lib/useMinuteClock';

/**
 * Shown after Lock: any key, click, scroll or swipe unlocks.
 * The wallpaper behind it (see page.tsx) keeps its eye closed until then.
 */
export const LockScreen: React.FC = () => {
  const now = useMinuteClock();
  const [isTouch] = useState(() => window.matchMedia('(pointer: coarse)').matches);
  const done = useRef(false);

  const unlock = useCallback(() => {
    if (done.current) return;
    done.current = true;
    const { soundEnabled, soundVolume, signIn } = useOSStore.getState();
    if (soundEnabled) playSound('startup', soundVolume);
    signIn();
  }, []);

  useEffect(() => {
    // The key press that chose "Lock" is still travelling up to window when this mounts; ignore it.
    const mountedAt = performance.now();
    const onInput = (e: Event) => {
      if (e.timeStamp < mountedAt || (e instanceof KeyboardEvent && e.repeat)) return;
      unlock();
    };
    window.addEventListener('keydown', onInput);
    window.addEventListener('wheel', onInput, { passive: true });
    return () => {
      window.removeEventListener('keydown', onInput);
      window.removeEventListener('wheel', onInput);
    };
  }, [unlock]);

  return (
    <motion.button
      aria-label="Unlock"
      onClick={unlock}
      onPanEnd={(_, info) => info.offset.y < -60 && unlock()}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      className="fixed inset-0 z-[9800] flex cursor-default touch-none select-none flex-col items-start justify-end px-6 pb-12 text-left font-mono text-fg focus-visible:-outline-offset-4 md:px-10"
    >
      <span className="text-[clamp(56px,9vw,112px)] font-light leading-none tracking-[-0.05em]">
        {now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}
      </span>
      <span className="mt-4 text-sm text-fg-2">
        {now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
      </span>
      <span className="mt-8 text-sm">
        {portfolioConfig.name}, {portfolioConfig.role}
      </span>
      <span className="mt-1 text-sm text-accent-text">{isTouch ? 'Tap to unlock' : 'Press any key to unlock'}</span>
    </motion.button>
  );
};
