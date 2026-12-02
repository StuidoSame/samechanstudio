import { apps, type AppItem } from "../../lib/apps";
import type { DesktopWindowId, DesktopDockId } from "./desktopState";

export type { DesktopWindowId } from "./desktopState";

export const FEATURED_APPS = {
  mapary: apps.find((app) => app.id === "mapary")!,
  pulto: apps.find((app) => app.id === "runtronome")!,
} satisfies Partial<Record<DesktopWindowId, AppItem>>;

export const ZESTOC_ICON = "/assets/icons/zestoc_icon.png";

export function getDesktopAppLabel(app: AppItem) {
  return app.id === FEATURED_APPS.pulto.id ? app.name.toUpperCase() : app.name;
}

type DockItem = { id: DesktopDockId; label: string; icon?: string; arrivalOrder: number };
export const DESKTOP_ITEMS: readonly DockItem[] = [
  { id: "mapary", label: getDesktopAppLabel(FEATURED_APPS.mapary), icon: FEATURED_APPS.mapary.icon, arrivalOrder: 0 },
  { id: "pulto", label: getDesktopAppLabel(FEATURED_APPS.pulto), icon: FEATURED_APPS.pulto.icon, arrivalOrder: 1 },
  { id: "zestoc", label: "ZESTOC", icon: ZESTOC_ICON, arrivalOrder: 2 },
  { id: "drum", label: "Drum", icon: "/assets/icons/drum-launcher.svg", arrivalOrder: 3 },
  { id: "game", label: "Game", icon: "/assets/icons/game-launcher.svg", arrivalOrder: 4 },
  { id: "apps", label: "Apps", arrivalOrder: 5 },
  { id: "about", label: "About", arrivalOrder: 5 },
  { id: "contact", label: "Contact", arrivalOrder: 4 },
];

/** Game is a launcher only. Each game owns one independently managed window. */
export const DESKTOP_WINDOWS: readonly { id: DesktopWindowId; label: string; icon?: string; arrivalOrder: number }[] = [
  ...DESKTOP_ITEMS.filter((item): item is DockItem & { id: DesktopWindowId } => item.id !== "game"),
  { id: "minesweeper", label: "Minesweeper", arrivalOrder: 6 },
  { id: "game-2048", label: "2048", arrivalOrder: 7 },
  { id: "rhythm", label: "Rhythm", arrivalOrder: 8 },
  { id: "support", label: "Support", arrivalOrder: 6 },
  { id: "privacy", label: "Privacy", arrivalOrder: 7 },
  { id: "terms", label: "Terms", arrivalOrder: 8 },
];

export function getFeaturedWindowId(appId: string): DesktopWindowId | null {
  if (appId === FEATURED_APPS.mapary.id) return "mapary";
  if (appId === FEATURED_APPS.pulto.id) return "pulto";
  return null;
}
