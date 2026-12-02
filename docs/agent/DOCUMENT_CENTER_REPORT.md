# Support · Privacy · Terms Document Center

## 2026-12-02 — Unified desktop routing and direct window access

상태: `WEBSITE_UNIFIED_DESKTOP_ROUTING_PARTIAL` / `WEBSITE_CROSS_PLATFORM_ADAPTIVE_PARTIAL`. 로컬 구현과 아래 Windows 검증은 완료했다. 실제 macOS·iOS/iPadOS·Android 기기와 사용자 최종 모션/디자인 확인은 남아 있다. 아래 Direct page unfold 기록은 당시 이력이며, 현재 직접 진입은 공통 Desktop Shell의 일반 창으로 대체됐다.

| 항목 | 실제 결과 |
| --- | --- |
| 홈페이지 내부 Privacy | 루트의 기존 iMac 인트로 종료 후 모든 창 닫힘, 메뉴 Privacy 실행 PASS. 기존 세 문서/Contact 다중 창 검사에서 페이지 이동의 일반 heading focus가 Support를 다시 올리는 충돌을 재현·수정하고 회귀 PASS |
| /privacy 직접 접근 | 라벤더 데스크톱 + 기존 메뉴/Dock + 기본 딥 퍼플 Privacy 메인 하나만 자동 실행, 주소 유지, 인트로 없음 PASS |
| /support 직접 접근 | 같은 데스크톱 안의 기존 민트 검색·앱 카드·FAQ·Contact 메인 하나만 자동 실행 PASS |
| /terms 직접 접근 | 같은 데스크톱 안의 기존 아이보리/피치 표지·책·목차·날짜 메인 하나만 자동 실행 PASS |
| 기존 Desktop Shell 재사용 | 기존 HomeEntry + DesktopExperience + DocumentWindow를 재사용. 첫 viewport 측정 시 실제 workspace로 원래 창 배치를 계산하며 별도 문서 창 시스템·테마를 만들지 않음 |
| 메뉴바 및 Dock | 기존 공식 심볼·Language·6 Dock·앱/스토어/About/Contact 유지. 직접 주소에서 6 Dock과 다른 문서 메뉴 조작, 중복 인스턴스 방지 PASS |
| 진입 애니메이션 | 기존 studio-window-in CSS 350ms 재사용. 두 엔진/3창/2크기 actual animationstart/end 확인. Edge 이벤트 측정 약350ms, WebKit327–385ms, CSS elapsedTime350ms. navigation 시작 기준 종료 관측 약1.06–1.32s이며 0.6–1s를 모든 환경에서 보장한다고 주장하지 않음 |
| 첫 화면 및 실패 해제 | 동일 배경의 pointer-transparent cover는 최대1200ms, reduced motion600ms이며 CSS 자체도 유한. no-JS 기본 숨김. ready/input/error/deadline에 해제. 정상 속도 영상과 rAF70표본에서 독립 fallback의 노출을 관찰하지 않음. 새 전체 화면 unfold 엔진 없음 |
| 내부/직접 디자인 일치 | 두 엔진 각각 새 root와 직접 진입을1280×720·1440×900에서 비교: 3창×2크기6/6 PASS, 메뉴·Dock·창 bounds/CSS/본문 signature 일치. 각12개 PNG 보존. resize로 보존된 과거 창 배치와 fresh entry의 기본 배치를 혼동하지 않음 |
| URL 및 History | 직접 raw query/hash 유지, refresh·복사 가능한 앱/조항 링크·뒤/앞·동일 메뉴 중복 history 방지 PASS. 현재 경로 창 close는 root replace, minimize는 URL 유지. 내부 close/back은 인트로 없음, fresh root reload는 기존 인트로 PASS. title/canonical도 현재 경로와 동기화 |
| 읽기/작성 상태 | 같은 live desktop을 유지하고 128개로 제한한 RAM snapshot을 복원. history.state에는 opaque entry ID/version만 저장하며 검색어·문의 초안을 직렬화하지 않음. Contact 초안·다른 창 유지와 두 엔진의 PULTO 선택/scrollTop660 복원 PASS. 외부/변조/만료 entry는 framework로 넘김 |
| 정책 전문 접근 | 기본 주소는 메인, 명시 app/hash는 해당 실제 전문/조항. Privacy·Terms 전체 보기, Support 도움말, 알 수 없는 앱의 missing 상태, 실제 heading/scroll 범위 PASS |
| 기존 운영 문서 보존 | 원문·날짜·적용 allowlist·5 locale 의미 해시·Delete Account 회귀 PASS. 로컬 실제 HTTP200 문서/앱 경로10개 및 .html301 query보존3개 PASS. 운영 원격 서버의 새 UI는 배포/검증하지 않음 |
| HTML fallback | 서버 HTML에 완전한 본문·목차·11앱 native 링크·지원 FAQ 답변 보존. 두 엔진 각각 no-JS3경로 및 DesktopExperience chunk차단3경로 PASS. no-JS FAQ 열기/목차 실제 이동 PASS. 의도적 실행 오류 후 현재 PULTO HTML 재공개도 두 엔진 PASS |
| 5개 언어 | ko/en/ja/zh-CN/zh-TW 변경 후 열린 창·URL 유지, 인트로 없음 PASS. 기존 문서/법률 번역 승인 상태 UNKNOWN 유지 |
| Desktop / Tablet / Mobile | 두 엔진 각각 9 CSS viewport×3직접 경로27/27 PASS: 320×568,390×844,844×390,720×900,768×1024,1024×768,1280×720,1440×900,3440×1440. window/control/Dock bounds·가로 overflow0·기존 compact 전환 확인. 직접 창의 live390→844가로→1440복구도 PASS. 실제 회전/fold 기기 검증과 구분 |
| 창 조작 및 기존 회귀 | 직접 창 close/minimize/restore/maximize/move/resize·active 전환·내부 스크롤 PASS. 기존 Edge 문서 회귀30/30·12viewport×3창36/36·오류0. 이전 focus 충돌은 해당 전체 재실행으로 수정 확인 |
| Windows Edge | 설치된 Edge158.0.4370.45 / Playwright / DPR1 / mouse·keyboard automation. 통합50/50·화면27/27·fallback6/6, errors0, warnings0 |
| Windows WebKit | Playwright WebKit27.2 / Windows / DPR1 / mouse·keyboard automation. 통합50/50·화면27/27·fallback6/6, errors0, 기존 delayed preload warnings4. 실제 macOS/iOS Safari PASS가 아님 |
| Production Build 및 정적 검사 | build·typecheck·전체 lint(오류/경고0)·unit252/252(신규18)·최신 built HTML24/24·Node script 구문·diff whitespace PASS. 기존 vinext middleware deprecation/정적 route classification 안내는 환경 경고로 유지 |
| 삭제한 불필요한 파일 | 아래 실제8개, 삭제 전 worktree bytes 합계52,016. net 저장소 감소량이 아님. 라우트·SSR 렌더러·운영 원문·계정 삭제·공통 Window System·에셋/라이선스는 보존. 신규 래스터·폰트·의존성0 |
| 실제 모델 | session turn_context: 관리자 gpt-6.1-sol/high, 통합 sol-high gpt-6.1-sol/high, 검증 luna-max gpt-6-luna/max. 프로젝트 기본 Sol Medium과 실제 실행을 구분. 두 담당 완료 상태 확인, 재위임 없음 |
| Fast Mode | 사용자 설정 미변경. 실제 service tier/Fast Mode 적용 여부 UNKNOWN |
| Graft / RTK / 비용 | Graft0.18.0 6 MCP검증·구조 freshness OK(1061nodes/2333edges/156files); optional semantic manifest 미생성. 상위 조회+검증도구 추정 절감389,964tokens는 청구 절감량이 아님. RTK1.3.0 version/gain/git status 수동 실행, gain No tracking data yet. 자동 훅·실제 청구 토큰·비용 UNKNOWN |
| Git | 시작 clean main/5e963d7029c79b5f31e7d0df64613a3aa17e1d6b, fetch·ff-only pull 성공/시작0ahead0behind. 소스 abb2a5a, 정리 bc101fe, 검증 a305dd8 및 별도 인수인계 커밋. 기록 시점 HEAD a305dd814fc4614c203f60341cd66a487faaf9af, 최신 HEAD는 git rev-parse HEAD로 확인 |
| Push / 실제 배포 | 각각0건 |
| 로컬 미리보기 | http://127.0.0.1:3002/privacy/ · /support/ · /terms/ · root/. 최신 production Vite preview 유지. Windows vinext start 정적 자산 문제와 dev optimize-dep 문제를 피한 기존 검증 경로이며 운영 설정/캐시를 변경하지 않음 |
| 남은 문제 | 실제 macOS Safari/Chrome, 실제 iPhone/iPad/Android/foldable, Firefox/별도 Chrome, touch·safe area·주소창/가상 키보드·실제 browser/OS zoom·screen reader, 사용자 모션/디자인 확인은 UNKNOWN. Adaptive Ready/운영 배포 완료로 표기하지 않음 |

삭제 목록(삭제 전 실제 bytes):

- app/components/documents/DirectPageTransition.tsx — 1,346 bytes
- app/components/documents/direct-page-transition.css — 3,978 bytes
- app/components/documents/directPageUnfoldRuntime.ts — 7,571 bytes
- app/components/documents/directDocumentHistory.ts — 3,511 bytes
- app/components/documents/direct-page.css — 1,392 bytes
- scripts/verify-direct-unfold-browser.mjs — 14,523 bytes
- tests/direct-page-transition.test.mjs — 13,868 bytes
- tests/direct-document-history.test.mjs — 5,827 bytes

최종 증거: ignored outputs/unified-desktop/{edge-final,webkit-final}/result.json 및 각 PNG12개, desktop-regression-complete/result.json, supplemental.json, entry-evidence.json, privacy-final.png. 정상 속도 privacy-entry.webm(471,044bytes)과 추출 entry-*.png를 확인했다. 영상 시간축은 context 녹화 시작이며 navigation performance clock과 구분한다. 초기 실패는 edge-first/edge-verified/edge-complete 및 desktop-regression에 보존했다. 초기 resize baseline·비동기 close 대기·RSC 직렬화 문자열을 실행으로 오인한 검증기 조건을 수정했고, 실제 window focus 충돌은 production에서 수정했다.

재검증: `npm run test:unified-desktop:browser -- --url <로컬URL> --engine msedge` 후 `--engine webkit`을 순차 실행한다. 기존 창은 `npm run test:documents:browser -- --url <로컬URL> --engine msedge`, 원문/HTML은 `npm run test:unit` 및 `node --test tests/rendered-html.test.mjs`. 설치된 Playwright/브라우저만 사용하며 새 엔진을 자동 설치하지 않는다. 제거된 Direct Unfold 명령은 아래 역사 기록에만 남아 있다.

---


## 2026-12-02 — Direct page unfold transition

상태: `WEBSITE_DIRECT_PAGE_UNFOLD_PARTIAL`. 직접 문서 진입의 로컬 구현과 Windows의 아래 검증을 완료했다. 실제 macOS·모바일 기기, 실제 zoom·safe area·screen reader 및 사용자 모션 승인은 남아 있다. 최종 미리보기는 `http://127.0.0.1:3002/privacy/`이며 `/support/`, `/terms/`도 동일한 공통 전환을 사용한다.

| 항목 | 실제 결과 |
| --- | --- |
| 전환 범위 | 직접 URL의 `DocumentPage`만 새 `DirectPageTransition`으로 감쌌다. 기존 전문·헤더·각 테마·문서 레이아웃은 유지하며 홈페이지로 리디렉션하지 않는다. Delete Account에는 적용하지 않았다 |
| 모션 | 라벤더 → 중앙의 작은 창 → 가로/세로 확장 → 전체 viewport. 실제 최종 크기의 HTML을 clip-path로 드러낸다. 본문 transform·프레임별 본문 width/height 변경·스크린샷 확대·새 이미지/폰트/라이브러리는 사용하지 않는다 |
| 실제 시간·동기화 | 세 페이지 × 두 엔진 모두 CSS duration 1000ms와 실제 `animationend` 종료를 기록했다. 프레임별 실제 본문/장식 테두리 animation currentTime 차이 0ms. 작은 창 12–30%, 확장 30–85%, 종료 100%로 구성 |
| 스트리밍·실패 복구 | 실제 본문과 chrome이 파싱된 뒤 한 번의 준비 신호로 세 CSS 시계를 함께 시작한다. 준비 대기 CSS도 유한하고 기본 스타일은 완전히 열린 상태다. 준비 누락·지연·시작 이벤트 누락·오류 시 watchdog으로 종료하며 실제 primary animationstart에서 한 번만 남은 시간을 보정한다 |
| 접근 우선 | pointer·keyboard·wheel·focus·viewport 변경·이탈 시 즉시 문서를 공개하고 이벤트/타이머를 정리한다. 초기 unchanged WebKit visualViewport 이벤트는 실제 크기 변경과 구분한다. 확대·축소 동작 자체를 새로 구현하지 않았다 |
| Reduced Motion / JS 실패 | 두 엔진의 실제 Reduced Motion, JavaScript 비활성화 상태의 3개 전체 문서/앵커, 외부 hydration JS 차단 후 문서 접근 PASS. CSS는 JS 완료를 기다려 문서를 영구적으로 숨기지 않는다 |
| 읽기 상태·앵커 | 새 hash는 scoped reader로 이동하고 초기 locale 적용에도 유지된다. 뒤로 가기는 선택 앱과 scrollTop만 해당 history entry에 저장·복원하며 URL/query/hash 및 기존 router state는 보존한다. 검색어/문의 내용은 저장하지 않는다. 두 엔진에서 PULTO/660px 복원 PASS(관측 복원 544ms WebKit / 183ms Edge, DOMContentLoaded 포함) |
| WebKit history 원인·수정 | 실제 뒤로 가기에서 outgoing pagehide가 이미 incoming history.state를 보던 문제를 재현했다. outgoing entry가 유효한 beforeunload에 최신 위치를 저장하며 preventDefault나 대화상자는 사용하지 않는다. 같은 종류/다른 종류 문서 사이 복원도 실제 WebKit에서 PASS. Firefox의 BFCache 유지 여부 및 beforeunload 영향은 미검증으로 남긴다 |
| 중복 재생 | 새 직접 진입·새로고침은 재생. locale·resize·동일 document 재마운트/Strict Mode는 재생하지 않는다. hash·back/forward·Reduced Motion은 생략한다. 오래 걸린 hydration이나 누락된 애니메이션 이벤트가 무한 대기를 만들지 않는다 |
| 정렬·선명도 | 정상 재생 중 실제 본문 box는 1280×800으로 고정되고 transform none. 320×568, 390×844, 844×390, 768×1024, 1280×720, 1920×1080, 3440×1440에서 최종 viewport bounds 오차 1px 이내·가로 overflow 0 PASS. 실제 HTML/폰트를 그대로 사용하며 영상 압축과 원본 텍스트 렌더링을 구분한다 |
| Windows Edge | 실제 설치된 Edge 158.0.4370.45 / Playwright / DPR1 / mouse·keyboard, 직접 진입 23/23 PASS, console/page/HTTP errors 0, warnings 0. 모션 시간 검사는 다른 브라우저의 부하와 분리해 실행 |
| Windows WebKit | Playwright WebKit 27.2 / DPR1 / mouse·keyboard, 직접 진입 23/23 PASS, errors 0, 기존 preload warnings 5. 실제 macOS/iOS Safari를 검증한 것은 아님 |
| 기존 기능·URL | 원문·날짜·적용 정책·5 locale·공식 아이콘·스토어·Contact·루트 iMac 및 내부 Window System 보존. 기존 WebKit 문서 회귀 기능30/30·viewport36/36·로컬 URL13/13 PASS. 원격 운영 상태 확인/배포는 하지 않음. 직접 페이지의 불필요한 HOME RSC prefetch만 껐으며 기존 href는 유지 |
| 정적·단위·빌드 | typecheck·전체 lint(오류/경고0)·production build PASS. 새 transition/history 39개 포함 unit273/273, 최신 built HTML24/24 PASS. 기존 5 locale 문서 의미 해시·법적 본문 검사 PASS |
| 실제 영상 | 정상 속도 `outputs/direct-unfold/privacy-unfold.webm`(220,025 bytes), `demo-evidence.json`, `privacy-arrived.png`, 영상에서 추출한 `demo-*.png`. 영상의 actual animationend와 세 시작 이벤트를 확인했다. 프레임만으로 자연스러운 움직임이 확정됐다고 주장하지 않으며 사용자 모션 승인은 대기 |
| 상세 증거 | `outputs/direct-unfold/{webkit-verified,edge-verified}/result.json`, 각 normal-speed 전체 실행 영상, `desktop-regression/result.json`, `outputs/direct-unfold-history-check.json`. 초기 WebKit viewport 취소, history 덮어쓰기, streaming 시계 불일치 및 이른 watchdog 사례는 별도 실패 폴더에 보존 |
| 정리 | direct 경로에서 기존 reader-enter 중복 등장 효과를 비활성화하고 한 유한 watchdog으로 정리했다. desktop 효과는 보존. 삭제한 추적 파일 0개 / 삭제로 회수한 용량 0 bytes, 신규 배포용 래스터·의존성 0 |
| 모델·Fast Mode | 세션 turn_context로 관리자 Sol High, 구현 Sol High, UI/모션 검토 Terra Medium 확인. 프로젝트 기본 Sol Medium과 실제 실행 구분. Fast Mode/Codex 설정 미변경, service tier 적용 UNKNOWN |
| Graft / RTK / 사용량 | Graft 0.18.0 본 저장소 구조 재생성·freshness OK(1041 nodes / 2255 edges / 156 cards), 선택적 semantic manifest 미생성. 이번 상위 조회의 추정 절감3262 tokens는 청구 절감량 아님. RTK1.3.0 수동 실행; 자동 훅·실제 비용·이번 작업의 청구 토큰은 UNKNOWN |
| Git | 시작 clean main/HEAD `c23384461056bdf8a1e201fd6c7e8a13f8a29530`, 기존 로컬3개 보존. fetch·ff-only pull 성공, ahead3/behind0. 신규 구현/단위 `386e754`, 브라우저 검증 `166541f` 및 별도 인수인계 커밋. 기록 시점 HEAD `166541feb84422bd87889129fa77afc20f2e85fb`; 최신 HEAD는 Git 확인 |
| Push / 배포 | 각각 0건. 명시적 요청 전 실행하지 않음 |

재검증: `npm run test:direct-unfold:browser -- --url <로컬URL>` 또는 `--engine msedge`. 설치된 Playwright와 브라우저만 사용하고 자동 설치하지 않는다. 직접 경로의 실제 모션 및 input/error/resize/hash/history/no-JS/hydration 실패를 검사하며 `--module`로 기존 다른 OS의 모듈을 지정할 수 있다. 실제 Mac/휴대폰·touch·주소창/키보드·회전/fold·browser/OS zoom·screen reader와 Firefox BFCache는 출시 전 QA로 남긴다.

---

## 2026-12-02 — Three distinct document experiences

최종 상태는 `WEBSITE_THREE_DOCUMENT_EXPERIENCES_PARTIAL`이다. 로컬 구현과 아래 Windows 브라우저 검사는 완료했으며, 사용자 디자인 승인과 실제 macOS·모바일 기기 검증은 남아 있다. 아래 기존 Finder 문서 센터 기록은 당시 기준선이며, 현재 내부 UI는 세 가지 테마로 대체됐다.

| 항목 | 이번 작업의 결과와 근거 |
| --- | --- |
| Support | 민트·청록 히어로, 검색, 물음표 말풍선, 공식 Mapary/PULTO/ZESTOC 아이콘, 전체 10개 앱, 실제 FAQ 4개 분류, 독립 Contact 카드 구현. 참고 PNG의 구조·색상 방향을 실제 화면에서 비교했으며 최종 디자인 승인은 대기 |
| Privacy | 딥 퍼플 히어로, 방패·자물쇠·궤도, 2×2 카드, 작은 적용 대상 선택, 넓은 전문 버튼 및 같은 테마의 전문 뷰어. 보호/삭제 카드는 기존 보관·삭제 조항으로 연결하며 새로운 보안 보장을 만들지 않음 |
| Terms | 아이보리·피치 40/60 표지·Contents 분할, 영문 제목에만 시스템 세리프, 책 SVG, 서비스/결제/콘텐츠 권리 조항, 나머지 실제 목차와 전문 제공. 탐색 번호와 원문 조항 번호를 구분 |
| 실제 날짜 | 공통 약관 `2026.07.28`, 결합 Privacy/PULTO `2026.11.11` 등 기존 데이터 그대로 사용. 확인되지 않은 시행일은 추가하지 않음 |
| 테마 격리 | 세 창 동시 생성, 서로 다른 색상·본문 변수·컨테이너 분기 확인. 외부 라벤더 데스크톱·메뉴·Dock의 디자인 변경 없음 |
| 일러스트·자산 | 말풍선, 방패/궤도, 책, 봉투 및 분류 아이콘을 가벼운 inline SVG/CSS로 구현. 공식 아이콘 재사용, 신규 래스터·폰트·의존성 0, 전체 참고 PNG 배포 0 |
| 모션 | 작은 4px/6초 floating, 180ms 상태/읽기 전환과 hover 제공. reduced motion에서는 중단. 실제 반복 모션의 모든 기기 성능은 UNKNOWN |
| 문서·번역 보존 | 원래 Support/Privacy/PULTO Privacy/Terms/Delete Account의 5개 locale 의미 해시와 모든 법률 본문 문자열 검사 PASS. 원본 데이터와 정책 적용 allowlist 미변경, 기존 법률 번역 승인 UNKNOWN |
| 기능 | 검색/빈 결과/FAQ, 공식 3개 앱 상세, 10개 앱 목록, Contact 앱 문맥·작성 중 초안 보존, 조항 이동·heading focus, 전문·뒤로 가기, 실제 정책 선택과 missing 상태 PASS |
| 창 상태 | 열기·중복 방지·닫기·최소화·복원·최대화/이전 크기·키보드 이동·pointer resize·읽기 위치 보존 PASS. WebKit의 숨김 시 scrollTop 0 초기화를 재현하고 가시성 복원으로 수정 |
| 운영 URL 회귀 | 로컬 실제 브라우저 10/10 canonical·앱 선택·삭제 경로 HTTP 200, `.html` 3/3 HTTP 301과 query 보존. 전체 전문과 인트로 없음 확인. 원격 운영 URL·배포 상태 재검사/변경은 하지 않음 |
| 5개 언어 UI | 한국어·영어·일본어·중국어 간체/번체, 열린 세 창을 유지하며 변경 PASS. 신규 UI 사전을 기존 locale provider에 연결 |
| Desktop / Tablet / Mobile | 두 엔진 각각 12 viewport × 3창 = 36/36 PASS. 320×568, 360×800, 390×844, 430×932, 844×390, 720×900, 768×1024, 1024×768, 1280×720, 1440×900, 1920×1080, 3440×1440. 실제 개별 560px 창 resize에서도 가로 overflow 0 |
| Windows WebKit | Playwright WebKit 27.2 / DPR 1 / mouse·keyboard automation. 기능 30/30, viewport 36/36, console/page/HTTP errors 0, 기존 지연 preload warning 4. 실제 Safari와 구분 |
| Windows Edge | 실제 설치된 Edge 158.0.4370.45 / Playwright / DPR 1. 기능 30/30, viewport 36/36, console/page/HTTP errors 0, warning 0 |
| 기타 플랫폼 | Firefox·Windows Chrome·macOS Safari/Chrome·실제 iPhone/iPad/Android는 UNKNOWN. CSS viewport 에뮬레이션을 실제 기기 검증으로 처리하지 않음 |
| 접근성 | heading focus·기본 native control·내부 스크롤·가로 overflow·reduced motion 확인. 보완한 작은 글자 대비 4곳 4.88–5.38:1(선택 색상 기준). 정식 screen reader/모든 상태 대비·실제 zoom/touch/safe area/가상 키보드는 UNKNOWN |
| 정리 | 더 이상 쓰지 않는 sidebar/main/mobile-list CSS 규칙과 Support의 중복 desktop 이메일 CTA를 제거. 공유 렌더러·원문·공식 자산 보존. 삭제 파일 0개, 파일 삭제로 회수한 용량 0 bytes |
| 정적·단위·빌드 | typecheck, 전체 lint(오류/경고 0), unit 234/234, 최신 built HTML 24/24, production build, staged diff whitespace 검사 PASS |
| 서버 제약 | dev3001의 기존 `504 Outdated Optimize Dep`, Windows `vinext start`의 정적 자산 경로 오류를 분리 기록. 캐시/의존성/운영 설정 미수정. 검증된 최신 빌드는 Vite preview loopback `http://127.0.0.1:3002/`에 유지 |
| 모델 | 확인한 세션 `turn_context`: 관리자 GPT-6.1 Sol High, 디자인 GPT-6.1 Terra Medium, 통합 GPT-6.1 Sol High. 프로젝트 기본 Sol Medium과 실행 모델 구분. 두 담당 에이전트 완료 상태 확인, 재위임 없음 |
| Fast Mode | 설정 미변경. 실제 service tier/Fast Mode 적용 여부 UNKNOWN |
| Graft / RTK | Graft 0.18.0의 본 저장소 map·심볼 조회·재생성 및 구조 freshness OK(979 nodes / 2133 edges / 150 cards). 선택적 semantic manifest 미생성. 도구 추정 절감 상위 289,159 tokens + 통합 담당 919 tokens; 청구 절감량 아님. RTK 1.3.0 실제 수동 실행, 자동 훅/절감 지표 UNKNOWN |
| 토큰 스냅샷 | 세 세션 로그 관측 합계 total 22,795,471 / cached input 22,320,384. 캐시·반복 컨텍스트를 포함한 중간 누적 카운터이며 최종 청구량·이번 턴의 순수 신규 토큰·실제 비용으로 해석하지 않음 |
| Git | 시작 main/HEAD `75eb51dfb1fb2b4a4c2515d640df838e61641958`, clean. fetch·ff-only pull 성공, origin 동일. 소스 `8fb93b5`, 검증 `09efa19` 및 별도 인수인계 커밋. 기록 시점 HEAD `09efa19fb54df754e64c45aecc3a0366b65321b1`; 최종 HEAD는 Git에서 확인 |
| Push / 배포 | 각각 0건 |

최종 실제 브라우저 증거는 ignored `outputs/three-documents/webkit-complete/result.json`, `edge-complete/result.json`과 각 폴더의 PNG 13개다. 각 폴더에 세 desktop 메인·앱별 Support·Privacy/Terms 전문·세 mobile·좁은 Privacy 창이 포함된다. 세 창을 동시에 실제 이동시켜 모두 보이는 추가 증거는 `outputs/three-documents/three-visible-windows.png`다. 첨부 참고 PNG를 검증 화면으로 재사용하지 않았다.

재실행은 `npm run test:documents:browser -- --url <로컬URL>` 또는 `--engine msedge`를 사용한다. 설치된 Playwright/브라우저만 재사용하며 없으면 실패를 보고한다. `--module <설치된 index.mjs>`로 다른 OS의 기존 모듈을 지정할 수 있다. 직접 URL의 전체 문서 보존은 `node --test tests/rendered-html.test.mjs`, 원문 의미 보존은 `npm run test:unit`에 포함된다.

---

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
