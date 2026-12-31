'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useOSStore } from '@/store/useOSStore';
import { AppId } from '@/types/os';
import { AppIcon } from '@/components/common/AppIcon';
import { TASKBAR_HEIGHT, taskViewLayout } from '@/lib/layout';

/**
 * Overview backdrop and window labels. The windows themselves fly into their
 * grid slots from WindowFrame, so what you see are the live apps.
 */
export const TaskView: React.FC = () => {
  const open = useOSStore((s) => s.taskViewOpen);
  const windows = useOSStore((s) => s.windows);
  const { setTaskViewOpen, closeApp, focusApp } = useOSStore.getState();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setTaskViewOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setTaskViewOpen]);

  const slots = open ? taskViewLayout(windows) : {};
  const ids = Object.keys(slots) as AppId[];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="taskview"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="pointer-events-none fixed inset-x-0 top-0"
          style={{ bottom: TASKBAR_HEIGHT }}
        >
          {/* Dimmed desktop; clicking it closes Overview */}
          <button
            aria-label="Close Overview"
            onClick={() => setTaskViewOpen(false)}
            className="pointer-events-auto absolute inset-0 z-[9] cursor-default bg-desk/90"
          />

          {/* Window labels sit above each live window */}
          {ids.map((id) => {
            const slot = slots[id]!;
            return (
              <motion.div
                key={id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12, duration: 0.2 }}
                className="group pointer-events-auto absolute z-[8999] flex h-8 items-center gap-2 font-mono text-xs text-fg"
                style={{ left: slot.x, top: slot.y - 36, width: slot.width }}
              >
                <button
                  onClick={() => {
                    focusApp(id);
                    setTaskViewOpen(false);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <AppIcon appId={id} size={14} />
                  <span className="truncate">{windows[id].title}</span>
                </button>
                <button
                  aria-label={`Close ${windows[id].title}`}
                  onClick={() => closeApp(id)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center opacity-0 hover:bg-close hover:text-white focus-visible:opacity-100 group-hover:opacity-100"
                >
                  <X size={14} />
                </button>
              </motion.div>
            );
          })}

          {ids.length === 0 && (
            <p className="absolute inset-x-0 top-1/3 z-[8999] text-center font-mono text-sm text-fg-2">No open windows</p>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
