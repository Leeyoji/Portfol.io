'use client';

import React from 'react';
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { Button, IconButton } from '@/components/common/Fluent';
import { Frame } from '@/components/common/Pictures';
import { usePlayer } from '@/store/usePlayer';

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export const MusicApp: React.FC = () => {
  const { tracks, index, playing, time, duration, error, play, toggle, next, previous, seek } = usePlayer();

  if (!tracks.length) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-sm text-fg-2">
        <p>No music yet.</p>
        {process.env.NODE_ENV === 'development' && (
          <p>
            Drop songs into <span className="font-mono text-fg">public/music</span>, named like{' '}
            <span className="font-mono text-fg">Artist - Title.mp3</span>, and refresh.
          </p>
        )}
      </div>
    );
  }

  const track = tracks[Math.max(index, 0)];

  return (
    <div className="flex h-full flex-col text-fg">
      <div className="flex shrink-0 items-center gap-5 border-b border-divider p-5">
        <Frame picture={track.cover} alt="" sizes="112px" className="h-28 w-28 shrink-0" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-lg font-medium leading-7">{track.title}</h2>
          {track.artist && <p className="truncate text-sm text-fg-2">{track.artist}</p>}
          <div className="mt-3 flex items-center gap-3 font-mono text-xs tabular-nums text-fg-2">
            <span>{clock(time)}</span>
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={1}
              value={Math.min(time, duration || 1)}
              disabled={!duration}
              aria-label="Position in song"
              aria-valuetext={`${clock(time)} of ${clock(duration)}`}
              onChange={(e) => seek(Number(e.target.value))}
              className="fluent-slider min-w-0 flex-1"
              style={{ '--val': duration ? (time / duration) * 100 : 0 } as React.CSSProperties}
            />
            <span>{clock(duration)}</span>
          </div>
          <div className="mt-2 flex items-center gap-1">
            <IconButton aria-label="Previous song" onClick={previous}>
              <SkipBack size={16} />
            </IconButton>
            <Button variant="accent" aria-label={playing ? 'Pause' : 'Play'} onClick={toggle} className="w-12">
              {playing ? <Pause size={16} /> : <Play size={16} />}
            </Button>
            <IconButton aria-label="Next song" onClick={next}>
              <SkipForward size={16} />
            </IconButton>
          </div>
        </div>
      </div>

      <p role="status" className={error ? 'px-5 pt-3 text-sm text-critical' : 'sr-only'}>
        {error}
      </p>

      <ol aria-label="Songs" className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-2">
        {tracks.map((t, i) => (
          <li key={t.src}>
            <button
              onClick={() => (i === index ? toggle() : play(i))}
              aria-current={i === index ? 'true' : undefined}
              className={`flex min-h-10 w-full items-center gap-4 px-3 text-left text-sm ${
                i === index ? 'bg-control-stroke' : 'hover:bg-subtle-hover'
              }`}
            >
              <span className="w-5 shrink-0 text-right font-mono text-xs text-fg-2">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate">{t.title}</span>
              {t.artist && <span className="max-w-[40%] truncate text-xs text-fg-2">{t.artist}</span>}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
};
