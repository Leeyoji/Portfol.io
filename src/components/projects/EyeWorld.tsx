'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createEyeScene, EyeScene, prepareEyeScene, SceneProject } from '@/components/projects/eyeScene';
import { useOSStore } from '@/store/useOSStore';

interface EyeWorldProps {
  projects: SceneProject[];
  /** Ids that match the current search, in order. */
  matches: string[];
  selected: string | null;
  /** The details are open, so the camera moves right up to the block. */
  close: boolean;
  /** False while nobody can see it. */
  running: boolean;
  /** The window is closing: wind the world back into the eye. */
  leaving: boolean;
  onArrive: () => void;
  onSelect: (id: string) => void;
  onOpen: () => void;
  /** The browser has no WebGL. */
  onUnsupported: () => void;
}

/** Get the slow parts ready while nothing is moving. */
export const prepare = prepareEyeScene;

const KEYS: Record<string, 'forward' | 'back' | 'left' | 'right' | 'turnLeft' | 'turnRight'> = {
  KeyW: 'forward',
  KeyS: 'back',
  KeyA: 'left',
  KeyD: 'right',
  ArrowUp: 'forward',
  ArrowDown: 'back',
  ArrowLeft: 'turnLeft',
  ArrowRight: 'turnRight',
};

/** How far the thumb has to go for full speed, in px. */
const STICK = 48;

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/**
 * The three.js view of the projects, and everything that moves you through it: keys, mouse and touch.
 * The buttons around it reach every project too, so nobody has to walk.
 */
export default function EyeWorld({ projects, matches, selected, close, running, leaving, ...handlers }: EyeWorldProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<EyeScene | null>(null);
  const latest = useRef({ ...handlers, selected, close, running });
  const [hint, setHint] = useState<'keys' | 'touch' | null>(null);
  const [stick, setStick] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  useEffect(() => {
    latest.current = { ...handlers, selected, close, running };
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let scene: EyeScene;
    try {
      scene = createEyeScene(host, projects, {
        selected: latest.current.selected,
        onNear: (id) => latest.current.onSelect(id),
        onArrive: () => latest.current.onArrive(),
        ambient: () => useOSStore.getState().ambientMotion,
      });
    } catch {
      latest.current.onUnsupported();
      return;
    }
    sceneRef.current = scene;
    const hintTimer = window.setTimeout(
      () => setHint(window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'),
      2600,
    );
    const moved = () => {
      window.clearTimeout(hintTimer);
      setHint(null);
    };

    /* ---- Keys. They work whenever Projects is the window in front and nobody is typing. */
    const held = new Set<string>();
    let fast = false;
    const applyKeys = () => {
      const on = (name: string) => (Array.from(held).some((code) => KEYS[code] === name) ? 1 : 0);
      scene.walk(on('right') - on('left'), on('forward') - on('back'), fast);
      scene.turn(on('turnRight') - on('turnLeft'));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const { close: reading, running: shown } = latest.current;
      if (!KEYS[e.code] || e.ctrlKey || e.metaKey || e.altKey || reading || !shown || isTyping(e.target)) return;
      if (useOSStore.getState().activeAppId !== 'projects') return;
      // Arrow keys belong to whichever control has focus, unless that is this view.
      const elsewhere = e.target !== document.body && !(e.target instanceof Element && e.target.contains(host));
      if (e.code.startsWith('Arrow') && elsewhere) return;
      e.preventDefault();
      scene.land();
      held.add(e.code);
      fast = e.shiftKey;
      applyKeys();
      moved();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') fast = false;
      if (held.delete(e.code) || e.key === 'Shift') applyKeys();
    };
    const release = () => {
      held.clear();
      applyKeys();
    };

    /* ---- Pointers. Drag to look, click to go; on touch the left side of the screen is a thumb stick. */
    const pointers = new Map<
      number,
      { x: number; y: number; startX: number; startY: number; walks: boolean; far: boolean }
    >();
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const box = host.getBoundingClientRect();
      const walks =
        e.pointerType === 'touch' &&
        e.clientX - box.left < box.width * 0.45 &&
        !Array.from(pointers.values()).some((p) => p.walks);
      pointers.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        startX: e.clientX,
        startY: e.clientY,
        walks,
        far: false,
      });
      host.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.startX;
      const dy = e.clientY - p.startY;
      if (!p.far && Math.abs(dx) + Math.abs(dy) < 8) return;
      p.far = true;
      moved();
      if (p.walks) {
        const reach = Math.max(1, Math.sqrt(dx * dx + dy * dy) / STICK);
        const at = { dx: dx / reach, dy: dy / reach };
        const box = host.getBoundingClientRect();
        setStick({ x: p.startX - box.left, y: p.startY - box.top, ...at });
        scene.walk(at.dx / STICK, -at.dy / STICK, reach > 1.7);
      } else scene.look(e.clientX - p.x, e.clientY - p.y);
      p.x = e.clientX;
      p.y = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      pointers.delete(e.pointerId);
      if (p.walks) {
        scene.walk(0, 0);
        setStick(null);
      }
      if (p.far || e.type === 'pointercancel') return;
      scene.land();
      moved();
      if (scene.tap(e.clientX, e.clientY)) latest.current.onOpen();
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      scene.push(-e.deltaY * 0.03);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', release);
    host.addEventListener('pointerdown', onDown);
    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerup', onUp);
    host.addEventListener('pointercancel', onUp);
    host.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.clearTimeout(hintTimer);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', release);
      host.removeEventListener('pointerdown', onDown);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerup', onUp);
      host.removeEventListener('pointercancel', onUp);
      host.removeEventListener('wheel', onWheel);
      sceneRef.current = null;
      scene.dispose();
    };
  }, [projects]);

  const key = matches.join();
  useEffect(() => {
    sceneRef.current?.setMatches(key ? key.split(',') : []);
    sceneRef.current?.select(selected);
  }, [key, selected, projects]);
  useEffect(() => {
    // Whatever was held down when the details opened is let go.
    if (close) {
      sceneRef.current?.walk(0, 0);
      sceneRef.current?.turn(0);
    }
    sceneRef.current?.dive(close);
  }, [close, projects]);
  useEffect(() => sceneRef.current?.setRunning(running), [running, projects]);
  useEffect(() => {
    if (leaving) sceneRef.current?.leave();
  }, [leaving]);

  return (
    <>
      <div ref={hostRef} className="absolute inset-0 cursor-grab touch-none select-none active:cursor-grabbing" />
      {stick && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-24 w-24 border-2 border-fg bg-mica"
          style={{ left: stick.x - 48, top: stick.y - 48 }}
        >
          <div
            className="absolute left-9 top-9 h-6 w-6 bg-fg"
            style={{ transform: `translate(${stick.dx * 0.75}px, ${stick.dy * 0.75}px)` }}
          />
        </div>
      )}
      {hint && !close && !leaving && (
        <p className="pointer-events-none absolute left-4 top-16 bg-mica max-md:top-28 px-3 py-1.5 font-mono text-xs text-fg">
          {hint === 'keys'
            ? 'WASD or arrow keys to walk, drag to look, click to go there'
            : 'Left thumb walks, right thumb looks, tap to go there'}
        </p>
      )}
    </>
  );
}
