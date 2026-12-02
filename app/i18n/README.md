# SAME STUDIO localization

`LOCALIZATION_FIRST = REQUIRED`: design new or changed UI with all five locales, adaptive layout, accessibility, and state preservation from the start.

## Scope and locale contract

All user-facing site UI follows one of these locale IDs: `ko`, `en`, `ja`, `zh-CN`, and `zh-TW`. Keep the Chinese IDs unchanged; they represent Simplified and Traditional Chinese respectively. Korean is the source language and the fallback for missing shared UI keys. Preserve product and company names, app titles, store/platform names, email addresses, URLs, identifiers, and user-entered content. Only specifically approved hero/brand copy may remain in its authored language; this is a narrow exception, not a general exemption for existing English UI.

Localization covers the main portfolio and desktop UI, navigation and accessibility labels, app/store presentation, support and document experiences, account-deletion UI and mail templates, SEO copy, and page metadata. Catalogs are split by ownership across `locales/`, `desktopMessages.ts`, `storeMessages.ts`, `documentMessages.ts`, `documentExperienceMessages.ts`, `deleteAccountMessages.ts`, and `app/lib/seo.ts`. Add or change text in the catalog consumed by its rendered surface; keep matching keys, placeholders, and structured arrays aligned for all five locales.

## Request and browser preference

The shared key is `same-studio-locale-v1`. On the server, a valid locale cookie wins; otherwise `Accept-Language` is parsed by quality, and Korean is the fallback. The browser persists a selected locale in both localStorage and a one-year `SameSite=Lax` cookie (with `Secure` on HTTPS). During hydration, a valid legacy localStorage value takes precedence and is migrated to the cookie; otherwise the cookie and then browser language preference are used.

The first request cannot read localStorage. If the browser has no locale cookie, the initial server response can therefore use `Accept-Language` or Korean until the browser restores its saved localStorage preference. Keep SSR markup, document language, font locale, and the client provider consistent with the request locale; test this first-request limitation instead of assuming server knowledge of browser storage.

The shared locale also selects the rounded font stack. Keep `lang` and `data-font-locale` in sync. Mark content with a known different source language using `lang` so the browser selects that language's face. Inactive language choices use their system fallback to avoid fetching every regional family when opening the menu. [Font sources, weights and loading](../../docs/agent/FONT_SOURCES.md).

## Legal and store content

Localized legal/support text is maintained in its owning catalogs and document data. Preserve the approved original policy meaning and effective dates. Translation or localization checks do not constitute legal approval; legal-body approval status is `UNKNOWN` unless separately confirmed by the authorized reviewer. Do not silently alter policy meaning or dates while translating UI.

Store listings are sourced from official Apple and public Google listing data in `app/lib/storeSources.json` and `app/lib/storeSnapshots.json`. The UI locale/storefront does not prove the language of provider-returned copy: use the recorded `sourceLocale` when confidently detected, and keep Han-only or otherwise unrecognized content unknown. Never infer Simplified or Traditional Chinese from region alone. ISO listing dates are formatted with the source calendar day in UTC; do not shift the displayed date according to the viewer's timezone.

## Verification

Run `npm run test:i18n` for raw catalog parity, blank/type/placeholder checks, duplicate keys, static exposed-text candidates, and dynamic-locale lookup reporting. Review newly reported hardcoded candidates by reachability and intent: classify active UI, approved brand copy, internal text, and legacy/dead surfaces separately. The static scan cannot judge natural wording, prove runtime reachability, or resolve every dynamic key, so these remain explicit review items.

Run the browser check against a local app server after catalog/UI changes:

```powershell
npm run test:i18n:browser -- --engine msedge --smoke
npm run test:i18n:browser -- --engine webkit --smoke
```

For the full Edge matrix, remove `--smoke` from the `msedge` command. WebKit runs representative coverage; it is not a substitute for manual Safari or actual iOS/iPadOS/Android verification. Review the emitted reports and screenshots, direct routes, accessibility, stored preference and first-request behavior, and representative viewport/layout results. Static audits and browser automation do not establish legal approval or device QA; record untested platforms and unknowns rather than claiming complete coverage.

The generated locale audit evidence belongs under ignored `outputs/i18n-audit/`. Do not commit generated audit artifacts or store refreshes with code changes.
