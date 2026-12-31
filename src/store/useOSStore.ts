import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { AccentId, AppId, Rect, Toast, WindowPosition, WindowSize, WindowState } from '@/types/os';
import { playSound } from '@/lib/sounds';
import { withViewTransition } from '@/lib/viewTransition';
import { placeWindow, refitWindow } from '@/lib/layout';
import { COVER, reducedMotion, WIND_IN, WIND_OUT } from '@/lib/kamui';
import { portfolioConfig } from '@/config/portfolio';

const DEFAULT_WINDOWS: Record<AppId, WindowState> = {
  finder: {
    id: 'finder',
    title: 'Files',
    icon: 'Folder',
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 10,
    position: { x: 140, y: 60 },
    size: { width: 960, height: 600 },
    defaultPosition: { x: 140, y: 60 },
    defaultSize: { width: 960, height: 600 },
    minSize: { width: 640, height: 400 },
  },
  projects: {
    id: 'projects',
    title: 'Projects',
    icon: 'Briefcase',
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 20,
    position: { x: 180, y: 40 },
    size: { width: 1100, height: 680 },
    defaultPosition: { x: 180, y: 40 },
    defaultSize: { width: 1100, height: 680 },
    minSize: { width: 700, height: 440 },
  },
  music: {
    id: 'music',
    title: 'Music',
    icon: 'Music',
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 17,
    position: { x: 200, y: 60 },
    size: { width: 560, height: 480 },
    defaultPosition: { x: 200, y: 60 },
    defaultSize: { width: 560, height: 480 },
    minSize: { width: 380, height: 320 },
  },
  terminal: {
    id: 'terminal',
    title: 'Terminal',
    icon: 'Terminal',
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 15,
    position: { x: 240, y: 110 },
    size: { width: 760, height: 460 },
    defaultPosition: { x: 240, y: 110 },
    defaultSize: { width: 760, height: 460 },
    minSize: { width: 480, height: 300 },
  },
  notes: {
    id: 'notes',
    title: 'About',
    icon: 'FileText',
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 12,
    position: { x: 200, y: 80 },
    size: { width: 820, height: 460 },
    defaultPosition: { x: 200, y: 80 },
    defaultSize: { width: 820, height: 460 },
    minSize: { width: 480, height: 320 },
  },
  resume: {
    id: 'resume',
    title: 'Resume',
    icon: 'FileCode',
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 14,
    position: { x: 260, y: 40 },
    size: { width: 900, height: 640 },
    defaultPosition: { x: 260, y: 40 },
    defaultSize: { width: 900, height: 640 },
    minSize: { width: 520, height: 400 },
  },
  settings: {
    id: 'settings',
    title: 'Settings',
    icon: 'Settings',
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 11,
    position: { x: 220, y: 60 },
    size: { width: 1000, height: 660 },
    defaultPosition: { x: 220, y: 60 },
    defaultSize: { width: 1000, height: 660 },
    minSize: { width: 700, height: 440 },
  },
  messages: {
    id: 'messages',
    title: 'Contact',
    icon: 'MessageSquare',
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 13,
    position: { x: 300, y: 90 },
    size: { width: 600, height: 430 },
    defaultPosition: { x: 300, y: 90 },
    defaultSize: { width: 600, height: 430 },
    minSize: { width: 380, height: 320 },
  },
};

let warpTimer = 0;

interface OSState {
  windows: Record<AppId, WindowState>;
  activeAppId: AppId | null;
  topZIndex: number;
  wallpaperId: string;
  theme: 'dark' | 'light';
  accentId: AccentId;
  selectedProjectId: string;
  /** Projects as the world inside the eye, or as a plain list. */
  projectsView: 'world' | 'list';
  /** The desk is wound into the eye: on the way into Projects, and until it has closed again. */
  warp: boolean;
  /** Drifting smoke, the pointer's ink trail, blinking: everything that moves without being asked. */
  ambientMotion: boolean;
  soundEnabled: boolean;
  /** Master volume for UI sounds, 0–100. */
  soundVolume: number;
  controlCenterOpen: boolean;
  isMobileView: boolean;
  activeMobileModal: AppId | null;
  /** Apps open on mobile, most recent first. They stay mounted while in the background. */
  mobileApps: AppId[];
  /** intro plays the entrance each time the page opens; locked is only reached with Lock. */
  sessionPhase: 'intro' | 'locked' | 'desktop';
  hasBooted: boolean;
  taskViewOpen: boolean;
  snapPreview: Rect | null;
  toasts: Toast[];
  notifications: Toast[];
  unreadCount: number;

  // Actions
  signIn: () => void;
  lock: () => void;
  setTaskViewOpen: (open: boolean) => void;
  setSnapPreview: (rect: Rect | null) => void;
  snapApp: (id: AppId, rect: Rect) => void;
  detachForDrag: (id: AppId, pointerX: number) => void;
  pushToast: (toast: Omit<Toast, 'id' | 'time'>) => void;
  dismissToast: (id: string) => void;
  clearNotifications: () => void;
  markNotificationsRead: () => void;
  openApp: (id: AppId) => void;
  openProject: (projectId: string) => void;
  setTheme: (theme: 'dark' | 'light') => void;
  setAccentId: (id: AccentId) => void;
  closeApp: (id: AppId) => void;
  minimizeApp: (id: AppId) => void;
  maximizeApp: (id: AppId) => void;
  focusApp: (id: AppId) => void;
  updatePosition: (id: AppId, pos: WindowPosition) => void;
  updateSize: (id: AppId, size: WindowSize) => void;
  setWallpaperId: (id: string) => void;
  toggleTheme: () => void;
  toggleSound: () => void;
  setSoundVolume: (volume: number) => void;
  setControlCenterOpen: (open: boolean) => void;
  toggleControlCenter: () => void;
  setIsMobileView: (isMobile: boolean) => void;
  openMobileModal: (id: AppId) => void;
  closeMobileModal: () => void;
  closeMobileApp: (id: AppId) => void;
  closeAllMobileApps: () => void;
  resetAll: () => void;
  /** Keep every window on screen when the browser is resized. */
  refitWindows: () => void;
}

export const useOSStore = create<OSState>()(
  persist(
    (set, get) => ({
      windows: DEFAULT_WINDOWS,
      activeAppId: null,
      topZIndex: 25,
      wallpaperId: portfolioConfig.wallpapers[0].id,
      theme: 'dark',
      accentId: 'red',
      selectedProjectId: portfolioConfig.projects[0].id,
      projectsView: 'world',
      warp: false,
      ambientMotion: true,
      soundEnabled: true,
      soundVolume: 70,
      controlCenterOpen: false,
      isMobileView: false,
      activeMobileModal: null,
      mobileApps: [],
      sessionPhase: 'intro',
      hasBooted: false,
      taskViewOpen: false,
      snapPreview: null,
      toasts: [],
      notifications: [],
      unreadCount: 0,

      signIn: () => {
        set({ sessionPhase: 'desktop', hasBooted: true });
      },

      lock: () => {
        set({ sessionPhase: 'locked', taskViewOpen: false });
        if (get().soundEnabled) playSound('lock', get().soundVolume);
      },

      setTaskViewOpen: (open) => {
        set({ taskViewOpen: open });
      },

      setSnapPreview: (rect) => {
        set({ snapPreview: rect });
      },

      snapApp: (id, rect) => {
        const { windows } = get();
        const w = windows[id];
        set({
          windows: {
            ...windows,
            [id]: {
              ...w,
              isMaximized: false,
              position: { x: rect.x, y: rect.y },
              size: { width: rect.width, height: rect.height },
              snapRestore: w.snapRestore ?? w.size,
            },
          },
          snapPreview: null,
        });
        if (get().soundEnabled) playSound('snap', get().soundVolume);
      },

      detachForDrag: (id, pointerX) => {
        const { windows } = get();
        const w = windows[id];
        if (!w.isMaximized && !w.snapRestore) return;
        const restore = w.snapRestore ?? w.size;
        const currentLeft = w.isMaximized ? 0 : w.position.x;
        const currentWidth = w.isMaximized ? window.innerWidth : w.size.width;
        // Keep the pointer at the same relative spot on the title bar.
        const ratio = (pointerX - currentLeft) / currentWidth;
        set({
          windows: {
            ...windows,
            [id]: {
              ...w,
              isMaximized: false,
              snapRestore: undefined,
              size: restore,
              position: { x: pointerX - ratio * restore.width, y: w.isMaximized ? 0 : w.position.y },
            },
          },
        });
      },

      pushToast: (toast) => {
        const full: Toast = { ...toast, id: crypto.randomUUID(), time: Date.now() };
        set((s) => ({
          toasts: [...s.toasts, full],
          notifications: [full, ...s.notifications],
          unreadCount: s.unreadCount + 1,
        }));
        if (get().soundEnabled) playSound('notify', get().soundVolume);
      },

      dismissToast: (id) => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      },

      clearNotifications: () => {
        set({ notifications: [], unreadCount: 0 });
      },

      markNotificationsRead: () => {
        set({ unreadCount: 0 });
      },

      openApp: (id: AppId) => {
        const { windows, topZIndex } = get();
        const nextZ = topZIndex + 1;
        const current = windows[id];
        const openCount = Object.values(windows).filter((w) => w.isOpen).length;
        // Projects fills the screen, and with nothing in the way the desk winds into the eye first.
        const entering = id === 'projects' && !current.isOpen;
        const warp =
          entering &&
          get().projectsView === 'world' &&
          !Object.values(windows).some((w) => w.isOpen && !w.isMinimized) &&
          !reducedMotion();
        if (warp) {
          window.clearTimeout(warpTimer);
          warpTimer = window.setTimeout(() => set({ warp: false }), (WIND_IN + COVER * 2) * 1000);
        }
        const rect = current.isOpen ? null : placeWindow(current.snapRestore ?? current.size, openCount);

        set({
          windows: {
            ...windows,
            [id]: {
              ...current,
              ...(rect && {
                position: { x: rect.x, y: rect.y },
                size: { width: rect.width, height: rect.height },
                snapRestore: undefined,
              }),
              isOpen: true,
              isMinimized: false,
              isMaximized: entering || current.isMaximized,
              zIndex: nextZ,
            },
          },
          warp,
          activeAppId: id,
          topZIndex: nextZ,
          activeMobileModal: id,
          mobileApps: [id, ...get().mobileApps.filter((a) => a !== id)],
        });
      },

      openProject: (projectId: string) => {
        set({ selectedProjectId: projectId });
        get().openApp('projects');
      },

      // Appearance changes cross-fade the whole screen via the View Transitions API.
      setTheme: (theme) => {
        withViewTransition(() => {
          document.documentElement.dataset.theme = theme;
          set({ theme });
        });
      },

      setAccentId: (id) => {
        withViewTransition(() => {
          document.documentElement.dataset.accent = id;
          set({ accentId: id });
        });
      },

      closeApp: (id: AppId) => {
        const { windows } = get();
        const warp = id === 'projects' && get().projectsView === 'world' && !reducedMotion();
        if (warp) {
          window.clearTimeout(warpTimer);
          warpTimer = window.setTimeout(() => set({ warp: false }), WIND_OUT * 1000);
        }
        set({
          warp,
          windows: {
            ...windows,
            [id]: {
              ...windows[id],
              isOpen: false,
              isMinimized: false,
              isMaximized: false,
            },
          },
          activeAppId: get().activeAppId === id ? null : get().activeAppId,
          activeMobileModal: get().activeMobileModal === id ? null : get().activeMobileModal,
        });
      },

      minimizeApp: (id: AppId) => {
        const { windows } = get();
        set({
          windows: {
            ...windows,
            [id]: {
              ...windows[id],
              isMinimized: true,
            },
          },
          activeAppId: get().activeAppId === id ? null : get().activeAppId,
        });
      },

      maximizeApp: (id: AppId) => {
        const { windows, topZIndex } = get();
        const nextZ = topZIndex + 1;
        const current = windows[id];
        set({
          windows: {
            ...windows,
            [id]: {
              ...current,
              isMaximized: !current.isMaximized,
              zIndex: nextZ,
            },
          },
          activeAppId: id,
          topZIndex: nextZ,
        });
      },

      focusApp: (id: AppId) => {
        const { windows, topZIndex, activeAppId } = get();
        if (activeAppId === id && windows[id]?.isOpen && !windows[id]?.isMinimized) {
          return;
        }
        const nextZ = topZIndex + 1;
        set({
          windows: {
            ...windows,
            [id]: {
              ...windows[id],
              isMinimized: false,
              zIndex: nextZ,
            },
          },
          activeAppId: id,
          topZIndex: nextZ,
        });
      },

      updatePosition: (id: AppId, pos: WindowPosition) => {
        const { windows } = get();
        set({
          windows: {
            ...windows,
            [id]: {
              ...windows[id],
              position: pos,
            },
          },
        });
      },

      updateSize: (id: AppId, size: WindowSize) => {
        const { windows } = get();
        set({
          windows: {
            ...windows,
            [id]: {
              ...windows[id],
              size: size,
            },
          },
        });
      },

      setWallpaperId: (id: string) => {
        withViewTransition(() => set({ wallpaperId: id }));
      },

      toggleTheme: () => {
        set((state) => ({
          theme: state.theme === 'dark' ? 'light' : 'dark',
        }));
      },

      toggleSound: () => {
        // Turning sound back on from a zero volume restores an audible default.
        set((state) => ({
          soundEnabled: !state.soundEnabled,
          soundVolume: !state.soundEnabled && state.soundVolume === 0 ? 70 : state.soundVolume,
        }));
      },

      setSoundVolume: (volume: number) => {
        const v = Math.max(0, Math.min(100, Math.round(volume)));
        // Dragging up from zero un-mutes; dragging down to zero mutes.
        set({ soundVolume: v, soundEnabled: v > 0 });
      },

      setControlCenterOpen: (open: boolean) => {
        set({ controlCenterOpen: open });
      },

      toggleControlCenter: () => {
        set((state) => ({ controlCenterOpen: !state.controlCenterOpen }));
      },

      setIsMobileView: (isMobile: boolean) => {
        set({ isMobileView: isMobile });
      },

      openMobileModal: (id: AppId) => {
        set((s) => ({ activeMobileModal: id, mobileApps: [id, ...s.mobileApps.filter((a) => a !== id)] }));
      },

      closeMobileModal: () => {
        set({ activeMobileModal: null });
      },

      closeMobileApp: (id: AppId) => {
        set((s) => ({
          mobileApps: s.mobileApps.filter((a) => a !== id),
          activeMobileModal: s.activeMobileModal === id ? null : s.activeMobileModal,
        }));
      },

      closeAllMobileApps: () => {
        set({ mobileApps: [], activeMobileModal: null });
      },

      refitWindows: () => {
        set((s) => ({
          windows: Object.fromEntries(
            Object.entries(s.windows).map(([id, w]) => [id, w.isOpen ? { ...w, ...refitWindow(w) } : w])
          ) as Record<AppId, WindowState>,
        }));
      },

      resetAll: () => {
        set({
          windows: DEFAULT_WINDOWS,
          activeAppId: null,
          topZIndex: 25,
          wallpaperId: portfolioConfig.wallpapers[0].id,
          controlCenterOpen: false,
          activeMobileModal: null,
          mobileApps: [],
        });
      },
    }),
    {
      name: 'portfolio-os-preferences',
      version: 3,
      // Before version 3, orange was the default and the swatch named "Red" was a soft pink.
      // Both now get the real red.
      migrate: (saved) => {
        const state = saved as { accentId?: AccentId };
        const old = state.accentId === 'orange' || state.accentId === 'pink';
        return old ? { ...state, accentId: 'red' as const } : state;
      },
      storage: createJSONStorage(() => localStorage),
      // Only personalization survives a reload; windows always start fresh.
      partialize: (state) => ({
        wallpaperId: state.wallpaperId,
        theme: state.theme,
        accentId: state.accentId,
        ambientMotion: state.ambientMotion,
        soundEnabled: state.soundEnabled,
        soundVolume: state.soundVolume,
      }),
    }
  )
);
