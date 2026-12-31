'use client';

import React, { useState } from 'react';
import { Minus, Plus, Printer } from 'lucide-react';
import { portfolioConfig } from '@/config/portfolio';
import { Button, IconButton } from '@/components/common/Fluent';

const ZOOM_STEPS = [50, 67, 75, 90, 100, 110, 125, 150];

export const ResumeApp: React.FC = () => {
  // Start zoomed out on phones so the whole page width is visible.
  const [zoomIndex, setZoomIndex] = useState(() => (window.innerWidth < 768 ? 0 : 3));
  const zoom = ZOOM_STEPS[zoomIndex];
  const { name, role, location, email, socials, headline, projects, experience, skills, education } = portfolioConfig;

  return (
    <div className="flex h-full flex-col text-fg">
      {/* Viewer toolbar */}
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-divider px-3 text-sm">
        <span className="pr-2 text-xs text-fg-2">1 page</span>
        <span aria-hidden="true" className="mx-1 h-5 w-px bg-divider" />
        <IconButton
          aria-label="Zoom out"
          title="Zoom out"
          disabled={zoomIndex === 0}
          onClick={() => setZoomIndex((i) => i - 1)}
        >
          <Minus size={16} />
        </IconButton>
        <span className="w-12 shrink-0 text-center text-xs tabular-nums">{zoom}%</span>
        <IconButton
          aria-label="Zoom in"
          title="Zoom in"
          disabled={zoomIndex === ZOOM_STEPS.length - 1}
          onClick={() => setZoomIndex((i) => i + 1)}
        >
          <Plus size={16} />
        </IconButton>
        <Button variant="subtle" className="ml-auto" onClick={() => window.print()}>
          <Printer size={16} /> <span className="max-md:hidden">Print or save as PDF</span>
        </Button>
      </div>

      {/* Page canvas */}
      <div className="custom-scrollbar min-h-0 flex-1 overflow-auto bg-mica-alt p-3 md:p-6">
        <div
          className="resume-paper mx-auto w-[816px] select-text bg-white px-16 py-10 text-[13px] leading-[1.5] text-[#1b1b1b]"
          style={{ zoom: zoom / 100, minHeight: 1056 }}
        >
          <header className="border-b border-[#d0d0d0] pb-4">
            <h2 className="text-[30px] font-semibold leading-tight">{name}</h2>
            <p className="mt-0.5 text-[15px] text-[#3b3b3b]">{role}</p>
            <p className="mt-2 flex flex-wrap gap-x-5 text-[12px] text-[#5c5c5c]">
              <span>{location}</span>
              <span>{email}</span>
              <span>{socials.github.replace('https://', '')}</span>
              <span>{socials.linkedin.replace('https://', '')}</span>
            </p>
            <p className="mt-3 max-w-[70ch] text-[#3b3b3b]">{headline}</p>
          </header>

          <section className="mt-5">
            <h2 className="mb-2 text-[14px] font-semibold">Projects</h2>
            <div className="space-y-2.5">
              {projects
                .filter((p) => p.featured)
                .map((p) => (
                  <div key={p.id}>
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className="font-semibold">{p.title}</h3>
                      <span className="shrink-0 text-[12px] text-[#5c5c5c]">{p.category}</span>
                    </div>
                    <p>{p.description}</p>
                    {p.part && <p>{p.part}</p>}
                    <p className="mt-0.5 text-[12px] text-[#5c5c5c]">{p.tags.join(', ')}</p>
                  </div>
                ))}
            </div>
          </section>

          <section className="mt-5">
            <h2 className="mb-2 text-[14px] font-semibold text-[#1b1b1b]">Experience</h2>
            <div className="space-y-3">
              {experience.map((exp) => (
                <div key={`${exp.company}-${exp.role}`}>
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="font-semibold">{exp.role}</h3>
                    <span className="shrink-0 text-[12px] text-[#5c5c5c]">{exp.period}</span>
                  </div>
                  <p className="text-[12px] text-[#5c5c5c]">
                    {[exp.company, exp.location].filter(Boolean).join(', ')}
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 marker:text-[#8a8a8a]">
                    {exp.description.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  {exp.technologies.length > 0 && (
                    <p className="mt-1.5 text-[12px] text-[#5c5c5c]">{exp.technologies.join(', ')}</p>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="mt-5">
            <h2 className="mb-2 text-[14px] font-semibold">Skills</h2>
            <dl className="grid grid-cols-[150px_1fr] gap-x-4 gap-y-1">
              {skills.map((cat) => (
                <React.Fragment key={cat.title}>
                  <dt className="font-semibold">{cat.title}</dt>
                  <dd>{cat.skills.join(', ')}</dd>
                </React.Fragment>
              ))}
            </dl>
          </section>

          <section className="mt-5">
            <h2 className="mb-2 text-[14px] font-semibold">Education</h2>
            {education.map((e) => (
              <div key={e.degree} className="flex items-baseline justify-between gap-4">
                <div>
                  <h3 className="font-semibold">{e.degree}</h3>
                  <p className="text-[12px] text-[#5c5c5c]">{e.school}</p>
                </div>
                <span className="shrink-0 text-[12px] text-[#5c5c5c]">{e.period}</span>
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
};
