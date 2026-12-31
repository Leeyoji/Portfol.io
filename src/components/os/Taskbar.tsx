'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useOSStore } from '@/store/useOSStore';
import { usePlayer } from '@/store/usePlayer';
import { AppId } from '@/types/os';
import { APPS, StartMenu } from '@/components/os/StartMenu';
import { CalendarFlyout, QuickSettings, QuickSettingsState } from '@/components/os/TrayFlyouts';
import { Toasts } from '@/components/os/Toasts';
import { TaskView } from '@/components/os/TaskView';
import { useMinuteClock } from '@/lib/useMinuteClock';
import { TASKBAR_HEIGHT } from '@/lib/layout';

type Flyout = 'start' | 'quick' | 'calendar' | null;

/** The portfol.io mark: the pixel eye on a 12x8 grid. Keep the size a multiple of 12 so it stays crisp. */
export const BrandMark: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={(size * 8) / 12} viewBox="0 0 12 8" aria-hidden="true" shapeRendering="crispEdges">
    <path fill="currentColor" d="M3 0h6v1h-6zM1 1h10v1h-10zM0 2h2v1h-2zM10 2h2v1h-2zM0 3h1v1h-1zM5 3h2v1h-2zM11 3h1v1h-1zM5 4h2v1h-2zM0 5h2v1h-2zM10 5h2v1h-2zM1 6h3v1h-3zM8 6h3v1h-3zM3 7h6v1h-6z" />
    <path fill="var(--accent)" d="M4 2h4v1h-4zM3 3h2v1h-2zM7 3h2v1h-2zM3 4h2v1h-2zM7 4h2v1h-2zM4 5h4v1h-4z" />
  </svg>
);

/** Task View glyph: two stacked windows. */
export const TaskViewGlyph = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none">
    <rect x="2.5" y="5.5" width="13" height="13" fill="currentColor" fillOpacity=".18" stroke="currentColor" />
    <rect x="8.5" y="2.5" width="13" height="13" className="fill-[var(--taskbar)]" stroke="currentColor" />
  </svg>
);

export const Taskbar: React.FC = () => {
  const [flyout, setFlyout] = useState<Flyout>(null);
  const [quick, setQuick] = useState<QuickSettingsState>({ nightLight: false, brightness: 100 });
  const now = useMinuteClock();
  const time = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const date = now.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

  /** The button that opened the current flyout, so Escape can hand focus back to it. */
  const triggerRef = useRef<HTMLElement | null>(null);

  const windows = useOSStore((s) => s.windows);
  const activeAppId = useOSStore((s) => s.activeAppId);
  const soundEnabled = useOSStore((s) => s.soundEnabled);
  const soundVolume = useOSStore((s) => s.soundVolume);
  const signedIn = useOSStore((s) => s.sessionPhase === 'desktop');
  const taskViewOpen = useOSStore((s) => s.taskViewOpen);
  const unreadCount = useOSStore((s) => s.unreadCount);
  const { openApp, focusApp, minimizeApp, setTaskViewOpen, markNotificationsRead } = useOSStore.getState();

  // Light dismiss: clicking anywhere outside an open flyout (or its button) closes it.
  useEffect(() => {
    if (!flyout) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-flyout]') || target.closest('[data-flyout-trigger]')) return;
      setFlyout(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setFlyout(null);
      triggerRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [flyout]);

  const toggle = (f: Exclude<Flyout, null>, trigger: HTMLElement) => {
    triggerRef.current = trigger;
    setFlyout((cur) => (cur === f ? null : f));
  };

  const handleAppClick = (appId: AppId) => {
    setFlyout(null);
    setTaskViewOpen(false);
    const win = windows[appId];
    if (!win.isOpen) openApp(appId);
    else if (win.isMinimized) focusApp(appId);
    else if (activeAppId === appId) minimizeApp(appId);
    else focusApp(appId);
  };

  const openCount = Object.values(windows).filter((w) => w.isOpen).length;
  const muted = !soundEnabled || soundVolume === 0;

  return (
    <>
      {/* Status bar: launcher and open windows on the left, tray on the right */}
      <div
        className="fixed inset-x-0 bottom-0 z-[9000] flex items-stretch justify-between border-t border-divider bg-bar font-mono text-xs text-fg"
        style={{ height: TASKBAR_HEIGHT, visibility: signedIn ? undefined : 'hidden' }}
      >
        <nav className="flex min-w-0 items-stretch" aria-label="Windows">
          <BarButton
            label="Launcher"
            active={flyout === 'start'}
            aria-expanded={flyout === 'start'}
            data-flyout-trigger
            onClick={(e) => toggle('start', e.currentTarget)}
          >
            <BrandMark />
          </BarButton>
          {APPS.filter(({ id }) => windows[id].isOpen).map(({ id, label }) => {
            const { isMinimized } = windows[id];
            const isActive = activeAppId === id && !isMinimized;
            return (
              <BarButton
                key={id}
                data-taskbar-app={id}
                label={isMinimized ? `${label}, minimized` : label}
                active={isActive}
                aria-pressed={isActive}
                onClick={() => handleAppClick(id)}
                className={isMinimized ? 'text-fg-3' : ''}
              >
                {label}
              </BarButton>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-stretch">
          {openCount > 1 && (
            <BarButton
              label="Overview"
              active={taskViewOpen}
              aria-pressed={taskViewOpen}
              onClick={() => {
                setFlyout(null);
                setTaskViewOpen(!taskViewOpen);
              }}
            >
              Overview
            </BarButton>
          )}
          <NowPlaying onOpen={() => openApp('music')} />
          <BarButton
            label="Quick settings"
            data-flyout-trigger
            aria-expanded={flyout === 'quick'}
            active={flyout === 'quick'}
            onClick={(e) => toggle('quick', e.currentTarget)}
          >
            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </BarButton>
          <BarButton
            label={`${date} ${time}, calendar and notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
            data-flyout-trigger
            aria-expanded={flyout === 'calendar'}
            active={flyout === 'calendar'}
            onClick={(e) => {
              markNotificationsRead();
              toggle('calendar', e.currentTarget);
            }}
          >
            {unreadCount > 0 && <span className="mr-2 bg-accent px-1 text-on-accent">{unreadCount}</span>}
            <span className="tabular-nums">{time}</span>
          </BarButton>
        </div>
      </div>

      <TaskView />
      <Toasts />

      <AnimatePresence>
        {flyout === 'start' && <StartMenu key="start" onClose={() => setFlyout(null)} />}
        {flyout === 'quick' && (
          <QuickSettings
            key="quick"
            state={quick}
            onChange={(patch) => setQuick((q) => ({ ...q, ...patch }))}
            onClose={() => setFlyout(null)}
          />
        )}
        {flyout === 'calendar' && <CalendarFlyout key="calendar" />}
      </AnimatePresence>

      {/* Night light and brightness actually tint the screen */}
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
    </>
  );
};

/** Play or pause, and what's on. Only there when there is music to play. */
const NowPlaying: React.FC<{ onOpen: () => void }> = ({ onOpen }) => {
  const { tracks, index, playing, toggle } = usePlayer();
  if (!tracks.length) return null;
  const track = tracks[index];
  return (
    <>
      <BarButton label={playing ? 'Pause music' : 'Play music'} onClick={toggle}>
        {playing ? <Pause size={14} /> : <Play size={14} />}
      </BarButton>
      <BarButton label={track ? `${track.title}, open Music` : 'Open Music'} onClick={onOpen} className="pl-1">
        <span className="max-w-[200px] truncate">{track ? track.title : 'Music'}</span>
      </BarButton>
    </>
  );
};

type BarButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  active?: boolean;
  'data-flyout-trigger'?: boolean;
  'data-taskbar-app'?: string;
};

/** A segment of the bar. The focused window is inverse video; an open flyout's trigger is only filled. */
const BarButton: React.FC<BarButtonProps> = ({ label, active, className = '', children, ...rest }) => (
  <button
    {...rest}
    aria-label={label}
    title={label}
    className={`flex min-w-0 items-center px-3 focus-visible:-outline-offset-2 ${
      !active
        ? `hover:bg-subtle-hover ${className}`
        : rest['data-taskbar-app']
          ? 'bg-accent text-on-accent'
          : 'bg-control-stroke'
    }`}
  >
    {children}
  </button>
);
