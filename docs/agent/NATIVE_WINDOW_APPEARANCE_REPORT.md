# Native Window Motion & Appearance

2026-12-02 KST · `WEBSITE_NATIVE_WINDOW_APPEARANCE_PARTIAL` / `WEBSITE_CROSS_PLATFORM_ADAPTIVE_PARTIAL`

현재 구현은 기존 Desktop Shell, 9개 창, 직접 문서 URL 및 SSR fallback 위에 적용했다. Windows의 실제 Edge와 Playwright WebKit 검증을 실제 macOS·휴대폰 검증과 구분한다. 미검증 플랫폼이 남아 Adaptive Ready를 선언하지 않는다. Push·배포는 수행하지 않았다.

## 구현과 보존 범위

- Dock의 실제 시각 아이콘 bounds(확대 포함)를 클릭 시 복사한다. Apps·Support·Privacy·Terms는 실제 클릭한 메뉴 bounds를 사용하며, 접힌 메뉴 전용 창의 최소화는 화면에 보이는 메뉴 토글로 향한다. Apps의 최소화 목적지는 Dock이다.
- 열기/복원 550ms, 최소화 440ms, 최대화/복원 360ms를 WAAPI transform/opacity로 수행한다. 콘텐츠는 최종 크기로 배치하고 opacity로 나타낸다. 빨간 닫기의 기존 180ms ease-in / 중심 기준 1→.96 fade를 보존한다. 브라우저 fullscreen은 사용하지 않는다.
- 창별 작업 ID와 취소·완료·watchdog 정리로 이전 콜백이 새 상태를 덮지 않도록 한다. 빠른 최소화→복원에서 reducer가 같은 상태를 반환해도 새 모션 의도가 실행된다. 실제 geometry 변경, 설정/언어 변경, 숨김 및 지속 blur는 안전하게 정리하며 focus 측정이나 폰트 배달만으로 정상 모션을 취소하지 않는다.
- 시각 원 12px, 마우스 기준 원 사이 간격 8px, 왼쪽 시각 inset 10px(테두리 제외). 마우스 hit area 20×32px, coarse pointer 44×44px이며 서로 겹치지 않는다. coarse 입력은 접근성 hit area에 맞춰 더 넓게 배치한다. 창 제목은 물리적 중앙을 유지하고 긴 제목은 말줄임한다.
- Aa/화면 모드를 Language 앞에 배치했다. 4단계 크기 `.92 / 1 / 1.12 / 1.3`, 기존 보통 값 `medium`을 유지한다. root rem·기존 px 토큰·문서 fluid 글씨에 적용하고 iMac 인트로 워드마크 크기를 보호한다. 브라우저 zoom을 변경하지 않는다.
- 기존 `same-studio-theme-v1`과 `same-studio-font-size`를 재사용한다. 새 방문 기본 System, 기존 Light/Dark 선택 보존, System에서만 실시간 OS scheme을 따른다. 선택 preference와 resolved theme을 분리하고 head 초기화로 첫 paint 전에 반영한다. 저장소 차단/잘못된 값에는 안전한 기본값을 적용한다.
- Light 기본 디자인, 공식 앱 아이콘·이미지·링크·원문·날짜·5언어·Contact mailto 초안·fresh root 인트로·직접 URL/SEO/history/fallback을 보존했다. Dark는 라벤더 Shell, Support 딥 틸, Privacy 딥 퍼플, Terms 웜 브라운이다. 테마 표면/배경 전환 260ms, reduced motion은 즉시 상태 반영과 짧은 색상 전환을 사용한다. 설정 창·새 Dock 아이콘·백엔드·의존성·래스터 자산은 추가하지 않았다.

## 검증

빌드 결과를 제공하는 loopback `http://127.0.0.1:3002/`에서 순차 실행했다. Windows에 설치된 Edge 158.0.4370.45와 Playwright WebKit 27.2를 headless 자동화로 실행했다. 기본 1440×900 CSS px / DPR 1, 마우스·키보드 입력이다. 별도 390×844 touch 에뮬레이션은 실제 휴대폰이 아니다.

| 검사 | 결과 |
| --- | --- |
| TypeScript / 전체 ESLint | PASS |
| 단위 테스트 | 282/282 PASS |
| Production Build / HTML | PASS / 24/24 PASS |
| Edge 최종 모션·설정 | 147/147, 12 viewport, 93 모션 기록, 오류0 PASS |
| WebKit 최종 모션·설정 | 147/147, 12 viewport, 93 모션 기록, 오류0 PASS |
| 직접 라우팅 회귀 Edge | 50/50, 27 viewport, 메인 비교 6/6, fallback 6/6 PASS |
| touch 입력 에뮬레이션 | 두 엔진 44×44 컨트롤·앱 탭/최소화 중 XL 변경/복원·메뉴 창 최소화/복원 PASS |
| iMac 인트로 보호 | Edge 보통→XL root 16→20.8px, 워드마크 32.7273px 유지, reserve bounds 1px 이내 PASS |

신규 `test:native-window:browser`는 document click capture 단계(React handler 전)의 실제 source와 animation currentTime 0의 실제 DOM bounds를 1.5px 허용차로 비교한다. pointerdown도 따로 보존한다. Dock이 확대 중이면 down→click 사이 geometry가 움직이므로 클릭 시점을 기준으로 검사한다. 같은 동기 작업에서 원래 속도로 재개하며 정상 모션의 실제 `finished`를 확인한다. 의도한 취소와 정상 완료를 구분한다. 9개 창의 최소화/복원/최대화·기존 상태, Contact 초안/drag/resize, store 탭, Support 검색 및 가능한 내부 scroll, 빠른 연속 조작, 다중 창, viewport/글씨 변경 중 취소, 4단계 실제 computed font, 5언어, Light/Dark/System·실제 배경 transitionend, 저장 복원, invalid/차단 저장소 prepaint, reduced motion, 마지막 WAAPI/timer 정리를 검사한다.

WebKit 전체 검사에서 실제 앱 콘텐츠 scrollTop이 최소화 후 0으로 돌아가는 차이를 발견했다. 일반 창별 top/left를 숨기기 전에 보관하고 hidden reset 이벤트를 무시하며, 다시 보일 때 layout effect에서 복구했다. 문서 전용 읽기 상태는 그대로 두고, 보이는 창에서 의도한 앱 탭/상세 이동을 덮지 않는다. 실제 production callback/effect를 실행하는 회귀 2개를 추가했다.

대표 viewport: 320×568, 390×844, 430×932, 844×390, 360×840, 720×900, 768×1024, 1024×768, 1280×720, 1440×900, 1920×1080, 3440×1440. Dark·zh-TW·XL로 본문 overflow, 창 bounds, 여섯 Dock target과 설정 팝오버 접근을 확인했다. 이 결과는 실제 회전·foldable·가상 키보드·주소창·safe area 검증을 대신하지 않는다.

대비는 최종 테마 전환 완료 후 불투명 foreground/background 네 쌍만 4.5:1 이상을 확인한다. 투명/복합 배경의 전체 WCAG 인증은 주장하지 않는다. 명시적 페이지 이동에 연결된 `net::ERR_ABORTED`는 요청과 원인을 JSON에 보존하고 진짜 네트워크 실패와 구분한다. 브라우저가 취소하는 정확한 Apple touch icon 요청은 최근 직접 이동·GET·other·정확 경로·정확 abort 코드 조건에만 분류하며, 별도 HTTP 200/image/nonempty 검사도 수행한다.

네 불투명 대비 실측은 11.005 / 6.365 / 6.345 / 12.859:1이다. WebKit 기존 영문 폰트 preload 미사용 경고 1건을 오류와 구분한다. 페이지 이동 직후 생성되는 지연 route-data 요청의 abort도 정확한 로컬 5개 `.rsc` 경로·GET/fetch·정확 abort 코드·최근 직접 이동 조건에만 분류한다. HTTP 오류 응답, 다른 실패 코드 및 pageerror는 계속 실패 처리한다.

## 정상 속도 자료와 측정 범위

증거는 ignored `outputs/native-appearance/`에 있다. 최종 두 엔진 JSON 및 `videos/`의 원래 속도 1440×900 WebM, `screenshots/`, `supplemental.json`, `touch-msedge.webm`, `touch-webkit.webm`(390×844), 세 문서 Light/Dark/320px XL PNG를 보존했다. 통과 전 실패 JSON도 원인 추적용으로 남겼으며 최종 결과와 섞지 않는다.

- [최종 Edge JSON](../../outputs/native-appearance/edge-accepted-final/report.json) / [정상 속도 영상](../../outputs/native-appearance/edge-accepted-final/videos/page@befb04b321cd406563620498e10856f2.webm): 예상된 직접 이동 route-data abort 3건을 별도 기록, 예상 밖 오류0·경고0.
- [최종 WebKit JSON](../../outputs/native-appearance/webkit-verified/report.json) / [정상 속도 영상](../../outputs/native-appearance/webkit-verified/videos/page@81ebc7ffa4c7f1a5120b5b035b8118bb.webm): 네트워크 실패0·오류0·기존 preload 경고1.

| 정상 완료 모션 | 설정 ms | Edge 실제 ms | WebKit 실제 ms |
| --- | --- | --- | --- |
| 열기 | 550 | 546.7–568.4 | 529–709 |
| 최소화 | 440 | 442.2–446.1 | 436–456 |
| 복원 | 550 | 548.2–562.1 | 537–566 |
| 최대화 및 이전 크기 복원 | 360 | 364.4–378.3 | 351–411 |
| 닫기 | 180 | 181.1–187.9 | 171–263 |

성능 수치는 녹화·자동화가 켜진 Windows 실행 중 WAAPI가 활성인 rAF 표본의 간격 및 실제 경과 시간이다. 디스플레이 FPS·물리 기기 성능·CWV·기존 대비 개선률은 UNKNOWN이며 60fps를 보장한다고 보고하지 않는다. 창별 metrics와 의도한 취소 기록은 JSON에 있다.

추가로 1440×900/Light/Normal에서 Mapary를 예열하고, 녹화·API wrapping·첫 프레임 정지 없이 열기→최소화→복원→닫기를 3회 측정했다(`performance-probe.json`, 두 엔진 page errors 0). rAF 간격 median/p95/max는 Edge 8.3/8.4/8.5ms(609개), WebKit 16/33/45ms(235개)다. 전체 9창·녹화 검사는 Edge 4,028개 간격 8.3/8.4/150ms, WebKit 801개 간격 32/81/174ms였다. 서로 다른 장면/예열 상태이므로 녹화 영향이나 개선률로 단정하지 않는다. 물리 Mac Safari에서 체감과 프레임 지연 확인이 필요하다.

## 정리·실행·인수인계

- 삭제한 파일 0개 / 0bytes. Graft 참조와 원본 검색으로 사용되지 않는 `.studio-desktop__navigation` CSS 5개 규칙 및 중복 head 초기화 코드를 정리했다. 직접 URL용 기존 CSS 진입과 SSR fallback은 계속 필요하다.
- 시작 HEAD `13d882f50b19841c0c06b75548dc9a4897520468`, clean main/ahead4/behind0. origin fetch와 ff-only pull 성공, 기존 4개 커밋 보존. 새 설정 `6fd007c`, 모션 `3bff3fb`, WebKit scroll `86071bd`, 검증 `bd6ec35` 및 별도 인수인계 문서 커밋으로 총5개 로컬 커밋이다. 문서 기록 시점 HEAD `bd6ec358a7e0e7fa0ee2e09e75e6c73a9175cd60`; 최신 HEAD와 최종 clean 상태는 문서 커밋 후 Git으로 확인한다.
- 실제 역할: 관리/통합 GPT-6.1 Sol High, 모션 GPT-6.1 Sol High, UI GPT-6.1 Terra Medium, 브라우저 검증 코드 GPT-6.0 Luna Max. 프로젝트 기본 Sol Medium 설정과 실제 관리자 세션을 구분한다. Fast Mode/service tier/청구·전체 토큰은 UNKNOWN, 설정은 변경하지 않았다.
- Graft 0.18.0 구조 탐색·참조 확인 및 최종 실제 stdio MCP 6개 도구 검증 PASS, 구조 freshness OK(1,212 nodes), 선택적 deep 의미 계층은 만들지 않았다. RTK 1.3.0은 새 셸에서 프로젝트 로컬 PATH/DB를 명시한 뒤 `--version`, `git status`, `gain --project`를 실행했다. 프로젝트 누적 31 commands/input 약4.4K/output 약1.8K/추정 절감 약2.6K(59.2%)는 과거 작업을 포함하며 이번 작업만의 제공자 토큰 절감이 아니다. 자동 hook 적용은 UNKNOWN이다.
- 실제 macOS Safari/Chrome, iPhone/iPad, Android/foldable, Firefox, 실제 browser/OS zoom·touch·회전·safe area·주소창·가상 키보드·screen reader 및 사용자 시각 승인은 남아 있다. `PARTIAL`을 유지하고 명시적 요청 전 Push/배포하지 않는다.
