# Adaptive First 구현·검증 보고서

2026-12-01 KST · **`WEBSITE_CROSS_PLATFORM_ADAPTIVE_PARTIAL`**

로컬 반응형 구현과 자동 검증은 완료했다. 변경 후 화면을 실제 브라우저에서 확인하려던 단계는 Windows Firefox URL 정책 지원 제한으로 중단되었다. 이는 자동 검토 거부가 아니라 CUA 도구의 현재 브라우저 URL 정책 제한이다. macOS와 모바일 실기기 검증은 UNKNOWN이므로 READY로 판정하지 않는다.

## 요청 매트릭스 요약

| 최종 보고 항목 | 실제 결과 |
| --- | --- |
| 영구 적응형 개발 정책 | PASS — 기존 CROSS_PLATFORM.md를 재사용해 CROSS_PLATFORM_ADAPTIVE_FIRST = REQUIRED를 추가하고 AGENTS·TESTING에서 필수로 연결. |
| 공통 코드베이스 | PASS — 동일 코드에서 viewport 상태에 따라 floating desktop과 단일 활성 작업 화면 제공. 기존 앱/정책 콘텐츠와 데이터·링크·SEO를 유지. |
| Windows 개발 및 빌드 | PASS — Windows PowerShell, Node 24.14.1/npm 11.11.0에서 typecheck, 영향 파일 lint, unit 및 production build 통과. |
| macOS 개발 및 빌드 | UNKNOWN — 이 작업에서 macOS 실행 안 함. |
| Windows 브라우저 | PARTIAL — 변경 전 IAB Chromium 관찰에서 모바일 Dock 잘림과 태블릿 About 내용 클리핑을 확인. 변경 후 Firefox CUA 열기는 성공했지만 창 선택 단계가 정책 지원 제한으로 중단돼 수정 결과 UI QA는 수행하지 못함. |
| macOS 브라우저 | UNKNOWN — Safari/Chrome 실제 확인 안 함. |
| iOS Safari / Android Chrome / Samsung Internet | UNKNOWN — 실기기와 해당 브라우저에서 확인 안 함. |
| Desktop / Laptop / Ultrawide / Tablet / Mobile / Foldable | PARTIAL — 19개 viewport와 breakpoint 주변 Node 상태·bounds 회귀는 통과. 수정 후 실제 화면과 foldable 실기기는 미확인. |
| Cinematic Intro / Camera Transition | PARTIAL — 인트로·전환 기존 구현과 reduced-motion 경로 보존. Adaptive layout 변경 후 실제 브라우저 재생/복귀는 미검증. |
| Menu Bar / Dock / Window System | PARTIAL — 좁은 화면에서 동일 여섯 기능을 제공하는 단일 화면 모드 구현. 320×568 변경 전 Dock 측정에서 About·Contact 항목이 화면 오른쪽 밖으로 나간 것이 확인됐으며 수정 후 시각 재확인은 안 됨. |
| Mapary / PULTO / ZESTOC / Apps / About / Contact | PARTIAL — 기존 앱·콘텐츠·링크 유지, 6창 상태·bounds·restore 자동 검사 통과. 수정 후 각 창 실제 표시 QA는 안 됨. |
| 운영 페이지 | PARTIAL — 정책 문구·데이터 변경 없음. 변경 전 Privacy 320×568에서 body/document 폭 320, 가로 overflow 없음 확인. 다섯 직접 경로 HTTP 200 및 단일 viewport-fit=cover 태그를 확인했다. 변경 후 브라우저 표시·콘솔은 미확인. |
| 화면 회전 / Resize | PARTIAL — geometry와 preferred bounds 복구, maximize/restore 보존 검사는 통과. 실제 OS 회전은 미실행. |
| Safe Area / Virtual Keyboard | PARTIAL — safe area 포함 workspace bounds 기준과 pinch zoom 구별 로직, viewport hook 자동 검사는 통과. 실기기 주소창·키보드·inset은 미검증. |
| Touch / Mouse / Keyboard Interaction | PARTIAL — touch secondary pointer, Escape, lost capture 및 실패 복구 source harness 통과(mock). 실제 물리 touch/mouse/keyboard 조작과 hover 없는 기기는 미검증. |
| Browser Zoom | UNKNOWN — 100–400% 실제 zoom 및 OS 글꼴 확대 미실행. |
| Reduced Motion | PARTIAL — 정책/상태 회귀 자동 검사 통과; 최종 UI 동작은 브라우저에서 확인 못함. |
| 가로 오버플로 | PARTIAL — Node geometry/19 viewport state 검증 통과. 변경 전 Mobile Dock 잘림 관찰. 수정 후 브라우저 전체 overflow 판정은 미실행. |
| Console Errors | UNKNOWN — 변경 후 브라우저 console 확인 없음. |
| 성능 측정 | UNKNOWN — 실제 paint/presented FPS, 장시간 성능·메모리 측정 없음. |
| Production Build | PASS — `outputs/adaptive/build.log`. 기존 Vinext route classification 안내와 plugin timing 출력은 있었으나 종료 성공. |
| 자동화 테스트 | PASS — typecheck, 영향 파일 lint, unit 147/147, rendered HTML 17/17 통과. |
| 신규 Commit / Git HEAD / Working Tree | 기록 시점: HEAD `23e72039770dbd486cec8358e63cb0085b785e6b` (`main`). 아래 다섯 로컬 커밋을 기록했고 문서 인수인계는 별도 커밋이다. 사용자 lockfile 변경은 보존했다. |
| Git Push / 실제 배포 | 0건 / 0건. |
| 로컬 미리보기 | `http://localhost:3001/?intro=full`, `http://localhost:3001/?intro=skip`. loopback 전용 서버 유지; LAN 공개·방화벽 변경 안 함. |

## 구현 내용

- 모드 전환은 User-Agent가 아니라 실제 viewport에 따른다. Floating mode에서 단일 작업 mode로 전환하는 조건은 `width < 768`, `height < 600`, 또는 `width < 1200 && height > width`다. 단일 mode에서는 휴대폰·세로 태블릿 모두 한 번에 활성 화면 하나를 workspace에 표시한다. 단일 모드에서는 이미 작업 영역을 채우므로 확대 제어를 비활성화하고 그 이유를 접근성 이름으로 제공한다.
- 6개 창의 사용자 지정 preferred bounds를 각 창별로 보존한다. 창 최소 크기: Mapary/Pulto 400×280, About 500×300, Apps 340×260, Contact 340×280, Zestoc 300×220. 회전·fold·키보드로 workspace가 작아질 때 현재 bounds를 clamp하고, 복귀 시 preferred bounds와 이전 maximize 상태를 복원한다. 초기 데스크톱 구성은 최대 1672×758을 가운데 배치하며 4K에서 모든 창을 화면 비율대로 키우지 않는다.
- 좁은 화면은 floating 창 대신 중앙 활성 화면과 상단 브랜드, 하단 Dock으로 여섯 기능을 제공한다. 320px에서 6개 Dock item의 최소 너비가 한 줄에 들어가도록 계산했다. About heading 줄바꿈, showcase container 380px 이하 단일 열, global font scale, coarse/hybrid pointer의 44px 대상, 좁거나 coarse input의 16px 입력 글자 크기를 적용했다. Titlebar는 pinch 보존이 가능한 touch-action 설정을 사용한다. 좁은 Dock 라벨은 글자 확대 시 줄바꿈을 허용하며 실제 zoom 검증은 남아 있다.
- CSS layout과 실제 client bounds를 workspace의 기준으로 삼는다. `100vh` 기본값과 `100dvh` 지원 경로, safe-area inset, pinch가 아닌 VisualViewport scale 변화, ResizeObserver와 coalesced rAF를 처리한다. intro 완료 시 초기 측정 fallback이 있고 cleanup에서 observer/frame을 정리한다. 내부 콘텐츠 스크롤은 draft/focus를 보존한다.
- Pointer secondary 입력을 무시하고 capture/lost capture, Escape, blur cleanup을 처리한다. WAAPI 부재 또는 오류에서는 close/minimize 동작으로 복구한다. Native `inert`가 없을 때는 기존 tabindex를 저장·복구하며 pointer mask fallback을 적용한다. Skip focus는 safe area를 따르고 viewport-fit을 지원한다.
- UI, 앱 목록, store 링크, SEO 문구와 canonical, 운영 페이지 텍스트와 사용자 데이터는 의도적으로 변경하지 않았다. 신규 dependency 0. `package-lock.json`의 기존 사용자 변경(25 deletions)은 보존했다.

현재 Vinext 0.0.50은 viewportFit 설정을 HTML에 직렬화하지 않는 것을 실제 HTTP에서 확인했다. 지원되지 않는 선언만 남기지 않고 RootLayout에서 단일 viewport 메타 태그를 명시했다. 실제 개발 서버와 빌드 SSR의 다섯 경로에서 viewport-fit=cover가 정확히 한 번 출력되고 확대 제한이 없음을 확인했다. 이는 메타데이터 출력 검증이며 실제 노치·가상 키보드 검증과 다르다.

## 검증 증거와 한계

변경 전 브라우저 감사는 인앱 Chromium에서 실행했다. 320×568에서는 showcase grid 열 너비 124px+100px였고, Dock About x=309–370 및 Contact x=380–441이 viewport를 벗어났다. 768×1024에서는 6창이 보였으나 About content client width 294px, scroll width 304px였고 heading이 잘렸다. Privacy 페이지는 해당 320px viewport에서 document/body 폭 320px, 가로 overflow 없음이었다. 근거는 `outputs/adaptive/before-audit.json`, `before-mobile.jpg`, `before-tablet.jpg`.

변경 후에는 브라우저 QA를 진행하지 못했다. Windows Firefox 앱은 시작했지만 CUA의 `getApp`에서 “browser URL policy enforcement not yet supported”로 중단됐다. 그 뒤 브라우저 조작은 0회이며, Playwright 등 다른 도구로 우회하지 않았다. auto-review 거부는 아니었다. 중단 직전 live IAB는 320×568 Privacy route viewport override 상태였고 reset도 UI 정책 제한으로 완료할 수 없었다. 다음 허용 세션은 기존 IAB viewport override reset 확인 후 `/?intro=skip` 실제 UI QA부터 재개해야 한다. 문서의 설정 가능성이나 Node 결과를 기기 검증으로 바꾸어 적지 않았다.

자동 검사 및 보조 하네스:

- `outputs/adaptive/unit.log`: unit 147/147 통과. 19개 CSS viewport와 breakpoint 회귀, preferred bounds/maximize 복원 상태 포함.
- viewport hook production-effect AST harness 5개: 실제 DOM bottom offset, rAF coalescing, keyboard viewport 변화, pinch scale 무시, ResizeObserver 미지원/intro 완료 fallback, cleanup 확인. 브라우저 통합 검사가 아님.
- `outputs/desktop-input-runtime.mjs`: secondary touch, Escape, lost capture, WAAPI 실패의 production callback mock harness 통과. 실제 물리 입력은 아님.
- `outputs/adaptive/http.json`: localhost의 다섯 경로 HTTP 200, 단일 viewport 태그와 cover 값 확인.
- `outputs/adaptive/html.log`: rendered HTML 17/17 통과. `outputs/adaptive/build.log`: production build 통과.
- `npm run typecheck`, 영향 파일 lint 통과. lint rule disable 없음.
- 실제 browser 새 화면·컨트롤·zoom·console·safe-area·OS virtual keyboard·orientation/fold·Mac/iOS/Android/Samsung 검증은 UNKNOWN 또는 PARTIAL이다. 이번 차단 원인은 CUA Windows Firefox URL policy capability 제한이다.

## 실행·Git 기록

| 항목 | 실제 기록 |
| --- | --- |
| 시작 상태 | `main`, 시작 HEAD `7d517015e22f3c9d8de24a0f6328f97ac06bd19e`, Windows PowerShell, Node 24.14.1/npm 11.11.0. |
| 동기화 | fetch 완료, ahead 14 / behind 0. 사용자 lockfile 변경이 있어 pull 생략. lockfile SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190`, 25 deletions 유지. |
| 실제 모델 | 목표 manager GPT-6.1 Sol Medium과 root 실제 GPT-6.1 Sol High는 다름. desktop-state GPT-6.1 Sol High, desktop-shell GPT-6.1 Terra Medium, desktop-report GPT-6.0 Luna Medium, motion-tests GPT-6.0 Luna Max. 확인된 세션 기록 기준. |
| Graft | 본 저장소 구조 탐색 사용. 추정 절감 main 8,535 / tests 4,077 tokens; 도구 추정치이며 절감 또는 청구량이 아님. 구조 freshness OK, 706개 노드. 의미 그래프는 NO GRAPH, 0% / 706개 pending. |
| RTK | 1.3.0 local PATH. git status 13개 호출 누적 input 1,628/output 746, 추정 절감 882. 도구 추정치, 청구량 아님. |
| 토큰 스냅샷 | 2026-12-01 10:32:43.618–10:51:16 UTC: root 16,503,130; state 9,163,281; shell 3,303,546; report 1,100,009; tests 1,335,933 total tokens. 역할별 세션 스냅샷이며 비용 UNKNOWN; 보고서 및 이후 커밋 작업 사용량 미포함. 세부 input/cache/output/reasoning: `outputs/adaptive/models-usage.json`. |
| Commit / HEAD | `d132891` (inert 대체), `3fbd25b` (적응형 workspace), `6f8c7ef` (영구 정책), `4430e1c` (Vinext viewport 출력), `23e7203` (확대 시 Dock 라벨 reflow). 기록 시점 HEAD `23e72039770dbd486cec8358e63cb0085b785e6b`. 인수인계 문서 커밋의 최신 HEAD는 `git rev-parse HEAD`로 확인한다. |
| Working tree | 코드·정책은 커밋했다. 보고서와 CURRENT_STATE/NEXT_ACTION은 별도 문서 커밋으로 남기며, 기존 사용자 `package-lock.json` 변경만 제외·보존한다. |
| Push / Deploy | 0 / 0. |

## 남은 문제

- 변경 후 실제 브라우저 QA, 특히 320×568 Dock, 768×1024 About, route 직접 접근, overflow, console을 재확인한다.
- Windows 실제 Chromium 기반 브라우저, macOS Safari/Chrome, iOS Safari, Android Chrome/Samsung Internet 및 실제 터치·키보드·회전/fold·가상 키보드·safe area를 검증한다. 사용하지 못한 환경은 `UNKNOWN`으로 유지한다.
- 실제 zoom 100–400%, 글꼴 확대, DPR/display scale, presented FPS·paint·장시간 성능은 검증 전까지 UNKNOWN.
- 다음 가능한 browser session에서 기존 IAB override를 reset하고 `http://localhost:3001/?intro=skip`부터 실제 post-change QA를 시작한다. 필요한 실제 플랫폼 확인이 끝나기 전 상태는 `WEBSITE_CROSS_PLATFORM_ADAPTIVE_PARTIAL`이다.
