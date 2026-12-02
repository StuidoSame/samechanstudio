import { apps } from "./apps.ts";
import type { Locale } from "../i18n/types";

export const DOCUMENT_WINDOW_TYPES = ["support", "privacy", "terms"] as const;
export type DocumentWindowType = (typeof DOCUMENT_WINDOW_TYPES)[number];
export type DocumentType = DocumentWindowType | "delete-account";
export type DocumentScope = "studio" | "shared" | "app-specific" | "missing";
export type DocumentReadingState = {
  scrollTop: number;
  /** Landing and article positions are independent and survive window restore. */
  homeScrollTop?: number;
  view?: "home" | "reader";
  sectionId?: string;
  query?: string;
  openFaqIndex?: number | null;
  mobileList?: boolean;
};
export const DEFAULT_DOCUMENT_READING: DocumentReadingState = { scrollTop: 0, mobileList: true };

export type DocumentWindowProps = {
  type: DocumentWindowType;
  appId: string;
  readingState: DocumentReadingState;
  onSelectApp: (appId: string, reading?: Partial<DocumentReadingState>) => void;
  onReadingStateChange: (patch: Partial<DocumentReadingState>) => void;
  onOpenDocument: (type: DocumentWindowType, appId?: string) => void;
  onOpenContact: (appId?: string) => void;
};

export type DocumentApp = {
  id: string;
  name: string;
  icon?: string;
  kind: "studio" | "app" | "upcoming" | "legacy";
};

export const DOCUMENT_APPS: readonly DocumentApp[] = [
  { id: "studio", name: "SAME STUDIO", kind: "studio" },
  ...apps.map(({ id, name, icon }) => ({ id, name: id === "runtronome" ? name.toUpperCase() : name, icon, kind: "app" as const })),
  { id: "zestoc", name: "ZESTOC", icon: "/assets/icons/zestoc_icon.png", kind: "upcoming" },
  // Existing support's ETC choices have no official local icon or separate policy.
  { id: "pini", name: "PINI", kind: "legacy" },
  { id: "pepesnap", name: "PEPESNAP", kind: "legacy" },
];

export function getDocumentApp(appId = "studio"): DocumentApp | undefined {
  const normalized = appId === "pulto" ? "runtronome" : appId === "etc" || appId === "other" ? "studio" : appId;
  return DOCUMENT_APPS.find((app) => app.id === normalized);
}

export function getRequestedDocumentAppId(query: string | readonly string[] | undefined): string {
  if (query === undefined) return "studio";

  const value = typeof query === "string" ? query : query.length === 1 ? query[0] : "";
  return value.slice(0, 100) || "unknown";
}

export function isDocumentWindowType(value: string): value is DocumentWindowType {
  return (DOCUMENT_WINDOW_TYPES as readonly string[]).includes(value);
}

export type DocumentAvailability = {
  type: DocumentType;
  appId: string;
  available: boolean;
  scope: DocumentScope;
  canonicalUrl: string;
  sourcePaths: readonly string[];
  availableLocales: readonly Locale[];
};
const ALL_LOCALES: readonly Locale[] = ["ko", "en", "ja", "zh-CN", "zh-TW"];
// Audited references only. Adding an app to the portfolio does not establish
// that an existing legal document applies to its data processing or services.
const SHARED_POLICY_APP_IDS: ReadonlySet<string> = new Set([
  "mapary", "runtronome", "evrune", "tocklist", "skkoo", "terubozu", "waesseum",
]);

export function getDocumentAvailability(type: DocumentType, appId = "studio"): DocumentAvailability {
  const app = getDocumentApp(appId);
  const hasPolicyReference = app?.kind === "studio" || Boolean(app && SHARED_POLICY_APP_IDS.has(app.id));
  let scope: DocumentScope = "missing";
  let sourcePaths: readonly string[] = [];
  if (type === "support" && app) {
    scope = app.kind === "studio" ? "studio" : "shared";
    sourcePaths = ["app/i18n/locales/", "app/support/supportInquiries.ts"];
  } else if (type === "privacy" && app && hasPolicyReference) {
    scope = app.kind === "studio" ? "studio" : app.id === "runtronome" ? "app-specific" : "shared";
    sourcePaths = app.kind === "studio" || app.id === "runtronome"
      ? ["app/privacy/privacyMessages.ts", "app/privacy/pultoPrivacyMessages.ts"]
      : ["app/privacy/privacyMessages.ts"];
  } else if (type === "terms" && app && hasPolicyReference) {
    scope = app.kind === "studio" ? "studio" : "shared";
    sourcePaths = ["app/terms/termsMessages.ts"];
  } else if (type === "delete-account" && (appId === "studio" || app?.id === "evrune")) {
    scope = "app-specific";
    sourcePaths = ["app/delete-account/deleteAccountMessages.ts"];
  }
  return {
    type, appId: app?.id ?? appId, available: scope !== "missing", scope,
    canonicalUrl: type === "privacy" && app?.id === "runtronome" ? "/privacy/#pulto" : `/${type}/`,
    sourcePaths, availableLocales: scope === "missing" ? [] : ALL_LOCALES,
  };
}

/** Optional selection preserves the public pathname and existing section hash. */
export function getDocumentUrl(type: DocumentType, appId = "studio"): string {
  const document = getDocumentAvailability(type, appId);
  if (appId === "studio") return document.canonicalUrl;
  const [path, hash] = document.canonicalUrl.split("#");
  const query = new URLSearchParams({ app: document.appId });
  return `${path}?${query}${hash ? `#${hash}` : ""}`;
}
