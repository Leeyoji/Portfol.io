'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronRight,
  LayoutGrid,
  List,
  PanelRight,
  Search,
} from 'lucide-react';
import { portfolioConfig } from '@/config/portfolio';
import { useOSStore } from '@/store/useOSStore';
import { Picture } from '@/types/os';
import { AppIcon } from '@/components/common/AppIcon';
import { Frame, usePictures } from '@/components/common/Pictures';
import { Button, IconButton, TextBox } from '@/components/common/Fluent';

type FolderId = 'root' | 'projects' | 'experience' | 'skills' | 'documents';

const FOLDER_NAMES: Record<FolderId, string> = {
  root: 'Portfolio',
  projects: 'Projects',
  experience: 'Experience',
  skills: 'Skills',
  documents: 'Documents',
};

interface Item {
  id: string;
  name: string;
  icon: (size: number) => React.ReactNode;
  cells: string[];
  detail: React.ReactNode;
  open: () => void;
}

/** Folders and files take the accent color, so they follow the user's personalization. */
const FolderGlyph: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
    <path
      d="M4 12a4 4 0 0 1 4-4h10.3a4 4 0 0 1 2.9 1.2L24 12h16a4 4 0 0 1 4 4v22a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"
      style={{ fill: 'color-mix(in srgb, var(--accent) 65%, black)' }}
    />
    <path d="M4 19a4 4 0 0 1 4-4h32a4 4 0 0 1 4 4v19a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" style={{ fill: 'var(--accent)' }} />
  </svg>
);

/** A picture at icon size; the details pane asks for 64 and gets something worth looking at. */
const thumb = (picture: Picture, size: number) => (
  <span className="block shrink-0" style={size >= 64 ? { width: '100%' } : { width: size, height: size }}>
    <Frame picture={picture} alt="" sizes={size >= 64 ? '230px' : `${size}px`} className={size >= 64 ? 'aspect-[4/3] w-full' : 'h-full w-full'} />
  </span>
);

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const FileGlyph: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
    <path d="M12 4.5h17.5L40.5 15.5V41a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V7.5a3 3 0 0 1 3-3z" fill="#fff" stroke="#000" strokeOpacity=".16" />
    <path d="M29.5 4.5V12.5a3 3 0 0 0 3 3h8z" fill="#d6d6d6" />
    <rect x="14" y="24" width="20" height="3" rx="1.5" style={{ fill: 'var(--accent)' }} />
    <rect x="14" y="31" width="20" height="3" rx="1.5" style={{ fill: 'var(--accent)', opacity: 0.55 }} />
  </svg>
);

const COLUMNS: Record<FolderId, string[]> = {
  root: ['Name', 'Type', 'Contents'],
  projects: ['Name', 'Category', 'Built with'],
  experience: ['Name', 'Company', 'Period'],
  skills: ['Name', 'Type', 'Items'],
  documents: ['Name', 'Type'],
};

const Bullets: React.FC<{ items: string[] }> = ({ items }) => (
  <ul className="space-y-1.5 text-xs text-fg-2">
    {items.map((i) => (
      <li key={i} className="flex gap-2">
        <span className="mt-[7px] h-[3px] w-[3px] shrink-0 bg-fg-2" />
        {i}
      </li>
    ))}
  </ul>
);

export const FinderApp: React.FC = () => {
  const { openApp, openProject } = useOSStore.getState();
  const pictures = usePictures();
  const [history, setHistory] = useState<FolderId[]>(['projects']);
  const [cursor, setCursor] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<'details' | 'icons'>('details');
  const [showPane, setShowPane] = useState(true);
  const [query, setQuery] = useState('');

  const folder = history[cursor];

  const navigate = (to: FolderId) => {
    if (to === folder) return;
    setHistory((h) => [...h.slice(0, cursor + 1), to]);
    setCursor((c) => c + 1);
    setSelectedId(null);
    setQuery('');
  };
  const go = (delta: number) => {
    setCursor((c) => Math.min(Math.max(c + delta, 0), history.length - 1));
    setSelectedId(null);
  };

  const itemsFor = (id: FolderId): Item[] => {
    switch (id) {
      case 'root':
        return (['projects', 'experience', 'skills', 'documents'] as const).map((f) => ({
          id: f,
          name: FOLDER_NAMES[f],
          icon: (s) => <FolderGlyph size={s} />,
          cells: ['Folder', plural(itemsFor(f).length, 'item')],
          detail: <p className="text-xs text-fg-2">{plural(itemsFor(f).length, 'item')}</p>,
          open: () => navigate(f),
        }));
      case 'projects':
        return portfolioConfig.projects.map((p) => ({
          id: p.id,
          name: p.title,
          icon: (s) => pictures.projects[p.id] ? thumb(pictures.projects[p.id][0], s) : <AppIcon appId="projects" size={s} />,
          cells: [p.category, p.tags.join(', ')],
          detail: (
            <>
              <p className="text-xs text-fg-2">{p.tagline}</p>
              <p className="mt-3 text-xs text-fg-2">{p.tags.join(', ')}</p>
            </>
          ),
          open: () => openProject(p.id),
        }));
      case 'experience':
        return portfolioConfig.experience.map((e) => ({
          id: `${e.company}-${e.role}`,
          name: e.role,
          icon: (s) => <FileGlyph size={s} />,
          cells: [e.company, e.period],
          detail: (
            <>
              <p className="mb-3 text-xs text-fg-2">
                {[e.company, e.location].filter(Boolean).join(', ')}
              </p>
              <Bullets items={e.description} />
              {e.technologies.length > 0 && <p className="mt-3 text-xs text-fg-3">{e.technologies.join(', ')}</p>}
            </>
          ),
          open: () => openApp('resume'),
        }));
      case 'skills':
        return portfolioConfig.skills.map((c) => ({
          id: c.title,
          name: c.title,
          icon: (s) => <FileGlyph size={s} />,
          cells: ['Skill set', `${c.skills.length}`],
          detail: <Bullets items={c.skills} />,
          open: () => openApp('resume'),
        }));
      case 'documents':
        return [
          {
            id: 'resume',
            name: 'Resume.pdf',
            icon: (s) => <AppIcon appId="resume" size={s} />,
            cells: ['PDF document'],
            detail: <p className="text-xs text-fg-2">One-page resume with projects, experience and skills.</p>,
            open: () => openApp('resume'),
          },
          {
            id: 'about',
            name: 'About',
            icon: (s) => <AppIcon appId="notes" size={s} />,
            cells: ['Shortcut'],
            detail: <p className="text-xs text-fg-2">Portrait, bio and links.</p>,
            open: () => openApp('notes'),
          },
          {
            id: 'contact',
            name: 'Contact',
            icon: (s) => <AppIcon appId="messages" size={s} />,
            cells: ['Shortcut'],
            detail: <p className="text-xs text-fg-2">{portfolioConfig.email}</p>,
            open: () => openApp('messages'),
          },
        ];
    }
  };

  const q = query.trim().toLowerCase();
  const items = itemsFor(folder).filter((i) => !q || i.name.toLowerCase().includes(q));
  const selected = items.find((i) => i.id === selectedId) ?? null;
  const columns = COLUMNS[folder];

  // A mouse selects on click and opens on double-click or Enter; a finger can't double-tap reliably, so a tap opens.
  const itemProps = (item: Item) => ({
    onClick: () => {
      setSelectedId(item.id);
      if (window.matchMedia('(pointer: coarse)').matches) item.open();
    },
    onDoubleClick: item.open,
    onKeyDown: (e: React.KeyboardEvent) => e.key === 'Enter' && item.open(),
    'aria-current': item.id === selectedId ? ('true' as const) : undefined,
  });

  const rowLook = (item: Item) =>
    item.id === selectedId ? 'bg-control-stroke' : 'hover:bg-subtle-hover';

  return (
    <div className="flex h-full flex-col text-fg">
      {/* Address bar */}
      <div className="flex shrink-0 items-center gap-1 px-2 pb-1.5">
        <IconButton aria-label="Back" title="Back" disabled={cursor === 0} onClick={() => go(-1)}>
          <ArrowLeft size={16} />
        </IconButton>
        <IconButton aria-label="Forward" title="Forward" disabled={cursor === history.length - 1} onClick={() => go(1)}>
          <ArrowRight size={16} />
        </IconButton>
        <IconButton aria-label="Up" title="Up" disabled={folder === 'root'} onClick={() => navigate('root')}>
          <ArrowUp size={16} />
        </IconButton>

        <div className="fluent-control ml-1 flex h-8 min-w-0 flex-1 items-center gap-1 rounded px-2 text-sm">
          <FolderGlyph size={16} />
          <ChevronRight size={14} className="text-fg-3" />
          <button className="rounded px-1 hover:bg-subtle-hover" onClick={() => navigate('root')}>
            {FOLDER_NAMES.root}
          </button>
          {folder !== 'root' && (
            <>
              <ChevronRight size={14} className="text-fg-3" />
              <span className="truncate px-1">{FOLDER_NAMES[folder]}</span>
            </>
          )}
        </div>

        <TextBox
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${FOLDER_NAMES[folder]}…`}
          aria-label={`Search ${FOLDER_NAMES[folder]}`}
          name="finder-search"
          icon={<Search size={14} />}
          wrapperClassName="ml-1 w-56 max-md:hidden"
        />
      </div>

      {/* Command bar */}
      <div className="flex h-11 shrink-0 items-center gap-1 border-b border-t border-divider px-3">
        <Button variant="subtle" onClick={() => selected?.open()} disabled={!selected}>
          Open
        </Button>
        <span className="mx-1 h-6 w-px bg-divider" />
        <Button variant="subtle" aria-pressed={view === 'details'} onClick={() => setView('details')} className={view === 'details' ? 'bg-subtle-hover' : ''}>
          <List size={16} /> <span className="max-md:hidden">Details</span>
        </Button>
        <Button variant="subtle" aria-pressed={view === 'icons'} onClick={() => setView('icons')} className={view === 'icons' ? 'bg-subtle-hover' : ''}>
          <LayoutGrid size={16} /> <span className="max-md:hidden">Large icons</span>
        </Button>
        <Button variant="subtle" aria-pressed={showPane} onClick={() => setShowPane((v) => !v)} className={`ml-auto ${showPane ? 'bg-subtle-hover' : ''}`}>
          <PanelRight size={16} /> <span className="max-md:hidden">Details pane</span>
        </Button>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Navigation pane */}
        <nav
          aria-label="Folders"
          className="custom-scrollbar w-[200px] shrink-0 max-md:hidden space-y-0.5 overflow-y-auto border-r border-divider p-2"
        >
          {(['root', 'projects', 'experience', 'skills', 'documents'] as FolderId[]).map((f) => (
            <button
              key={f}
              onClick={() => navigate(f)}
              aria-current={folder === f ? 'page' : undefined}
              className={`flex h-8 w-full items-center gap-2 rounded px-2 text-left text-sm transition-colors ${
                folder === f ? 'bg-control-stroke' : 'hover:bg-subtle-hover'
              } ${f === 'root' ? '' : 'pl-6'}`}
            >
              <FolderGlyph size={16} />
              <span className="truncate">{FOLDER_NAMES[f]}</span>
            </button>
          ))}
        </nav>

        {/* Items */}
        <div className="custom-scrollbar min-w-0 flex-1 overflow-y-auto px-2 py-1" onClick={(e) => e.target === e.currentTarget && setSelectedId(null)}>
          {items.length === 0 ? (
            <p className="pt-8 text-center text-sm text-fg-2">{q ? 'No items match your search.' : 'This folder is empty.'}</p>
          ) : view === 'details' ? (
            <table className="w-full table-fixed border-separate border-spacing-0 text-sm">
              <thead>
                <tr className="text-left text-xs text-fg-2">
                  {columns.map((c, i) => (
                    <th key={c} className={`h-8 border-b border-divider px-2 font-normal ${i === 0 ? 'w-[45%]' : ''}`}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} tabIndex={0} {...itemProps(item)} className={`cursor-default outline-none focus-visible:ring-1 focus-visible:ring-fg ${rowLook(item)}`}>
                    <td className="h-8 rounded-l px-2">
                      <span className="flex items-center gap-2 truncate">
                        {item.icon(16)}
                        <span className="truncate">{item.name}</span>
                      </span>
                    </td>
                    {item.cells.map((c, i) => (
                      <td key={i} className={`truncate px-2 text-fg-2 ${i === item.cells.length - 1 ? 'rounded-r' : ''}`}>
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-1 pt-1">
              {items.map((item) => (
                <button key={item.id} {...itemProps(item)} className={`flex flex-col items-center gap-1 rounded px-1 py-2 text-center text-xs ${rowLook(item)}`}>
                  {item.icon(48)}
                  <span className="line-clamp-2">{item.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details pane */}
        {showPane && (
          <aside className="custom-scrollbar w-[260px] shrink-0 max-md:hidden select-text overflow-y-auto border-l border-divider p-4">
            {selected ? (
              <>
                <div className="mb-3 flex justify-center py-3">{selected.icon(64)}</div>
                <h2 className="mb-2 text-sm font-semibold">{selected.name}</h2>
                {selected.detail}
                <Button className="mt-4" onClick={selected.open}>
                  Open
                </Button>
              </>
            ) : (
              <p className="pt-8 text-center text-xs text-fg-2">Select a file to see its details.</p>
            )}
          </aside>
        )}
      </div>

      {/* Status bar */}
      <div className="flex h-7 shrink-0 items-center gap-4 border-t border-divider px-3 text-xs text-fg-2">
        <span>{plural(items.length, 'item')}</span>
        {selected && <span>1 item selected</span>}
      </div>
    </div>
  );
};
