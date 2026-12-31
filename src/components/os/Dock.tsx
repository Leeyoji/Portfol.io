'use client';

import React, { useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform, MotionValue } from 'framer-motion';
import { useOSStore } from '@/store/useOSStore';
import { AppId } from '@/types/os';
import { AppIcon, APP_METADATA } from '@/components/common/AppIcon';

const DOCK_APPS: AppId[] = [
  'finder',
  'projects',
  'terminal',
  'notes',
  'resume',
  'messages',
  'settings',
];

interface DockItemProps {
  appId: AppId | 'trash';
  mouseX: MotionValue<number>;
}

const DockItem: React.FC<DockItemProps> = ({ appId, mouseX }) => {
  const [isBouncing, setIsBouncing] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const { windows, openApp, focusApp, minimizeApp, activeAppId } = useOSStore();

  const ref = React.useRef<HTMLDivElement>(null);

  const distance = useTransform<number, number>(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - bounds.x - bounds.width / 2;
  });

  const widthSync = useTransform<number, number>(distance, [-130, 0, 130], [48, 70, 48]);
  const width = useSpring(widthSync, { mass: 0.1, stiffness: 180, damping: 14 });

  const appMeta = APP_METADATA[appId];
  const windowState = appId !== 'trash' ? windows[appId as AppId] : null;
  const isOpen = windowState?.isOpen ?? false;
  const isMinimized = windowState?.isMinimized ?? false;
  const isActive = activeAppId === appId;

  const handleClick = () => {
    setIsBouncing(true);
    setTimeout(() => setIsBouncing(false), 600);

    if (appId === 'trash') {
      openApp('finder');
      return;
    }

    const id = appId as AppId;
    if (!isOpen) {
      openApp(id);
    } else if (isMinimized) {
      focusApp(id);
    } else if (isActive) {
      minimizeApp(id);
    } else {
      focusApp(id);
    }
  };

  return (
    <div
      ref={ref}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="relative flex flex-col items-center justify-end group select-none"
    >
      {/* Tooltip */}
      {isHovered && (
        <div className="absolute -top-10 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-white/15 text-white text-[11px] font-medium whitespace-nowrap shadow-xl backdrop-blur-md pointer-events-none animate-in fade-in zoom-in-95 duration-100">
          {appMeta.name}
        </div>
      )}

      {/* Dock Icon with magnification spring & bounce */}
      <motion.div
        style={{ width, height: width }}
        animate={isBouncing ? { y: [0, -18, 0, -8, 0] } : { y: 0 }}
        transition={{ duration: 0.55 }}
        onClick={handleClick}
        className="cursor-pointer flex items-center justify-center"
      >
        <AppIcon appId={appId} size={28} className="w-full h-full" />
      </motion.div>

      {/* Running indicator dot */}
      <div className="h-1.5 flex items-center justify-center mt-1">
        {isOpen && (
          <span
            className={`w-1 h-1 rounded-full transition-all ${
              isActive && !isMinimized ? 'bg-white w-2 shadow-sm' : 'bg-white/50'
            }`}
          />
        )}
      </div>
    </div>
  );
};

export const Dock: React.FC = () => {
  const mouseX = useMotionValue<number>(Infinity);

  return (
    <div className="fixed bottom-2 inset-x-0 z-40 flex justify-center pointer-events-none">
      <motion.div
        onMouseMove={(e) => mouseX.set(e.pageX)}
        onMouseLeave={() => mouseX.set(Infinity)}
        className="pointer-events-auto flex items-end gap-2 px-3 py-1.5 rounded-2xl bg-slate-950/40 border border-white/20 shadow-2xl backdrop-blur-3xl"
      >
        {DOCK_APPS.map((appId) => (
          <DockItem key={appId} appId={appId} mouseX={mouseX} />
        ))}

        {/* Separator */}
        <div className="h-10 w-px bg-white/20 mx-1 self-center" />

        <DockItem appId="trash" mouseX={mouseX} />
      </motion.div>
    </div>
  );
};
