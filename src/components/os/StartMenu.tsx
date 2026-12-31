'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useOSStore } from '@/store/useOSStore';
import { portfolioConfig } from '@/config/portfolio';
import { AppId } from '@/types/os';

/** Every app, in the order visitors care about. */
export const APPS: { id: AppId; label: string }[] = [
  { id: 'projects', label: 'Projects' },
  { id: 'notes', label: 'About' },
  { id: 'resume', label: 'Resume' },
  { id: 'messages', label: 'Contact' },
  { id: 'music', label: 'Music' },
  { id: 'finder', label: 'Files' },
  { id: 'terminal', label: 'Terminal' },
  { id: 'settings', label: 'Settings' },
];

/** The ones about the owner, listed on the home screen. The tools after them live in the Launcher. */
export const HOME_APPS = APPS.slice(0, 4);
export const TOOL_APPS = APPS.slice(4);

interface Entry {
  key: string;
  label: string;
  hint: string;
  /** Extra text the search matches against. */
  terms?: string;
  run: () => void;
}

/** The Launcher: type to filter, arrows to move, Enter to run. */
export const StartMenu: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { openApp, openProject, resetAll, lock } = useOSStore.getState();
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);

  const entries: Entry[] = [
    ...APPS.map(({ id, label }) => ({ key: id, label, hint: 'app', run: () => openApp(id) })),
    ...portfolioConfig.projects.map((p) => ({
      key: p.id,
      label: p.title,
      hint: 'project',
      terms: `${p.tagline} ${p.tags.join(' ')}`,
      run: () => openProject(p.id),
    })),
    { key: 'lock', label: 'Lock', hint: 'system', run: lock },
    { key: 'reset', label: 'Reset windows', hint: 'system', run: resetAll },
  ];

  const q = query.trim().toLowerCase();
  const results = q ? entries.filter((e) => `${e.label} ${e.terms ?? ''}`.toLowerCase().includes(q)) : entries;
  const optionId = (key: string) => `${listId}-${key}`;

  useEffect(() => {
    listRef.current?.children[index]?.scrollIntoView({ block: 'nearest' });
  }, [index]);

  const run = (entry: Entry) => {
    entry.run();
    onClose();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && results[index]) {
      e.preventDefault();
      run(results[index]);
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && results.length) {
      e.preventDefault();
      const delta = e.key === 'ArrowDown' ? 1 : -1;
      setIndex((i) => (i + delta + results.length) % results.length);
    }
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[16vh] z-[9500] flex justify-center px-3">
      <motion.div
        data-flyout
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.08 }}
        role="dialog"
        aria-label="Launcher"
        className="pointer-events-auto w-[520px] max-w-full border-2 border-accent bg-acrylic font-mono text-sm text-fg"
      >
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={results[index] ? optionId(results[index].key) : undefined}
          aria-label="Search apps and projects"
          name="launcher-search"
          autoComplete="off"
          spellCheck={false}
          placeholder="Search apps and projects…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
          onKeyDown={onKeyDown}
          className="h-11 w-full border-b border-divider bg-transparent px-4 caret-accent outline-none placeholder:text-fg-3"
        />
        <ul ref={listRef} id={listId} role="listbox" aria-label="Results" className="custom-scrollbar max-h-[46vh] overflow-y-auto py-1.5">
          {results.map((entry, i) => (
            <li
              key={entry.key}
              id={optionId(entry.key)}
              role="option"
              aria-selected={i === index}
              onPointerMove={() => setIndex(i)}
              onClick={() => run(entry)}
              className={`flex h-8 cursor-default items-center justify-between gap-4 px-4 ${
                i === index ? 'bg-accent text-on-accent' : ''
              }`}
            >
              <span className="truncate">{entry.label}</span>
              <span className={`shrink-0 text-xs ${i === index ? '' : 'text-fg-3'}`}>{entry.hint}</span>
            </li>
          ))}
        </ul>
        {results.length === 0 && (
          <p className="px-4 pb-4 pt-1 text-fg-2">Nothing matches “{query}”. Try an app, a project, or a technology like React.</p>
        )}
        <p role="status" className="sr-only">
          {q ? `${results.length} ${results.length === 1 ? 'result' : 'results'}` : ''}
        </p>
      </motion.div>
    </div>
  );
};
