import type { DocumentWindowType } from "../../lib/documentRegistry";

const HISTORY_NAMESPACE = "__sameStudioDirectDocumentV1";
export type DirectDocumentPosition = { appId: string; scrollTop: number };
type HistoryAccess = Pick<History, "state" | "replaceState">;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Only a position and selected registry ID belong to the current history entry. */
export function readDirectDocumentPosition(history: HistoryAccess, type: DocumentWindowType): DirectDocumentPosition | null {
  try {
    const state: unknown = history.state;
    const value = isRecord(state) ? state[HISTORY_NAMESPACE] : null;
    if (!isRecord(value) || value.version !== 1 || value.type !== type || typeof value.appId !== "string" || !/^[a-z0-9-]{1,100}$/i.test(value.appId) || typeof value.scrollTop !== "number" || !Number.isFinite(value.scrollTop) || value.scrollTop < 0) return null;
    return { appId: value.appId, scrollTop: value.scrollTop };
  } catch { return null; }
}

export function writeDirectDocumentPosition(history: HistoryAccess, type: DocumentWindowType, position: DirectDocumentPosition): boolean {
  if (!/^[a-z0-9-]{1,100}$/i.test(position.appId) || !Number.isFinite(position.scrollTop) || position.scrollTop < 0) return false;
  try {
    const state: unknown = history.state;
    // Router-owned primitives/arrays cannot accept a namespace without changing
    // their shape. Never replace them or change the current query/hash/URL.
    if (state !== null && state !== undefined && !isRecord(state)) return false;
    history.replaceState({ ...(isRecord(state) ? state : {}), [HISTORY_NAMESPACE]: { version: 1, type, appId: position.appId, scrollTop: position.scrollTop } }, "");
    return true;
  } catch { return false; }
}

export function directDocumentAnchor(hash: string): string | null {
  if (!hash.startsWith("#") || hash.length < 2 || hash.length > 256) return null;
  try { return decodeURIComponent(hash.slice(1)); } catch { return null; }
}

/** Flush while the outgoing entry is still current. WebKit's pagehide can
 * already expose the incoming entry during a back/forward navigation. */
export function installDirectDocumentHistory(
  host: Pick<Window, "history" | "performance" | "addEventListener" | "removeEventListener">,
  type: DocumentWindowType,
  capture: () => DirectDocumentPosition,
  restorePosition: (position: DirectDocumentPosition) => void,
) {
  const restore = () => {
    const saved = readDirectDocumentPosition(host.history, type);
    if (saved) restorePosition(saved);
  };
  let historyNavigation = false;
  try {
    const navigation = host.performance?.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
    historyNavigation = navigation?.type === "back_forward";
  } catch { /* Navigation timing is optional; native history remains usable. */ }
  if (historyNavigation) restore();
  const save = () => { writeDirectDocumentPosition(host.history, type, capture()); };
  const show = (event: PageTransitionEvent) => { if (event.persisted || historyNavigation) restore(); };
  host.addEventListener("beforeunload", save);
  host.addEventListener("pageshow", show);
  host.addEventListener("popstate", restore);
  return () => {
    host.removeEventListener("beforeunload", save);
    host.removeEventListener("pageshow", show);
    host.removeEventListener("popstate", restore);
  };
}
