import { apps, type AppItem } from "../../lib/apps";
import type { DesktopWindowId } from "./desktopState";

export type { DesktopWindowId } from "./desktopState";

export const FEATURED_APPS = {
  mapary: apps.find((app) => app.id === "mapary")!,
  pulto: apps.find((app) => app.id === "runtronome")!,
} satisfies Partial<Record<DesktopWindowId, AppItem>>;

export const ZESTOC_ICON = "/assets/icons/zestoc_icon.png";

export function getDesktopAppLabel(app: AppItem) {
  return app.id === FEATURED_APPS.pulto.id ? app.name.toUpperCase() : app.name;
}

export const DESKTOP_ITEMS: readonly { id: DesktopWindowId; label: string; icon?: string; arrivalOrder: number }[] = [
  { id: "mapary", label: getDesktopAppLabel(FEATURED_APPS.mapary), icon: FEATURED_APPS.mapary.icon, arrivalOrder: 0 },
  { id: "pulto", label: getDesktopAppLabel(FEATURED_APPS.pulto), icon: FEATURED_APPS.pulto.icon, arrivalOrder: 1 },
  { id: "zestoc", label: "ZESTOC", icon: ZESTOC_ICON, arrivalOrder: 2 },
  { id: "apps", label: "Apps", arrivalOrder: 3 },
  { id: "about", label: "About", arrivalOrder: 5 },
  { id: "contact", label: "Contact", arrivalOrder: 4 },
];

/** Window registration is independent from the six preserved Dock launchers. */
export const DESKTOP_WINDOWS: readonly { id: DesktopWindowId; label: string; icon?: string; arrivalOrder: number }[] = [
  ...DESKTOP_ITEMS,
  { id: "support", label: "Support", arrivalOrder: 6 },
  { id: "privacy", label: "Privacy", arrivalOrder: 7 },
  { id: "terms", label: "Terms", arrivalOrder: 8 },
];

export function getFeaturedWindowId(appId: string): DesktopWindowId | null {
  if (appId === FEATURED_APPS.mapary.id) return "mapary";
  if (appId === FEATURED_APPS.pulto.id) return "pulto";
  return null;
}
