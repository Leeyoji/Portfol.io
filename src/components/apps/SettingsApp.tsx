'use client';

import React, { useState } from 'react';
import { Check, Copy, Info, Monitor, Paintbrush, RotateCcw, Search, Volume2, Wind } from 'lucide-react';
import { portfolioConfig } from '@/config/portfolio';
import { useOSStore } from '@/store/useOSStore';
import { AccentId } from '@/types/os';
import { Avatar, Button, NavItem, SettingsCard, TextBox, ToggleSwitch } from '@/components/common/Fluent';
import { useWallpapers } from '@/components/common/Pictures';
import { WallpaperThumb } from '@/components/wallpaper/LiveWallpaper';

type Page = 'system' | 'personalization';

const PAGES: { id: Page; label: string; icon: React.ReactNode }[] = [
  { id: 'system', label: 'System', icon: <Monitor size={16} /> },
  { id: 'personalization', label: 'Personalization', icon: <Paintbrush size={16} /> },
];

const ACCENTS: { id: AccentId; name: string }[] = [
  { id: 'red', name: 'Red' },
  { id: 'orange', name: 'Yellow' },
  { id: 'pink', name: 'Pink' },
  { id: 'green', name: 'Green' },
  { id: 'teal', name: 'Teal' },
  { id: 'blue', name: 'Blue' },
  { id: 'violet', name: 'Purple' },
];

const SPECS: [string, string][] = [
  ['Device name', 'portfol.io'],
  ['Owner', portfolioConfig.name],
  ['Framework', 'Next.js 16 (App Router)'],
  ['Interface', 'React 19, Tailwind CSS 4'],
  ['Motion', 'Framer Motion'],
  ['State', 'Zustand'],
  ['Wallpaper', 'A pixel eye, drawn on canvas'],
];

const initials = portfolioConfig.name
  .split(' ')
  .map((p) => p[0])
  .join('');

export const SettingsApp: React.FC = () => {
  const [page, setPage] = useState<Page>('personalization');
  const [filter, setFilter] = useState('');

  const visiblePages = PAGES.filter((p) => p.label.toLowerCase().includes(filter.trim().toLowerCase()));

  return (
    <div className="flex h-full flex-col text-fg md:flex-row">
      <aside className="flex shrink-0 flex-col px-1 pb-3 md:w-[280px]">
        <div className="flex items-center gap-4 px-4 pb-4 pt-2 max-md:hidden">
          <Avatar initials={initials} size={64} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{portfolioConfig.name}</p>
            <p className="truncate text-xs text-fg-2">{portfolioConfig.email}</p>
          </div>
        </div>
        <div className="px-3 pb-3 max-md:hidden">
          <TextBox
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Find a setting…"
            aria-label="Find a setting"
            name="settings-search"
            icon={<Search size={14} />}
          />
        </div>
        <nav className="space-y-0.5 px-2">
          {visiblePages.map((p) => (
            <NavItem key={p.id} icon={p.icon} label={p.label} selected={page === p.id} onClick={() => setPage(p.id)} />
          ))}
          {visiblePages.length === 0 && <p className="px-3 py-2 text-xs text-fg-2">No settings match “{filter}”.</p>}
        </nav>
      </aside>

      <section className="custom-scrollbar min-w-0 flex-1 overflow-y-auto px-4 pb-8 md:pl-4 md:pr-8">
        <h2 className="pb-6 pt-1 font-display text-2xl font-medium leading-8">
          {page === 'system' ? 'System' : 'Personalization'}
        </h2>
        <div className="max-w-[1000px]">{page === 'system' ? <SystemPage /> : <PersonalizationPage />}</div>
      </section>
    </div>
  );
};

const PersonalizationPage: React.FC = () => {
  const wallpaperId = useOSStore((s) => s.wallpaperId);
  const theme = useOSStore((s) => s.theme);
  const accentId = useOSStore((s) => s.accentId);
  const { setWallpaperId, setTheme, setAccentId } = useOSStore.getState();

  const wallpapers = useWallpapers();
  const wallpaper = wallpapers.find((w) => w.id === wallpaperId) ?? wallpapers[0];

  return (
    <div className="space-y-1">
      {/* Wallpapers, previewed with the real eye */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold">Wallpaper</h3>
        <p className="mb-3 text-xs text-fg-2">The eye follows your pointer, closes when you lock the screen, and turns while music plays.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {wallpapers.map((wp) => {
            const selected = wp.id === wallpaper.id;
            return (
              <button
                key={wp.id}
                onClick={() => setWallpaperId(wp.id)}
                aria-pressed={selected}
                className="group text-left"
              >
                <WallpaperThumb
                  preset={wp}
                  className={`aspect-[16/10] w-full border border-window-stroke ${
                    selected
                      ? 'outline outline-2 outline-offset-2 outline-accent'
                      : 'group-hover:border-fg-3'
                  }`}
                />
                <span className={`mt-2 block text-xs ${selected ? 'text-fg' : 'text-fg-2'}`}>{wp.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold">Color scheme</h3>
        <select
          value={theme}
          onChange={(e) => setTheme(e.target.value as 'dark' | 'light')}
          className="fluent-control h-8 w-32 rounded px-2 text-sm text-fg"
          aria-label="Color scheme"
        >
          <option value="dark">Dark</option>
          <option value="light">Light</option>
        </select>
      </div>

      <div>
        <h3 className="text-sm font-semibold">Accent</h3>
        <p className="mb-3 text-xs text-fg-2">Marks the focused window, the selection and the iris.</p>
        <div className="flex flex-wrap gap-2">
          {ACCENTS.map((a) => {
            const selected = a.id === accentId;
            return (
              <button
                key={a.id}
                onClick={() => setAccentId(a.id)}
                title={a.name}
                aria-label={a.name}
                aria-pressed={selected}
                className={`flex h-11 w-11 items-center justify-center text-on-accent ${
                  selected ? 'outline outline-2 outline-offset-2 outline-fg' : ''
                }`}
                // Setting the accent on the swatch itself resolves its color for the current theme.
                data-swatch={a.id}
              >
                {selected && <Check size={18} />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const SystemPage: React.FC = () => {
  const ambientMotion = useOSStore((s) => s.ambientMotion);
  const soundEnabled = useOSStore((s) => s.soundEnabled);
  const { toggleSound, resetAll } = useOSStore.getState();
  const [copied, setCopied] = useState(false);

  const copySpecs = async () => {
    try {
      await navigator.clipboard.writeText(SPECS.map(([k, v]) => `${k}\t${v}`).join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be denied (insecure context, permissions); the specs stay selectable.
      setCopied(false);
    }
  };

  return (
    <div className="space-y-1">
      <SettingsCard icon={<Volume2 size={20} />} title="System sounds" description="Play sounds for window actions">
        <ToggleSwitch checked={soundEnabled} onChange={toggleSound} label="System sounds" />
      </SettingsCard>

      <SettingsCard
        icon={<Wind size={20} />}
        title="Background motion"
        description="Drifting smoke, the pointer's ink trail and blinking"
      >
        <ToggleSwitch
          checked={ambientMotion}
          onChange={() => useOSStore.setState({ ambientMotion: !ambientMotion })}
          label="Background motion"
        />
      </SettingsCard>

      <div className="h-4" />

      <SettingsCard icon={<Info size={20} />} title="Device specifications">
        <Button onClick={copySpecs}>
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </SettingsCard>
      <div className="rounded border border-card-stroke bg-card px-4 py-3 pl-[52px]">
        <dl className="grid grid-cols-[160px_1fr] gap-y-2 text-sm">
          {SPECS.map(([k, v]) => (
            <React.Fragment key={k}>
              <dt className="text-fg-2">{k}</dt>
              <dd className="select-text">{v}</dd>
            </React.Fragment>
          ))}
        </dl>
      </div>

      <div className="h-4" />

      <SettingsCard
        icon={<RotateCcw size={20} />}
        title="Reset windows"
        description="Close every window and restore the default layout"
      >
        <Button onClick={resetAll}>Reset windows</Button>
      </SettingsCard>
    </div>
  );
};
