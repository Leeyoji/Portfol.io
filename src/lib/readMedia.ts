import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Picture, Pictures, Track } from '@/types/os';

const PUBLIC = join(process.cwd(), 'public');
const IMAGE = /\.(jpe?g|png|webp|avif|gif)$/i;
const AUDIO = /\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i;

/** Files in a public folder, in natural order. `?v=` changes when a file is replaced, so browsers fetch the new one. */
const list = (folder: string, kind: RegExp) => {
  const dir = join(PUBLIC, folder);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => kind.test(file))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .map((file) => ({
      src: `/${folder}/${encodeURIComponent(file)}?v=${Math.round(statSync(join(dir, file)).mtimeMs)}`,
      base: file.replace(kind, ''),
    }));
};

const pictures = (folder: string): Picture[] =>
  list(folder, IMAGE).map(({ src, base }) => ({ src, name: base.replace(/[-_]+/g, ' ') }));

/**
 * Server only. Finds the owner's pictures by where they were dropped, so adding one needs no code:
 *   public/pictures/profile.jpg
 *   public/pictures/projects/<project id>.jpg, then <project id>-2.jpg, <project id>-3.jpg…
 *   public/pictures/gallery/<anything>.jpg
 */
export const readPictures = (): Pictures => {
  const projects: Pictures['projects'] = {};
  for (const picture of pictures('pictures/projects')) {
    const id = picture.name.replace(/ \d+$/, '').replace(/ /g, '-').toLowerCase();
    (projects[id] ??= []).push(picture);
  }
  // "flow-canvas-2" sorts before "flow-canvas.jpg"; the unnumbered file is the cover.
  for (const shots of Object.values(projects)) {
    shots.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  }
  return {
    profile: pictures('pictures').find((p) => p.name.toLowerCase() === 'profile') ?? null,
    projects,
    gallery: pictures('pictures/gallery'),
  };
};

/**
 * Server only. Songs dropped in public/music, played in file-name order:
 *   Artist - Title.mp3, with an optional cover beside it called Artist - Title.jpg
 * A leading track number ("01 ") sets the order and is not shown.
 */
export const readMusic = (): Track[] => {
  const covers = list('music', IMAGE);
  return list('music', AUDIO).map(({ src, base }) => {
    const [first, ...rest] = base.replace(/^\d+[\s._-]+/, '').split(' - ');
    const cover = covers.find((c) => c.base.toLowerCase() === base.toLowerCase());
    return {
      src,
      title: rest.length ? rest.join(' - ') : first.replace(/_/g, ' '),
      artist: rest.length ? first : null,
      cover: cover ? { src: cover.src, name: base } : null,
    };
  });
};
