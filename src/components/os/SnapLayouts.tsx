'use client';

import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { SNAP_LAYOUTS, Zone } from '@/lib/layout';

interface SnapLayoutsProps {
  onPick: (zone: Zone) => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
  /** Move keyboard focus to the first zone (set when opened from the keyboard). */
  focusFirst?: boolean;
  onClose?: () => void;
}

const menuItems = (root: HTMLElement | null) =>
  Array.from(root?.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]') ?? []);

/** What a zone is, for screen readers: "left 50%", "top right 50%". */
const describe = ([x, y, w, h]: Zone) => {
  const side = x + w / 2 < 0.4 ? 'left' : x + w / 2 > 0.6 ? 'right' : 'center';
  const row = h >= 1 ? '' : y + h / 2 < 0.5 ? 'top ' : 'bottom ';
  return `${row}${side} ${Math.round(w * 100)}%`;
};

/** Snap layouts flyout: opens on hover over the maximize button, or with ArrowDown on it. */
export const SnapLayouts: React.FC<SnapLayoutsProps> = ({
  onPick,
  onPointerEnter,
  onPointerLeave,
  focusFirst = false,
  onClose,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusFirst) menuItems(menuRef.current)[0]?.focus();
  }, [focusFirst]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose?.();
      return;
    }
    const delta =
      e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const items = menuItems(menuRef.current);
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    items[(current + delta + items.length) % items.length]?.focus();
  };

  return (
    <motion.div
      ref={menuRef}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
      transition={{ duration: 0.18, ease: [0.1, 0.9, 0.2, 1] }}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={onKeyDown}
      className="acrylic absolute right-8 top-[30px] z-50 grid grid-cols-3 gap-3 rounded-lg p-3"
      role="menu"
      aria-label="Snap layouts"
    >
      {SNAP_LAYOUTS.map((layout, i) => (
        <div key={i} className="relative h-[52px] w-[84px] rounded-md border border-control-stroke bg-control">
          {layout.map((zone, j) => (
            <button
              key={j}
              role="menuitem"
              aria-label={`Snap ${describe(zone)}, layout ${i + 1}`}
              onClick={() => onPick(zone)}
              className="absolute p-[2px]"
              style={{
                left: `${zone[0] * 100}%`,
                top: `${zone[1] * 100}%`,
                width: `${zone[2] * 100}%`,
                height: `${zone[3] * 100}%`,
              }}
            >
              <span className="block h-full w-full bg-fg-3/40 hover:bg-accent" />
            </button>
          ))}
        </div>
      ))}
    </motion.div>
  );
};
