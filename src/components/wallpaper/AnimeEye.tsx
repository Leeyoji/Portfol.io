'use client';

import React, { useEffect, useId, useRef } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';

interface AnimeEyeProps {
  /** Iris gradient: rim, middle, center. */
  iris: [string, string, string];
  glow: string;
  /** A still eye for thumbnails: no tracking, no blinking. */
  still?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/* Lid geometry on a 1000×600 canvas. Inner corner left, outer corner right. */
const UPPER = 'M130 330 C 220 170, 420 108, 585 116 C 720 124, 822 186, 880 268';
const LOWER = 'M880 268 C 822 398, 684 468, 520 472 C 360 476, 222 422, 130 330';
const ALMOND = `${UPPER} ${LOWER.replace('M880 268', '')} Z`;
const CX = 505;
const CY = 302;

/** Maximum iris travel in canvas units. */
const TRAVEL_X = 78;
const TRAVEL_Y = 36;

export const AnimeEye: React.FC<AnimeEyeProps> = ({ iris, glow, still = false, className = '', style }) => {
  const uid = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement>(null);
  const reduced = useReducedMotion();
  const live = !still && !reduced;

  const lookX = useSpring(0, { stiffness: 140, damping: 18, mass: 0.6 });
  const lookY = useSpring(0, { stiffness: 140, damping: 18, mass: 0.6 });
  const pupil = useSpring(1, { stiffness: 120, damping: 14 });
  const lid = useMotionValue(1);
  // Highlights drift a little against the iris for depth.
  const glintX = useSpring(0, { stiffness: 90, damping: 20 });
  const glintY = useSpring(0, { stiffness: 90, damping: 20 });

  // Follow the pointer; wander on its own when nobody is moving it.
  useEffect(() => {
    if (!live) return;
    let lastMove = 0;
    const lookAt = (px: number, py: number) => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      const cx = rect.left + rect.width * (CX / 1000);
      const cy = rect.top + rect.height * (CY / 600);
      const nx = Math.max(-1, Math.min(1, (px - cx) / (window.innerWidth * 0.45)));
      const ny = Math.max(-1, Math.min(1, (py - cy) / (window.innerHeight * 0.45)));
      lookX.set(nx * TRAVEL_X);
      lookY.set(ny * TRAVEL_Y);
      glintX.set(nx * TRAVEL_X * 0.75);
      glintY.set(ny * TRAVEL_Y * 0.75);
      // Focus: the pupil tightens as the pointer nears the eye.
      const dist = Math.hypot(nx, ny);
      pupil.set(0.82 + Math.min(dist, 1) * 0.3);
    };
    const onMove = (e: PointerEvent) => {
      lastMove = Date.now();
      lookAt(e.clientX, e.clientY);
    };
    const wander = window.setInterval(() => {
      if (Date.now() - lastMove < 4000) return;
      lookAt(
        window.innerWidth * (0.15 + Math.random() * 0.7),
        window.innerHeight * (0.2 + Math.random() * 0.6)
      );
    }, 2600);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerdown', onMove);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove);
      window.clearInterval(wander);
    };
  }, [live, lookX, lookY, glintX, glintY, pupil]);

  // Blink at random intervals, sometimes twice.
  useEffect(() => {
    if (!live) return;
    let timer = 0;
    const blink = () => {
      const twice = Math.random() < 0.2;
      animate(lid, twice ? [1, 0.04, 1, 0.04, 1] : [1, 0.04, 1], {
        duration: twice ? 0.5 : 0.24,
        ease: 'easeInOut',
      });
      timer = window.setTimeout(blink, 2600 + Math.random() * 4200);
    };
    timer = window.setTimeout(blink, 1800);
    return () => window.clearTimeout(timer);
  }, [live, lid]);

  const g = (name: string) => `${uid}-${name}`;

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 1000 600"
      className={`pointer-events-none select-none ${className}`}
      style={style}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={g('glow')} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={glow} stopOpacity="0.55" />
          <stop offset="0.6" stopColor={glow} stopOpacity="0.12" />
          <stop offset="1" stopColor={glow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={g('sclera')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2236" />
          <stop offset="0.38" stopColor="#c9c0d8" />
          <stop offset="1" stopColor="#ece6f5" />
        </linearGradient>
        <radialGradient id={g('iris')} cx="50%" cy="66%" r="62%">
          <stop offset="0" stopColor={iris[2]} />
          <stop offset="0.42" stopColor={iris[1]} />
          <stop offset="0.82" stopColor={iris[0]} />
          <stop offset="1" stopColor="#05020a" />
        </radialGradient>
        <linearGradient id={g('lidshade')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#05020a" stopOpacity="0.9" />
          <stop offset="1" stopColor="#05020a" stopOpacity="0" />
        </linearGradient>
        <clipPath id={g('almond')}>
          <path d={ALMOND} />
        </clipPath>
      </defs>

      {/* Glow bleeding out of the eye */}
      <ellipse cx={CX} cy={CY} rx="480" ry="300" fill={`url(#${g('glow')})`} />

      <motion.g style={{ scaleY: lid, originX: '50%', originY: '55%' }}>
        <g clipPath={`url(#${g('almond')})`}>
          <path d={ALMOND} fill={`url(#${g('sclera')})`} />

          {/* Iris and pupil move together */}
          <motion.g style={{ x: lookX, y: lookY }}>
            <circle cx={CX} cy={CY} r="168" fill={`url(#${g('iris')})`} />
            <circle cx={CX} cy={CY} r="164" fill="none" stroke="#05020a" strokeWidth="10" opacity="0.85" />
            {/* Iris fibres */}
            <g stroke={iris[2]} strokeOpacity="0.16" strokeWidth="3" strokeLinecap="round">
              {Array.from({ length: 28 }, (_, i) => {
                const a = (i / 28) * Math.PI * 2;
                return (
                  <line
                    key={i}
                    x1={CX + Math.cos(a) * 74}
                    y1={CY + Math.sin(a) * 74}
                    x2={CX + Math.cos(a) * 150}
                    y2={CY + Math.sin(a) * 150}
                  />
                );
              })}
            </g>
            <motion.ellipse
              cx={CX}
              cy={CY}
              rx="60"
              ry="76"
              fill="#07030c"
              style={{ scale: pupil, originX: '50%', originY: '50%' }}
            />
          </motion.g>

          {/* Shadow cast by the upper lid */}
          <path d={`${UPPER} L880 330 C 700 240, 360 230, 130 390 Z`} fill={`url(#${g('lidshade')})`} />

          {/* Highlights */}
          <motion.g style={{ x: glintX, y: glintY }}>
            <ellipse cx="440" cy="236" rx="48" ry="34" fill="#fff" opacity="0.95" transform="rotate(-18 440 236)" />
            <circle cx="588" cy="368" r="15" fill="#fff" opacity="0.85" />
            <path d="M560 204 l7 -18 l7 18 l18 7 l-18 7 l-7 18 l-7 -18 l-18 -7 Z" fill="#fff" opacity="0.7" />
          </motion.g>
        </g>

        {/* Lash line with a winged outer corner */}
        <path d={UPPER} fill="none" stroke="#06030b" strokeWidth="24" strokeLinecap="round" />
        <path d="M842 232 C 892 226, 938 204, 972 170 C 952 222, 910 262, 872 286 Z" fill="#06030b" />
        <path d="M168 300 C 150 296, 128 300, 108 316 C 128 318, 146 322, 160 330 Z" fill="#06030b" />
        <g fill="#06030b">
          <path d="M300 186 l-24 -40 l40 30 Z" />
          <path d="M420 136 l-12 -42 l30 36 Z" />
          <path d="M700 140 l30 -40 l-6 46 Z" />
          <path d="M790 182 l44 -30 l-24 44 Z" />
        </g>
        {/* Lower lash and crease */}
        <path d="M880 268 C 822 398, 684 468, 520 472" fill="none" stroke="#06030b" strokeWidth="6" opacity="0.75" />
        <path d="M250 150 C 420 64, 690 70, 846 168" fill="none" stroke="#06030b" strokeWidth="5" opacity="0.4" />
      </motion.g>
    </svg>
  );
};
