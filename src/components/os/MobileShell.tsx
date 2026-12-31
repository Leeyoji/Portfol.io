'use client';

import React, { useLayoutEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useOSStore } from '@/store/useOSStore';
import { portfolioConfig } from '@/config/portfolio';
import { AppId } from '@/types/os';
import { PixelText } from '@/components/common/PixelText';
import { APPS, HOME_APPS, TOOL_APPS } from '@/components/os/StartMenu';
import { FinderApp } from '@/components/apps/FinderApp';
import { ProjectsApp } from '@/components/apps/ProjectsApp';
import { TerminalApp } from '@/components/apps/TerminalApp';
import { MusicApp } from '@/components/apps/MusicApp';
import { NotesApp } from '@/components/apps/NotesApp';
import { ResumeApp } from '@/components/apps/ResumeApp';
import { MessagesApp } from '@/components/apps/MessagesApp';
import { SettingsApp } from '@/components/apps/SettingsApp';
import { Toasts } from '@/components/os/Toasts';
import { MobileAppPane, PaneMode } from '@/components/os/MobileAppPane';
import { MobileActionCenter, MobileQuickState } from '@/components/os/MobileActionCenter';
import { haptic } from '@/lib/haptics';
import { useMinuteClock } from '@/lib/useMinuteClock';


const APP_CONTENT: Record<AppId, React.ReactNode> = {
  finder: <FinderApp />,
  projects: <ProjectsApp />,
  music: <MusicApp />,
  terminal: <TerminalApp />,
  notes: <NotesApp />,
  resume: <ResumeApp />,
  messages: <MessagesApp />,
  settings: <SettingsApp />,
};

type Switcher = 'off' | 'entering' | 'on';

export const MobileShell: React.FC = () => {
  const now = useMinuteClock();
  const awake = useOSStore((s) => s.sessionPhase === 'desktop');
  const [switcher, setSwitcher] = useState<Switcher>('off');
  const [launch, setLaunch] = useState<{ id: AppId; rect: DOMRect } | null>(null);
  const [actionCenterOpen, setActionCenterOpen] = useState(false);
  const [quick, setQuick] = useState<MobileQuickState>({ nightLight: false, brightness: 100 });
  const reduced = useReducedMotion();

  const active = useOSStore((s) => s.activeMobileModal);
  const mobileApps = useOSStore((s) => s.mobileApps);
  const unread = useOSStore((s) => s.unreadCount);
  const { openMobileModal, closeMobileModal, closeMobileApp, closeAllMobileApps } = useOSStore.getState();

  // Center the current app's card when the carousel opens.
  useLayoutEffect(() => {
    if (switcher !== 'on') return;
    const target = active ?? mobileApps[0];
    document.querySelector(`[data-card="${target}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [switcher, active, mobileApps]);

  const launchApp = (id: AppId, e: React.MouseEvent<HTMLElement>) => {
    haptic();
    const icon = e.currentTarget.querySelector('[data-app-icon]') ?? e.currentTarget;
    setLaunch({ id, rect: icon.getBoundingClientRect() });
    openMobileModal(id);
  };

  const openSwitcher = () => {
    haptic(15);
    if (active && switcher === 'off') {
      setSwitcher('entering');
      window.setTimeout(() => setSwitcher('on'), reduced ? 0 : 300);
    } else {
      setSwitcher('on');
    }
  };

  const openFromCard = (id: AppId) => {
    haptic();
    document.querySelector(`[data-card="${id}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    window.setTimeout(
      () => {
        setLaunch(null);
        setSwitcher('off');
        openMobileModal(id);
      },
      reduced ? 0 : 220
    );
  };

  const exitSwitcher = () => {
    setSwitcher('off');
    closeMobileModal();
  };

  const modeFor = (id: AppId): PaneMode => {
    if (switcher === 'on') return 'card';
    if (id !== active) return 'background';
    return switcher === 'entering' ? 'shrinking' : 'active';
  };

  // Stable render order (so apps never remount); recency only changes the visual order of cards.
  const panes = APPS.map(({ id }) => id).filter((id) => mobileApps.includes(id));
  const recencyOrder = (id: AppId) => mobileApps.length - mobileApps.indexOf(id);

  return (
    <main className="relative flex h-full w-full flex-col overflow-hidden font-mono text-fg">
      {/* Status bar: tap or pull down for Action Center */}
      <motion.button
        onTap={() => setActionCenterOpen(true)}
        onPanEnd={(_, info) => info.offset.y > 30 && setActionCenterOpen(true)}
        className="relative z-10 flex h-[calc(2rem+env(safe-area-inset-top))] shrink-0 touch-none items-center justify-between px-4 pt-[env(safe-area-inset-top)] text-xs"
        aria-label={unread > 0 ? `Open Action Center, ${unread} unread` : 'Open Action Center'}
      >
        <span>{now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</span>
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="flex h-4 min-w-4 items-center justify-center bg-accent px-1 text-[10px] font-semibold text-on-accent"
          >
            {unread}
          </span>
        )}
      </motion.button>

      {/* The eye looks out of the space above; the menu sits within thumb reach. */}
      <div className="custom-scrollbar mt-auto min-h-0 overflow-y-auto px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <p className="text-2xl font-medium leading-8">
          <PixelText text={portfolioConfig.name} play={awake} />
        </p>
        <p className="mt-1 text-sm text-fg-2">{portfolioConfig.role}</p>
        <nav aria-label="Apps" className="-mx-2 mt-5 flex flex-col">
          {HOME_APPS.map(({ id, label }, i) => (
            <button
              key={id}
              onClick={(e) => launchApp(id, e)}
              className="flex h-11 items-center px-2 text-left text-base active:bg-accent active:text-on-accent"
            >
              <span data-mobile-icon={id}>
                <PixelText text={label} play={awake} delay={200 + i * 90} />
              </span>
            </button>
          ))}
          <div className="mt-1 flex gap-2">
            {TOOL_APPS.map(({ id, label }) => (
              <button
                key={id}
                onClick={(e) => launchApp(id, e)}
                className="h-11 px-2 text-sm text-fg-2 active:bg-accent active:text-on-accent"
              >
                <span data-mobile-icon={id}>{label}</span>
              </button>
            ))}
          </div>
          {mobileApps.length > 0 && (
            <button
              onClick={openSwitcher}
              className="mt-2 flex h-11 items-center border-t border-window-stroke px-2 text-left text-sm text-fg-2 active:bg-accent active:text-on-accent"
            >
              Recent apps ({mobileApps.length})
            </button>
          )}
        </nav>
      </div>

      {/* Open apps. In the carousel this container becomes a horizontal, snapping scroller. */}
      <AnimatePresence>
        {switcher === 'on' && (
          <motion.div
            key="switcher-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-desk/95"
          />
        )}
      </AnimatePresence>
      <div
        onClick={(e) => switcher === 'on' && e.target === e.currentTarget && exitSwitcher()}
        className={
          switcher === 'on'
            ? 'custom-scrollbar fixed inset-0 z-50 flex snap-x snap-mandatory items-center gap-[8vw] overflow-x-auto px-[19vw]'
            : 'contents'
        }
      >
        {panes.map((id) => (
          <MobileAppPane
            key={id}
            id={id}
            mode={modeFor(id)}
            order={recencyOrder(id)}
            launchFrom={launch?.id === id ? launch.rect : null}
            onHome={() => {
              haptic();
              closeMobileModal();
            }}
            onSwitcher={openSwitcher}
            onCardOpen={() => openFromCard(id)}
            onCardClose={() => {
              closeMobileApp(id);
              if (mobileApps.length <= 1) setSwitcher('off');
            }}
          >
            {APP_CONTENT[id]}
          </MobileAppPane>
        ))}
      </div>

      <AnimatePresence>
        {switcher === 'on' && (
          <motion.div
            key="switcher-chrome"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed inset-x-0 bottom-8 z-[55] flex flex-col items-center gap-3 text-sm"
          >
            {panes.length === 0 ? (
              <p className="text-fg-2">No recent apps</p>
            ) : (
              <p className="text-xs text-fg-2">Swipe a card up to close it</p>
            )}
            <div className="flex gap-2">
              {panes.length > 0 && (
                <button
                  onClick={() => {
                    haptic(20);
                    closeAllMobileApps();
                    setSwitcher('off');
                  }}
                  className="acrylic h-11 px-5 text-fg"
                >
                  Close all
                </button>
              )}
              <button onClick={exitSwitcher} className="acrylic h-11 px-5 text-fg">
                Home
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {actionCenterOpen && (
          <MobileActionCenter
            key="action-center"
            state={quick}
            onChange={(patch) => setQuick((q) => ({ ...q, ...patch }))}
            onClose={() => setActionCenterOpen(false)}
          />
        )}
      </AnimatePresence>

      <Toasts />

      {/* Night light and brightness tint the whole screen */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[10000] bg-[#ff9a3c] mix-blend-multiply transition-opacity duration-500"
        style={{ opacity: quick.nightLight ? 0.28 : 0 }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[10000] bg-black"
        style={{ opacity: ((100 - quick.brightness) / 100) * 0.7 }}
      />
    </main>
  );
};
