import type { Locale, TranslationMessages } from "../i18n/types";
import { ko } from "../i18n/locales/ko.ts";
import { en } from "../i18n/locales/en.ts";
import { ja } from "../i18n/locales/ja.ts";
import { zhCN } from "../i18n/locales/zh-CN.ts";
import { zhTW } from "../i18n/locales/zh-TW.ts";
import { PRIVACY_MESSAGES, type PrivacyMessages } from "../privacy/privacyMessages.ts";
import { PULTO_PRIVACY_MESSAGES } from "../privacy/pultoPrivacyMessages.ts";
import { TERMS_MESSAGES, type TermsMessages } from "../terms/termsMessages.ts";
import { DELETE_ACCOUNT_MESSAGES, type DeleteAccountMessages } from "../delete-account/deleteAccountMessages.ts";
import { getDocumentApp, getDocumentAvailability, type DocumentApp, type DocumentAvailability, type DocumentType } from "./documentRegistry.ts";

// This module is intentionally separate from the lightweight desktop registry.
// Desktop document UI imports it only after opening a document; direct routes can SSR it.
const SUPPORT_MESSAGES = { ko: ko.support, en: en.support, ja: ja.support, "zh-CN": zhCN.support, "zh-TW": zhTW.support } satisfies Record<Locale, TranslationMessages["support"]>;

type ResolvedBase = DocumentAvailability & {
  app: DocumentApp | undefined;
  requestedLocale: Locale;
  sourceLocale: Locale | null;
  /** Existing repository translations, not a new legal approval. */
  translationStatus: "existing" | "missing";
  updatedAt?: string;
};
export type ResolvedDocument = ResolvedBase & (
  | { type: "support"; status: "available"; content: TranslationMessages["support"] }
  | { type: "privacy"; status: "available"; content: PrivacyMessages }
  | { type: "terms"; status: "available"; content: TermsMessages }
  | { type: "delete-account"; status: "available"; content: DeleteAccountMessages }
  | { type: DocumentType; status: "missing"; content?: undefined }
);

export function resolveDocument(type: DocumentType, appId: string, locale: Locale): ResolvedDocument {
  const availability = getDocumentAvailability(type, appId);
  const app = getDocumentApp(appId);
  const base: ResolvedBase = {
    ...availability, app, requestedLocale: locale,
    sourceLocale: availability.available ? locale : null,
    translationStatus: availability.available ? "existing" : "missing",
  };
  if (!availability.available) return { ...base, type, status: "missing" };
  if (type === "privacy") {
    const shared = PRIVACY_MESSAGES[locale];
    const pulto = PULTO_PRIVACY_MESSAGES[locale];
    const includePulto = app?.id === "studio" || app?.id === "runtronome";
    const content: PrivacyMessages = includePulto ? {
      ...shared, hero: { ...shared.hero, updated: pulto.updated },
      sections: [...shared.sections, pulto.section],
    } : shared;
    return { ...base, type, status: "available", content, updatedAt: content.hero.updated };
  }
  if (type === "terms") {
    const content = TERMS_MESSAGES[locale];
    return { ...base, type, status: "available", content, updatedAt: content.hero.updated };
  }
  if (type === "delete-account") return { ...base, type, status: "available", content: DELETE_ACCOUNT_MESSAGES[locale] };
  return { ...base, type, status: "available", content: SUPPORT_MESSAGES[locale] };
}
