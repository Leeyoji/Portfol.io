'use client';

import React, { useEffect, useRef } from 'react';
import { BAYER, cellFor, hex } from '@/components/wallpaper/DitheredEye';

/** A picture drawn in the same pixels as the eye: one tone on the desk, quiet enough to read text over. */
export const DitheredPicture: React.FC<{ src: string; cell?: number }> = ({ src, cell: fixedCell }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;
    const picture = new Image();

    const render = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height || !picture.naturalWidth) return;
      const cell = fixedCell ?? cellFor(width);
      const W = (canvas.width = Math.ceil(width / cell));
      const H = (canvas.height = Math.ceil(height / cell));
      const scale = Math.max(W / picture.naturalWidth, H / picture.naturalHeight);
      const w = picture.naturalWidth * scale;
      const h = picture.naturalHeight * scale;
      ctx.drawImage(picture, (W - w) / 2, (H - h) / 2, w, h);

      const image = ctx.getImageData(0, 0, W, H);
      const { data } = image;
      const tones = Float32Array.from({ length: W * H }, (_, i) =>
        (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) * (data[i * 4 + 3] / 255)
      );
      // Stretch the contrast, so dark and washed-out pictures both use the full range of dots.
      const sorted = Float32Array.from(tones).sort();
      const lo = sorted[Math.floor(sorted.length * 0.03)];
      const hi = sorted[Math.floor(sorted.length * 0.97)];
      const root = document.documentElement;
      const light = root.dataset.theme === 'light';
      const [r, g, b] = hex(getComputedStyle(root).getPropertyValue('--picture-ink'));
      tones.forEach((tone, i) => {
        const level = (tone - lo) / Math.max(hi - lo, 1);
        // Dots are lighter than the desk in the dark scheme and darker in the light one.
        const on = (light ? 1 - level : level) > BAYER[(Math.floor(i / W) & 3) * 4 + ((i % W) & 3)];
        data[i * 4] = r;
        data[i * 4 + 1] = g;
        data[i * 4 + 2] = b;
        data[i * 4 + 3] = on ? 255 : 0;
      });
      ctx.putImageData(image, 0, 0);
    };

    picture.onload = render;
    picture.src = src;
    const sizeObserver = new ResizeObserver(render);
    sizeObserver.observe(canvas);
    const schemeObserver = new MutationObserver(render);
    schemeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      picture.onload = null;
      sizeObserver.disconnect();
      schemeObserver.disconnect();
    };
  }, [src, fixedCell]);

  return <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full [image-rendering:pixelated]" />;
};
