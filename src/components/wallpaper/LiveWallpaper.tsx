'use client';

import React, { useEffect, useRef, useState } from 'react';
import { animate, MotionValue, motionValue } from 'framer-motion';
import { WallpaperOption } from '@/types/os';
import { useOSStore } from '@/store/useOSStore';
import { reducedMotion, WIND_IN } from '@/lib/kamui';
import { usePlayer } from '@/store/usePlayer';
import { DitheredPicture } from '@/components/wallpaper/DitheredPicture';
import { createInk } from '@/components/wallpaper/ink';
import { DitheredEye, EyeMotion, THIRD } from '@/components/wallpaper/DitheredEye';

/** The angle a number of thirds of a turn further on, so a blade always lands pointing straight up. */
const thirdsOn = (spin: MotionValue<number>, thirds: number) => (Math.floor(spin.get() / THIRD + 0.01) - thirds) * THIRD;

/** The entrance's spin: gathers speed until PEAK, then coasts to rest. The speed never jumps and never changes sign. */
const PEAK = 0.4;
const ramp = (x: number) => 2 * x ** 3 - x ** 4;
const spinCurve = (t: number) => (t < PEAK ? PEAK * ramp(t / PEAK) : 1 - (1 - PEAK) * ramp((1 - t) / (1 - PEAK)));

/** The eye's motion values, resting where the current session phase needs them. */
const useEyeMotion = (intro: boolean, awake: boolean): EyeMotion => {
  const [motion] = useState<EyeMotion>(() => ({
    open: motionValue(awake ? 1 : 0),
    zoom: motionValue(intro ? 1 : 0),
    awaken: motionValue(intro ? 0 : 1),
    spin: motionValue(0),
    twist: motionValue(0),
    suck: motionValue(0),
    smoke: motionValue(0),
    snap: motionValue(0),
  }));
  return motion;
};

/**
 * The desk with the pixel eye on it. The same eye plays the entrance every time the page opens:
 * it opens close up, three commas spin to a blur and slow down again as the Kamui pattern, and while
 * they slow the view glides back until the eye is in its place on the desktop.
 */
export const LiveWallpaper: React.FC<{ preset: WallpaperOption }> = ({ preset }) => {
  const phase = useOSStore((s) => s.sessionPhase);
  const motion = useEyeMotion(phase === 'intro', phase === 'desktop');
  const [ink] = useState(createInk);
  const { open } = motion;
  // Behind a window that fills the screen it rests, and leaves the computer to that window.
  const covered = useOSStore((s) => Object.values(s.windows).some((w) => w.isOpen && !w.isMinimized && w.isMaximized));
  const warp = useOSStore((s) => s.warp);
  const alive = phase === 'desktop' && preset.eye && !covered;
  const playing = usePlayer((s) => s.playing);
  const ambient = useOSStore((s) => s.ambientMotion);

  useEffect(() => {
    if (useOSStore.getState().sessionPhase !== 'intro') return;
    const { signIn } = useOSStore.getState();
    const { open, zoom, awaken, spin, smoke } = motion;
    if (reducedMotion()) {
      open.set(1);
      zoom.set(0);
      awaken.set(1);
      signIn();
      return;
    }

    const timers: number[] = [];
    let settling = 0;

    // One movement: a single spin, always the same way, and one glide back to the desk while it slows down.
    // Each value gets one animation from start to end, so nothing stops, restarts or turns round.
    const play = () => {
      // Black smoke on a white screen would hide the eye, so in light mode it stays close to the iris.
      const thick = useOSStore.getState().theme === 'light' ? 0.26 : 0.45;
      animate(open, 1, { duration: 0.5, ease: 'easeInOut' });
      animate(spin, -THIRD * 14, { delay: 0.25, duration: 3.3, ease: spinCurve });
      animate(awaken, 1, { delay: 0.25, duration: 1.5, ease: 'easeInOut' });
      animate(smoke, [0, thick, 0], { delay: 0.65, duration: 2.1, times: [0, 0.45, 1], ease: 'easeInOut' });
      animate(zoom, 0, { delay: 1.4, duration: 1.6, ease: [0.6, 0, 0.2, 1] });
      timers.push(
        window.setTimeout(() => ink.spray(0.8), 850),
        window.setTimeout(() => {
          stopListening();
          signIn();
        }, 2350)
      );
    };

    // While the page is still loading, frames get dropped and the opening would be skipped. Wait for a steady run of them.
    const settle = (since: number, before: number, steady: number) => {
      settling = requestAnimationFrame((now) => {
        const run = now - before < 40 ? steady + 1 : 0;
        if (run >= 8 || now - since > 1500) play();
        else settle(since, now, run);
      });
    };
    settle(performance.now(), performance.now(), 0);

    // The entrance is never a gate: any key or tap goes straight to the glide.
    const skip = () => {
      cancelAnimationFrame(settling);
      timers.forEach((timer) => window.clearTimeout(timer));
      const glide = { duration: 0.7, ease: [0.3, 0, 0.2, 1] } as const;
      animate(open, 1, { duration: 0.2 });
      animate(awaken, 1, { duration: 0.35 });
      animate(smoke, 0, { duration: 0.5 });
      animate(zoom, 0, glide);
      animate(spin, thirdsOn(spin, 4), { duration: 1.1, ease: [0.2, 0.6, 0.2, 1] });
      stopListening();
      timers.push(window.setTimeout(signIn, 350));
    };
    const stopListening = () => {
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
    };
    window.addEventListener('keydown', skip);
    window.addEventListener('pointerdown', skip);
    return () => {
      cancelAnimationFrame(settling);
      timers.forEach((timer) => window.clearTimeout(timer));
      stopListening();
    };
  }, [motion, ink]);

  // Asleep on the lock screen, awake on the desktop.
  const previous = useRef(phase);
  useEffect(() => {
    if (previous.current === phase) return;
    const fromIntro = previous.current === 'intro';
    previous.current = phase;
    if (!fromIntro) animate(open, phase === 'locked' ? 0 : 1, { duration: 0.3, ease: 'easeInOut' });
  }, [phase, open]);

  // Going into Projects: everything winds into the pupil. Coming back, it unwinds again.
  const warped = useRef(false);
  useEffect(() => {
    if (warped.current === warp) return;
    warped.current = warp;
    const { twist, suck, snap } = motion;
    const opening = useOSStore.getState().windows.projects.isOpen;
    suck.stop();
    twist.stop();
    if (warp && opening) {
      snap.set(1);
      animate(suck, 1, { duration: WIND_IN, ease: [0.6, 0, 0.85, 0.35] });
      animate(twist, 9, { duration: WIND_IN, ease: [0.5, 0, 0.85, 0.5] });
    } else if (warp || opening) {
      // Nobody can see it, so it only has to be in the right state.
      suck.set(warp ? 1 : 0);
      twist.set(warp ? 9 : 0);
      snap.set(warp ? 1 : 0);
    } else {
      animate(suck, 0, { duration: 0.95, ease: [0.1, 0.7, 0.2, 1] });
      animate(twist, 0, {
        duration: 1.15,
        ease: [0.1, 0.7, 0.2, 1],
        onComplete: () => {
          snap.set(0);
          ink.burst('iris', 0.45);
        },
      });
    }
  }, [warp, motion, ink]);

  // Awake, it blinks now and then, and sometimes comes back from a blink spinning.
  useEffect(() => {
    if (!alive || !ambient || reducedMotion()) return;
    const { spin } = motion;
    let timer = 0;
    const next = () => {
      timer = window.setTimeout(() => {
        animate(open, [1, 0, 1], { duration: 0.28, times: [0, 0.4, 1] });
        if (Math.random() < 0.5) animate(spin, thirdsOn(spin, 6), { duration: 1.4, ease: [0.3, 0, 0.1, 1] });
        next();
      }, 3500 + Math.random() * 4500);
    };
    next();
    return () => window.clearTimeout(timer);
  }, [alive, ambient, motion, open]);

  // Windows come out of the eye and go back into it (see WindowFrame): it spins and spits ink as they pass.
  useEffect(() => {
    if (!alive || reducedMotion()) return;
    const countOpen = (s: ReturnType<typeof useOSStore.getState>) => Object.values(s.windows).filter((w) => w.isOpen).length;
    return useOSStore.subscribe((state, before) => {
      if (state.windows === before.windows || state.warp) return;
      const change = countOpen(state) - countOpen(before);
      if (!change) return;
      const { spin } = motion;
      animate(spin, thirdsOn(spin, 7), { duration: 0.9, ease: [0.1, 0.6, 0.2, 1] });
      if (change > 0) ink.burst('iris', 0.45);
      else window.setTimeout(() => ink.burst('iris', 0.25), 240);
    });
  }, [alive, motion, ink]);

  // Pointing at a word in the menu turns the marks one notch.
  useEffect(() => {
    if (!alive || reducedMotion()) return;
    const onOver = (e: PointerEvent) => {
      const word = e.target instanceof Element && e.target.closest('[data-home-link]');
      if (!word || (e.relatedTarget instanceof Node && word.contains(e.relatedTarget))) return;
      animate(motion.spin, thirdsOn(motion.spin, 1), { duration: 0.45, ease: [0.2, 0.8, 0.2, 1] });
    };
    window.addEventListener('pointerover', onOver);
    return () => window.removeEventListener('pointerover', onOver);
  }, [alive, motion]);

  // On the bare desk the pointer trails ink, and a click splashes it.
  useEffect(() => {
    if (!alive || reducedMotion()) return;
    const onDesk = (e: PointerEvent) => e.target instanceof Element && e.target.tagName === 'MAIN';
    let from = { x: 0, y: 0 };
    const onPointerMove = (e: PointerEvent) => {
      if (!ambient || e.pointerType !== 'mouse' || !onDesk(e)) return;
      if (Math.abs(e.clientX - from.x) + Math.abs(e.clientY - from.y) < 34) return;
      from = { x: e.clientX, y: e.clientY };
      ink.trail(from.x, from.y);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 0 && onDesk(e)) ink.burst({ x: e.clientX, y: e.clientY }, 0.3);
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [alive, ambient, ink]);

  const hidden = !preset.eye && phase === 'desktop' && !warp;

  return (
    <div className="fixed inset-0 overflow-hidden bg-desk" aria-hidden="true">
      <div className={`absolute inset-0 transition-opacity duration-300 ${hidden ? 'opacity-0' : ''}`}>
        <DitheredEye motion={motion} ink={ink} alive={alive} hazy={alive && ambient && !warp} turning={alive && playing} />
      </div>
      {preset.picture && hidden && <DitheredPicture src={preset.picture.src} />}
    </div>
  );
};

/** A small, still preview for the picker. */
export const WallpaperThumb: React.FC<{ preset: WallpaperOption; className?: string }> = ({
  preset,
  className = '',
}) => (
  <span className={`relative block overflow-hidden bg-desk ${className}`} aria-hidden="true">
    {preset.eye && <DitheredEye still cell={2} />}
    {preset.picture && <DitheredPicture src={preset.picture.src} cell={2} />}
  </span>
);
