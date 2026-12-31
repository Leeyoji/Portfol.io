import { create } from 'zustand';
import { Track } from '@/types/os';
import { useOSStore } from '@/store/useOSStore';

interface PlayerState {
  tracks: Track[];
  /** The track loaded in the player, playing or paused; -1 before anything has been played. */
  index: number;
  playing: boolean;
  time: number;
  duration: number;
  /** Set when a file can't be played. */
  error: string | null;

  setTracks: (tracks: Track[]) => void;
  play: (index: number) => void;
  toggle: () => void;
  next: () => void;
  previous: () => void;
  seek: (time: number) => void;
}

/** One audio element for the whole site, so music keeps playing while windows open and close. */
let audio: HTMLAudioElement | null = null;

export const usePlayer = create<PlayerState>()((set, get) => {
  const applyVolume = () => {
    const { soundEnabled, soundVolume } = useOSStore.getState();
    if (audio) audio.volume = soundEnabled ? soundVolume / 100 : 0;
  };

  const element = () => {
    if (audio) return audio;
    const el = (audio = new Audio());
    applyVolume();
    useOSStore.subscribe(applyVolume);
    el.addEventListener('play', () => set({ playing: true }));
    el.addEventListener('pause', () => set({ playing: false }));
    el.addEventListener('timeupdate', () => set({ time: el.currentTime }));
    el.addEventListener('durationchange', () => set({ duration: Number.isFinite(el.duration) ? el.duration : 0 }));
    el.addEventListener('ended', () => get().next());
    el.addEventListener('error', () => {
      const track = get().tracks[get().index];
      set({ playing: false, error: track ? `Can't play "${track.title}". Try another file format, such as MP3.` : null });
    });
    // Play, pause and skip from the keyboard's media keys or a phone's lock screen.
    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('play', () => get().toggle());
      navigator.mediaSession.setActionHandler('pause', () => get().toggle());
      navigator.mediaSession.setActionHandler('nexttrack', () => get().next());
      navigator.mediaSession.setActionHandler('previoustrack', () => get().previous());
    }
    return el;
  };

  // A play() interrupted by the next one rejects; real failures arrive through the error event.
  const start = (el: HTMLAudioElement) => void el.play().catch(() => {});

  return {
    tracks: [],
    index: -1,
    playing: false,
    time: 0,
    duration: 0,
    error: null,

    setTracks: (tracks) => set({ tracks }),

    play: (index) => {
      const track = get().tracks[index];
      if (!track) return;
      const el = element();
      set({ index, time: 0, duration: 0, error: null });
      el.src = track.src;
      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: track.title,
          artist: track.artist ?? undefined,
          artwork: track.cover ? [{ src: track.cover.src }] : [],
        });
      }
      start(el);
    },

    toggle: () => {
      const { index, playing, play } = get();
      if (index < 0) play(0);
      else if (playing) element().pause();
      else start(element());
    },

    next: () => {
      const { index, tracks, play } = get();
      if (tracks.length) play((index + 1) % tracks.length);
    },

    previous: () => {
      const { index, tracks, time, seek, play } = get();
      // As on any player: early in a song goes back one, later restarts it.
      if (time > 3) seek(0);
      else if (tracks.length) play((index - 1 + tracks.length) % tracks.length);
    },

    seek: (time) => {
      element().currentTime = time;
      set({ time });
    },
  };
});
