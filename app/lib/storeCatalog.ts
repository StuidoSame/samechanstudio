import type { Locale } from "../i18n/types";
import { apps } from "./apps.ts";
import { getAppScreenshotSet, DETAIL_SCREEN_ORDER } from "./appScreenshots.ts";
import sources from "./storeSources.json" with { type: "json" };
import snapshots from "./storeSnapshots.json" with { type: "json" };

export type StorePlatform = "apple" | "google";
export type StoreStatus = "published" | "coming-soon" | "unverified";
export type StoreScreenshot = {
  src: string;
  width?: number;
  height?: number;
  device: "phone" | "ipad" | "watch";
};

export type StoreSnapshot = {
  status: "published";
  source: "apple-lookup" | "google-public";
  sourceUrl: string;
  fetchedAt: string;
  storefrontLocale: Locale;
  sourceLocale: Locale | null;
  title: string;
  developer?: string;
  description?: string;
  shortDescription?: string;
  icon?: string;
  screenshots: StoreScreenshot[];
  url: string;
  version?: string;
  releaseNotes?: string;
  releaseDate?: string;
  updatedAt?: string;
  rating?: number;
  ratingCount?: number;
  supportUrl?: string;
  privacyUrl?: string;
};

export type StoreApp = {
  id: string;
  name: string;
  icon: string;
  accent: string;
  accentRgb: string;
  screenshotId?: string;
  appleId?: string;
  androidPackage?: string;
  stores: Record<StorePlatform, { status: StoreStatus; url?: string }>;
};

export type StoreListing = Omit<StoreSnapshot, "status" | "source" | "sourceUrl" | "fetchedAt" | "storefrontLocale" | "url" | "icon"> & {
  appId: string;
  platform: StorePlatform;
  status: StoreStatus;
  requestedLocale: Locale;
  source: StoreSnapshot["source"] | "local" | "none";
  sourceUrl?: string;
  fetchedAt?: string;
  storefrontLocale?: Locale;
  url?: string;
  icon: string;
  screenshotSource: "official" | "local" | "none";
  screenshotLocale: Locale | null;
};

type StoreSource = { appleId?: string; androidPackage?: string; status?: StoreStatus };
type SnapshotIndex = Record<string, Partial<Record<StorePlatform, Partial<Record<Locale, StoreSnapshot>>>>>;
const sourceIndex = sources as Record<string, StoreSource>;
const snapshotIndex = snapshots.listings as SnapshotIndex;
const FALLBACK_LOCALES: readonly Locale[] = ["en", "ko", "ja", "zh-CN", "zh-TW"];

export function isOfficialStoreUrl(value: string, platform: StorePlatform): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      (platform === "apple" ? url.hostname === "apps.apple.com" :
        url.hostname === "play.google.com" && url.pathname === "/store/apps/details");
  } catch { return false; }
}

function verifiedSnapshot(appId: string, platform: StorePlatform, locale?: Locale) {
  const byLocale = snapshotIndex[appId]?.[platform];
  const candidates = locale ? [locale, ...FALLBACK_LOCALES.filter((item) => item !== locale)] : FALLBACK_LOCALES;
  return candidates.map((key) => byLocale?.[key]).find((entry) =>
    entry?.status === "published" && isOfficialStoreUrl(entry.url, platform),
  );
}

function storeState(appId: string, platform: StorePlatform): StoreApp["stores"][StorePlatform] {
  if (sourceIndex[appId]?.status === "coming-soon") return { status: "coming-soon" };
  const snapshot = verifiedSnapshot(appId, platform);
  return snapshot ? { status: "published", url: snapshot.url } : { status: "unverified" };
}

export const STORE_CATALOG: readonly StoreApp[] = [
  ...apps.map((app) => ({
    id: app.id, name: app.name, icon: app.icon, accent: app.accent, accentRgb: app.accentRgb,
    screenshotId: app.screenshotId, ...sourceIndex[app.id],
    stores: { apple: storeState(app.id, "apple"), google: storeState(app.id, "google") },
  })),
  {
    id: "zestoc", name: "ZESTOC", icon: "/assets/icons/zestoc_icon.png", accent: "#a98cff", accentRgb: "169, 140, 255",
    stores: { apple: storeState("zestoc", "apple"), google: storeState("zestoc", "google") },
  },
];

export function getStoreApp(appId: string): StoreApp | undefined {
  return STORE_CATALOG.find((app) => app.id === (appId === "pulto" ? "runtronome" : appId));
}

export function getStoreListing(appId: string, platform: StorePlatform, locale: Locale): StoreListing | undefined {
  const app = getStoreApp(appId);
  if (!app) return undefined;
  const snapshot = verifiedSnapshot(app.id, platform, locale);
  const status = app.stores[platform].status;
  const localSets = status === "coming-soon" ? [] : DETAIL_SCREEN_ORDER.map((screen) => ({
    screen, ...getAppScreenshotSet({ appId: app.screenshotId ?? app.id, platform: platform === "apple" ? "apple" : "android", screen, locale }),
  }));
  const localScreenshots: StoreScreenshot[] = localSets.flatMap((set) => set.screenshots.map((shot) => ({ ...shot, device: set.screen })));
  const officialScreenshots = snapshot?.screenshots ?? [];
  const screenshots = officialScreenshots.length ? officialScreenshots : localScreenshots;
  return {
    appId: app.id, platform, requestedLocale: locale, sourceLocale: null,
    title: app.name, source: localScreenshots.length ? "local" : "none",
    supportUrl: "/support/", privacyUrl: "/privacy/",
    ...snapshot,
    status,
    icon: snapshot?.icon ?? app.icon,
    url: status === "published" ? snapshot?.url : undefined,
    screenshots,
    screenshotSource: officialScreenshots.length ? "official" : localScreenshots.length ? "local" : "none",
    screenshotLocale: officialScreenshots.length ? snapshot?.sourceLocale ?? null : localSets.find((set) => set.screenshots.length)?.locale ?? null,
  };
}
