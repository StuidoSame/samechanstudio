import { getDocumentApp, getDocumentUrl, getRequestedDocumentAppId, isDocumentWindowType, type DocumentWindowType } from "../../lib/documentRegistry.ts";
import { createDesktopState, desktopReducer, type DesktopState } from "./desktopState.ts";

export type DesktopDocumentTarget = { type: DocumentWindowType; appId: string; view: "home" | "reader"; sectionId?: string };
type DesktopAboutTarget = { type: "about" };
export type DesktopEntryTarget = DesktopAboutTarget | DesktopDocumentTarget;
export type DesktopLocation = { kind: "home" } | ({ kind: "about" } & DesktopAboutTarget) | ({ kind: "document" } & DesktopDocumentTarget);
const HISTORY_KEY = "__sameStudioDesktopV1";
export const DESKTOP_ROUTE_EVENT = "same-studio:desktop-route";
type Entry = { href: string; state: DesktopState };
type RoutingSession = { suppressIntro: boolean; sequence: number; entries: Map<string, Entry> };
declare global { interface Window { __sameStudioDesktopRouting?: RoutingSession; } }

export function documentSectionFromHash(hash: string): string | undefined {
  if (!hash.startsWith("#") || hash.length < 2 || hash.length > 256) return;
  try { return decodeURIComponent(hash.slice(1)); } catch { return; }
}

export function parseDesktopLocation(value: string | URL, base = "https://samestudio.kr/"): DesktopLocation | null {
  let url: URL;
  try { url = new URL(value, base); } catch { return null; }
  if (!["http:", "https:"].includes(url.protocol)) return null;
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (path === "/") return { kind: "home" };
  if (path === "/about") return { kind: "about", type: "about" };
  const type = path.slice(1);
  if (!isDocumentWindowType(type)) return null;
  const values = url.searchParams.getAll("app");
  const requested = getRequestedDocumentAppId(values.length ? values : undefined);
  const appId = getDocumentApp(requested)?.id ?? requested;
  return { kind: "document", type, appId, view: values.length > 0 || Boolean(url.hash) ? "reader" : "home", sectionId: documentSectionFromHash(url.hash) };
}

/** Fresh direct access shares the same geometry and opens exactly its target. */
export function createDesktopEntryState(target?: DesktopEntryTarget): DesktopState {
  let state = createDesktopState(1440, 900);
  if (!target) return state;
  if (target.type === "about") return desktopReducer(state, { type: "open", id: "about" });
  state = desktopReducer(state, { type: "open-document", id: target.type, appId: target.appId });
  return desktopReducer(state, { type: "document-reading", id: target.type, appId: target.appId, reading: { view: target.view, sectionId: target.sectionId, scrollTop: 0, mobileList: false } });
}

export function documentHref(state: DesktopState, type: DocumentWindowType, currentHref?: string): string {
  const selected = state.documents[type];
  const reading = selected.reading[selected.appId];
  const url = new URL(getDocumentUrl(type, selected.appId), "https://samestudio.kr");
  if (reading?.view === "reader" && selected.appId === "studio") url.searchParams.set("app", "studio");
  if (reading?.view === "reader" && reading.sectionId) url.hash = reading.sectionId;
  const current = currentHref ? new URL(currentHref, url.origin) : undefined;
  const route = current && parseDesktopLocation(current);
  if (current && route?.kind === "document" && route.type === type) {
    // The reader owns `app`. Retain other parameters in their original encoding.
    const other = current.search.slice(1).split("&").filter(part => part && !new URLSearchParams(`&${part}`).has("app"));
    if (other.length) {
      const sameApp = JSON.stringify(current.searchParams.getAll("app")) === JSON.stringify(url.searchParams.getAll("app"));
      url.search = sameApp ? current.search : [url.search.slice(1), ...other].filter(Boolean).join("&");
    }
  }
  return url.pathname + url.search + url.hash;
}

export function restoreDesktopSnapshot(saved: DesktopState, current: DesktopState): DesktopState {
  // Force a geometry pass even when only the measured safe-area box changed.
  return desktopReducer({ ...saved, viewport: { width: -1, height: -1 }, viewportInitialized: true }, { type: "viewport", width: current.viewport.width, height: current.viewport.height, workspace: current.workspace });
}

function ownedId(state: unknown): string | undefined {
  if (!state || typeof state !== "object" || Array.isArray(state)) return;
  const owned = (state as Record<string, unknown>)[HISTORY_KEY];
  if (!owned || typeof owned !== "object" || Array.isArray(owned)) return;
  const value = owned as { version?: unknown; id?: unknown };
  return value.version === 1 && typeof value.id === "string" && value.id.length <= 96 ? value.id : undefined;
}

export type DesktopHistoryController = {
  capture: (state: DesktopState) => void;
  navigate: (href: string, next: DesktopState, replace?: boolean) => void;
  dispose: () => void;
};

/** Own only entries created in this document. Framework/foreign entries are untouched. */
export function createDesktopHistoryController(host: Window, getState: () => DesktopState, restore: (state: DesktopState, route: DesktopLocation) => void): DesktopHistoryController {
  const session = host.__sameStudioDesktopRouting ??= { suppressIntro: false, sequence: 0, entries: new Map() };
  const nextId = () => `${Date.now().toString(36)}-${++session.sequence}`;
  const remember = (id: string, entry: Entry) => {
    session.entries.delete(id);
    session.entries.set(id, entry);
    while (session.entries.size > 128) session.entries.delete(session.entries.keys().next().value!);
  };
  const existingId = ownedId(host.history.state);
  let currentId: string = existingId && session.entries.has(existingId) ? existingId : nextId();
  const href = () => host.location.pathname + host.location.search + host.location.hash;
  const announce = () => host.dispatchEvent(new Event(DESKTOP_ROUTE_EVENT));
  const saveMarker = (id: string, destination: string, replace: boolean) => {
    const existing: unknown = host.history.state;
    const retained = existing && typeof existing === "object" && !Array.isArray(existing) ? existing : {};
    host.history[replace ? "replaceState" : "pushState"]({ ...retained, [HISTORY_KEY]: { version: 1, id } }, "", destination);
  };
  remember(currentId, { href: href(), state: getState() });
  try { saveMarker(currentId, href(), true); } catch { /* Readable desktop does not require History API access. */ }
  const capture = (state: DesktopState) => {
    const id = ownedId(host.history.state);
    if (id === currentId) remember(currentId, { href: href(), state });
  };
  const navigate = (destination: string, next: DesktopState, replace = false) => {
    let url: URL;
    try { url = new URL(destination, host.location.href); } catch { return; }
    if (url.origin !== host.location.origin || !parseDesktopLocation(url)) return;
    const nextHref = url.pathname + url.search + url.hash;
    session.suppressIntro = true;
    capture(getState());
    try {
      if (nextHref !== href()) {
        currentId = replace ? currentId : nextId();
        saveMarker(currentId, nextHref, replace);
      }
      remember(currentId, { href: href(), state: next });
      announce();
    } catch { /* Keep the already opened local window usable when history is unavailable. */ }
  };
  const pop = (event: PopStateEvent) => {
    const id = ownedId(event.state);
    const saved = id ? session.entries.get(id) : undefined;
    const route = parseDesktopLocation(host.location.href);
    if (!id || !saved || saved.href !== href() || !route) return;
    // Vinext's bubble listener fetches a new RSC tree. These same-document
    // entries belong to the live window manager and retain its Contact draft.
    event.stopImmediatePropagation();
    session.suppressIntro = true;
    currentId = id;
    const next = restoreDesktopSnapshot(saved.state, getState());
    restore(next, route);
    remember(id, { href: href(), state: next });
    try { saveMarker(id, href(), true); } catch { /* No write is needed to restore the local state. */ }
    announce();
  };
  host.addEventListener("popstate", pop, true);
  return { capture, navigate, dispose: () => host.removeEventListener("popstate", pop, true) };
}
