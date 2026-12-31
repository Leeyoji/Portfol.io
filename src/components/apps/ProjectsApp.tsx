'use client';

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion, useIsPresent } from 'framer-motion';
import { COVER, WIND_IN } from '@/lib/kamui';
import { ArrowLeft, ArrowRight, Box, ExternalLink, FileText, List, Maximize, Minimize, Play, Search } from 'lucide-react';
import { portfolioConfig } from '@/config/portfolio';
import { useOSStore } from '@/store/useOSStore';
import { GithubIcon } from '@/components/common/Icons';
import { Frame, usePictures } from '@/components/common/Pictures';
import { ProjectItem } from '@/types/os';
import { Button, IconButton, LinkButton, SelectorBar, TextBox } from '@/components/common/Fluent';

// three.js is big, so it only loads when someone opens Projects.
const EyeWorld = dynamic(() => import('@/components/projects/EyeWorld'), { ssr: false });

/** Fetch and warm up the world while the desk is idle, so going into Projects doesn't stutter. */
export const preloadWorld = () => {
  import('@/components/projects/EyeWorld').then(({ prepare }) => prepare()).catch(() => {});
};

const CATEGORIES = ['All', ...new Set(portfolioConfig.projects.map((p) => p.category))];

/** Everything about one project. Shared by the blocks and the list. */
const ProjectDetail: React.FC<{ project: ProjectItem }> = ({ project }) => {
  const { projects: pictures } = usePictures();
  return (
    <>
      <p className="text-xs text-fg-2">{project.category}</p>
      <h2 className="mt-1 font-display text-2xl font-medium leading-8">{project.title}</h2>
      <p className="mt-1 max-w-[60ch] text-sm text-fg-2">{project.tagline}</p>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {project.demoUrl && (
          <LinkButton variant="accent" href={project.demoUrl} target="_blank" rel="noopener noreferrer">
            Open live demo <ExternalLink size={14} />
          </LinkButton>
        )}
        {project.videoUrl && (
          <LinkButton variant="accent" href={project.videoUrl} target="_blank" rel="noopener noreferrer">
            <Play size={14} /> Watch video
          </LinkButton>
        )}
        {project.documentUrl && (
          <LinkButton variant="accent" href={project.documentUrl} target="_blank" rel="noopener noreferrer">
            <FileText size={14} /> Read the PDF
          </LinkButton>
        )}
        {project.githubUrl && (
          <LinkButton href={project.githubUrl} target="_blank" rel="noopener noreferrer">
            <GithubIcon size={14} /> View source
          </LinkButton>
        )}
      </div>
      {project.demoNote && <p className="mt-2 text-xs text-fg-2">{project.demoNote}</p>}

      <Frame
        key={project.id}
        picture={pictures[project.id]?.[0]}
        alt={`Screenshot of ${project.title}`}
        sizes="(max-width: 767px) 90vw, 760px"
        path={`public/pictures/projects/${project.id}.jpg`}
        eager
        className="mt-6 aspect-video w-full max-w-[760px]"
      />

      <section className="mt-8 max-w-[68ch]">
        <h2 className="mb-2 text-sm font-semibold">Overview</h2>
        <p className="text-sm text-fg-2">{project.description}</p>
      </section>

      {project.part && (
        <section className="mt-6 max-w-[68ch]">
          <h2 className="mb-2 text-sm font-semibold">My part</h2>
          <p className="text-sm text-fg-2">{project.part}</p>
        </section>
      )}

      {project.features.length > 0 && (
        <section className="mt-6 max-w-[68ch]">
          <h2 className="mb-2 text-sm font-semibold">Highlights</h2>
          <ul className="space-y-1.5 text-sm text-fg-2">
            {project.features.map((f) => (
              <li key={f} className="flex gap-3">
                <span className="mt-[9px] h-[3px] w-[3px] shrink-0 bg-fg-2" />
                {f}
              </li>
            ))}
          </ul>
        </section>
      )}

      {pictures[project.id]?.length > 1 && (
        <div className="mt-6 grid max-w-[760px] gap-3 lg:grid-cols-2">
          {pictures[project.id].slice(1).map((p, i) => (
            <Frame
              key={p.src}
              picture={p}
              alt={`Screenshot ${i + 2} of ${project.title}`}
              sizes="(max-width: 1023px) 90vw, 380px"
              whole
              className="aspect-video w-full"
            />
          ))}
        </div>
      )}

      <section className="mt-6">
        <h2 className="mb-2 text-sm font-semibold">{project.category === 'Case study' ? 'Topics' : 'Built with'}</h2>
        <p className="max-w-[68ch] font-mono text-xs leading-5 text-fg-2">{project.tags.join(', ')}</p>
      </section>
    </>
  );
};

const onFullScreenChange = (onChange: () => void) => {
  document.addEventListener('fullscreenchange', onChange);
  return () => document.removeEventListener('fullscreenchange', onChange);
};

/** Hides the browser itself. Missing where the browser can't do that, such as on an iPhone. */
const FullScreenButton: React.FC = () => {
  const on = useSyncExternalStore(
    onFullScreenChange,
    () => Boolean(document.fullscreenElement),
    () => false,
  );
  if (!document.fullscreenEnabled) return null;
  return (
    <IconButton
      aria-label={on ? 'Leave full screen' : 'Full screen'}
      title={on ? 'Leave full screen' : 'Full screen'}
      onClick={() =>
        void (on ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})
      }
    >
      {on ? <Minimize size={16} /> : <Maximize size={16} />}
    </IconButton>
  );
};

export const ProjectsApp: React.FC = () => {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const view = useOSStore((s) => s.projectsView);
  const setView = (projectsView: 'world' | 'list') => useOSStore.setState({ projectsView });
  // The world is built while the desk winds in, starts once the window has covered it, the controls follow when it has unwound.
  const [entered, setEntered] = useState(false);
  const [arrived, setArrived] = useState(false);
  const leaving = !useIsPresent();
  useEffect(() => {
    void import('@/components/projects/EyeWorld');
    const phone = window.innerWidth < 768;
    const wait = useOSStore.getState().warp ? WIND_IN + 0.03 : phone ? 0.35 : COVER;
    const timer = window.setTimeout(() => setEntered(true), wait * 1000);
    return () => window.clearTimeout(timer);
  }, []);
  const [reading, setReading] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const { projects: pictures } = usePictures();
  const minimized = useOSStore((s) => s.windows.projects.isMinimized);
  const selectedId = useOSStore((s) => s.selectedProjectId);
  const setSelected = (id: string) => useOSStore.setState({ selectedProjectId: id });

  const q = query.trim().toLowerCase();
  const filtered = portfolioConfig.projects.filter(
    (p) =>
      (category === 'All' || p.category === category) &&
      (!q ||
        p.title.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))),
  );

  // Searching moves to the first match when the current project isn't one.
  const match = filtered.find((p) => p.id === selectedId) ?? filtered[0];
  const project = match ?? portfolioConfig.projects[0];
  const place = match ? filtered.indexOf(match) : -1;

  const sceneProjects = useMemo(
    () =>
      portfolioConfig.projects.map(({ id, title, category }) => ({
        id,
        title,
        category,
        cover: pictures[id]?.[0].src ?? null,
      })),
    [pictures],
  );

  const step = (delta: number) => {
    if (filtered.length) setSelected(filtered[(place + delta + filtered.length) % filtered.length].id);
  };
  const clearFilters = () => {
    setQuery('');
    setCategory('All');
  };
  const stopReading = () => {
    setReading(false);
    stageRef.current?.focus();
  };

  const world = view === 'world';
  // In the world the controls float on top, and stay away until it has unwound and while you read.
  const showControls = !world || (arrived && !leaving && !reading);
  const float = world ? 'pointer-events-auto bg-mica p-1' : '';

  return (
    <div className="relative flex h-full flex-col text-fg">
      <div
        inert={!showControls}
        className={`z-10 flex shrink-0 flex-wrap items-center justify-between gap-3 transition-opacity duration-200 max-md:gap-1 ${
          world ? 'pointer-events-none absolute inset-x-0 top-0 p-3 max-md:p-2' : 'px-4 pb-3 pt-1'
        } ${showControls ? '' : 'opacity-0'}`}
      >
        <div className={float}>
          <SelectorBar
            items={CATEGORIES}
            value={category}
            onChange={(c) => {
              setCategory(c);
              setReading(false);
            }}
          />
        </div>
        <div className={`flex items-center gap-2 ${float}`}>
          <TextBox
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setReading(false);
            }}
            onKeyDown={(e) => e.key === 'Enter' && match && setReading(true)}
            placeholder="Search projects…"
            aria-label="Search projects"
            name="projects-search"
            icon={<Search size={14} />}
            wrapperClassName="w-60 max-md:w-44"
          />
          <Button onClick={() => setView(world ? 'list' : 'world')}>
            {world ? <List size={14} /> : <Box size={14} />}
            {world ? 'List' : '3D'}
          </Button>
          {world && <FullScreenButton />}
        </div>
      </div>

      {world ? (
        <div
          ref={stageRef}
          tabIndex={0}
          role="group"
          aria-label="Projects. Walk with W A S D or the arrow keys, Enter opens the project in front of you."
          onKeyDown={(e) => {
            if (reading) {
              if (e.key === 'Escape') stopReading();
              return;
            }
            if (e.target !== e.currentTarget || e.key !== 'Enter' || !match) return;
            setReading(true);
            e.preventDefault();
          }}
          className="absolute inset-0 overflow-hidden bg-[var(--eye-void)] focus-visible:-outline-offset-2"
        >
          <EyeWorld
            projects={sceneProjects}
            matches={filtered.map((p) => p.id)}
            selected={match?.id ?? null}
            close={reading}
            running={entered && !minimized}
            leaving={leaving}
            onArrive={() => setArrived(true)}
            onSelect={setSelected}
            onOpen={() => setReading(true)}
            onUnsupported={() => setView('list')}
          />
          {match ? (
            <div
              inert={!showControls}
              className={`absolute bottom-3 left-3 flex max-w-[calc(100%-1.5rem)] items-center justify-between gap-8 bg-mica p-3 pl-4 transition-opacity duration-200 max-md:inset-x-0 max-md:bottom-0 max-md:max-w-none max-md:gap-4 ${
                showControls ? '' : 'opacity-0'
              }`}
            >
              <div aria-live="polite" className="min-w-0">
                <p className="truncate font-display text-lg font-medium leading-7">{match.title}</p>
                <p className="truncate text-xs text-fg-2">{match.tagline}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <IconButton aria-label="Previous project" onClick={() => step(-1)}>
                  <ArrowLeft size={16} />
                </IconButton>
                <span className="px-1 font-mono text-xs tabular-nums text-fg-2">
                  {place + 1}/{filtered.length}
                </span>
                <IconButton aria-label="Next project" onClick={() => step(1)}>
                  <ArrowRight size={16} />
                </IconButton>
                <Button variant="accent" className="ml-2" onClick={() => setReading(true)}>
                  Open
                </Button>
              </div>
            </div>
          ) : (
            <div className="absolute bottom-3 left-3 flex items-center justify-between gap-8 bg-mica p-3 pl-4 text-sm max-md:inset-x-0 max-md:bottom-0">
              <p role="status">Nothing in here matches.</p>
              <Button onClick={clearFilters}>Clear filters</Button>
            </div>
          )}
          <AnimatePresence>
            {reading && match && (
              <motion.article
                key="detail"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { delay: 0.32, duration: 0.2 } }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                className="custom-scrollbar absolute inset-0 select-text overflow-y-auto bg-mica px-5 pb-8 pt-3 md:px-8"
              >
                <div className="mx-auto max-w-[860px]">
                  <Button autoFocus variant="subtle" className="-ml-3 mb-3" onClick={stopReading}>
                    <ArrowLeft size={14} /> All projects
                  </Button>
                  <ProjectDetail project={match} />
                </div>
              </motion.article>
            )}
          </AnimatePresence>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* List */}
          <div className="custom-scrollbar shrink-0 space-y-0.5 overflow-y-auto px-2 pb-3 max-md:max-h-44 md:w-[280px]">
            {filtered.map((p) => {
              const selected = p.id === project.id;
              return (
                <button
                  key={p.id}
                  onClick={() => setSelected(p.id)}
                  aria-current={selected}
                  className={`relative flex w-full items-center gap-3 rounded px-3 py-2.5 text-left transition-colors ${
                    selected ? 'bg-control-stroke text-fg' : 'hover:bg-subtle-hover active:bg-subtle-press'
                  }`}
                >
                  <Frame picture={pictures[p.id]?.[0]} alt="" sizes="56px" className="h-[42px] w-14 shrink-0" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm">{p.title}</span>
                    <span className="block truncate text-xs text-fg-2">{p.tagline}</span>
                  </span>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="px-3 py-6 text-sm text-fg-2">
                <p>No projects match.</p>
                <button className="mt-1 text-accent-text hover:underline" onClick={clearFilters}>
                  Clear filters
                </button>
              </div>
            )}
          </div>

          {/* Detail, on the content layer */}
          <article className="custom-scrollbar min-w-0 flex-1 select-text overflow-y-auto border-t border-card-stroke bg-layer px-5 py-6 md:rounded-tl-lg md:border-l md:px-8 md:py-7">
            <ProjectDetail project={project} />
          </article>
        </div>
      )}
    </div>
  );
};
