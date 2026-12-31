'use client';

import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { portfolioConfig, SOCIAL_LINKS } from '@/config/portfolio';
import { useOSStore } from '@/store/useOSStore';
import { AppId } from '@/types/os';
import { APP_METADATA } from '@/components/common/AppIcon';

/* Classic dark terminal palette */
const C = {
  fg: 'text-[#c3c8c1]',
  bright: 'text-[#dde0d8]',
  yellow: 'text-[#d9a566]',
  green: 'text-[#a3b878]',
  cyan: 'text-[#7fb3a6]',
  blue: 'text-[#86a8c4]',
  red: 'text-[#e08a84]',
  dim: 'text-[#8a948f]',
};

const PROMPT = 'guest@portfol.io:~$ ';

interface Line {
  id: number;
  node: React.ReactNode;
}

/** Apps the `open` command can launch (everything except this terminal). */
const OPENABLE: AppId[] = ['projects', 'music', 'finder', 'notes', 'resume', 'messages', 'settings'];

const COMMANDS: [string, string][] = [
  ['about', 'Who I am and what I do'],
  ['projects', 'What I have built'],
  ['skills', 'Technical stack'],
  ['experience', 'Teams and organizations'],
  ['education', 'Where I studied'],
  ['contact', 'Email and social links'],
  ['open <app>', `Open an app: ${OPENABLE.map((id) => APP_METADATA[id].name.toLowerCase()).join(', ')}`],
  ['ls', 'List portfolio files'],
  ['whoami', 'Current user'],
  ['date', 'Current date and time'],
  ['echo <text>', 'Print text'],
  ['clear', 'Clear the screen'],
  ['sudo hire-me', 'You know you want to'],
];

let lineId = 0;
const line = (node: React.ReactNode): Line => ({ id: ++lineId, node });

const BANNER: Line[] = [
  line(<span className={C.fg}>portfol.io shell</span>),
  line(
    <span className={C.fg}>
      Type <span className={C.yellow}>help</span> to see what you can do here.
    </span>
  ),
  line(<br />),
];

const Heading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className={`${C.green} mt-1`}>{children}</p>
);

export const TerminalApp: React.FC = () => {
  const [lines, setLines] = useState<Line[]>(BANNER);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [lines]);

  const respond = (raw: string): Line[] | 'clear' => {
    const [cmd, ...args] = raw.split(/\s+/);
    switch (cmd.toLowerCase()) {
      case 'help':
        return [
          line(<Heading>Commands</Heading>),
          ...COMMANDS.map(([c, d]) =>
            line(
              <span className={C.fg}>
                <span className={`${C.yellow} inline-block w-36`}>{c}</span>
                {d}
              </span>
            )
          ),
        ];
      case 'about':
        return [
          line(<Heading>{portfolioConfig.name}</Heading>),
          line(<span className={C.bright}>{portfolioConfig.role}</span>),
          line(<span className={C.fg}>{portfolioConfig.headline}</span>),
          line(<br />),
          ...portfolioConfig.bio.slice(1).map((p) => line(<span className={C.fg}>{p}</span>)),
        ];
      case 'projects':
        return portfolioConfig.projects.flatMap((p) => [
          line(
            <span>
              <span className={C.cyan}>{p.title}</span>
              <span className={C.dim}> ({p.category})</span>
            </span>
          ),
          line(<span className={`${C.fg} pl-4`}>{p.tagline}</span>),
          line(<span className={`${C.dim} pl-4`}>{p.tags.join(', ')}</span>),
        ]);
      case 'skills':
        return portfolioConfig.skills.flatMap((c) => [
          line(<Heading>{c.title}</Heading>),
          line(<span className={`${C.fg} pl-4`}>{c.skills.join(', ')}</span>),
        ]);
      case 'experience':
        return portfolioConfig.experience.map((e) =>
          line(
            <span className={C.fg}>
              <span className={`${C.dim} inline-block w-32`}>{e.period}</span>
              <span className={C.bright}>{e.role}</span>, {e.company}
            </span>
          )
        );
      case 'education':
        return portfolioConfig.education.flatMap((e) => [
          line(<span className={C.bright}>{e.degree}</span>),
          line(<span className={C.fg}>{e.school}</span>),
          line(<span className={C.dim}>{e.period}</span>),
        ]);
      case 'contact':
        return [
          ['Email', `mailto:${portfolioConfig.email}`, portfolioConfig.email],
          ...SOCIAL_LINKS.map(({ label, url }) => [label, url, url]),
        ].map(([label, href, text]) =>
          line(
            <span className={C.fg}>
              <span className="inline-block w-24">{label}</span>
              <a href={href} target="_blank" rel="noopener noreferrer" className={`${C.blue} underline-offset-2 hover:underline`}>
                {text}
              </a>
            </span>
          )
        );
      case 'ls':
        return [
          line(
            <span className={C.fg}>
              {['Projects', 'Experience', 'Skills'].map((d) => (
                <span key={d} className={`${C.blue} mr-4 inline-block`}>
                  {d}/
                </span>
              ))}
              {['Resume.pdf', 'About'].map((f) => (
                <span key={f} className="mr-4 inline-block">
                  {f}
                </span>
              ))}
            </span>
          ),
        ];
      case 'open': {
        const target = args.join(' ').toLowerCase();
        const app = OPENABLE.find((id) => id === target || APP_METADATA[id].name.toLowerCase() === target);
        if (!app) {
          return [
            line(
              <span className={C.red}>
                {target ? `open: no app called “${target}”.` : 'open: which app?'} Try: {OPENABLE.map((id) => APP_METADATA[id].name.toLowerCase()).join(', ')}
              </span>
            ),
          ];
        }
        useOSStore.getState().openApp(app);
        return [line(<span className={C.fg}>Opening {APP_METADATA[app].name}…</span>)];
      }
      case 'whoami':
        return [line(<span className={C.fg}>guest</span>)];
      case 'date':
        return [
          line(
            <span className={C.fg}>
              {new Date().toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'medium' })}
            </span>
          ),
        ];
      case 'echo':
        return [line(<span className={C.fg}>{args.join(' ')}</span>)];
      case 'clear':
        return 'clear';
      case 'sudo':
        if (args.join(' ') === 'hire-me') {
          confetti({ particleCount: 120, spread: 70, origin: { y: 0.6 }, disableForReducedMotion: true });
          useOSStore.getState().pushToast({
            appId: 'terminal',
            title: 'Offer letter drafted',
            body: `Send it to ${portfolioConfig.email}.`,
            action: { label: 'Open Contact', appId: 'messages' },
          });
          return [
            line(<span className={C.green}>Access granted. Offer letter drafted.</span>),
            line(
              <span className={C.fg}>
                Send it to <span className={C.cyan}>{portfolioConfig.email}</span>
              </span>
            ),
          ];
        }
        return [line(<span className={C.red}>sudo: {args.join(' ') || 'nothing'}: permission denied. Try “sudo hire-me”.</span>)];
      default:
        return [
          line(
            <span className={C.red}>
              {cmd}: command not found. Type &apos;help&apos; to see available commands.
            </span>
          ),
        ];
    }
  };

  const run = (raw: string) => {
    const trimmed = raw.trim();
    const echo = line(
      <span>
        <span className={C.fg}>{PROMPT}</span>
        {trimmed && (
          <>
            <span className={C.yellow}>{trimmed.split(/\s+/)[0]}</span>
            <span className={C.bright}>{trimmed.slice(trimmed.split(/\s+/)[0].length)}</span>
          </>
        )}
      </span>
    );
    setInput('');
    setHistoryIndex(-1);
    if (!trimmed) {
      setLines((l) => [...l, echo]);
      return;
    }
    setHistory((h) => [trimmed, ...h]);
    const out = respond(trimmed);
    if (out === 'clear') setLines([]);
    else setLines((l) => [...l, echo, ...out, line(<br />)]);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') run(input);
    else if (e.key === 'ArrowUp' && history.length) {
      e.preventDefault();
      const i = Math.min(historyIndex + 1, history.length - 1);
      setHistoryIndex(i);
      setInput(history[i]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const i = historyIndex - 1;
      setHistoryIndex(Math.max(i, -1));
      setInput(i >= 0 ? history[i] : '');
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      setLines([]);
    }
  };

  return (
    <div
      className="custom-scrollbar h-full cursor-text select-text overflow-y-auto bg-[#191c1e] px-3 py-2 font-mono text-[13px] leading-[20px]"
      onClick={() => {
        if (!window.getSelection()?.toString()) inputRef.current?.focus();
      }}
    >
      <div role="log" aria-live="polite" aria-label="Terminal output">
        {lines.map((l) => (
          <div key={l.id} className="whitespace-pre-wrap break-words">
            {l.node}
          </div>
        ))}
      </div>
      <label className="flex">
        <span className={`${C.fg} whitespace-pre`}>{PROMPT}</span>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          // Don't pop the on-screen keyboard open on touch devices.
          autoFocus={typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches}
          name="command"
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          aria-label="Command"
          className={`min-w-0 flex-1 bg-transparent caret-[#c3c8c1] outline-none ${C.bright}`}
        />
      </label>
      <div ref={bottomRef} />
    </div>
  );
};
