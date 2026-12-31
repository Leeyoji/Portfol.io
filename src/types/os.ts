export type AppId =
  | 'finder'
  | 'projects'
  | 'music'
  | 'terminal'
  | 'notes'
  | 'resume'
  | 'settings'
  | 'messages';

export type AccentId = 'red' | 'blue' | 'violet' | 'green' | 'orange' | 'pink' | 'teal';

export interface WindowPosition {
  x: number;
  y: number;
}

export interface WindowSize {
  width: number;
  height: number;
}

export interface WindowState {
  id: AppId;
  title: string;
  icon: string;
  isOpen: boolean;
  isMinimized: boolean;
  isMaximized: boolean;
  zIndex: number;
  position: WindowPosition;
  size: WindowSize;
  defaultPosition: WindowPosition;
  defaultSize: WindowSize;
  minSize: WindowSize;
  /** Size to return to when a snapped window is dragged away. */
  snapRestore?: WindowSize;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Toast {
  id: string;
  appId: AppId;
  title: string;
  body: string;
  action?: { label: string; appId: AppId };
  time: number;
}

export interface ProjectItem {
  id: string;
  title: string;
  tagline: string;
  description: string;
  /** What the owner did, when others worked on it too. */
  part?: string;
  category: 'Web' | 'Mobile' | 'Data' | 'Game' | 'Case study';
  tags: string[];
  features: string[];
  demoUrl?: string;
  /** Shown under the buttons, for a demo that needs a word of help. */
  demoNote?: string;
  videoUrl?: string;
  /** A PDF in public/documents. */
  documentUrl?: string;
  githubUrl?: string;
  /** Also listed on the resume. */
  featured?: boolean;
}

export interface SkillCategory {
  title: string;
  skills: string[];
}

export interface ExperienceItem {
  company: string;
  role: string;
  period: string;
  location?: string;
  description: string[];
  technologies: string[];
}

export interface EducationItem {
  degree: string;
  school: string;
  period: string;
}

export interface WallpaperOption {
  id: string;
  name: string;
  /** Show the pixel eye, or leave the desk a flat color. */
  eye: boolean;
  /** One of the owner's pictures, drawn on the desk in dithered pixels. */
  picture?: Picture;
}

export interface Picture {
  src: string;
  /** The file name without its extension, dashes turned into spaces. */
  name: string;
}

/** Everything found in public/pictures (see lib/readPictures.ts). */
export interface Pictures {
  profile: Picture | null;
  /** By project id; the first one is the cover. */
  projects: Record<string, Picture[]>;
  gallery: Picture[];
}

export interface Track {
  src: string;
  title: string;
  artist: string | null;
  cover: Picture | null;
}

export interface PortfolioConfig {
  name: string;
  role: string;
  headline: string;
  location: string;
  email: string;
  socials: {
    github: string;
    linkedin: string;
    facebook?: string;
    instagram?: string;
  };
  bio: string[];
  projects: ProjectItem[];
  skills: SkillCategory[];
  experience: ExperienceItem[];
  education: EducationItem[];
  wallpapers: WallpaperOption[];
}
