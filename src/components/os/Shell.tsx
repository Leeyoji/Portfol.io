'use client';

import React, { useEffect, useSyncExternalStore } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { Desktop } from '@/components/os/Desktop';
import { Taskbar } from '@/components/os/Taskbar';
import { MobileShell } from '@/components/os/MobileShell';
import { LockScreen } from '@/components/os/LockScreen';
import { useOSStore } from '@/store/useOSStore';
import { portfolioConfig } from '@/config/portfolio';
import { usePlayer } from '@/store/usePlayer';
import { Pictures, Track } from '@/types/os';
import { PicturesContext, useWallpapers } from '@/components/common/Pictures';
import { LiveWallpaper } from '@/components/wallpaper/LiveWallpaper';

const MOBILE_QUERY = '(max-width: 767px)';

const subscribeToViewport = (onChange: () => void) => {
  const mq = window.matchMedia(MOBILE_QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
};
const noopSubscribe = () => () => {};

/** The chosen wallpaper, or the eye if that picture has since been removed. */
const Wallpaper = () => {
  const wallpapers = useWallpapers();
  const id = useOSStore((s) => s.wallpaperId);
  return <LiveWallpaper preset={wallpapers.find((w) => w.id === id) ?? wallpapers[0]} />;
};

export function Shell({ pictures, tracks }: { pictures: Pictures; tracks: Track[] }) {
  // Both are false during SSR, so the clocks and store-driven UI only render on the client.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const isMobile = useSyncExternalStore(
    subscribeToViewport,
    () => window.matchMedia(MOBILE_QUERY).matches,
    () => false
  );
  const theme = useOSStore((s) => s.theme);
  const accentId = useOSStore((s) => s.accentId);
  const phase = useOSStore((s) => s.sessionPhase);
  const awake = phase === 'desktop';

  useEffect(() => usePlayer.getState().setTracks(tracks), [tracks]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.accent = accentId;
  }, [theme, accentId]);

  if (!mounted) {
    return (
      <div className="h-dvh w-full bg-desk">
        <span className="sr-only">Loading…</span>
      </div>
    );
  }

  return (
    <PicturesContext value={pictures}>
      <MotionConfig reducedMotion="user">
        <div className="relative flex h-dvh w-full flex-col overflow-hidden text-fg">
          <h1 className="sr-only">
            {portfolioConfig.name}, {portfolioConfig.role}
          </h1>
          {/* One live wallpaper sits behind everything and plays the entrance. */}
          <Wallpaper />
          {/* Hidden (but still mounted) during the entrance and while locked, so open apps keep their state. */}
          <div
            className={`relative flex h-full w-full flex-col ${
              awake ? 'opacity-100 transition-opacity duration-500' : 'invisible opacity-0'
            }`}
          >
            {isMobile ? (
              <MobileShell />
            ) : (
              <>
                <Desktop />
                <Taskbar />
              </>
            )}
          </div>
          {/* The desktop stays mounted underneath, so locking never loses open apps. */}
          <AnimatePresence>{phase === 'locked' && <LockScreen key="session" />}</AnimatePresence>
        </div>
      </MotionConfig>
    </PicturesContext>
  );
}
