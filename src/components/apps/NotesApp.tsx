'use client';

import React from 'react';
import { portfolioConfig, SOCIAL_LINKS } from '@/config/portfolio';
import { useOSStore } from '@/store/useOSStore';
import { Button, LinkButton } from '@/components/common/Fluent';
import { Frame, usePictures } from '@/components/common/Pictures';

const { name, role, location, bio } = portfolioConfig;

/** About: a portrait and the bio. (The app id is still `notes`, from when this was a text editor.) */
export const NotesApp: React.FC = () => {
  const { profile } = usePictures();
  const openApp = useOSStore((s) => s.openApp);

  return (
    <div className="@container custom-scrollbar h-full select-text overflow-y-auto text-fg">
      <div className="flex flex-col gap-6 px-5 py-6 @xl:flex-row @xl:gap-8 @xl:px-8">
        <Frame
          picture={profile}
          alt={`Portrait of ${name}`}
          sizes="(max-width: 767px) 90vw, 280px"
          path="public/pictures/profile.jpg"
          eager
          className="aspect-[4/5] w-full max-w-[280px] shrink-0 self-start @xl:w-[38%]"
        />
        <div className="min-w-0 max-w-[62ch]">
          <h2 className="font-display text-2xl font-medium leading-8">{name}</h2>
          <p className="mt-1 text-sm text-fg-2">{role}</p>
          <p className="text-sm text-fg-2">{location}</p>
          <div className="mt-5 space-y-3 text-base leading-6">
            {bio.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button variant="accent" onClick={() => openApp('messages')}>
              Contact
            </Button>
            {SOCIAL_LINKS.map(({ label, url }) => (
              <LinkButton key={label} href={url} target="_blank" rel="noopener noreferrer">
                {label}
              </LinkButton>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
