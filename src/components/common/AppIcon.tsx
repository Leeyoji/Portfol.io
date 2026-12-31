'use client';

import React from 'react';
import {
  FileText,
  FolderOpen,
  LayoutGrid,
  LucideIcon,
  MessageCircle,
  Music,
  NotebookPen,
  Settings2,
  SquareTerminal,
  Trash2,
} from 'lucide-react';
import { AppId } from '@/types/os';

type IconId = AppId | 'trash';

interface AppIconProps {
  appId: IconId;
  className?: string;
  /** Rendered size in px. */
  size?: number;
}

export const APP_METADATA: Record<IconId, { name: string; glyph: LucideIcon }> = {
  projects: { name: 'Projects', glyph: LayoutGrid },
  music: { name: 'Music', glyph: Music },
  finder: { name: 'Files', glyph: FolderOpen },
  terminal: { name: 'Terminal', glyph: SquareTerminal },
  notes: { name: 'About', glyph: NotebookPen },
  resume: { name: 'Resume', glyph: FileText },
  messages: { name: 'Contact', glyph: MessageCircle },
  settings: { name: 'Settings', glyph: Settings2 },
  trash: { name: 'Bin', glyph: Trash2 },
};

/** A plain line glyph in the current text color. */
export const AppIcon: React.FC<AppIconProps> = ({ appId, className = '', size = 24 }) => {
  const { glyph: Glyph } = APP_METADATA[appId] ?? APP_METADATA.finder;
  return (
    <span
      data-app-icon
      aria-hidden="true"
      className={`inline-flex shrink-0 select-none items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <Glyph size={size} />
    </span>
  );
};
