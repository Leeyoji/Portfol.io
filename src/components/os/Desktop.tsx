'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useOSStore } from '@/store/useOSStore';
import { WindowFrame } from '@/components/os/WindowFrame';
import { FinderApp } from '@/components/apps/FinderApp';
import { preloadWorld, ProjectsApp } from '@/components/apps/ProjectsApp';
import { TerminalApp } from '@/components/apps/TerminalApp';
import { MusicApp } from '@/components/apps/MusicApp';
import { NotesApp } from '@/components/apps/NotesApp';
import { ResumeApp } from '@/components/apps/ResumeApp';
import { MessagesApp } from '@/components/apps/MessagesApp';
import { SettingsApp } from '@/components/apps/SettingsApp';
import { PixelText } from '@/components/common/PixelText';
import { HOME_APPS } from '@/components/os/StartMenu';
import { portfolioConfig } from '@/config/portfolio';
import { WIND_IN } from '@/lib/kamui';
import { EYE, TASKBAR_HEIGHT } from '@/lib/layout';

const MENU_WIDTH = 200;
const MENU_HEIGHT = 170;

export const Desktop: React.FC = () => {
  const awake = useOSStore((s) => s.sessionPhase === 'desktop');
  const warp = useOSStore((s) => s.warp);
  const snapPreview = useOSStore((s) => s.snapPreview);
  // The window being dragged is always the most recently focused, i.e. the highest z-index.
  const highestZ = useOSStore((s) => Math.max(...Object.values(s.windows).map((w) => w.zIndex)));
  const { openApp, resetAll, lock, refitWindows } = useOSStore.getState();
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.addEventListener('resize', refitWindows);
    return () => window.removeEventListener('resize', refitWindows);
  }, [refitWindows]);

  // Once the entrance has settled, get Projects ready. Not for visitors who asked their browser to save data.
  useEffect(() => {
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (!awake || connection?.saveData) return;
    const timer = window.setTimeout(preloadWorld, 1800);
    return () => window.clearTimeout(timer);
  }, [awake]);

  useEffect(() => {
    if (!contextMenu) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setContextMenu(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [contextMenu]);

  // Move focus into the menu when it opens so it can be driven from the keyboard.
  useEffect(() => {
    if (contextMenu) menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [contextMenu]);

  const onMenuKeyDown = (e: React.KeyboardEvent) => {
    const delta = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    const current = items.indexOf(document.activeElement as HTMLElement);
    items[(current + delta + items.length) % items.length]?.focus();
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({
      x: Math.min(e.clientX, window.innerWidth - MENU_WIDTH - 8),
      y: Math.min(e.clientY, window.innerHeight - TASKBAR_HEIGHT - MENU_HEIGHT - 8),
    });
  };

  const menuAction = (fn: () => void) => () => {
    fn();
    setContextMenu(null);
  };

  return (
    <main
      onContextMenu={handleContextMenu}
      onPointerDown={() => setContextMenu(null)}
      className="relative w-full overflow-hidden"
      style={{ height: `calc(100dvh - ${TASKBAR_HEIGHT}px)` }}
    >
      {/* Who this is and where to go, set straight onto the desk. */}
      <motion.div
        className="pointer-events-none absolute inset-0"
        style={{ originX: `${EYE.x * 100}vw`, originY: `${EYE.y * 100}vh` }}
        initial={false}
        // On the way into Projects it is wound into the eye with everything else.
        animate={warp ? { scale: 0, rotate: -200 } : { scale: 1, rotate: 0 }}
        transition={
          warp ? { duration: WIND_IN * 0.92, ease: [0.6, 0, 0.9, 0.5] } : { duration: 1, ease: [0.1, 0.7, 0.2, 1] }
        }
      >
      <div className="pointer-events-auto absolute bottom-10 left-10 w-[300px] font-mono">
        <p className="text-2xl font-medium leading-8">
          <PixelText text={portfolioConfig.name} play={awake} />
        </p>
        <p className="mt-1 text-sm text-fg-2">
          <PixelText text={portfolioConfig.role} play={awake} delay={180} />
        </p>
        <nav aria-label="Apps" className="-ml-2 mt-6 flex flex-col items-start">
          {HOME_APPS.map(({ id, label }, i) => (
            <button
              key={id}
              data-home-link
              onClick={() => openApp(id)}
              className="h-8 px-2 text-base hover:bg-accent hover:text-on-accent focus-visible:bg-accent focus-visible:text-on-accent focus-visible:outline-none"
            >
              <PixelText text={label} play={awake} delay={340 + i * 90} hover />
            </button>
          ))}
        </nav>
      </div>
      </motion.div>

      {/* Snap preview: shows where a dragged window will land */}
      <AnimatePresence>
        {snapPreview && (
          <motion.div
            key="snap-preview"
            initial={{ opacity: 0 }}
            animate={{
              opacity: 1,
              left: snapPreview.x + 6,
              top: snapPreview.y + 6,
              width: snapPreview.width - 12,
              height: snapPreview.height - 12,
            }}
            exit={{ opacity: 0, transition: { duration: 0.08 } }}
            transition={{ duration: 0.12, ease: [0.1, 0.9, 0.2, 1] }}
            className="pointer-events-none absolute border-2 border-accent bg-accent/15"
            style={{ zIndex: highestZ * 2 - 1 }}
          />
        )}
      </AnimatePresence>

      {/* Context menu */}
      <AnimatePresence>
        {contextMenu && (
          <motion.div
            ref={menuRef}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.08 }}
            role="menu"
            aria-label="Desktop"
            className="acrylic fixed z-[9999] py-1 font-mono text-sm text-fg"
            style={{ top: contextMenu.y, left: contextMenu.x, width: MENU_WIDTH }}
            onPointerDown={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={onMenuKeyDown}
          >
            <MenuItem label="Open Projects" onClick={menuAction(() => openApp('projects'))} />
            <MenuItem label="Open in Terminal" onClick={menuAction(() => openApp('terminal'))} />
            <div className="my-1 h-px bg-divider" />
            <MenuItem label="Personalize" onClick={menuAction(() => openApp('settings'))} />
            <div className="my-1 h-px bg-divider" />
            <MenuItem label="Lock" onClick={menuAction(lock)} />
            <MenuItem label="Reset windows" onClick={menuAction(resetAll)} />
          </motion.div>
        )}
      </AnimatePresence>

      <WindowFrame appId="finder">
        <FinderApp />
      </WindowFrame>
      <WindowFrame appId="projects">
        <ProjectsApp />
      </WindowFrame>
      <WindowFrame appId="music">
        <MusicApp />
      </WindowFrame>
      <WindowFrame appId="terminal">
        <TerminalApp />
      </WindowFrame>
      <WindowFrame appId="notes">
        <NotesApp />
      </WindowFrame>
      <WindowFrame appId="resume">
        <ResumeApp />
      </WindowFrame>
      <WindowFrame appId="messages">
        <MessagesApp />
      </WindowFrame>
      <WindowFrame appId="settings">
        <SettingsApp />
      </WindowFrame>
    </main>
  );
};

const MenuItem: React.FC<{ label: string; onClick: () => void }> = ({ label, onClick }) => (
  <button
    role="menuitem"
    onClick={onClick}
    className="flex h-8 w-full items-center px-3 text-left hover:bg-accent hover:text-on-accent focus-visible:bg-accent focus-visible:text-on-accent focus-visible:outline-none"
  >
    {label}
  </button>
);
