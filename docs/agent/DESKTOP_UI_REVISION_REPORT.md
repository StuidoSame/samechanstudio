# Desktop UI Revision — 결과 및 인수인계

2026-12-01 KST · **`WEBSITE_DESKTOP_UI_REVISION_PARTIAL`**

요청된 루트 인트로·초기 데스크톱 상태·Dock·상단 메뉴·언어 UI를 구현했고, IAB에서 주요 기능 및 9개 CSS viewport를 확인했다. macOS와 모바일 실기기는 확인하지 않아 최종 상태는 `PARTIAL`이다. 이전 `WEBSITE_CROSS_PLATFORM_ADAPTIVE_PARTIAL`도 유지한다. Push·배포는 0건이다.

## 요청 최종표

| 항목 | 결과 |
| --- | --- |
| 루트 인트로 항상 재생 | PARTIAL — root 진입·새로고침·브랜드 홈 이동 시 인트로 재생. `entryEpoch` 및 BFCache 복귀 guard 구현; 실제 BFCache 복귀 판별·재진입은 미검증. `?intro=skip`은 개발 전용. hash/session/history/blocked storage가 재생을 막지 않음. |
| 기본 창 닫힘 상태 | PASS — 인트로 완료 후 6개 창 모두 닫힘. |
| Dock Contact 포함 | PASS — 6개 항목, Mapary / PULTO / ZESTOC / Apps / About / Contact 순서, 320px에서도 전체 노출. |
| Dock 확대 애니메이션 | PASS — IAB mouse/pointer Apps drag 관찰. 최대 scale 1.4875 (다른 측정 1.4821), 양옆 1.238/1.233 또는 1.2336/1.2317, 먼 항목 1.0; bar 606×111px 안정. Coarse pointer 및 이웃 spacing <80px에서는 magnification off. Reduced motion은 scale 자체는 instant 적용하고 damping만 끈다. 개발 `?intro=full`은 일반 motion 예외. |
| Apps 아이콘 신규 적용 | PASS — 신규 자체 제작 SVG 2×2 앱 그리드. |
| 상단 메뉴 개편 | PASS — SAME STUDIO, Apps, Support, Privacy, Terms, Language. 앱별 메뉴 제거, 메뉴 overflow 관찰되지 않음. 브랜드 링크는 `/` 재진입으로 데스크톱 상태를 초기화. |
| Language 메뉴 | PASS — 언어 선택 표시·현재 상태 반영, 영어 저장 후 reload 복구. 마무리 언어는 한국어로 복귀. |
| 5개 언어 구조 | PASS — ko, en, ja, zh-CN, zh-TW desktop 메시지와 공통 aria/content provider 연결. 실제 UI에서 다섯 언어 선택을 확인. |
| Responsive 검증 | PARTIAL — 9개 IAB CSS viewport의 실제 inner dimensions 일치, body 가로 overflow 0, 여섯 Dock 항목 포함. Wide DOM bounds는 확인했지만 screenshot backend가 잘라 전체 화면 시각 검증은 PARTIAL. |
| Windows 검증 | PARTIAL — Windows PowerShell 개발·build와 IAB 시각·상호작용 확인. IAB browser engine·OS version 및 물리 Windows Chrome 확인은 입증하지 않았고 DPR은 UNKNOWN. |
| macOS 검증 | PARTIAL — 실행 안 함; macOS Safari/Chrome 결과는 UNKNOWN. |
| Mobile 검증 | PARTIAL — 320/360/390 CSS viewport 및 단일 창·언어·초안 동작을 IAB에서 확인. 물리 iOS/Android, touch 입력은 미검증. |
| Production Build | PASS — 최종 소스 기준 production build 통과. |
| 실제 사용 모델 | 확인한 세션: root GPT-6.1 Sol High (프로젝트 기본 Sol Medium과 다름), state GPT-6.1 Sol High, UI GPT-6.1 Terra Medium, tests GPT-6.0 Luna Max, translations GPT-6.0 Luna High, docs GPT-6.0 Luna Medium. 지정 model/effort별 실행 통합이며 host agent-role metadata는 null이라 Custom role 인식 확인으로 주장하지 않음. |
| 신규 Commit | 소스 4개: `cf404ae` (root intro), `777ebe8` (closed state), `9199074` (distance Dock/SVG), `16743a7` (navigation/locales/integration). 인수인계는 별도 문서 커밋으로 기록하며 최종 SHA는 `git rev-parse HEAD`로 확인한다. |
| Git HEAD | 소스 확인 HEAD `16743a7f05facce2b202543fd6066256d506960d`, `main`; origin 대비 4 ahead / 0 behind. 문서 커밋 후 최신값은 `git rev-parse HEAD`로 확인. |
| Working Tree | 소스 변경은 커밋됨. 기록 시점에는 인수인계 문서 3개와 사용자 `package-lock.json` 변경이 남아 있으며 문서는 별도 커밋 대상이다. 사용자 변경 25 deletions와 SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190`은 보존·제외했다. 최종 상태는 `git status --short`로 확인한다. |
| Git Push / 실제 배포 | 0건 / 0건. |
| 남은 이슈 | macOS·실기기 QA, 넓은 화면 전체 시각 확인, physical touch/zoom/OS-specific 검증. |

## 변경 내용

- Root는 storage/session/history 조건과 무관하게 항상 인트로를 시작한다. 개발 전용 skip 외에 production 우회는 두지 않는다. 인트로의 6.9초 카메라 움직임과 원본 이미지·구도는 변경하지 않았다.
- 인트로 후 기본 데스크톱은 여백·배경·메뉴·Dock만 보인다. 여섯 창은 Dock에서 각각 열고 닫을 수 있으며, 이미 열린 창을 다시 열 때 중복되지 않고 focus가 복귀한다.
- 통합 Dock은 여섯 아이콘만 표시한다. 자체 SVG Apps launcher를 추가했다. Dock 확대는 포인터 거리의 cosine-squared 곡선과 exponential 85ms easing을 사용하며 React frame render 없이 동작한다. 좁은 간격(<80px)과 coarse pointer에서는 확대를 끈다. Reduced motion에서는 scale을 instant 적용해 damping만 끄며 개발 `?intro=full`은 일반 motion 예외다.
- 공통 상단 메뉴는 SAME STUDIO와 Apps/Support/Privacy/Terms/Language다. 브랜드는 `/` 홈 진입, Apps는 Apps 창, Support는 지원 동작, 세 정책 route는 직접 이동, Language는 선택 UI를 연다. 정책 URL과 문구는 바꾸지 않았다.
- 5 locale 메시지는 실제 문자열 및 공통 content/aria provider에 연결했다. 언어 선택은 저장되고 새로고침 후 복구된다.
- 사용자 변경인 `package-lock.json`은 stage·commit 대상에서 제외한다. 이번 작업에서 추가 dependency 없음.

## 실제 브라우저 근거

UI 검사는 IAB에서 수행했다. 브라우저 engine·OS version은 확인되지 않았으므로 Windows Chrome 실기기/앱 검증으로 추정하지 않는다. viewport CSS 크기는 `innerWidth/innerHeight` 실측과 일치했다.

| CSS viewport | 관찰 |
| --- | --- |
| 320×568 | 전체 Dock 6항목 포함, item 최소 약 46.66px, 모든 창 닫힘. |
| 360×800 | 전체 Dock 6항목 포함, single mode. |
| 390×844 | 전체 Dock 6항목 포함, single mode. |
| 768×1024 | 전체 Dock 및 single mode. |
| 1024×768 | 전체 Dock 및 floating mode. |
| 1280×800 | 전체 Dock 및 floating mode. |
| 1440×900 | 실제 viewport 및 DOM 확인. 6창 open/close loop와 Apps 전면 동작 확인; screenshot 너비는 backend에서 1248px로 crop. |
| 1920×1080 | DOM bounds·항목 containment 확인; screenshot 너비 1248px로 crop. |
| 3440×1440 | DOM bounds·항목 containment 확인; screenshot 너비 1339px로 crop. |

1024×768의 final screenshot은 viewport 전체를 보여준다. 모든 viewport에서 body 너비가 CSS viewport를 넘지 않았고 기본 상태는 all-closed였다. 320px에서 여섯 창의 open/close/reopen과 중복 방지·focus 복귀를 확인했다. 1440px은 여섯 창 open/close 및 Apps 전면 동작을 확인했다. Contact 초안을 320px single mode에서 닫고 다시 열어 복원했으며 실제 메일 발송은 없었다. 1440→390×844→844×390→1440 CSS resize cycle은 reload 없이 진행했고 Contact draft와 active window가 보존됐다. 이는 실물 방향 회전 테스트가 아니다.

Root 진입·새로고침·브랜드 홈 이동·Support의 client-side back to home에서 인트로가 보였고, 인트로 완료 후 창이 모두 닫혔다. Support/Privacy/Terms/Delete-account 직접 route는 인트로 없이 열린다. 다섯 locale을 실제 선택했고 English reload persistence를 확인한 뒤 한국어로 복구했다. 한국어 메뉴에서 keyboard End/Escape 동작과 현재 라디오 상태를 확인했다.

최종 IAB 세션은 viewport override를 reset하고 1440×900 root home에서 인트로가 끝난 뒤 한국어·창 닫힘 상태로 남았다.

Desktop screenshots 및 DOM 데이터는 `outputs/desktop-ui-revision/desktop-final.jpg`, `viewport-320.jpg` 등 viewport 파일, `browser-evidence.json`에 있다. 캡처 너비: 1280/1440/1920은 1248px, 3440은 1339px로 제한됐다. 1024px final만 전체 viewport capture다. Wide DOM bounds는 확인했지만 이를 전체 화면 시각 PASS로 간주하지 않는다. Fresh IAB 문서의 console error/warning은 빈 배열이다. 기존 live tab에는 11:20–11:22 HMR old export 로그가 있었으나 이후 새 IAB 확인에서 재발하지 않았다.

## 테스트 및 미확인 범위

- Typecheck 및 영향 파일 lint: PASS. 요구된 brand anchor full reload 때문에 한 줄 `@next/next/no-html-link-for-pages` 예외를 적용했고, 이외 lint rule disable은 없음.
- Production build: PASS (`outputs/desktop-ui-revision/build.log`). 기존 Vinext route classification 안내는 출력됐지만 build 성공.
- Unit: 최종 `npm run test:unit` 152/152 PASS.
- Rendered HTML tests: 최종 17/17 PASS.
- Fresh IAB console: 0 error / 0 warning. Dock hover 실측: 최대 1.4875; 안정적인 bar 폭 약 606px.
- OS·브라우저의 정확한 버전과 DPR, 실제 macOS Safari/Chrome, 실제 iOS/iPadOS/Android/Samsung Internet과 touch는 UNKNOWN. 모든 실제 UI 검사는 IAB에서 수행했으며 물리 Windows Chrome 검증으로 표기하지 않는다.
- OS reduced-motion은 이번 인트로 `?intro=full` 검증이 강제로 일반 재생이므로 최종 UI 경로를 확인하지 못함. 실제 브라우저 zoom, virtual keyboard, 실물 orientation/fold, DPR/display scaling, FPS, 장시간 메모리는 미실행.
- Ultrawide DOM bounds와 dock containment는 확인했으나 capture clipping 때문에 전체 시각 검증은 PARTIAL.

## 저장소·도구 기록

| 항목 | 확인 내용 |
| --- | --- |
| 시작 상태 | `main`, HEAD `2890ceea6b98a63b6a77f1821119745d3a34dd3a`, Windows PowerShell, Node 24.14.1 / npm 11.11.0. origin fetch 후 ahead 0 / behind 0. Working tree dirty, pull은 사용자 lockfile 변경 때문에 skip. |
| 사용자 변경 | `package-lock.json` 25 deletions, SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190`; 보존·제외. |
| 모델 | 확인된 실제 세션: root GPT-6.1 Sol High (기본 목표 Sol Medium과 다름), state GPT-6.1 Sol High, UI GPT-6.1 Terra Medium, tests GPT-6.0 Luna Max, translations GPT-6.0 Luna High, docs GPT-6.0 Luna Medium. 명시 model/effort 실행을 통합. Host `agent_role` metadata는 null이라 Custom role 인식 확인으로 주장하지 않음. |
| Graft | 구조 그래프 refresh/check 통과, 740 nodes. `dockScaleAtDistance` MCP 탐색 성공. 도구 추정: root find 7,489 + file API 3,419 = 10,908; tests 별도 8,129. Deep semantic graph 미생성/0%는 선택 기능. 추정치는 청구량이 아님. |
| RTK | 1.3.0 PowerShell local path, 프로젝트 누적 14명령: input 1,791 / output 820 / 추정 971 절감. 도구 추정치로 청구량이 아님. |
| 토큰 snapshot | 2026-12-01 20:31 KST (UTC 11:31), 요청 직전 token_count 기준 역할별 cumulative delta: root 12,342,298; state 6,259,235; Terra UI 1,945,140; Luna Max tests 4,015,846; Luna High translations 295,273; Luna Medium docs 1,826,082 total tokens. 동일 사용자 이벤트 반복 기록은 시작 baseline에서 제외. 진행 중 snapshot이라 이후 종료분 미포함. 세부값은 `outputs/desktop-ui-revision/token-snapshot.json`; cached input은 input의 부분집합, reasoning은 output의 부분집합이므로 중복 합산하지 않음. 비용·실제 청구·절감률 UNKNOWN. |
| 서버 | 기존 `http://localhost:3001/?intro=full` / `http://localhost:3001/?intro=skip`, loopback IPv6 유지. 다른 서비스 포트나 LAN 노출은 변경하지 않음. |
| Push / Deploy | 0 / 0. |

## 인수인계

1. 이 handoff 문서 커밋 후 `git rev-parse HEAD`와 `git status --short`로 실제 최종 HEAD 및 사용자 lockfile 외 변경이 남지 않았는지 확인한다. 토큰 snapshot은 20:31 KST 진행 중 측정이라 종료 이후 사용량은 미포함이다.
2. macOS와 모바일 실기기 QA를 진행한다. 이 검증이 끝나기 전 상태는 `WEBSITE_DESKTOP_UI_REVISION_PARTIAL`이다.
3. 기존 사용자 `package-lock.json` 25 deletion 변경은 stage하거나 되돌리지 않는다. Push·배포는 별도 요청 전 하지 않는다.
