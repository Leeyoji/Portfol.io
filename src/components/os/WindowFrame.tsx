'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  AnimatePresence,
  animate,
  useDragControls,
  useMotionValue,
  useReducedMotion,
} from 'framer-motion';
import { useOSStore } from '@/store/useOSStore';
import { AppId } from '@/types/os';
import { SnapLayouts } from '@/components/os/SnapLayouts';
import { COVER, WIND_IN, WIND_OUT } from '@/lib/kamui';
import { EYE, TASKBAR_HEIGHT, Zone, desktopSize, edgeZone, taskViewLayout, zoneToRect } from '@/lib/layout';

interface WindowFrameProps {
  appId: AppId;
  children: React.ReactNode;
}

const TITLEBAR_HEIGHT = 30;
const EASE_OUT = [0.1, 0.9, 0.2, 1] as const;
const EASE_IN = [0.7, 0, 0.84, 0] as const;

type ResizeEdge = 'e' | 's' | 'se';

/* Hairline caption glyphs (10px). */
const MinimizeGlyph = () => (
  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
    <path d="M0 5.5h10" stroke="currentColor" />
  </svg>
);
const MaximizeGlyph = () => (
  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
    <rect x="0.5" y="0.5" width="9" height="9" rx="1.5" fill="none" stroke="currentColor" />
  </svg>
);
const RestoreGlyph = () => (
  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
    <rect x="0.5" y="2.5" width="7" height="7" rx="1.2" fill="none" stroke="currentColor" />
    <path d="M2.5 0.5h5.5a1.5 1.5 0 0 1 1.5 1.5v5.5" fill="none" stroke="currentColor" />
  </svg>
);
const CloseGlyph = () => (
  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
    <path d="M0.5 0.5l9 9M9.5 0.5l-9 9" stroke="currentColor" />
  </svg>
);

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

export const WindowFrame: React.FC<WindowFrameProps> = ({ appId, children }) => {
  const windows = useOSStore((s) => s.windows);
  const windowState = windows[appId];
  const activeAppId = useOSStore((s) => s.activeAppId);
  const taskViewOpen = useOSStore((s) => s.taskViewOpen);
  const {
    closeApp,
    minimizeApp,
    maximizeApp,
    focusApp,
    updatePosition,
    updateSize,
    snapApp,
    setSnapPreview,
    detachForDrag,
    setTaskViewOpen,
  } = useOSStore.getState();

  const reduced = useReducedMotion();
  // Projects travels by itself (see lib/kamui), so its window only has to cover the desk while both are black.
  const travels = useOSStore((s) => appId === 'projects' && s.projectsView === 'world') && !reduced;
  const warp = useOSStore((s) => s.warp);
  const dragControls = useDragControls();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const lastZone = useRef('');
  const hoverTimer = useRef<number | undefined>(undefined);
  const resizeStart = useRef<{ px: number; py: number; w: number; h: number; edge: ResizeEdge } | null>(null);
  const [snapMenuOpen, setSnapMenuOpen] = useState(false);
  const [snapFocusFirst, setSnapFocusFirst] = useState(false);
  const maximizeRef = useRef<HTMLButtonElement>(null);

  const { isOpen, isMinimized, isMaximized, zIndex, position, size, minSize, title } = windowState;
  const isActive = activeAppId === appId && !isMinimized;
  const slot = taskViewOpen ? taskViewLayout(windows)[appId] : undefined;
  const slotKey = slot ? `${slot.x},${slot.y},${slot.scale}` : '';

  // Minimize into the taskbar icon, restore out of it, and fly into the Task View grid.
  useEffect(() => {
    const el = innerRef.current;
    const outer = outerRef.current;
    if (!el || !outer) return;
    const r = outer.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;

    if (slot) {
      el.style.visibility = 'visible';
      const controls = animate(
        el,
        { x: slot.x + slot.width / 2 - cx, y: slot.y + slot.height / 2 - cy, scale: slot.scale, opacity: 1 },
        reduced ? { duration: 0 } : { type: 'spring', stiffness: 280, damping: 30 }
      );
      return () => controls.stop();
    }

    if (isMinimized) {
      const icon = document.querySelector(`[data-taskbar-app="${appId}"]`)?.getBoundingClientRect();
      const controls = animate(
        el,
        {
          x: icon ? icon.left + icon.width / 2 - cx : 0,
          y: icon ? icon.top + icon.height / 2 - cy : r.height,
          scale: 0.08,
          opacity: 0,
        },
        reduced ? { duration: 0 } : { duration: 0.18, ease: EASE_IN }
      );
      controls.then(() => {
        const s = useOSStore.getState();
        if (s.windows[appId].isMinimized && !s.taskViewOpen) el.style.visibility = 'hidden';
      });
      return () => controls.stop();
    }

    el.style.visibility = 'visible';
    const controls = animate(
      el,
      { x: 0, y: 0, scale: 1, opacity: 1 },
      reduced ? { duration: 0 } : { duration: 0.2, ease: EASE_OUT }
    );
    return () => controls.stop();
    // slotKey captures the slot; position/size changes re-anchor the animation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMinimized, slotKey, isMaximized, position.x, position.y, size.width, size.height, appId, reduced]);

  // Keyboard users land inside a window when it opens, is restored, or becomes the active one.
  useEffect(() => {
    if (!isOpen || isMinimized || taskViewOpen || !isActive) return;
    const el = innerRef.current;
    if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
  }, [isOpen, isMinimized, taskViewOpen, isActive]);

  const commitDrag = () => {
    const maxX = window.innerWidth - 120;
    const maxY = window.innerHeight - TASKBAR_HEIGHT - TITLEBAR_HEIGHT;
    updatePosition(appId, {
      x: clamp(position.x + x.get(), 120 - size.width, maxX),
      y: clamp(position.y + y.get(), 0, maxY),
    });
    x.set(0);
    y.set(0);
  };

  const resetDrag = () => {
    x.set(0);
    y.set(0);
    lastZone.current = '';
  };

  const snapTo = (zone: Zone | 'max') => {
    resetDrag();
    setSnapPreview(null);
    if (zone === 'max') {
      if (!useOSStore.getState().windows[appId].isMaximized) maximizeApp(appId);
    } else {
      snapApp(appId, zoneToRect(zone));
    }
  };

  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const edge = e.currentTarget.dataset.edge as ResizeEdge;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    resizeStart.current = { px: e.clientX, py: e.clientY, w: size.width, h: size.height, edge };
  };
  const onResizeMove = (e: React.PointerEvent) => {
    const start = resizeStart.current;
    if (!start) return;
    const dx = e.clientX - start.px;
    const dy = e.clientY - start.py;
    updateSize(appId, {
      width: start.edge === 's' ? start.w : Math.max(minSize.width, start.w + dx),
      height: start.edge === 'e' ? start.h : Math.max(minSize.height, start.h + dy),
    });
  };
  const endResize = () => {
    resizeStart.current = null;
  };
  const resizeHandlers = { onPointerMove: onResizeMove, onPointerUp: endResize, onPointerCancel: endResize };

  const openSnapMenuSoon = () => {
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => {
      setSnapFocusFirst(false);
      setSnapMenuOpen(true);
    }, 450);
  };
  const closeSnapMenuSoon = () => {
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => setSnapMenuOpen(false), 250);
  };

  // Shrinking around the eye, wherever the window is, reads as being pulled into it.
  const eyeX = window.innerWidth * EYE.x - (isMaximized ? 0 : position.x);
  const eyeY = window.innerHeight * EYE.y - (isMaximized ? 0 : position.y);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={outerRef}
          key={appId}
          drag={!taskViewOpen}
          dragListener={false}
          dragControls={dragControls}
          dragMomentum={false}
          dragElastic={0}
          onDragStart={(_, info) => detachForDrag(appId, info.point.x - info.offset.x)}
          onDrag={(_, info) => {
            const zone = edgeZone(info.point.x, info.point.y);
            const key = zone ? JSON.stringify(zone) : '';
            if (key === lastZone.current) return;
            lastZone.current = key;
            setSnapPreview(
              zone === null ? null : zone === 'max' ? { x: 0, y: 0, ...desktopSize() } : zoneToRect(zone)
            );
          }}
          onDragEnd={(_, info) => {
            const zone = edgeZone(info.point.x, info.point.y);
            if (zone) snapTo(zone);
            else {
              setSnapPreview(null);
              lastZone.current = '';
              commitDrag();
            }
          }}
          onPointerDown={() => !taskViewOpen && focusApp(appId)}
          initial={travels ? { opacity: 0 } : { opacity: 0, scale: 0.02, rotate: 140 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          exit={
            travels
              ? { opacity: 0, transition: { delay: WIND_OUT, duration: COVER } }
              : {
                  opacity: 0,
                  scale: 0.02,
                  rotate: -140,
                  transition: { duration: 0.32, ease: EASE_IN, opacity: { delay: 0.22, duration: 0.1 } },
                }
          }
          transition={
            travels
              ? { duration: COVER, delay: warp ? WIND_IN - COVER : 0 }
              : { duration: 0.45, ease: [0.16, 0.8, 0.2, 1], opacity: { duration: 0.1 } }
          }
          className="absolute"
          aria-hidden={isMinimized && !taskViewOpen}
          style={{
            originX: `${eyeX}px`,
            originY: `${eyeY}px`,
            x: isMaximized ? 0 : x,
            y: isMaximized ? 0 : y,
            zIndex: zIndex * 2,
            left: isMaximized ? 0 : position.x,
            top: isMaximized ? 0 : position.y,
            width: isMaximized ? '100%' : size.width,
            height: isMaximized ? '100%' : size.height,
            maxWidth: '100%',
            maxHeight: '100%',
            pointerEvents: isMinimized && !taskViewOpen ? 'none' : 'auto',
          }}
        >
          {/* Minimized windows stay mounted so their state survives a restore. */}
          <div
            ref={innerRef}
            role="group"
            aria-label={title}
            tabIndex={-1}
            // The border shows which window has focus, so the container needs no ring of its own.
            className={`relative flex h-full w-full flex-col overflow-hidden text-fg outline-none ${
              isMaximized ? 'border-0' : `border-2 ${isActive ? 'border-accent' : 'border-window-stroke'}`
            } ${isActive ? 'mica-active' : 'mica-inactive'}`}
          >
            {/* Title bar */}
            <div
              onPointerDown={(e) => !taskViewOpen && dragControls.start(e)}
              onDoubleClick={() => maximizeApp(appId)}
              className="flex shrink-0 touch-none items-center justify-between"
              style={{ height: TITLEBAR_HEIGHT }}
            >
              <span className={`min-w-0 truncate pl-3 font-mono text-xs ${isActive ? 'text-fg' : 'text-fg-3'}`}>{title}</span>

              <div
                className={`flex h-full shrink-0 items-center ${isActive ? 'text-fg' : 'text-fg-3'}`}
                onPointerDown={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
              >
                <button
                  onClick={() => minimizeApp(appId)}
                  className="flex h-full w-8 items-center justify-center hover:bg-subtle-hover active:bg-subtle-press"
                  aria-label="Minimize"
                  title="Minimize"
                >
                  <MinimizeGlyph />
                </button>
                <button
                  ref={maximizeRef}
                  onClick={() => {
                    setSnapMenuOpen(false);
                    maximizeApp(appId);
                  }}
                  onKeyDown={(e) => {
                    // Keyboard route to the snap layouts that hovering opens for the mouse.
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setSnapFocusFirst(true);
                      setSnapMenuOpen(true);
                    }
                  }}
                  onPointerEnter={openSnapMenuSoon}
                  onPointerLeave={closeSnapMenuSoon}
                  className="flex h-full w-8 items-center justify-center hover:bg-subtle-hover active:bg-subtle-press"
                  aria-label={isMaximized ? 'Restore down' : 'Maximize'}
                  aria-haspopup="menu"
                  aria-expanded={snapMenuOpen}
                >
                  {isMaximized ? <RestoreGlyph /> : <MaximizeGlyph />}
                </button>
                <button
                  onClick={() => closeApp(appId)}
                  className="flex h-full w-8 items-center justify-center hover:bg-close hover:text-white active:bg-close/85"
                  aria-label="Close"
                  title="Close"
                >
                  <CloseGlyph />
                </button>
              </div>
            </div>

            {/* Window body */}
            <div className="relative min-h-0 flex-1 overflow-hidden" inert={taskViewOpen}>
              {children}
            </div>

            {/* In Task View the whole window becomes one big "switch to" target. */}
            {taskViewOpen && (
              <button
                aria-label={`Switch to ${title}`}
                onClick={() => {
                  focusApp(appId);
                  setTaskViewOpen(false);
                }}
                className="absolute inset-0 z-20 rounded-[inherit] outline-none ring-inset ring-accent hover:ring-4 focus-visible:ring-4"
              />
            )}
          </div>

          <AnimatePresence>
            {snapMenuOpen && !taskViewOpen && (
              <SnapLayouts
                focusFirst={snapFocusFirst}
                onClose={() => {
                  setSnapMenuOpen(false);
                  maximizeRef.current?.focus();
                }}
                onPick={(zone) => {
                  setSnapMenuOpen(false);
                  snapTo(zone);
                }}
                onPointerEnter={() => window.clearTimeout(hoverTimer.current)}
                onPointerLeave={closeSnapMenuSoon}
              />
            )}
          </AnimatePresence>

          {/* Resize handles */}
          {!isMaximized && !taskViewOpen && (
            <>
              <div
                className="absolute -right-1 bottom-2 top-2 w-2 cursor-ew-resize"
                data-edge="e"
                onPointerDown={startResize}
                {...resizeHandlers}
              />
              <div
                className="absolute -bottom-1 left-2 right-2 h-2 cursor-ns-resize"
                data-edge="s"
                onPointerDown={startResize}
                {...resizeHandlers}
              />
              <div
                className="absolute -bottom-1 -right-1 h-3 w-3 cursor-nwse-resize"
                data-edge="se"
                onPointerDown={startResize}
                {...resizeHandlers}
              />
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
