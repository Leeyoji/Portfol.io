'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy, Mail } from 'lucide-react';
import { portfolioConfig, SOCIAL_LINKS } from '@/config/portfolio';
import { useOSStore } from '@/store/useOSStore';
import { Frame, usePictures } from '@/components/common/Pictures';
import { Button, LinkButton } from '@/components/common/Fluent';

const { name, role, location, email } = portfolioConfig;

/** A link the way people say it: no https, no www, no slash at the end. */
const plain = (url: string) => url.replace(/^https?:\/\/(www\.|web\.)?/, '').replace(/\/$/, '');

/** Contact: the email address and the profiles. (The app id is still `messages`, from when this was a chat.) */
export const MessagesApp: React.FC = () => {
  const { profile } = usePictures();
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      useOSStore.getState().pushToast({
        appId: 'messages',
        title: 'Couldn’t copy automatically',
        body: `My email is ${email}.`,
      });
    }
  };

  return (
    <div className="@container custom-scrollbar h-full select-text overflow-y-auto text-fg">
      <div className="px-5 py-6 @md:px-8">
        <div className="flex items-center gap-4">
          {profile && <Frame picture={profile} alt={`Portrait of ${name}`} sizes="64px" className="h-16 w-16 shrink-0" />}
          <div className="min-w-0 text-sm text-fg-2">
            <h2 className="text-base font-semibold text-fg">{name}</h2>
            <p>{role}</p>
            <p>{location}</p>
          </div>
        </div>

        <p className="mt-7 font-display text-xl font-medium leading-8 [overflow-wrap:anywhere] @md:text-2xl">{email}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <LinkButton variant="accent" href={`mailto:${email}`}>
            <Mail size={14} aria-hidden="true" /> Send email
          </LinkButton>
          <Button onClick={copyEmail}>
            {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            <span aria-live="polite">{copied ? 'Copied' : 'Copy email'}</span>
          </Button>
        </div>

        <ul aria-label="Profiles" className="mt-7 border-t border-divider">
          {SOCIAL_LINKS.map(({ label, url }) => (
            <li key={label} className="border-b border-divider">
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex h-11 items-center gap-4 text-sm hover:bg-subtle-hover"
              >
                <span className="w-20 shrink-0 font-semibold">{label}</span>
                <span className="min-w-0 flex-1 truncate text-fg-2 group-hover:text-fg">{plain(url)}</span>
                <ArrowUpRight size={16} aria-hidden="true" className="mr-2 shrink-0 text-fg-3 group-hover:text-fg" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
