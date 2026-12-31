'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, ChevronUp, Moon, Settings, Sun, SunDim, Volume2, VolumeX } from 'lucide-react';
import { AppIcon, APP_METADATA } from '@/components/common/AppIcon';
import { useOSStore } from '@/store/useOSStore';
import { IconButton } from '@/components/common/Fluent';
import { useFocusOnMount } from '@/lib/useFocusOnMount';

const flyoutMotion = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 8, transition: { duration: 0.12, ease: 'easeIn' as const } },
  transition: { duration: 0.14, ease: [0.1, 0.9, 0.2, 1] as const },
};

/* ---------------- Quick settings ---------------- */

/** Screen tint and dimming. Volume lives in the store because the UI sounds read it. */
export interface QuickSettingsState {
  nightLight: boolean;
  brightness: number;
}

interface QuickSettingsProps {
  state: QuickSettingsState;
  onChange: (patch: Partial<QuickSettingsState>) => void;
  onClose: () => void;
}

export const QuickSettings: React.FC<QuickSettingsProps> = ({ state, onChange, onClose }) => {
  const theme = useOSStore((s) => s.theme);
  const soundEnabled = useOSStore((s) => s.soundEnabled);
  const soundVolume = useOSStore((s) => s.soundVolume);
  const { setTheme, toggleSound, setSoundVolume, openApp } = useOSStore.getState();
  const panelRef = useFocusOnMount<HTMLDivElement>();

  const muted = !soundEnabled || soundVolume === 0;
  const shownVolume = muted ? 0 : soundVolume;

  const tiles = [
    {
      label: 'Dark mode',
      icon: <Moon size={16} />,
      on: theme === 'dark',
      toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark'),
    },
    {
      label: 'Night light',
      icon: <SunDim size={16} />,
      on: state.nightLight,
      toggle: () => onChange({ nightLight: !state.nightLight }),
    },
  ];

  return (
    <div className="pointer-events-none fixed bottom-10 right-3 z-[9500]">
      <motion.div
        ref={panelRef}
        tabIndex={-1}
        data-flyout
        {...flyoutMotion}
        role="dialog"
        aria-label="Quick settings"
        className="acrylic pointer-events-auto w-[360px] overflow-hidden rounded-lg text-fg outline-none"
      >
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 px-5 pt-6">
          {tiles.map((t) => (
            <div key={t.label} className="flex min-w-0 flex-col items-center gap-2">
              <button
                onClick={t.toggle}
                aria-pressed={t.on}
                aria-label={t.label}
                className={`flex h-12 w-full items-center justify-center rounded transition-colors ${
                  t.on ? 'fluent-accent' : 'fluent-control'
                }`}
              >
                {t.icon}
              </button>
              <span className="w-full truncate text-center text-xs">{t.label}</span>
            </div>
          ))}
        </div>

        <div className="space-y-3 px-5 pb-5 pt-6">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center text-fg">
              <Sun size={16} />
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={state.brightness}
              aria-label="Brightness"
              onChange={(e) => onChange({ brightness: Number(e.target.value) })}
              className="fluent-slider"
              style={{ '--val': state.brightness } as React.CSSProperties}
            />
          </div>
          <div className="flex items-center gap-3">
            <IconButton
              onClick={toggleSound}
              aria-label={muted ? 'Unmute' : 'Mute'}
              title={muted ? 'Unmute' : 'Mute'}
            >
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </IconButton>
            <input
              type="range"
              min={0}
              max={100}
              value={shownVolume}
              aria-label="Volume"
              onChange={(e) => setSoundVolume(Number(e.target.value))}
              className="fluent-slider"
              style={{ '--val': shownVolume } as React.CSSProperties}
            />
          </div>
        </div>

        <footer
          className="flex h-12 items-center justify-end border-t border-divider px-5 text-xs"
          style={{ background: 'var(--acrylic-footer)' }}
        >
          <IconButton
            aria-label="All settings"
            title="All settings"
            onClick={() => {
              openApp('settings');
              onClose();
            }}
          >
            <Settings size={16} />
          </IconButton>
        </footer>
      </motion.div>
    </div>
  );
};

/* ---------------- Notifications + calendar ---------------- */

const WEEKDAYS = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 7 + i)); // 7 Jan 2024 is a Sunday
const weekdayShort = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
const weekdayLong = new Intl.DateTimeFormat(undefined, { weekday: 'long' });

const timeAgo = (t: number) => {
  const mins = Math.round((Date.now() - t) / 60000);
  return mins < 1
    ? 'Now'
    : mins < 60
      ? `${mins}m ago`
      : new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
};

export const CalendarFlyout: React.FC = () => {
  const notifications = useOSStore((s) => s.notifications);
  const { clearNotifications, openApp } = useOSStore.getState();
  const panelRef = useFocusOnMount<HTMLDivElement>();
  const today = new Date();
  const [view, setView] = useState({ year: today.getFullYear(), month: today.getMonth() });

  const first = new Date(view.year, view.month, 1);
  const leading = first.getDay();
  const weeks = Array.from({ length: 6 }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => new Date(view.year, view.month, w * 7 + d - leading + 1))
  );
  const monthLabel = first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  const shift = (delta: number) =>
    setView((v) => {
      const d = new Date(v.year, v.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  return (
    <div className="pointer-events-none fixed bottom-10 right-3 z-[9500] flex w-[334px] flex-col gap-3">
      <motion.div
        ref={panelRef}
        tabIndex={-1}
        data-flyout
        {...flyoutMotion}
        role="group"
        aria-label="Notifications"
        className="acrylic pointer-events-auto rounded-lg px-4 py-3 text-fg outline-none"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Notifications</h2>
          {notifications.length > 0 && (
            <button onClick={clearNotifications} className="rounded px-2 py-1 text-xs hover:bg-subtle-hover">
              Clear all
            </button>
          )}
        </div>
        {notifications.length === 0 ? (
          <p className="py-6 text-center text-sm text-fg-2">No new notifications</p>
        ) : (
          <ul className="custom-scrollbar mt-2 max-h-[260px] space-y-2 overflow-y-auto">
            {notifications.map((n) => (
              <li key={n.id}>
                <button
                  onClick={() => openApp(n.action?.appId ?? n.appId)}
                  className="w-full rounded border border-card-stroke bg-card p-3 text-left transition-colors hover:bg-subtle-hover"
                >
                  <span className="mb-1 flex items-center gap-2 text-xs text-fg-2">
                    <AppIcon appId={n.appId} size={14} />
                    <span className="flex-1">{APP_METADATA[n.appId].name}</span>
                    <span>{timeAgo(n.time)}</span>
                  </span>
                  <span className="block text-sm font-semibold">{n.title}</span>
                  <span className="block text-xs text-fg-2">{n.body}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </motion.div>

      <motion.div
        data-flyout
        {...flyoutMotion}
        className="acrylic pointer-events-auto overflow-hidden rounded-lg text-fg"
        role="group"
        aria-label="Calendar"
      >
        <div className="border-b border-divider px-4 py-3 text-sm font-semibold">
          {today.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
        </div>
        <div className="px-3 pb-3 pt-2">
          <div className="mb-1 flex items-center justify-between pl-2">
            <span className="text-sm font-semibold">{monthLabel}</span>
            <span className="flex">
              <IconButton aria-label="Previous month" onClick={() => shift(-1)}>
                <ChevronUp size={16} />
              </IconButton>
              <IconButton aria-label="Next month" onClick={() => shift(1)}>
                <ChevronDown size={16} />
              </IconButton>
            </span>
          </div>
          <table className="w-full table-fixed text-center text-xs">
            <caption className="sr-only">{monthLabel}</caption>
            <thead>
              <tr>
                {WEEKDAYS.map((d) => (
                  <th key={d.getDay()} scope="col" abbr={weekdayLong.format(d)} className="h-10 font-normal">
                    {weekdayShort.format(d)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((week) => (
                <tr key={week[0].toISOString()}>
                  {week.map((date) => {
                    const inMonth = date.getMonth() === view.month;
                    const isToday = date.toDateString() === today.toDateString();
                    return (
                      <td key={date.toISOString()} aria-current={isToday ? 'date' : undefined} className="h-10 p-0">
                        <span
                          className={`mx-auto flex h-8 w-9 items-center justify-center ${
                            isToday ? 'bg-accent font-semibold text-on-accent' : inMonth ? 'text-fg' : 'text-fg-3'
                          }`}
                        >
                          {date.getDate()}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
};
