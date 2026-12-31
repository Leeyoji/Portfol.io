'use client';

import React, { createContext, useContext } from 'react';
import Image from 'next/image';
import { portfolioConfig } from '@/config/portfolio';
import { Picture, Pictures, WallpaperOption } from '@/types/os';

export const PicturesContext = createContext<Pictures>({ profile: null, projects: {}, gallery: [] });
export const usePictures = () => useContext(PicturesContext);

/** The built-in wallpapers, then every gallery picture. */
export const useWallpapers = (): WallpaperOption[] => [
  ...portfolioConfig.wallpapers,
  ...usePictures().gallery.map((picture) => ({ id: `picture:${picture.name}`, name: picture.name, eye: false, picture })),
];

interface FrameProps {
  picture: Picture | null | undefined;
  alt: string;
  /** Rendered width, for picking the right file size (the `sizes` attribute). */
  sizes: string;
  /** Where the file goes. Shown in the empty frame while developing; visitors never see it. */
  path?: string;
  className?: string;
  eager?: boolean;
  /** Show all of the picture instead of filling the frame. */
  whole?: boolean;
}

/** A bordered picture that fills its frame. With no picture it renders nothing on the live site. */
export const Frame: React.FC<FrameProps> = ({ picture, alt, sizes, path, className = '', eager, whole }) => {
  if (picture) {
    return (
      <span className={`relative block overflow-hidden border border-window-stroke bg-bar ${className}`}>
        <Image src={picture.src} alt={alt} fill sizes={sizes} loading={eager ? 'eager' : 'lazy'} className={whole ? 'object-contain' : 'object-cover'} />
      </span>
    );
  }
  if (process.env.NODE_ENV !== 'development' || !path) return null;
  return (
    <span
      className={`flex items-center justify-center overflow-hidden border border-dashed border-control-strong p-2 text-center font-mono text-xs leading-4 text-fg-2 [overflow-wrap:anywhere] ${className}`}
    >
      {path}
    </span>
  );
};
