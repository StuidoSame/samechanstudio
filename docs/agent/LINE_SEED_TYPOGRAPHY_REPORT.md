# LINE Seed Typography — 구현 현황 및 검증 인수인계

2026-12-01 KST · **`WEBSITE_LINE_SEED_TYPOGRAPHY_PARTIAL`**

구현과 주요 로컬 검증은 완료했다. 상태는 실제 browser zoom, cold-load CLS, native OS glyph fallback과 실기기 미검증 때문에 `PARTIAL`이며 `LOCAL_READY`로 올리지 않는다.

## 구현 및 자산 현황

- 기존 locale 코드 `ko`, `en`, `ja`, `zh-CN`, `zh-TW`를 보존하고 KR / Sans EN / JP / Noto Sans SC / LINE Seed TW를 선택한다. 브라우저의 지역 코드 매핑과 prepaint `data-font-locale` 초기화, `I18nProvider` 갱신을 사용한다.
- 제공 `font.zip`은 152,386,756 bytes, SHA-256 `8336194C1DB0B8876F7989C195C8D141BB6DDAD39F8A7BFBA7F48EE30F167803`; 353 ZIP entries (268 files), uncompressed file bytes 214,367,654. 전체를 풀지 않고 필요한 LINE Seed WOFF2 8개만 추출했다. 원본 경로·파일별 bytes/hash 및 문서는 [font audit](../../outputs/typography-verification/font-audit.json)에 있다.
- LINE Seed 8개는 합계 12,307,576 bytes (EN 27,928; KR 987,288; JP 4,260,916; TW 7,031,444). Noto Sans SC는 Google Fonts official CSS와 일치하는 101 unique WOFF2 subset, 4,500,544 bytes, `@font-face` variable weight 400–700 / 원본 unicode ranges 유지.
- 현재 manifest: 109 WOFF2 / 16,808,120 bytes와 라이선스 4개 / 17,610 bytes. 출처·전체 SHA-256·개별 HTTP 상태·Noto CSS 처리 범위는 [FONT_SOURCES.md](FONT_SOURCES.md) 및 [font-manifest.json](../../assets/typography/font-manifest.json)에 기록했다. KR/EN shared OFL, JP OFL, TW license, Noto OFL 포함.
- 실제 metadata 버전은 EN 1.003, KR 1.000, JP Regular 1.003/Bold 1.010, TW 1.400. Noto Sans SC 2.004-H2; fvar `wght` 축은 100–900 (default 100), OS/2 weight 100이다. CSS range 400–700과 UI 400/700을 사용하며 정적 400/700 Noto files로 오인하지 않는다.
- Regular 400/Bold 700을 선언하고 합성 굵기는 끈다. 영문 Bold preload는 content-hash query `v=5f11153e44c4`를 사용한다. 라틴 글꼴은 공유하고 CJK는 활성 문자/locale에 필요한 subset만 선택한다. 5개 locale 홈 요청에서 미사용 CJK 요청은 관측되지 않았다.
- Home source-file byte sum은 EN 27,928, KO 551,736, JP 2,132,336, SC 244,432(5 Noto subsets 포함), TW 3,454,848 bytes였다. Header를 포함한 warm-cache transfer는 각각 600/900/900/2,100/900 bytes라 cold download 크기로 해석하지 않는다. 상세 trace는 `outputs/typography-verification/locale-download-summary.json`.
- Noto CSS는 Vinext 중첩 CSS `@import`의 URL base 문제를 피하도록 RootLayout에서 직접 import한다. 기존 UI copy, 아이콘/브랜드 이미지, favicon 및 앱 데이터는 작업 범위 밖으로 두었다.
- 인트로에는 2초 상한 font wait, late fallback 고정 및 이미지 준비 gate를 적용했다. 실제 IAB에서 intro font loaded와 정상 재생 완료를 확인했다. 별도로 1024×768의 2200ms 타이핑/4200ms 확대 고정 프레임에서 700 글꼴의 정렬·선명도를 확인했다(23.27px → 32.53px). 고정 프레임 검사는 정상 재생 시간 측정과 구분한다. Contact 버튼의 700 weight도 수정했다.
- 기존 `BMJUA.otf` 1,302,452 bytes는 사용처 참조와 빈 상위 폴더를 제거하고 실제 삭제했다. 교체 폰트 16,808,120 bytes 대비 순 폰트 용량 증가는 15,505,668 bytes다. ZIP의 214 MB 비압축 크기는 저장소 절감량으로 계산하지 않는다.
- `fontTools 4.69.1`과 Brotli 1.2.1로 109개 cmap 및 대표 문장 양 weight 점검을 통과했다. 도구는 ignored `outputs/tools/font-audit`에서만 사용했고 제품 dependency/lockfile/배포 에셋에는 포함하지 않는다.

## 현재 알려진 검증 상태

- 추출된 LINE Seed 8개는 ZIP 원본 entry와 bytes/hash가 일치한다. Noto 101 subsets는 official Google Fonts CSS/bytes와 비교했고 built assets도 동일 hash다. 개발 HTTP에서 font 109개 모두 200, WOFF2 content type/hash 일치.
- EN Bold의 초기 unversioned URL은 파일 부재 시점에 실패했다. hash query 사용 후 실제 loaded 상태를 확인했다. negative-cache 영향은 검증되지 않은 원인 추정이다.
- React `preload()` 연결 후 SSR 5 routes에서 EN Bold preload 선언은 2개에서 1개로 정리됐고 실제 요청도 1개다. CJK preload 0개.
- 5 locale의 실제 폰트 로딩을 확인했다. 별도로 한국어 Contact의 19 IAB viewport(실제 CSS 폭 320–3840px)에서 body overflow 0, Dock 6개 contained, 대상 텍스트 clipping 0을 확인했다. 390px screenshot과 1024px 여섯 창을 시각 확인했으며 와이드 전체 시각 검사는 남아 있다. classic scrollbar로 client 305/body 320이던 narrow policy 화면은 `min-width:0` 2곳 수정 뒤 client/scroll 305/305, overflow 0. 새 overflow hidden은 추가하지 않았다.
- 대표 문장 2 weights의 cmap 누락은 0. 추가 6개 정적 메시지 카탈로그에서 활성 face 밖의 일반문자를 별도로 분류했다: EN/JA/SC privacy 243 Hangul·계정 삭제 193 Hangul; TW privacy 296·계정 삭제 274 Han/Hangul; KO 0. 다른 번들 글꼴에 있는 문자도 해당 활성 stack에서 자동 사용되는 것은 아니다. 선언된 system fallback의 실제 OS 글리프 출력은 미검증이며 카피는 변경하지 않았다.
- 4 policy routes의 390px/default 및 Aa 1.12 확대를 확인했다(브라우저 zoom은 아님). browser zoom, cold CLS/FPS 및 native OS/실기기 미검증이라 최종 상태는 `WEBSITE_LINE_SEED_TYPOGRAPHY_PARTIAL`.
- 5언어 mixed Contact 입력을 `example.invalid`로 확인하고 발송 없이 기존 3개 draft를 복구했다. Fresh console errors/warnings 0/0.
- 최종 unit 194/194 (skip 0), SSR HTML 20/20, typecheck, related lint, production build PASS. 기존 Vinext route-classification unknown note는 유지.
- 카탈로그 cmap 검사는 ignored FontTools 보고서가 없으면 SKIP한다. 이번 실행은 보고서와 현재 109개 자산의 hash freshness를 확인해 실행했다. 라이선스 4개는 경로 한정 `.gitattributes`로 원래 줄바꿈·공백을 보존하고 Git blob hash도 원문과 대조했다.
- 최종 preview는 `localhost:3001/?intro=full`, 한국어/medium, 347×893, 창 0, 400/700 loaded, preload 1, viewport override reset.

## FONT-01–32 진행표

| ID | 요구 | 상태 | 현재 근거 / 미검증 범위 |
| --- | --- | --- | --- |
| FONT-01 | LINE Seed KR | PASS | 한국어에서 KR 400/700 실제 loaded |
| FONT-02 | LINE Seed Sans EN | PASS | EN 400/700 loaded; versioned Bold preload 1 |
| FONT-03 | LINE Seed JP | PASS | JP 400/700 실제 loaded |
| FONT-04 | Noto Sans SC | PASS | variable face 400/700 loaded, 101 cmap 검사 |
| FONT-05 | LINE Seed TW | PASS | TW 400/700 실제 loaded |
| FONT-06 | Regular 400 | PASS | 실제 5 locale load; inputs 400 |
| FONT-07 | Bold 700 | PASS | Contact 버튼·창/주요 제목 700, 메뉴·Dock·입력은 400 |
| FONT-08 | WOFF2 로딩 | PASS | HTTP 109개 200/hash 동일, IAB에서 실제 face loaded |
| FONT-09 | Locale/lang mapping | PASS | prepaint/provider, 기존 locale/lang 보존 |
| FONT-10 | 혼합 언어 문자열 | PARTIAL | 5언어 입력·draft 복구 PASS; 모든 mixed glyph의 실제 OS 출력 미검증 |
| FONT-11 | 지역별 한자 형태 | PARTIAL | SC/TW 전용 face 적용; native fallback의 실제 OS 모양 미검증 |
| FONT-12 | 누락 glyph 없음 | PARTIAL | 대표 2 weights cmap 누락 0; 일부 catalog glyph는 native fallback |
| FONT-13 | 인트로 타이핑 정렬 | PASS | IAB loaded 후 정상 완료 및 2200ms 타이핑 고정 프레임 확인 |
| FONT-14 | 확대 중 선명도 | PASS | 1024px IAB의 2200/4200ms 새 글꼴 픽셀 확인; 실기기 미검증 |
| FONT-15 | 로드 후 화면 점프 | PARTIAL | late fallback/layout 확인; cold-load CLS/FPS는 미측정 |
| FONT-16 | 메뉴바 레이아웃 | PASS | IAB viewport 및 390px screenshot, target clipping 0 |
| FONT-17 | Dock 레이아웃 | PASS | 19 viewport에서 Dock 6개 모두 contained |
| FONT-18 | Window System | PASS | 1024px 여섯 창, title/h2 700, ZESTOC empty 유지 |
| FONT-19 | Contact 입력창 | PASS | input 400/button 700, 혼합 입력/draft 복구 |
| FONT-20 | Support/Privacy/Terms | PASS | 한국어 4경로 320/390px 및 Aa 1.12 검사 |
| FONT-21 | 모바일 반응형 | PASS | 실제 IAB 19 viewport (320–3840px), 390px screenshot |
| FONT-22 | 태블릿 반응형 | PASS | 19 viewport set, 1024px desktop windows 확인 |
| FONT-23 | 데스크톱 반응형 | PARTIAL | 19 viewport DOM bounds PASS; 와이드 전체 시각·실기기 미검증 |
| FONT-24 | 브라우저 확대 | UNKNOWN | browser zoom 미실행 |
| FONT-25 | 불필요한 다운로드 방지 | PASS | home unused CJK 0, menu 전후 같은 EN assets, preload 1/CJK 0 |
| FONT-26 | 폰트 404 없음 | PASS | 최종 font HTTP 109개 모두 200/hash 동일 |
| FONT-27 | 미사용 폰트 정리 | PASS | BMJUA 1,302,452B와 빈 부모 제거; net growth 별도 기록 |
| FONT-28 | 중복 파일 정리 | PASS | 최종 109개 hash 고유; 기존 중복 파일 삭제는 0개 |
| FONT-29 | 라이선스 보존 | PASS | package에 4 license files, source/hash 기록 |
| FONT-30 | 기존 디자인 보호 | PASS | copy/image/favicon 보존; narrow policy min-width 2곳 조정 |
| FONT-31 | Production Build | PASS | 최종 build 및 109 fonts/4 licenses byte-identical |
| FONT-32 | Console errors | PASS | fresh IAB console errors/warnings 0/0 |

## Git 및 남은 작업

- 시작 HEAD `9310eab46c3c7ed6891a873471b1a558ca465170`; asset commit `934ae1db5d851a1c0e532b0bf847c0790d1c8d1f`, core commit `9285db0b5c844c2725d7b3d8e709ae69f31ffedb`. 기록 시점 HEAD는 core commit, `main`, origin 0 behind/5 ahead. 사용자 lockfile 25 deletions/hash `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190` 보존; push/deploy 0. Handoff 문서는 별도 세 번째 commit이다.
- 실제 역할/model: root GPT-6.1 Sol High(목표 Medium과 다름), docs Luna Medium, assets Luna High, tests Luna Max, UI Terra Medium, loading Sol High; 세션 `turn_context`로 확인.
- 22:36:12 KST 이어진 root session 누적 tokens: input 198,676,392 (cached 196,635,648), output 485,754 (reasoning 268,188), total 199,162,146. 이번 typography task 전용/청구량이 아니며 비용 UNKNOWN.
- Graft refresh/check 808 nodes/1,690 edges/131 files, structure OK; deep graph 미생성, 관련 symbol search 완료. Root estimate 5,270 tokens(도구 추정). RTK 1.3.0 fresh PowerShell manual local PATH로 실행; 같은 상태에서 raw Git 1,490자 → RTK 898자이며 lockfile 정보는 보존됐다. Project cumulative 19 commands, input 2.6K/output 1.1K/saved 1.5K 55.9%는 토큰 추정이며 billing이 아니다.
- 남은 검증은 actual browser zoom, cold-load CLS/FPS, native OS glyph fallback, 와이드 전체 시각 및 실기기다. Preview `localhost:3001` IPv6 loopback 유지; 한국어/medium, 347×893, 창 0, 400/700 loaded, preload 1, viewport override reset.
