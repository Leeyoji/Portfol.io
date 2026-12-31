import { AppId, Rect, WindowSize, WindowState } from '@/types/os';

/** Height of the status bar along the bottom edge. */
export const TASKBAR_HEIGHT = 32;

/** Space kept between a newly opened window and the screen edges. */
const GAP = 16;
/** Width of the desktop menu; new windows open beside it when there is room. */
const MENU_WIDTH = 340;

export const desktopSize = () => ({
  width: window.innerWidth,
  height: window.innerHeight - TASKBAR_HEIGHT,
});

/** Where the eye rests on the desktop, as fractions of the screen. Windows fly out of this point. */
export const EYE = { x: 0.63, y: 0.45 };

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));

/** Where a window opens: beside the desktop menu, stepped per open window, always fully on screen. */
export const placeWindow = (size: WindowSize, openCount: number): Rect => {
  const d = desktopSize();
  const width = Math.min(size.width, d.width - GAP * 2);
  const height = Math.min(size.height, d.height - GAP * 2);
  const step = (openCount % 6) * 28;
  return {
    width,
    height,
    x: clamp(MENU_WIDTH + step, GAP, d.width - width - GAP),
    y: clamp(GAP * 2 + step, GAP, d.height - height - GAP),
  };
};

/** Pulls a window back on screen after the browser is resized. */
export const refitWindow = ({ position, size }: WindowState): Pick<WindowState, 'position' | 'size'> => {
  const d = desktopSize();
  const width = Math.min(size.width, d.width);
  const height = Math.min(size.height, d.height);
  return {
    size: { width, height },
    position: { x: clamp(position.x, 0, d.width - width), y: clamp(position.y, 0, d.height - height) },
  };
};

/* ---------------- Snap ---------------- */

/** A snap zone as fractions of the desktop: [x, y, width, height]. */
export type Zone = [number, number, number, number];

export const SNAP_LAYOUTS: Zone[][] = [
  [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]],
  [[0, 0, 2 / 3, 1], [2 / 3, 0, 1 / 3, 1]],
  [[0, 0, 1 / 3, 1], [1 / 3, 0, 1 / 3, 1], [2 / 3, 0, 1 / 3, 1]],
  [[0, 0, 0.5, 1], [0.5, 0, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
  [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
  [[0, 0, 0.25, 1], [0.25, 0, 0.5, 1], [0.75, 0, 0.25, 1]],
];

export const zoneToRect = ([x, y, w, h]: Zone): Rect => {
  const d = desktopSize();
  return {
    x: Math.round(x * d.width),
    y: Math.round(y * d.height),
    width: Math.round(w * d.width),
    height: Math.round(h * d.height),
  };
};

const EDGE = 4;
const CORNER = 140;

/** Which zone a dragged window snaps to when the pointer reaches a screen edge. */
export const edgeZone = (px: number, py: number): Zone | 'max' | null => {
  const d = desktopSize();
  const nearLeft = px <= EDGE;
  const nearRight = px >= d.width - EDGE;
  if (nearLeft || nearRight) {
    const x = nearLeft ? 0 : 0.5;
    if (py < CORNER) return [x, 0, 0.5, 0.5];
    if (py > d.height - CORNER) return [x, 0.5, 0.5, 0.5];
    return [x, 0, 0.5, 1];
  }
  if (py <= EDGE) return 'max';
  return null;
};

/* ---------------- Task View ---------------- */

export interface Slot extends Rect {
  scale: number;
}

/** Arranges open windows into a centered grid, most recently used first. */
export const taskViewLayout = (windows: Record<AppId, WindowState>): Partial<Record<AppId, Slot>> => {
  const d = desktopSize();
  const ids = (Object.keys(windows) as AppId[])
    .filter((id) => windows[id].isOpen)
    .sort((a, b) => windows[b].zIndex - windows[a].zIndex);
  const n = ids.length;
  if (!n) return {};

  const cols = n <= 3 ? n : Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  const padX = 64;
  const top = 64;
  const bottom = 48;
  const gap = 32;
  const label = 36;
  const cellW = (d.width - padX * 2 - gap * (cols - 1)) / cols;
  const cellH = (d.height - top - bottom - gap * (rows - 1)) / rows;

  const result: Partial<Record<AppId, Slot>> = {};
  ids.forEach((id, i) => {
    const w = windows[id];
    const row = Math.floor(i / cols);
    const col = i % cols;
    const inRow = row === rows - 1 ? n - row * cols : cols;
    const rowOffset = ((cols - inRow) * (cellW + gap)) / 2;
    const natural = w.isMaximized ? d : w.size;
    const scale = Math.min(cellW / natural.width, (cellH - label) / natural.height, 1);
    const width = natural.width * scale;
    const height = natural.height * scale;
    const cx = padX + rowOffset + col * (cellW + gap) + cellW / 2;
    const cy = top + row * (cellH + gap) + label + (cellH - label) / 2;
    result[id] = { x: cx - width / 2, y: cy - height / 2, width, height, scale };
  });
  return result;
};
