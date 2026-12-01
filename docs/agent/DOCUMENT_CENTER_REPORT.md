# Support · Privacy · Terms Document Center

**2026-12-01–02 KST · status: `WEBSITE_DOCUMENT_CENTER_PARTIAL`**

Local implementation, automated validation and IAB interaction checks are complete. Actual macOS/mobile/native browser, touch and browser/OS zoom checks remain unverified under the existing cross-platform policy; legal translation approval is recorded separately. No production release is authorized by this report.

## Scope and implementation

Support, Privacy, and Terms are registered as three independent windows in the existing desktop window system. They open closed at startup, do not duplicate on repeated activation, and preserve other windows. A shared `DocumentRegistry`, `DocumentContentData`, article rendering, and Finder-like white/plain reading surface serve both desktop windows and direct routes. The existing six Dock launchers, app listing, intro, store links, app content, policy source strings, route metadata, and canonical URLs were retained.

The registry has 11 choices: SAME STUDIO; the seven current apps Mapary, PULTO, EVRUNE, TOCOBI, SKKOO, Teru Bozu, and WAESSEUM; and the existing Zestoc, PINI, and PEPESNAP entries. Policy availability is an explicit audited allowlist of seven apps, so adding an app cannot silently grant it another app's policy. PULTO's Android Wear scope is explicit. Zestoc and the two legacy entries without legal source documents remain marked missing; legacy/upcoming Support is contact-only. Shared FAQ contains 12 general entries and makes no app-specific warranty.

Existing legal source catalogs, support translations, and delete-account source were preserved. An independent review compared 3,115 source values across 30 legal render cases with zero missing values, plus 10 hostile rendering/URL cases, 15 contact-only cases, and four query cases (`outputs/document-security-review.json`). This compares normalized source content; it does not claim raw CRLF/LF disk bytes are identical. Five existing UI/legal locales are retained; translation approval remains UNKNOWN. EVRUNE deletion remains the existing email-compose path, not server-side deletion. Existing policy dates remain as sourced (common policy 07.28; PULTO 11.11); the combined public Privacy date 11.11 is retained.

## URL and security evidence

The independent production URL audit recorded 13 successful observations: four slashless routes redirect with HTTP 308 to slash routes, four canonical document/delete-account routes return 200, three legacy `.html` aliases return 301 to canonical routes, and robots/sitemap return 200 (`outputs/document-public-url-audit.json`). The final built HTML suite passed 23/23 tests, including complete document bodies, metadata, no intro, queries and bounded legacy redirect chains. The final local HTTP audit passed 18/18 observations (`outputs/document-local-url-audit.json`): the same 13 public paths, four selected/unknown app queries, and an encoded duplicate-key alias query. All three raw `.html` aliases return 301 to the exact slash route; query encoding and order are preserved. A small Vite pre-handler reuses the existing `public/_redirects` rules before Vinext normalization; middleware covers application handling. The actual dev server was checked; the preview hook has unit coverage but a separate preview process was not launched.

Rendering uses escaped React text, encoded fixed-recipient mailto links, and allowlisted local paths; no raw HTML, injected script, iframe, or new collection service was added. Direct-route query IDs are bounded; unknown apps resolve to missing, and aliases retain app context. Existing URLs and canonical metadata remain unchanged. Policy source text was not rewritten.

## Validation evidence

| Check | Result / evidence |
|---|---|
| Independent legal-content/security review | PASS with scope limits; 30 cases, 3,115 source values, 0 missing; 10 hostile URL/render cases; 15 contact-only cases; 4 query cases |
| Targeted route/window tests | PASS 21/21, `outputs/document-target-tests.log` |
| Built HTML | Final PASS 23/23, `outputs/document-html-final.log` |
| Public URLs | 13 observations, all expected redirect or HTTP 200, `outputs/document-public-url-audit.json` |
| Production build | Final PASS, `outputs/document-build-final.log`; Vinext reports route static classification as unknown, not a build failure |
| Unit suite | Final PASS 227/227, `outputs/document-unit-final.log` |
| TypeScript / scoped lint | PASS after source cleanup; lint includes the new build plugin with `--no-ignore` |
| Final local URLs | PASS 18/18; canonical, SSR body, no intro, 301 aliases and raw query preservation |
| IAB desktop | 1280×720; nine total registered windows initially closed, six Dock items; three document windows coexist; search, FAQ, selection/context persistence, scroll restoration, maximize/restore/move/resize exercised |
| IAB mobile / tablet / wide | 14 CSS viewport samples listed below; app-list/back flow, direct body, selected context and controls remain reachable; no horizontal overflow |
| Five locales / store context | All three navigation labels and existing document locale fonts checked; all eight portfolio app contexts tested, with ZESTOC Support only |
| Accessibility / console | Keyboard title move/resize, Escape/launcher focus, FAQ, native TOC, large text checked; final observed errors/warnings 0/0 |
| Zoom | Actual browser zoom control/effect not observable in this IAB session; UNKNOWN |
| Native / physical devices | Windows native browser, macOS, iOS, Android, physical touch, OS zoom, real keyboard/safe-area variants: UNKNOWN |
| Legal translation approval | UNKNOWN; no new legal translation or legal opinion |

In IAB, Mapary search/FAQ and app switching preserved the selected context; scroll restoration returned to 1453px. PULTO privacy reached the annex at 5627px and showed the 11.11 source date; Mapary privacy showed 07.28. Three document windows coexisted without duplicate IDs. These are browser-session observations, not native-device certification.

## Source and cleanup inventory

The 13 public URL observations are listed above. Their exact paths are `/support`, `/support/`, `/privacy`, `/privacy/`, `/terms`, `/terms/`, `/delete-account`, `/delete-account/`, `/support.html`, `/privacy.html`, `/terms.html`, `/sitemap.xml`, and `/robots.txt`.

Verified and removed after reference checks: `app/privacy/PrivacyArchive.tsx`, `app/terms/TermsArchive.tsx`, `app/support/SupportContent.tsx`, `app/support/SupportHero.tsx`, `app/support/SupportCosmosBackground.tsx`, `app/support/support-cosmic.css`, `app/components/archive/ArchiveHeroScene.tsx`, and `app/components/archive/useActiveArchiveSection.ts` (8 files; 45,141 bytes). Graft and `rg` reference scans found no remaining references. Raw legal catalogs, routes, icons, licenses, shared section/cosmos code, and Delete Account were retained. No unrelated app or operating-system files were touched.

## Environment, git, and handoff

- Start HEAD: `57ce533287462a3d304903def6d08673b08aae47`, branch `main`; fetch succeeded, ahead 0 / behind 0. A user-owned `package-lock.json` change (25 deletions; SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190`) was preserved and excluded from work.
- Six source/cleanup commits: `2a0e29f` sources/rendering; `1ad7e90` window integration; `e54e2cc` contextual links; `4985e9b` direct routes; `0de2248` aliases/SSR tests; `3fd5eab` obsolete layouts. Source checkpoint HEAD: `3fd5eab`. This handoff is the seventh local commit; obtain its final SHA from Git (a commit cannot contain its own SHA). The only intended remaining worktree change is the pre-existing user lockfile.
- Pushes: 0. Deployments: 0. Existing local dev server was reused on port 3001; middleware auto-discovery required a restart. No redundant server or operational change was made.
- Graft was used for actual SAME STUDIO symbol/reference exploration and cleanup. Final structural build/check: OK, 898 nodes / 1,942 edges / 144 cards. Optional deep semantic layer was not built. RTK 1.3.0 executed in a fresh PowerShell after explicit project PATH/database setup; no automatic persistent PATH hook is claimed. Original Git output was also inspected so compressed output was not the only evidence.
- Public URL audit used an escalated fetch. No secret or credential was printed or committed.
- Local preview: `http://localhost:3001/?intro=full`; direct documents: `http://localhost:3001/support/`, `http://localhost:3001/privacy/`, `http://localhost:3001/terms/`.

**Remaining:** actual macOS Safari/Chrome, separate Windows browsers, iOS/iPadOS/Android devices, touch, physical orientation/fold changes, safe-area/virtual keyboard behavior, and actual browser/OS zoom. Existing five-locale legal translation approval remains UNKNOWN. Do not rewrite policy text to resolve these gaps. Push and deployment remain prohibited without an explicit request.

## Document source inventory

All listed existing documents are available in ko/en/ja/zh-CN/zh-TW. Support uses original locale catalogs and `app/support/supportInquiries.ts`; Privacy uses `app/privacy/privacyMessages.ts` plus the existing PULTO annex where specified; Terms uses `app/terms/termsMessages.ts`. Deletion uses the unchanged `app/delete-account/deleteAccountMessages.ts`. Contact remains `contact@samestudio.kr`. Source revision dates are not invented effective dates: common Privacy and Terms say 2026.07.28; PULTO annex/composite Privacy says 2026.11.11. A distinct effective date is not asserted when absent from the source. Original store URLs remain in `app/lib/apps.ts` and the unchanged store snapshot catalog.

| App ID | Official display name | Support | Privacy | Terms | Delete account |
|---|---|---|---|---|---|
| studio | SAME STUDIO | `/support/` | `/privacy/`, common + PULTO annex | `/terms/` | `/delete-account/` existing EVRUNE guidance |
| mapary | Mapary | `/support/?app=mapary` | `/privacy/?app=mapary`, shared | `/terms/?app=mapary`, shared | No separate source |
| runtronome | PULTO | `/support/?app=runtronome` | `/privacy/#pulto` existing anchor; selected view `/privacy/?app=runtronome#pulto` | `/terms/?app=runtronome`, shared | No separate source |
| evrune | EVRUNE | `/support/?app=evrune` | `/privacy/?app=evrune`, shared | `/terms/?app=evrune`, shared | `/delete-account/` |
| tocklist | TOCOBI | `/support/?app=tocklist` | `/privacy/?app=tocklist`, shared | `/terms/?app=tocklist`, shared | No separate source |
| skkoo | SKKOO | `/support/?app=skkoo` | `/privacy/?app=skkoo`, shared | `/terms/?app=skkoo`, shared | No separate source |
| terubozu | Teru Bozu | `/support/?app=terubozu` | `/privacy/?app=terubozu`, shared | `/terms/?app=terubozu`, shared | No separate source |
| waesseum | WAESSEUM | `/support/?app=waesseum` | `/privacy/?app=waesseum`, shared | `/terms/?app=waesseum`, shared | No separate source |
| zestoc | ZESTOC | Contact only | Missing | Missing | Missing |
| pini | PINI | Existing legacy inquiry | Missing | Missing | Missing |
| pepesnap | PEPESNAP | Existing legacy inquiry | Missing | Missing | Missing |

Studio/current-seven support uses the unchanged conditional common FAQ; it does not claim every app implements each feature. ZESTOC and legacy support omit that FAQ. Shared policy application follows the seven existing references, not inferred coverage for future apps. Missing policy views and unknown app queries show missing content. Eight actual local app icons are used; Studio and legacy entries with no verified icon remain text-only.

## Browser evidence and limits

Host: Windows, Node 24.14.1/npm 11.11.0. UI checks used the Codex IAB and observed DPR 1; its engine/version and actual device equivalence are UNKNOWN. Input was DOM/browser mouse and keyboard automation. Viewport samples were 320×568, 360×800, 390×844, 844×390, 360×840, 538×900, 539×900, 720×900, 768×1024, 1024×768, 1280×800, 1440×900, 1920×1080 and 3440×1440. The document container breakpoint was checked on both sides. These are measured CSS viewports, not physical fold/rotation tests or full visual approval of every wide screen.

All 11 sidebar entries × three document types (33 combinations) were checked: correct common/PULTO sections, contact-only/missing states and icon decoding. All portfolio app-to-document links retained app context without a new tab. Five locale switches preserved selection and bounds. Support search returned actual FAQ matches and an empty state; FAQ selection/query and 1453px reading position survived app switches and minimize/close/reopen. Modified Privacy bounds returned after a 320px round trip. PULTO's existing hash opened the annex on direct access; Mapary Terms linked to Mapary Privacy. Delete Account still displayed its original EVRUNE form; nothing was submitted or sent.

The existing large-font preference produced 17.92px body text at 320px without horizontal clipping; medium was restored. Browser zoom shortcuts had no observable zoom effect, so actual browser zoom is UNKNOWN. The final mobile direct document was visually checked: html/body height 568px at a 568px viewport, independent reader scroll, no external 1px scroll. The hidden live announcement was positioned at the origin to remove that overflow without disabling announcements. Temporary tabs were closed and viewport overrides reset. Final observed main/direct console error and warning lists were empty.

## Actual execution and measured usage

Project configuration remains `gpt-6.1-sol/medium`. The existing manager session's actual `turn_context` is **`gpt-6.1-sol/high`**; it is not reported as Sol Medium. Role calls returned results automatically without user model switching. No Sol Max or unapproved fallback was used. These are task-session observations, not a new-chat persistence retest.

The following task deltas come from session `total_token_usage`, beginning with the user's request at 2026-12-01 23:35:11.115 KST. Manager snapshot: 2026-12-02 00:30:37.168 KST; children: their last completed token event. Subsequent finalization calls are excluded. Reused sessions subtract their pre-request counters.

| Session / role | Actual model / reasoning | total_tokens delta |
|---|---|---:|
| Manager | gpt-6.1-sol / high | 45,483,361 |
| Source/URL investigation | gpt-6-luna / medium | 3,031,799 |
| Navigation translation | gpt-6-luna / high | 987,443 |
| Shared renderer / tests | gpt-6-luna / max | 13,722,833 |
| UI | gpt-6.1-terra / medium | 2,009,609 |
| Window / redirect integration | gpt-6.1-sol / high | 7,144,944 |
| Independent content / security review | gpt-6.1-sol / xhigh | 3,010,774 |
| Handoff draft | gpt-6-luna / medium | 397,258 |
| Simple session-counter sum | Metadata snapshot only | 75,788,021 |

Summed input 75,488,995 (cached subset 74,571,264); output 299,026 (reasoning subset 181,746); cache write 0. These repeated-context counters are not unique text volume, a final invoice or deduplicated provider billing. Actual account billing/cost is UNKNOWN. Metadata-only evidence is in ignored `outputs/document-usage.json`; raw session logs and machine-specific paths are not committed.

Known reported Graft estimate: approximately 1,016,946 tokens (manager 35,184; source investigator 353,290; integration 252,517; UI 3,782; translation 6,976; renderer/tests 102,930; independent review 262,267). Some follow-up calls were not itemized; this is an incomplete estimate with repeated full-file baselines, not billed savings. RTK project snapshot: 23 cumulative commands, about 1.8K estimated tokens saved / 55.1%. It includes earlier tasks and is not task-only measured savings.
