'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useOSStore } from '@/store/useOSStore';
import { Toast } from '@/types/os';
import { AppIcon, APP_METADATA } from '@/components/common/AppIcon';
import { Button } from '@/components/common/Fluent';

const LIFETIME = 7000;
/** Toasts that carry a button stay longer, since the visitor has to read, decide and reach it. */
const LIFETIME_WITH_ACTION = 12000;

const ToastItem: React.FC<{ toast: Toast }> = ({ toast: t }) => {
  const { dismissToast, openApp } = useOSStore.getState();
  const [paused, setPaused] = useState(false);
  const remaining = useRef(t.action ? LIFETIME_WITH_ACTION : LIFETIME);

  // The countdown stops while the pointer or keyboard focus is on the toast.
  useEffect(() => {
    if (paused) return;
    const startedAt = Date.now();
    const timer = window.setTimeout(() => dismissToast(t.id), remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current -= Date.now() - startedAt;
    };
  }, [paused, t.id, dismissToast]);

  return (
    <motion.div
      layout
      initial={{ x: 400, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 400, opacity: 0, transition: { duration: 0.2, ease: [0.7, 0, 0.84, 0] } }}
      transition={{ type: 'spring', stiffness: 320, damping: 32 }}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
      }}
      className="acrylic pointer-events-auto rounded-lg p-4 text-fg"
    >
      <div className="mb-3 flex items-center gap-2 text-xs text-fg-2">
        <AppIcon appId={t.appId} size={16} />
        <span className="flex-1">{APP_METADATA[t.appId].name}</span>
        <button
          aria-label="Dismiss"
          onClick={() => dismissToast(t.id)}
          className="flex h-6 w-6 items-center justify-center rounded hover:bg-subtle-hover"
        >
          <X size={12} />
        </button>
      </div>
      <p className="text-sm font-semibold">{t.title}</p>
      <p className="text-sm text-fg-2">{t.body}</p>
      {t.action && (
        <Button
          className="mt-3 w-full"
          onClick={() => {
            openApp(t.action!.appId);
            dismissToast(t.id);
          }}
        >
          {t.action.label}
        </Button>
      )}
    </motion.div>
  );
};

/** Slide-in notifications above the dock. The live region stays mounted so new toasts are announced. */
export const Toasts: React.FC = () => {
  const toasts = useOSStore((s) => s.toasts);

  return (
    <div
      className="pointer-events-none fixed bottom-10 right-3 z-[9600] flex w-[364px] max-w-[calc(100vw-24px)] flex-col gap-3"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} />
        ))}
      </AnimatePresence>
    </div>
  );
};
