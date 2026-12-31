'use client';

import React, { useLayoutEffect, useRef } from 'react';
import { motion, animate, useMotionValue, useReducedMotion, MotionValue } from 'framer-motion';
import { ArrowLeft, LayoutGrid, X } from 'lucide-react';
import { AppId } from '@/types/os';
import { AppIcon, APP_METADATA } from '@/components/common/AppIcon';
import { haptic } from '@/lib/haptics';

export const CARD_SCALE = 0.62;

/**
 * active      full screen, interactive
 * background  zoomed back into its home-screen icon, hidden but still mounted
 * shrinking   on its way from full screen into the recent-apps carousel
 * card        a live card in the recent-apps carousel
 */
export type PaneMode = 'active' | 'background' | 'shrinking' | 'card';

interface MobileAppPaneProps {
  id: AppId;
  mode: PaneMode;
  order: number;
  /** Home-screen icon the app was just launched from, if any. */
  launchFrom: DOMRect | null;
  onHome: () => void;
  onSwitcher: () => void;
  onCardOpen: () => void;
  onCardClose: () => void;
  children: React.ReactNode;
}

export const MobileAppPane: React.FC<MobileAppPaneProps> = ({
  id,
  mode,
  order,
  launchFrom,
  onHome,
  onSwitcher,
  onCardOpen,
  onCardClose,
  children,
}) => {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const prevMode = useRef<PaneMode | null>(null);
  const dragged = useRef(false);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(1);
  const opacity = useMotionValue(1);
  const radius = useMotionValue(0);
  const card = mode === 'card';

  const spring = reduced ? { duration: 0 } : { type: 'spring' as const, stiffness: 300, damping: 32 };
  const run = (targets: [MotionValue<number>, number][], transition: object = spring) => {
    const controls = targets.map(([mv, v]) => animate(mv, v, transition));
    return () => controls.forEach((c) => c.stop());
  };

  // Layout effect so the starting pose is applied before the first paint.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const prev = prevMode.current;
    prevMode.current = mode;
    const W = window.innerWidth;
    const H = window.innerHeight;

    if (mode === 'card') {
      el.style.visibility = 'visible';
      x.set(0);
      y.set(0);
      scale.set(1);
      opacity.set(1);
      radius.set(0);
      return;
    }

    if (mode === 'shrinking') {
      return run([
        [x, 0],
        [y, 0],
        [scale, CARD_SCALE],
        [radius, 0],
      ]);
    }

    if (mode === 'active') {
      el.style.visibility = 'visible';
      if (prev !== 'active' && launchFrom) {
        const s = launchFrom.width / W;
        x.set(launchFrom.left + launchFrom.width / 2 - W / 2);
        y.set(launchFrom.top + launchFrom.height / 2 - H / 2);
        scale.set(s);
        
        opacity.set(0);
      } else if (prev === 'card') {
        scale.set(CARD_SCALE);
        radius.set(0);
        opacity.set(1);
      } else if (prev !== 'active') {
        scale.set(0.92);
        opacity.set(0);
      }
      return run([
        [x, 0],
        [y, 0],
        [scale, 1],
        [radius, 0],
        [opacity, 1],
      ]);
    }

    // background: fly back into the home-screen icon, then hide.
    if (prev === null || prev === 'card' || el.style.visibility === 'hidden') {
      el.style.visibility = 'hidden';
      opacity.set(0);
      return;
    }
    const icon = document.querySelector(`[data-mobile-icon="${id}"]`)?.getBoundingClientRect();
    const s = icon ? icon.width / W : 0.9;
    const stop = run(
      icon
        ? [
            [x, icon.left + icon.width / 2 - W / 2],
            [y, icon.top + icon.height / 2 - H / 2],
            [scale, s],
            
            [opacity, 0],
          ]
        : [
            [scale, 0.9],
            [opacity, 0],
          ],
      reduced ? { duration: 0 } : { duration: 0.34, ease: [0.4, 0, 0.2, 1] }
    );
    const timer = window.setTimeout(() => {
      if (prevMode.current === 'background') el.style.visibility = 'hidden';
    }, reduced ? 0 : 360);
    return () => {
      stop();
      window.clearTimeout(timer);
    };
    // The motion values are stable; only the mode drives this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  return (
    <div
      data-card={id}
      className={card ? 'relative shrink-0 snap-center' : 'contents'}
      style={card ? { order } : undefined}
    >
      {/* Real buttons, so cards can be opened and closed without swiping or tapping the card itself. */}
      {card && (
        <div className="absolute bottom-full left-0 right-0 mb-3 flex items-center gap-1 font-mono text-xs text-fg">
          <button
            onClick={onCardOpen}
            aria-label={`Open ${APP_METADATA[id].name}`}
            className="flex min-w-0 flex-1 items-center gap-2 rounded py-1 pr-2 text-left"
          >
            <AppIcon appId={id} size={20} />
            <span className="truncate">{APP_METADATA[id].name}</span>
          </button>
          <button
            onClick={onCardClose}
            aria-label={`Close ${APP_METADATA[id].name}`}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded hover:bg-subtle-hover"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <motion.div
        ref={ref}
        drag={card ? 'y' : false}
        dragConstraints={{ top: -1200, bottom: 0 }}
        dragElastic={0.08}
        dragMomentum={false}
        onPointerDown={() => {
          dragged.current = false;
        }}
        onDragStart={() => {
          dragged.current = true;
        }}
        onDragEnd={(_, info) => {
          if (info.offset.y < -110 || info.velocity.y < -600) {
            haptic();
            run([
              [y, -window.innerHeight],
              [opacity, 0],
            ], { duration: 0.22, ease: [0.4, 0, 1, 1] });
            window.setTimeout(onCardClose, 220);
          } else {
            run([[y, 0]]);
          }
        }}
        onTap={card ? () => !dragged.current && onCardOpen() : undefined}
        style={{ x, y, scale, opacity, borderRadius: radius }}
        className={
          card
            ? 'relative h-[62dvh] w-[62vw] overflow-hidden bg-mica text-fg border border-window-stroke'
            : 'fixed inset-0 z-50 overflow-hidden bg-mica text-fg'
        }
        inert={mode === 'background'}
      >
        <div
          inert={card}
          className={card ? 'pointer-events-none flex origin-top-left flex-col' : 'flex h-full w-full flex-col'}
          style={card ? { width: '100vw', height: '100dvh', transform: `scale(${CARD_SCALE})` } : undefined}
        >
          <div className="flex h-[calc(3rem+env(safe-area-inset-top))] shrink-0 items-center gap-2 px-2 pt-[env(safe-area-inset-top)]">
            <button
              onClick={onHome}
              aria-label="Home"
              className="flex h-11 w-11 items-center justify-center rounded hover:bg-subtle-hover"
            >
              <ArrowLeft size={18} />
            </button>
            <AppIcon appId={id} size={16} />
            <span className="flex-1 text-xs">{APP_METADATA[id].name}</span>
            <button
              onClick={onSwitcher}
              aria-label="Recent apps"
              className="flex h-11 w-11 items-center justify-center rounded hover:bg-subtle-hover"
            >
              <LayoutGrid size={18} />
            </button>
          </div>

          <div className="relative min-h-0 flex-1 overflow-auto font-sans">{children}</div>

          {/* Gesture bar: swipe up to go home, keep going for recent apps */}
          <motion.div
            onPan={(_, info) => {
              const dy = Math.min(0, info.offset.y);
              y.set(dy);
              scale.set(Math.max(0.55, 1 + (dy / window.innerHeight) * 0.8));
              
            }}
            onPanEnd={(_, info) => {
              if (info.offset.y < -window.innerHeight * 0.3) onSwitcher();
              else if (info.offset.y < -60 || info.velocity.y < -500) onHome();
              else
                run([
                  [y, 0],
                  [scale, 1],
                  [radius, 0],
                ]);
            }}
            className="flex h-[calc(1.5rem+env(safe-area-inset-bottom))] shrink-0 touch-none items-center justify-center pb-[env(safe-area-inset-bottom)]"
            aria-hidden="true"
          >
            <span className="h-1 w-32 bg-fg-3" />
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
};
