'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Moon, Sun, SunDim, Volume2, VolumeX } from 'lucide-react';
import { useOSStore } from '@/store/useOSStore';
import { AppIcon, APP_METADATA } from '@/components/common/AppIcon';
import { haptic } from '@/lib/haptics';
import { useFocusOnMount } from '@/lib/useFocusOnMount';

export interface MobileQuickState {
  nightLight: boolean;
  brightness: number;
}

interface MobileActionCenterProps {
  state: MobileQuickState;
  onChange: (patch: Partial<MobileQuickState>) => void;
  onClose: () => void;
}

/** Pull-down Action Center: quick toggles, brightness, and notifications. */
export const MobileActionCenter: React.FC<MobileActionCenterProps> = ({ state, onChange, onClose }) => {
  const theme = useOSStore((s) => s.theme);
  const soundEnabled = useOSStore((s) => s.soundEnabled);
  const notifications = useOSStore((s) => s.notifications);
  const { setTheme, toggleSound, clearNotifications, openApp, markNotificationsRead } = useOSStore.getState();
  const dialogRef = useFocusOnMount<HTMLDivElement>();

  const tiles = [
    {
      label: 'Sound',
      icon: soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />,
      on: soundEnabled,
      toggle: toggleSound,
    },
    {
      label: 'Dark mode',
      icon: <Moon size={18} />,
      on: theme === 'dark',
      toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark'),
    },
    {
      label: 'Night light',
      icon: <SunDim size={18} />,
      on: state.nightLight,
      toggle: () => onChange({ nightLight: !state.nightLight }),
    },
  ];

  return (
    <>
      <motion.button
        aria-label="Close Action Center"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[60] bg-black/40"
      />
      <motion.div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-label="Action Center"
        initial={{ y: '-100%' }}
        animate={{ y: 0 }}
        exit={{ y: '-100%', transition: { duration: 0.25, ease: [0.4, 0, 1, 1] } }}
        transition={{ type: 'spring', stiffness: 320, damping: 34 }}
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.6, bottom: 0.05 }}
        onDragEnd={(_, info) => {
          if (info.offset.y < -60 || info.velocity.y < -400) onClose();
        }}
        onAnimationComplete={markNotificationsRead}
        className="acrylic fixed inset-x-0 top-0 z-[61] max-h-[85dvh] overflow-hidden  px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))] text-fg outline-none"
      >
        <p className="mb-4 text-sm font-semibold">
          {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
        </p>

        <div className="grid grid-cols-3 gap-x-3 gap-y-3">
          {tiles.map((t) => (
            <button
              key={t.label}
              onClick={() => {
                haptic();
                t.toggle();
              }}
              aria-pressed={t.on}
              className={`flex h-[72px] flex-col items-start justify-between rounded-lg p-3 text-left text-xs transition-colors ${
                t.on ? 'fluent-accent' : 'fluent-control'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-3">
          <Sun size={18} />
          <input
            type="range"
            min={10}
            max={100}
            value={state.brightness}
            aria-label="Brightness"
            onChange={(e) => onChange({ brightness: Number(e.target.value) })}
            className="fluent-slider"
            style={{ '--val': ((state.brightness - 10) / 90) * 100 } as React.CSSProperties}
          />
        </div>

        <div className="mt-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Notifications</h2>
          {notifications.length > 0 && (
            <button onClick={clearNotifications} className="rounded px-2 py-1 text-xs hover:bg-subtle-hover">
              Clear all
            </button>
          )}
        </div>
        <ul className="custom-scrollbar mt-2 max-h-[28dvh] space-y-2 overflow-y-auto">
          {notifications.length === 0 && <li className="py-4 text-center text-sm text-fg-2">No new notifications</li>}
          {notifications.map((n) => (
            <li key={n.id}>
              <button
                onClick={() => {
                  onClose();
                  openApp(n.action?.appId ?? n.appId);
                }}
                className="w-full rounded-lg border border-card-stroke bg-card p-3 text-left"
              >
                <span className="mb-1 flex items-center gap-2 text-xs text-fg-2">
                  <AppIcon appId={n.appId} size={14} />
                  {APP_METADATA[n.appId].name}
                </span>
                <span className="block text-sm font-semibold">{n.title}</span>
                <span className="block text-xs text-fg-2">{n.body}</span>
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-3 flex justify-center">
          <span className="h-1 w-10 bg-fg-3" aria-hidden="true" />
        </div>
      </motion.div>
    </>
  );
};
