export const DESKTOP_WINDOW_IDS = ["mapary", "pulto", "zestoc", "apps", "about", "contact"] as const;

export type DesktopWindowId = (typeof DESKTOP_WINDOW_IDS)[number];
export type DesktopBounds = { x: number; y: number; width: number; height: number };
export type DesktopSize = { width: number; height: number };
export type DesktopWindowState = {
  open: boolean;
  minimized: boolean;
  maximized: boolean;
  bounds: DesktopBounds;
  previousBounds: DesktopBounds | null;
};
export type DesktopState = {
  viewport: DesktopSize;
  /** The browser has supplied its first measured viewport after hydration. */
  viewportInitialized: boolean;
  workspace: DesktopSize;
  windows: Record<DesktopWindowId, DesktopWindowState>;
  /** Back to front; every fixed window appears exactly once. */
  zOrder: DesktopWindowId[];
};
export type DesktopAction =
  | { type: "focus" | "open" | "close" | "minimize" | "toggle-maximize"; id: DesktopWindowId }
  | { type: "move"; id: DesktopWindowId; x: number; y: number }
  | { type: "resize"; id: DesktopWindowId; width: number; height: number }
  | { type: "viewport"; width: number; height: number }
  | { type: "initialize"; width: number; height: number };

export const DESKTOP_TOP_BAR_HEIGHT = 38;
export const DESKTOP_DOCK_RESERVE = 145;
export const DESKTOP_MOBILE_BREAKPOINT = 700;

export function isCompactDesktop(width: number, height: number) {
  return width < DESKTOP_MOBILE_BREAKPOINT || height < 500;
}

const INITIAL_LAYOUT: Record<DesktopWindowId, DesktopBounds> = {
  mapary: { x: 110, y: 96, width: 468, height: 310 },
  pulto: { x: 594, y: 56, width: 523, height: 345 },
  zestoc: { x: 1134, y: 96, width: 458, height: 310 },
  apps: { x: 147, y: 420, width: 400, height: 300 },
  about: { x: 498, y: 360, width: 666, height: 378 },
  contact: { x: 1164, y: 420, width: 363, height: 306 },
};

function finite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function viewportSize(width: number, height: number, fallback: DesktopSize): DesktopSize {
  return { width: Math.max(1, finite(width, fallback.width)), height: Math.max(1, finite(height, fallback.height)) };
}

function workspaceSize(viewport: DesktopSize): DesktopSize {
  return { width: viewport.width, height: Math.max(1, viewport.height - DESKTOP_TOP_BAR_HEIGHT - DESKTOP_DOCK_RESERVE) };
}

function fullBounds(workspace: DesktopSize): DesktopBounds {
  return { x: 0, y: 0, ...workspace };
}

/** Keep the complete title bar and its controls inside the usable desktop. */
function clampBounds(bounds: DesktopBounds, workspace: DesktopSize): DesktopBounds {
  const width = Math.min(workspace.width, Math.max(Math.min(280, workspace.width), bounds.width));
  const height = Math.min(workspace.height, Math.max(Math.min(180, workspace.height), bounds.height));
  return {
    x: Math.max(0, Math.min(bounds.x, workspace.width - width)),
    y: Math.max(0, Math.min(bounds.y, workspace.height - height)),
    width,
    height,
  };
}

function sameBounds(a: DesktopBounds, b: DesktopBounds): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

function bringToFront(state: DesktopState, id: DesktopWindowId): DesktopWindowId[] {
  return state.zOrder[state.zOrder.length - 1] === id ? state.zOrder : [...state.zOrder.filter((entry) => entry !== id), id];
}

export function getActiveWindowId(state: DesktopState): DesktopWindowId | null {
  for (let index = state.zOrder.length - 1; index >= 0; index -= 1) {
    const id = state.zOrder[index];
    if (state.windows[id].open && !state.windows[id].minimized) return id;
  }
  return null;
}

export function createDesktopState(width: number, height: number): DesktopState {
  const viewport = viewportSize(width, height, { width: 1648, height: 928 });
  const workspace = workspaceSize(viewport);
  const windows = Object.fromEntries(DESKTOP_WINDOW_IDS.map((id) => {
    const layout = INITIAL_LAYOUT[id];
    const bounds = isCompactDesktop(viewport.width, viewport.height) ? fullBounds(workspace) : clampBounds({
      x: layout.x * workspace.width / 1672,
      y: layout.y * workspace.height / 758,
      width: layout.width * workspace.width / 1672,
      height: layout.height * workspace.height / 758,
    }, workspace);
    return [id, { open: true, minimized: false, maximized: false, bounds, previousBounds: null }];
  })) as Record<DesktopWindowId, DesktopWindowState>;
  return { viewport, viewportInitialized: false, workspace, windows, zOrder: ["mapary", "pulto", "zestoc", "apps", "contact", "about"] };
}

export function desktopReducer(state: DesktopState, action: DesktopAction): DesktopState {
  if (action.type === "initialize") {
    if (state.viewportInitialized) return state;
    return { ...createDesktopState(action.width, action.height), viewportInitialized: true };
  }
  if (action.type === "viewport") {
    const viewport = viewportSize(action.width, action.height, state.viewport);
    if (viewport.width === state.viewport.width && viewport.height === state.viewport.height) return state;
    const workspace = workspaceSize(viewport);
    const windows = { ...state.windows };
    for (const id of DESKTOP_WINDOW_IDS) {
      const window = state.windows[id];
      windows[id] = {
        ...window,
        bounds: window.maximized ? fullBounds(workspace) : clampBounds(window.bounds, workspace),
        previousBounds: window.previousBounds ? clampBounds(window.previousBounds, workspace) : null,
      };
    }
    return { ...state, viewport, workspace, windows };
  }

  // Ignore stale or malformed external input without creating additional windows.
  if (!DESKTOP_WINDOW_IDS.includes(action.id)) return state;
  const window = state.windows[action.id];
  let nextWindow = window;
  let zOrder = state.zOrder;
  if (action.type === "open") {
    if (!window.open || window.minimized) nextWindow = { ...window, open: true, minimized: false };
    zOrder = bringToFront(state, action.id);
  } else if (action.type === "close") {
    if (window.open) nextWindow = { ...window, open: false, minimized: false };
  } else if (!window.open || window.minimized) {
    return state;
  } else if (action.type === "focus") {
    zOrder = bringToFront(state, action.id);
  } else if (action.type === "minimize") {
    nextWindow = { ...window, minimized: true };
  } else if (action.type === "toggle-maximize") {
    nextWindow = window.maximized
      ? { ...window, maximized: false, bounds: clampBounds(window.previousBounds ?? window.bounds, state.workspace), previousBounds: null }
      : { ...window, maximized: true, previousBounds: { ...window.bounds }, bounds: fullBounds(state.workspace) };
    zOrder = bringToFront(state, action.id);
  } else if (!window.maximized && (action.type === "move" || action.type === "resize")) {
    const bounds = clampBounds(action.type === "move"
      ? { ...window.bounds, x: finite(action.x, window.bounds.x), y: finite(action.y, window.bounds.y) }
      : { ...window.bounds, width: finite(action.width, window.bounds.width), height: finite(action.height, window.bounds.height) }, state.workspace);
    if (!sameBounds(window.bounds, bounds)) nextWindow = { ...window, bounds };
  }
  if (nextWindow === window && zOrder === state.zOrder) return state;
  return { ...state, zOrder, windows: nextWindow === window ? state.windows : { ...state.windows, [action.id]: nextWindow } };
}
