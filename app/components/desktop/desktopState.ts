import { isDocumentWindowType, type DocumentReadingState, type DocumentWindowType } from "../../lib/documentRegistry.ts";

export const DESKTOP_DOCK_IDS = ["mapary", "pulto", "zestoc", "drum", "game", "apps", "about", "contact"] as const;
export const GAME_WINDOW_IDS = ["minesweeper", "game-2048", "rhythm"] as const;
export const DESKTOP_WINDOW_IDS = ["mapary", "pulto", "zestoc", "drum", ...GAME_WINDOW_IDS, "apps", "about", "contact", "support", "privacy", "terms"] as const;
export type DesktopDockId = (typeof DESKTOP_DOCK_IDS)[number];
export type GameWindowId = (typeof GAME_WINDOW_IDS)[number];
export function isGameWindow(id: string): id is GameWindowId { return GAME_WINDOW_IDS.some(game => game === id); }
export function getWindowDockId(id: DesktopWindowId): DesktopDockId | null {
  return isGameWindow(id) ? "game" : DESKTOP_DOCK_IDS.find(dock => dock === id) ?? null;
}

export type DesktopWindowId = (typeof DESKTOP_WINDOW_IDS)[number];
export type DesktopBounds = { x: number; y: number; width: number; height: number };
export type DesktopSize = { width: number; height: number };
export type DesktopWindowState = {
  open: boolean;
  minimized: boolean;
  maximized: boolean;
  bounds: DesktopBounds;
  /** User's floating layout; responsive clamping never overwrites it. */
  preferredBounds: DesktopBounds;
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
  documents: Record<DocumentWindowType, { appId: string; reading: Record<string, DocumentReadingState> }>;
};
export type DesktopAction =
  | { type: "restore"; state: DesktopState }
  | { type: "focus" | "open" | "close" | "minimize" | "toggle-maximize"; id: DesktopWindowId }
  | { type: "move"; id: DesktopWindowId; x: number; y: number }
  | { type: "resize"; id: DesktopWindowId; width: number; height: number }
  | { type: "viewport"; width: number; height: number; workspace?: DesktopSize }
  | { type: "initialize"; width: number; height: number; workspace?: DesktopSize }
  | { type: "open-document"; id: DocumentWindowType; appId?: string }
  | { type: "document-select"; id: DocumentWindowType; appId: string; reading?: Partial<DocumentReadingState> }
  | { type: "document-reading"; id: DocumentWindowType; appId: string; reading: Partial<DocumentReadingState> };

export const DESKTOP_TOP_BAR_HEIGHT = 38;
export const DESKTOP_DOCK_RESERVE = 145;
export const DESKTOP_MOBILE_BREAKPOINT = 768;

export const DESKTOP_WINDOW_MIN_BOUNDS: Record<DesktopWindowId, DesktopSize> = {
  mapary: { width: 400, height: 280 }, pulto: { width: 400, height: 280 },
  zestoc: { width: 300, height: 220 }, apps: { width: 340, height: 260 },
  about: { width: 520, height: 300 }, contact: { width: 340, height: 280 },
  support: { width: 560, height: 380 }, privacy: { width: 560, height: 380 }, terms: { width: 560, height: 380 },
  drum: { width: 560, height: 400 }, minesweeper: { width: 360, height: 380 },
  "game-2048": { width: 340, height: 400 }, rhythm: { width: 420, height: 480 },
};

export function isCompactDesktop(width: number, height: number) {
  return width < DESKTOP_MOBILE_BREAKPOINT || height < 600 || (width < 1200 && height > width);
}

const INITIAL_LAYOUT: Record<DesktopWindowId, DesktopBounds> = {
  mapary: { x: 110, y: 96, width: 468, height: 310 },
  pulto: { x: 594, y: 56, width: 523, height: 345 },
  zestoc: { x: 1134, y: 96, width: 458, height: 310 },
  apps: { x: 147, y: 420, width: 400, height: 300 },
  about: { x: 546, y: 104, width: 580, height: 550 },
  contact: { x: 1164, y: 420, width: 520, height: 680 },
  support: { x: 366, y: 54, width: 940, height: 650 },
  privacy: { x: 366, y: 54, width: 940, height: 650 },
  terms: { x: 366, y: 54, width: 940, height: 650 },
  drum: { x: 210, y: 25, width: 1000, height: 690 },
  minesweeper: { x: 120, y: 35, width: 620, height: 650 },
  "game-2048": { x: 630, y: 70, width: 510, height: 650 },
  rhythm: { x: 950, y: 25, width: 620, height: 710 },
};

function finite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function viewportSize(width: number, height: number, fallback: DesktopSize): DesktopSize {
  return { width: Math.max(1, finite(width, fallback.width)), height: Math.max(1, finite(height, fallback.height)) };
}

function workspaceSize(viewport: DesktopSize, measured?: DesktopSize): DesktopSize {
  const margin = isCompactDesktop(viewport.width, viewport.height) ? 16 : 0;
  return viewportSize(measured?.width ?? viewport.width - margin, measured?.height ?? viewport.height - DESKTOP_TOP_BAR_HEIGHT - DESKTOP_DOCK_RESERVE, { width: 1, height: 1 });
}

function fullBounds(workspace: DesktopSize): DesktopBounds {
  return { x: 0, y: 0, ...workspace };
}

/** Keep the complete title bar and its controls inside the usable desktop. */
function clampBounds(bounds: DesktopBounds, workspace: DesktopSize, id: DesktopWindowId): DesktopBounds {
  const minimum = DESKTOP_WINDOW_MIN_BOUNDS[id];
  const width = Math.min(workspace.width, Math.max(Math.min(minimum.width, workspace.width), bounds.width));
  const height = Math.min(workspace.height, Math.max(Math.min(minimum.height, workspace.height), bounds.height));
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

export function createDesktopState(width: number, height: number, measuredWorkspace?: DesktopSize): DesktopState {
  const viewport = viewportSize(width, height, { width: 1648, height: 928 });
  const workspace = workspaceSize(viewport, measuredWorkspace);
  // Keep a readable composition on small floating desktops and avoid enlarging
  // every window indefinitely on ultrawide/4K screens.
  const canvas = { width: Math.min(1672, Math.max(1024, workspace.width)), height: Math.min(758, Math.max(600, workspace.height)) };
  const offset = { x: Math.max(0, (workspace.width - canvas.width) / 2), y: Math.max(0, (workspace.height - canvas.height) / 2) };
  const windows = Object.fromEntries(DESKTOP_WINDOW_IDS.map((id) => {
    const layout = INITIAL_LAYOUT[id];
    const minimum = DESKTOP_WINDOW_MIN_BOUNDS[id];
    const documentSize = {
      width: Math.max(minimum.width, Math.min(980, workspace.width - 32)),
      height: Math.max(minimum.height, Math.min(680, workspace.height - 32)),
    };
    const preferredBounds = isDocumentWindowType(id) ? {
      x: Math.max(0, (workspace.width - documentSize.width) / 2),
      y: Math.max(0, (workspace.height - documentSize.height) / 2),
      ...documentSize,
    } : {
      x: offset.x + layout.x * canvas.width / 1672,
      y: offset.y + layout.y * canvas.height / 758,
      width: Math.max(minimum.width, layout.width * canvas.width / 1672),
      height: Math.max(minimum.height, layout.height * canvas.height / 758),
    };
    const bounds = clampBounds(preferredBounds, workspace, id);
    return [id, { open: false, minimized: false, maximized: false, bounds, preferredBounds, previousBounds: null }];
  })) as Record<DesktopWindowId, DesktopWindowState>;
  return {
    viewport, viewportInitialized: false, workspace, windows,
    zOrder: ["support", "privacy", "terms", "mapary", "pulto", "zestoc", "drum", ...GAME_WINDOW_IDS, "apps", "contact", "about"],
    documents: {
      support: { appId: "studio", reading: {} },
      privacy: { appId: "studio", reading: {} },
      terms: { appId: "studio", reading: {} },
    },
  };
}

export function desktopReducer(state: DesktopState, action: DesktopAction): DesktopState {
  if (action.type === "restore") return action.state;
  if (action.type === "open-document") {
    if (!["support", "privacy", "terms"].includes(action.id)) return state;
    const opened = desktopReducer(state, { type: "open", id: action.id });
    if (action.appId === undefined) return opened;
    // Contextual app links open the complete document. Menu restores (no appId)
    // retain the independent overview/reader state of the existing window.
    return desktopReducer(opened, { type: "document-select", id: action.id, appId: action.appId, reading: { view: "reader" } });
  }
  if (action.type === "document-select" || action.type === "document-reading") {
    if (!["support", "privacy", "terms"].includes(action.id) || !action.appId || action.appId.length > 100) return state;
    const document = state.documents[action.id];
    if (action.type === "document-select") {
      const selected = document.appId === action.appId ? state : { ...state, documents: { ...state.documents, [action.id]: { ...document, appId: action.appId } } };
      return desktopReducer(selected, { type: "document-reading", id: action.id, appId: action.appId, reading: { mobileList: false, ...action.reading } });
    }
    const current = document.reading[action.appId] ?? { scrollTop: 0, mobileList: true };
    const reading = { ...current, ...action.reading, scrollTop: Math.max(0, finite(action.reading.scrollTop ?? current.scrollTop, current.scrollTop)) };
    if (Object.keys(reading).every((key) => reading[key as keyof DocumentReadingState] === current[key as keyof DocumentReadingState])) return state;
    return { ...state, documents: { ...state.documents, [action.id]: { ...document, reading: { ...document.reading, [action.appId]: reading } } } };
  }
  if (action.type === "initialize") {
    if (state.viewportInitialized) return state;
    const measured = createDesktopState(action.width, action.height, action.workspace);
    for (const id of DESKTOP_WINDOW_IDS) {
      measured.windows[id] = { ...measured.windows[id], open: state.windows[id].open, minimized: state.windows[id].minimized };
    }
    return { ...measured, viewportInitialized: true, documents: state.documents, zOrder: state.zOrder };
  }
  if (action.type === "viewport") {
    const viewport = viewportSize(action.width, action.height, state.viewport);
    const workspace = workspaceSize(viewport, action.workspace);
    if (viewport.width === state.viewport.width && viewport.height === state.viewport.height && workspace.width === state.workspace.width && workspace.height === state.workspace.height) return state;
    const windows = { ...state.windows };
    for (const id of DESKTOP_WINDOW_IDS) {
      const window = state.windows[id];
      windows[id] = {
        ...window,
        bounds: window.maximized ? fullBounds(workspace) : clampBounds(window.preferredBounds, workspace, id),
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
    // Single-window presentation already fills the workspace. Do not consume
    // the floating maximize/restore bookmark when the device folds or rotates.
    if (isCompactDesktop(state.viewport.width, state.viewport.height)) return state;
    nextWindow = window.maximized
      ? { ...window, maximized: false, preferredBounds: window.previousBounds ?? window.preferredBounds, bounds: clampBounds(window.previousBounds ?? window.preferredBounds, state.workspace, action.id), previousBounds: null }
      : { ...window, maximized: true, previousBounds: { ...window.preferredBounds }, bounds: fullBounds(state.workspace) };
    zOrder = bringToFront(state, action.id);
  } else if (!window.maximized && !isCompactDesktop(state.viewport.width, state.viewport.height) && (action.type === "move" || action.type === "resize")) {
    const bounds = clampBounds(action.type === "move"
      ? { ...window.bounds, x: finite(action.x, window.bounds.x), y: finite(action.y, window.bounds.y) }
      : { ...window.bounds, width: finite(action.width, window.bounds.width), height: finite(action.height, window.bounds.height) }, state.workspace, action.id);
    if (!sameBounds(window.bounds, bounds)) nextWindow = { ...window, bounds, preferredBounds: action.type === "move" ? { ...window.preferredBounds, x: bounds.x, y: bounds.y } : bounds };
  }
  if (nextWindow === window && zOrder === state.zOrder) return state;
  return { ...state, zOrder, windows: nextWindow === window ? state.windows : { ...state.windows, [action.id]: nextWindow } };
}
