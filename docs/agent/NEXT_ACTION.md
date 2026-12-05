# 다음 작업

## Phase 4.2 운영 증거 및 별도 승인 대기

1. Dashboard에서 `samestudio.kr` 연결 Worker와 활성 버전별 트래픽·배포 시각을 확인하고 배포 SHA·lockfile 또는 검증 가능한 빌드 기록에 연결한다. Wrangler에는 로그인이 없다. 토큰이나 실제 사용자 로그 없이 Dashboard 증거를 받는다. [조회 범위](FINAL_STABILIZATION_PHASE_4_1.md#h1-cloudflare-조회에-필요한-증거).
2. 운영 기준 SHA가 확인되면 최소 Contact 및 실제 영향받는 RSC·Next 패치를 격리해 준비한다. apex HTTPS는 별도 엣지 규칙으로 검토한다. 운영 배포와 Cloudflare 설정 변경에 각각 승인이 필요하다. [릴리스 조건](FINAL_STABILIZATION_PHASE_4_1.md#h2-최소-보안-릴리스-조건).
3. Watch Pad의 권리 증빙을 확인하거나 원본을 유지하는 공개 제외안에 승인받는다. 웹사이트의 로그·메일 정책과 [다섯 언어 개인정보 고지](WEBSITE_PRIVACY_NOTICE_DRAFT.md#공개-승인-항목)를 공개 전에 확정한다. 개발 Moderate 7행은 해당 도구나 기능 사용이 달라지면 재검토한다.

## Phase 7 — 잔여 통합 QA

1. Phase 7.2 사용 가능 범위의 Windows Chrome과 데이터 전환 검증은 완료했다. 실제 macOS Safari·Chrome·Firefox, iOS·Android 브라우저에서 동일 제품의 창·오디오·터치와 IndexedDB 복원을 확인한다. [Phase 7.2 결과](FINAL_STABILIZATION_PHASE_7_2.md) · [실기기 체크리스트](PHASE_7_MAC_HANDOFF.md#phase-72-실기기-확인-대기).
2. 남은 Windows Narrator 발화와 실제 VoiceOver·TalkBack 조작을 확인한다. 사용 환경의 OS·브라우저, 뷰포트·DPR, 실제 터치·회전·소프트 키보드·발화·스피커 결과를 각각 기록한다. [스크린 리더 인수인계](FINAL_STABILIZATION_PHASE_7_2.md#windows-narrator와-키보드).

## Phase 9 — 배포 및 최종 확인 · 승인 대기

Phase 8의 로컬 SEO와 공개 URL 검증은 완료했다. 승인 후 활성 Worker·운영 보안과 개인정보·음원 승인, 실기기, IndexedDB 복구를 확인하고 운영 후보를 선정한다. 배포 후 공식 도메인·리다이렉트·스토어 등록 URL·검색 관리 도구를 검증한다. 계정·검증값·Sitemap 제출 및 운영 변경은 각각 승인 범위를 따른다. [배포 차단 및 승인 목록](FINAL_STABILIZATION_PHASE_8.md#phase-9-배포-차단-및-승인-목록).

## 데스크톱 위젯 배치 후속

1. 로컬 미리보기 http://127.0.0.1:3002/ 에서 시계와 달력을 길게 눌러 이동하고, 우클릭 또는 터치로 길게 누른 뒤 손을 떼어 개별·전체 초기화를 확인한다. 키보드는 위젯에 포커스한 뒤 Enter 또는 Space로 조작 메뉴를 열 수 있다.
2. 실제 macOS 브라우저와 iOS·iPadOS·Android·폴더블에서 롱프레스, 회전, Safe Area, 핀치 확대와 보조 기술을 확인한다. [위젯 보고서](DESKTOP_WIDGET_DRAG_REPORT.md)의 Windows 및 에뮬레이터 검증을 실제 기기 검증으로 대체하지 않는다.
3. 재검증은 `node scripts/verify-desktop-widgets-browser.mjs --engine msedge` 또는 `--engine webkit`을 사용한다. 별도 명시 요청 전 운영 배포와 push는 하지 않는다.

## 2048 Fluid Puzzle 후속

1. [로컬 미리보기](http://127.0.0.1:3002/)의 Game → 2048에서 Soft & Cozy UI·실제 접촉 병합·생성·점수 효과·mobile swipe를 사용자 검토한다. [보고서](2048_FLUID_PUZZLE_REPORT.md)의 정상 속도 영상·프레임/입력 ledger를 재사용하며, 포화 입력 제한을 모두 수락된 입력으로 보고하지 않는다. Reduced Motion 설정을 강제로 바꾸지 않는다.
2. 실제 macOS Safari/Chrome·iPhone/iPad·Android/태블릿/foldable 및 Windows Chrome·screen reader·브라우저 zoom·background/회전·장시간 플레이를 확인한다. Windows WebKit의 낮은 rAF 계측은 실제 Safari 성능으로 대체하거나 숨기지 않는다. 320×568 XL의 최소 접근성 scroll과 일반 화면 no-scroll을 구분한다. 완료 전 `WEBSITE_2048_FLUID_PUZZLE_PARTIAL`을 유지한다.
3. 명시 요청 전 push·배포하지 않는다. 재검증은 `test:2048:browser -- --engine msedge`/`--engine webkit`, `--interruptions-only`, `test:2048:firefox`, 기존 `test:games:browser`를 사용한다. Firefox는 설치 바이너리와 격리 QA 프로필만 사용하고 기존 저장 schema/다른 게임/Window Motion을 보존한다.

## Minesweeper Classic Silver 후속

1. [로컬 미리보기](http://127.0.0.1:3002/)의 Game → Minesweeper에서 실버/건메탈·SVG smiley·기록/도움말·확대/이동을 사용자 검토한다. [보고서](MINESWEEPER_CLASSIC_SILVER_REPORT.md)의 두 엔진113 layout과 실제 CDP 경로를 재구현하지 않는다. 320×568의 fit은 전체 보기로 쓰고 확대해서 플레이한다. 기존 두 줄 Dock을 유지한 가용 높이 제한을 사용자 검토에서 구분한다.
2. 실제 macOS Safari/Chrome·iPhone/iPad·Android/태블릿/foldable에서 pinch/hold/pan·회전·safe area·가상 키보드·browser zoom·screen reader·짧은 높이의 확대 탐색을 확인한다. XL의 최소 접근성 scroll을 일반 화면 scroll 회귀로 오인하지 않는다. 실기기 미검증 전 `WEBSITE_MINESWEEPER_CLASSIC_SILVER_PARTIAL`을 유지한다.
3. 승인 전 push·운영 배포하지 않는다. 재검증은 `npm run test:minesweeper:browser -- --engine msedge`/`--engine webkit`와 기존 `test:games:browser`를 사용한다. 게임 저장 v1과 camera 저장을 분리하고 이전 기록을 삭제하지 않는다.

## Drum · Arcade 후속

1. [로컬 미리보기](http://127.0.0.1:3002/)에서 Drum 키보드/터치·음질·cold 첫 반응, Game 메뉴와 세 독립 창, 네 Rhythm 차트의 사람 기준 난이도를 검토한다. 자동 검증과 오디오 측정의 한계는 [통합 보고서](DRUM_ARCADE_REPORT.md), 출처와 manifest는 [Drum Audio](DRUM_AUDIO.md)에 있다. 연주 기록은 이벤트 저장이며 마이크 녹음/오디오 export가 아니다.
2. 실제 macOS Safari/Chrome·iPhone/iPad·Android/태블릿/foldable에서 멀티터치·회전·safe area·가상 키보드·zoom·screen reader·오디오 resume·물리 지연을 확인한다. Windows WebKit은 Web Audio 미지원이며 실제 Safari를 대신하지 않는다. 단독 검사와 동시 브라우저 부하의 Genie 측정 차이를 구분한다. 남은 범위 전 `WEBSITE_DRUM_ARCADE_PARTIAL`을 유지한다.
3. 승인 전 Push·운영 배포하지 않는다. 재검증은 `test:drum:browser`, `test:games:browser`, `test:rhythm:charts`, `test:play:browser`, 기존 `test:native-window:browser`를 설치 엔진별로 사용한다. 모션 측정은 엔진을 단독 실행하며 기존 controller 변경 없이 재현 가능한 결과와 부하 조건을 기록한다.

## Desktop Home 후속

1. [미리보기](http://127.0.0.1:3002/)에서 라이트/다크·시계/달력·중앙 로고 크기와 floating·웨이브·Dock 조화를 사용자 검토한다. [보고서](DESKTOP_HOME_REPORT.md)의 최종 Edge/WebKit235·73 layout 표본·영상·날짜/자정 검증을 재구현하지 않는다.
2. 실제 macOS Safari/Chrome·iPhone/iPad/Android·foldable에서 touch·회전·safe area·가상 키보드·zoom·screen reader·탭 복귀와 시스템 시간대 변경을 확인한다. Synthetic lifecycle 및 viewport 검사를 실기기 PASS로 바꾸지 않으며 완료 전 `WEBSITE_DESKTOP_HOME_PARTIAL`을 유지한다.
3. 운영 배포는 사용자 디자인 승인과 별도 명시적 요청 후 기존 Cloudflare 방식으로 진행한다. 이번 작업 Push·배포0건. 재검증은 `npm run test:desktop-home:browser -- --engine msedge`/`--engine webkit`와 기존 Window Motion runner를 재사용한다. 기록 HEAD `b4bfdea` 이후 최종 HEAD는 Git에서 확인한다.

## Rounded Typography 후속

1. [통합 보고서](ROUNDED_TYPOGRAPHY_REPORT.md)의 로컬 구현과 최종 Edge456/WebKit114·unit294·HTML28·모션167·글리프 검증을 재구현하지 않는다. http://127.0.0.1:3002/ 에서 사용자 디자인 검토 후 실제 macOS Safari/Chrome·iPhone/iPad/Android·폴더블, 실제 zoom·safe area·가상 키보드·지역 한자 형태를 확인한다. 완료 전 `WEBSITE_ROUNDED_TYPOGRAPHY_PARTIAL`을 유지한다.
2. 운영 반영은 별도 명시적 승인 후 기존 Cloudflare 절차로 수행한다. 이번 작업은 Push·배포0건이며 samestudio.kr 신규 글꼴 적용은 확인하지 않았다. 공식 출처·라이선스·해시와 `scripts/build-rounded-fonts.py`를 재사용한다.
3. 전체 배포 폰트는 33.9MB로 증가했지만 기본 접속의 한국어·일본어·번체 bytes는 감소했다. 영어·간체 bytes 증가와 기존 인트로 전환을 포함한 CLS는 보고서 실측값으로 구분한다. 과도한 문자 제거로 성능을 개선하지 않는다. 증거는 ignored `outputs/rounded-typography/`에 있다. 기록 HEAD `b1bf0b4` 이후 최종 HEAD는 Git으로 확인한다.

## Windows·Mac 창 모션 후속

1. 기존 Windows Firefox 프로필과 실제 Mac Safari·Chrome에서 기본 모션 설정으로 9개 창의 열기·최소화·복원·닫기를 확인한다. Windows의 애니메이션 효과를 의도적으로 끈 경우 사이트는 짧은 동작 감소 전환을 유지한다.
2. [창 모션 보고서](WINDOW_MOTION_PARITY_REPORT.md)의 운영 Firefox·Edge 및 기본/명시 설정 결과를 재사용한다. 모션 수정 후에는 `--motion system`으로 기본값을 검증하고 명시적 정상 모션 검사를 별도 확인한다. 로컬 미리보기는 http://127.0.0.1:3013/ 이다.

## About 창 후속

1. [로컬 About 미리보기](http://127.0.0.1:3013/about/)에서 창과 사업자 정보 배치를 확인한다. 사업자 유형, 개업일, 사업장 주소, 통신판매업 신고번호, 개발자 소개는 공개 승인된 값이 제공될 때만 [공통 설정](../../app/lib/studioInformation.ts)에 추가한다.
2. 실제 macOS Safari/Chrome, iOS/iPadOS·Android 및 폴더블에서 창, 터치, 글씨 크기 및 브라우저 확대를 확인한다. [About 보고서](ABOUT_WINDOW_REPORT.md)의 Windows 브라우저·엔진 에뮬레이션 결과와 구분한다. 운영 반영은 별도 명시적 요청을 따른다.

## Genie 운영 후속

1. Wrangler 재인증 후 예상 Cloudflare 계정, `same-studio-interactive-portfolio` 활성 배포, `samestudio.kr` 도메인 연결, 현재 Worker 버전과 복구 버전을 확인한다. 배포 후보 Git SHA와 운영 메타데이터를 대조해 필요한 경우 검증된 빌드로 운영 배포한다.
2. 실제 운영 Edge의 전체 검사는 완료됐다. 배포 시 배포·Worker ID를 기록하고 새 브라우저 세션에서 자산 지문과 9개 창을 재확인한다. 실제 macOS Safari/Chrome과 물리 휴대폰·태블릿의 실행 기록은 별도로 확보한다. [운영 검증 보고서](GENIE_PRODUCTION_REPORT.md).

## Genie 최소화 후속

1. 최신 production 미리보기 http://127.0.0.1:3012/ 에서 실제 사용자 체감을 확인한다. [Genie 보고서](GENIE_MINIMIZE_REPORT.md)의 Edge/WebKit 각167검사·Firefox9창·dev11집중 검사는 완료했으며 기존 열기/닫기·BGM 제거·Dock6개를 보존한다. 정상 속도 영상은 outputs/genie-minimize/에 있다. 명시적 요청 전 Push·배포하지 않는다.
2. 실제 macOS Safari/Chrome·Windows Chrome·iPhone/iPad·Android/태블릿/Foldable, 실제 touch·zoom·safe area·가상 키보드·회전/hidden 복귀를 확인하기 전까지 `WEBSITE_GENIE_MINIMIZE_PARTIAL`을 유지한다. Windows WebKit과 CSS viewport/touch 에뮬레이션을 실제 OS 검증으로 대체하지 않는다.
3. dev http://localhost:3011/ 의 기존 bootstrapDesktopEntryCover SSR/client hydration 진단은 production에서 미관찰이며 별도 조사 대상으로 남긴다. 기존 서버/캐시·운영 설정을 무단 정리하지 않는다. 최소화 변경 시 `test:native-window:browser`를 설치 엔진별 순차 실행하고 실제 종료·좌표·입력/스크롤·중단 상태를 확인한다.

## BGM 제거 후속

1. [BGM 제거 보고서](BGM_REMOVAL_REPORT.md)의 로컬 코드·음원·네트워크 제거와 남은 환경 검증을 구분한다. http://127.0.0.1:3002/ 의 새 빌드를 확인하며, 명시적 사용자 승인 전 Push·배포·BGM 재도입을 하지 않는다. 운영 사이트·캐시에는 이번 변경을 적용하지 않았다.
2. 실제 macOS/iOS/iPadOS/Android/foldable 및 실제 hidden→visible 복귀를 확인한다. 두 엔진57 assertion과 별도 headed Edge에서 오디오0이었지만 hidden 자체는 관측되지 않았다. `test:audio:browser`의 PARTIAL/종료1을 BGM 실패와 혼동하지 않고, 필요 시 --headed로 실행하되 실제 관측 없이 통과 처리하지 않는다.
3. 변경 시 `npm run test:audio`, 영향 범위의 브라우저/기존 모션 회귀를 사용한다. 드럼3효과음·앱 오디오·carousel 자동 전환을 BGM으로 오인해 삭제하지 않는다. 이전 BGM 저장값은 소비되지 않는 값이며 다른 사용자 설정을 일괄 삭제하지 않는다. 새 배포는 BGM1→0, 전체 음원4→3 상태를 유지해야 한다.

## 전체 현지화 후속

1. [현지화 감사 보고서](LOCALIZATION_REPORT.md)의 자동 검사 PASS와 남은 승인을 구분한다. http://127.0.0.1:3002/ 에서 사용자 확인 후, 원어민5언어 문맥 검수와 권한자의 법적 번역 승인을 받는다. 원문/날짜·앱 범위·공식 중국어 언어 UNKNOWN을 임의 확정하지 않는다. 명시적 요청 전 Push·배포하지 않는다.
2. 실제 macOS Safari/Chrome·iPhone/iPad·Android/foldable에서 대표 언어/XL·Dark·직접 URL·입력 보존을 확인한다. 실제 touch·회전·가상 키보드·safe area·OS/browser zoom·screen reader가 남아 Adaptive PARTIAL이다. 기존 Windows 두 엔진 결과를 실제 기기 완료로 대체하지 않는다.
3. 신규/수정 UI는 [LOCALIZATION_FIRST](../../app/i18n/README.md)를 적용한다. `npm run test:i18n`과 필요한 `test:i18n:browser -- --engine msedge` / `--engine webkit --smoke`를 사용하며 영향 없는 전체 곱은 반복하지 않는다. 동적 키와 레거시는 자동 후보만으로 삭제하지 않는다. cookie 없는 legacy localStorage-only 첫 요청을 서버에서 알 수 있다는 가정을 추가하지 않는다.

## GPT-6.2 Sol 전환 후속

1. [전환 보고서](GPT_6_2_SOL_MIGRATION_REPORT.md)의 실제 Sol3역할·새 CLI 기본값 검증은 완료했다. 현재 열린 관리 채팅은 `gpt-6.1-sol/high`가 유지되므로 후속 작업은 GPT-6.2 Sol Medium을 선택한 채팅 또는 검증된 신규 CLI 기본 세션에서 수행한다. 현재 턴이 자동 교체됐다고 보고하지 않는다. 구형 Sol 신규 호출/fallback 및 Sol Max·미승인 조합은 금지한다.
2. Fast 사용자 선택을 유지한다. 전역 priority 및 새 CLI 선택 priority는 확인했지만 현재 root/자식의 실제 제공 tier는 기록에 없어 UNKNOWN이다. 이를 확인하려고 불필요한 모델 호출을 반복하거나 Standard/Ultrafast로 강제 변경하지 않는다. 다른 프로젝트의 전역 기본값은 변경하지 않는다.
3. 모델 설정 변경 시 `npm run test:models`를 재사용한다. 정적 검사와 실제 계정 카탈로그/세션 호출은 별개다. 신규 모델 ID·역할/effort 변경이 필요할 때만 최소 실제 호출을 추가하고, 과거 실행/토큰 증거를 새 모델 기록으로 치환하지 않는다. 홈페이지 소스/디자인·기존 로컬 커밋을 보호하고 명시적 요청 전 Push·배포하지 않는다.

## 창 모션·외관 설정 후속

1. http://127.0.0.1:3002/ 에서 사용자가 실제 Dock/메뉴 실행·최소화·복원·최대화·닫기, Aa4단계와 화면 모드3단계를 확인한다. [최신 보고서](NATIVE_WINDOW_APPEARANCE_REPORT.md)의 두 엔진147검사·12뷰·282unit·24HTML을 반복 구현하지 않는다. 기존 root 인트로/직접 URL/SSR fallback과 앱·정책 데이터를 유지하며 요청 전 Push·배포하지 않는다.
2. 실제 macOS Safari/Chrome, iPhone/iPad, Android/foldable에서 동일 빌드를 확인한다. 실제 touch·zoom·회전·safe area·주소창·가상 키보드·screen reader, Firefox와 사용자 체감은 미검증이다. 특히 Windows WebKit 녹화 중 프레임 지연과 실제 Mac 체감을 구분해 프로파일링하고, 확인 전 Adaptive PARTIAL을 유지한다.
3. 변경 시 `npm run test:native-window:browser -- --url <로컬URL> --engine msedge` 및 `--engine webkit`을 순차 실행한다. 같은 설치된 브라우저를 사용하고 클릭 순간 실제 source/1.5px·정상 finished·scroll/Contact/store 상태·4글씨/3테마/5언어·prepaint·reduced motion·네트워크 실패 검사를 유지한다. 직접 라우팅은 아래 기존 명령을 재사용한다. `outputs/native-appearance/`의 영상/JSON은 로컬 증거이며 Git에 포함하지 않는다.

## 데스크톱 직접 라우팅 후속

1. http://127.0.0.1:3002/privacy/·/support/·/terms/와 root를 열어 사용자가 기존 디자인 및 자연스러운 창 진입을 확인한다. [최신 통합 보고서](DOCUMENT_CENTER_REPORT.md#2026-12-02--unified-desktop-routing-and-direct-window-access)의 Windows 두 엔진 QA는 완료했다. Direct Page Unfold는 제거됐으며 아래 과거 문서의 전환 명령을 다시 실행하지 않는다. 명시적 요청 전 Push·배포하지 않는다.
2. 실제 macOS Safari/Chrome·iPhone/iPad·Android/foldable에서 동일한 빌드의 직접 주소·새 root 인트로·창·Dock·5언어·app/hash·back/forward·close를 확인한다. touch·safe area·주소창/키보드·실제 회전/fold·browser/OS zoom·screen reader 및 Firefox도 미검증이므로 Adaptive PARTIAL을 유지한다.
3. 변경 시 `npm run test:unified-desktop:browser -- --url <로컬URL> --engine msedge`와 `--engine webkit`을 순차 실행한다. 기존 창은 `test:documents:browser`를 재사용한다. 실제 HTML fallback·native FAQ/목차·원문/날짜·앱 적용 관계·Contact 초안과 읽기 위치 보존 회귀를 유지한다. 설치된 브라우저만 사용한다.

## 세 문서 디자인 후속

1. `http://127.0.0.1:3002/`에서 기존 인트로 후 상단 Support/Privacy/Terms를 열어 사용자가 최종 디자인을 확인한다. 로컬 구현·WebKit/Edge 검증은 [최신 보고서](DOCUMENT_CENTER_REPORT.md#2026-12-02--three-distinct-document-experiences)에 완료했다. 승인 전 Push·운영 배포하지 않는다.
2. 실제 macOS Safari/Chrome, iPhone/iPad Safari, Android Chrome과 필요 시 Firefox/Windows Chrome에서 같은 빌드를 확인한다. 실제 touch·회전/fold·safe area·가상 키보드·browser/OS zoom·screen reader가 남았으며 완료 전 Adaptive PARTIAL을 유지한다.
3. UI 변경 시 기존 `npm run test:documents:browser -- --url <로컬URL>`(WebKit) 및 `--engine msedge`를 재사용한다. 직접 URL·원문·실제 날짜/정책 적용 관계·Contact 초안과 최소화 읽기 위치 보존 회귀를 유지한다. 기존 법률 번역 승인 및 ZESTOC/PINI/PEPESNAP의 누락 정책은 실제 자료 확인 전 임의 확정하지 않는다.

## 메뉴바·Language 후속

1. [메뉴바·언어 UI 보고서](MENU_BAR_LANGUAGE_REPORT.md)의 로컬 구현과 WebKit19 viewport/435검사·5 locale·Contact 초안·키보드/touch focus 검증을 반복 구현하지 않는다. 실제 macOS Safari/Chrome·iOS/iPadOS/Android의 대표 화면, 실제 touch·browser/OS zoom·safe area·회전/fold를 확인하기 전까지 Adaptive PARTIAL이다.
2. 최신 빌드 미리보기 `http://localhost:3002/`를 사용한다. 기존 dev3001의 `504 Outdated Optimize Dep`는 별도 실행 환경 문제이며 해당 서버를 다시 사용할 때 원인을 확인한다. 기존 사용자 서버·node_modules·캐시를 무단 정리하지 않는다. WebKit의 기존 delayed font/icon preload 경고 8건을 UI 오류 0건과 구분한다.
3. 메뉴를 변경하면 설치된 Playwright/WebKit을 재사용하는 `npm run test:menu:browser -- --url <로컬URL>`로 영향 범위를 검증한다. `--quick`은 대표4개, 기본은19개이며 브라우저를 자동 설치하지 않는다. 최신 runner의 touch 포커스·Contact 초안·intro 시작 횟수 assertion을 유지한다.
4. 소스32db672·4789512·b890d4e·785e52c / 테스트04b10bb와 별도 인수인계를 로컬 보존했다. 기록 시점 HEAD04b10bb 이후 최종 HEAD는 Git으로 확인한다. 사용자 lockfile과 Fast Mode/Codex 설정을 보존하고, 별도 요청 전 Push·배포하지 않는다.

## Dock 운영 후속

1. [운영 복구 보고서](DOCK_PRODUCTION_REPORT.md)의 재현·최소 수정·운영19 viewport/48 hover와 사용자 Mac Safari 정상 확인은 완료했다. Dock 변경 시 선택형 `npm run test:dock:browser -- --url <검증URL>`로 회귀를 확인한다. Windows WebKit과 실제 Mac/모바일 결과는 계속 구분한다.
2. 운영에서 관찰한 별도 React hydration #418은 Dock 원인과 연결되지 않았고 미수정이다. 추가 수정 요청이 있을 때 원인과 범위를 새로 확인한다. Cloudflare Deployment ID/배포 SHA는 인증된 metadata 확보 전 UNKNOWN으로 유지하고 자산 지문만으로 SHA를 추정하지 않는다.
3. origin/main은 외부 갱신된 `b6d88e6`에서 Dock 수정이 이미 포함됐다. 추가 Push/배포/cache purge는 하지 않는다. 이전 기준 `codex/dock-safari-hotfix`를 원격 main에 덮어쓰지 않는다. 임시 worktree는 정리했고 사용자 lockfile을 보존했다. 현재 HEAD는 Git에서 확인한다.

## Contact Form 후속 확인

1. 실제 macOS/Windows와 iOS/Android 기기에서 Contact를 열고 기본 메일 앱 작성 화면, 받는 사람·제목·회신 이메일·본문 전달을 확인한다. 실제 전송 또는 수신은 별도 확인 전까지 완료로 기록하지 않는다. IAB가 mailto 탐색을 보안 정책으로 막았으므로 완료 전 상태는 `WEBSITE_CONTACT_FORM_PARTIAL`이다.
2. 실제 브라우저의 터치·키보드·안전 영역·회전/fold·줌과 엔진별 placeholder/Select 동작을 검증한다. 현재 IAB DPR 1의 21 CSS viewport 표본은 통과했지만 네이티브 환경은 UNKNOWN이다.
3. 로컬 구현·232 unit·24 HTML·빌드와 모델/도구/토큰 기록은 [Contact Form 보고서](CONTACT_FORM_REPORT.md)에 완료했다. 소스 checkpoint `26c3105`, 인수인계 포함 4개 로컬 커밋의 최종 HEAD는 Git에서 확인한다. 사용자 lockfile 변경을 보존하고 Push·배포는 명시적 요청 전 하지 않는다.

## Document Center 후속 검증

1. [Document Center 보고서](DOCUMENT_CENTER_REPORT.md)의 완료된 로컬 검사(unit 227 / HTML 23 / local URL 18 / public URL 13 / IAB 14 viewport·5 locale·33 문서 조합)를 반복 구현하지 않는다. 실제 macOS Safari/Chrome, 별도 Windows browser, iOS/iPadOS/Android 및 touch·회전/fold·safe area·가상 키보드·실제 browser/OS zoom을 확인해 증거를 추가한다. 완료 전까지 cross-platform 상태는 PARTIAL이다.
2. 기존 5개 locale 법률 번역의 승인 상태는 UNKNOWN이다. 검토 결과가 있을 때만 상태를 갱신하며, 정책 내용·시행일·개정일·적용 대상을 임의로 수정하지 않는다. ZESTOC/PINI/PEPESNAP 별도 정책은 실제 자료가 확보될 때 등록한다. 새 앱에 공통 법률 문서를 자동 적용하지 않는다.
3. 운영 URL/metadata/`_redirects`·Delete Account를 보존한다. EVRUNE 안내는 기존 이메일 작성이며 서버 삭제가 아니다. 별도 preview 서버와 실제 배포 환경의 신규 UI는 검증하지 않았고 push/deploy는 명시 요청 전 금지한다. 사용자 lockfile 변경을 보존한다.
4. 최종 HEAD는 Git으로 확인한다. 소스 checkpoint `3fd5eab`, 인수인계 포함 로컬 커밋 7개. Graft 구조 freshness, 실제 모델 메타데이터, 새 셸 RTK 수동 PATH 및 사용량의 측정 범위는 보고서에 기록했다.

## Dual Store 후속 검증

1. 로컬 구현·206 unit·20 built HTML·typecheck·영향 lint·production build·IAB 10 viewport와 5 locale 검증은 완료했다. [통합 보고서](DUAL_STORE_REPORT.md)를 기준으로 실제 macOS Safari/Chrome, 별도 Windows 브라우저, iOS/iPadOS/Android 및 touch·safe area·OS zoom·가상 키보드를 검증한다. 수행 전까지 `WEBSITE_DUAL_STORE_PARTIAL`을 유지한다.
2. 스토어 등록 변경 시 `npm run stores:sync`를 명시 실행하고 스냅샷 diff와 조회 시각을 검토한다. Google의 버전·평점·업데이트 및 미확인 플랫폼 식별자는 공식 확인 자료가 있을 때만 추가한다. Google 이미지는 실제 선언된 최고 srcset의 592px 높이로 갱신했고 이후 동기화에도 같은 선택 규칙을 유지한다. 인증 키나 접근 제한 우회를 도입하지 않는다.
3. Apple HTTP 429의 iframe 헤더는 UNKNOWN이다. 정상 응답 확인은 후속 읽기 검증이며 현재 내부 데이터 렌더링은 iframe에 의존하지 않는다. ZESTOC은 공통 Store Window에서 두 플랫폼 출시 예정·다운로드 없음으로 표시한다. 이전 빈 창 요구는 이번 통합 요청으로 대체됐다.
4. 사용자 `package-lock.json` 변경을 계속 보존한다. 품질 보완 기록 시점 HEAD는 `6d237d6c2eb5824822fd3e854b1e2c1561950191`이며 후속 품질 커밋 이후 HEAD는 Git으로 확인한다. Push·배포는 명시 요청 전 금지한다.

### Previous Typography

1. Actual browser zoom, cold-load CLS/FPS, native OS glyph fallback/지역 한자 형태, 와이드 전체 시각과 macOS·실제 모바일/태블릿/데스크톱 브라우저 검증은 남아 있다. 미실행 항목 때문에 `WEBSITE_LINE_SEED_TYPOGRAPHY_PARTIAL`을 유지한다.
2. 로컬 구현과 보고서의 검사는 완료했다. 후속 타이포그래피 검증은 [Typography report](LINE_SEED_TYPOGRAPHY_REPORT.md)와 [FONT_SOURCES.md](FONT_SOURCES.md)에 이어 기록한다. user lockfile 보존, push/deploy 금지.

### Previous Official Favicon

1. 실제 Chrome/Edge/Firefox/Safari 탭 UI의 light/dark 표시와 Windows/macOS/mobile/iPad/Android 기기 표시를 확인하기 전까지 `WEBSITE_FAVICON_PARTIAL`을 유지한다. 404 favicon fallback과 production cache/SW 영향도 실제 브라우저에서 확인한다.
2. 기존 Intro Zoom, Desktop UI, Adaptive First 상태는 해당 보고서를 따른다. Push·배포는 별도 요청 전 하지 않는다.

### Previous Intro Zoom Screen-Fit

1. macOS·실제 mobile/tablet 및 DPR 환경에서 sharpness·safe rectangle·handoff를 확인하기 전까지 `WEBSITE_INTRO_ZOOM_SCREEN_FIT_PARTIAL`을 유지한다. IAB viewport QA는 완료됐지만 1280px 이상 screenshot은 backend crop 때문에 전체 시각 검증이 남아 있다.
2. 기존 데스크톱/Adaptive First 잔여 확인은 각 보고서 상태를 따른다. Push·배포는 별도 요청 전 하지 않으며 서버는 `localhost:3001` IPv6 loopback으로 유지한다.

## 환경 유지

1. 자동 위임은 [AGENTS.md](../../AGENTS.md)와 `.codex/agents/`의 역할 설정을 사용한다. 새 CLI 세션에서 기본 Sol Medium과 자동 위임을 검증했다. 새 데스크톱 채팅은 첫 실행 시 실제 `turn_context`를 확인한다. 역할·모델 호출 실패 시 근거를 기록하고 승인되지 않은 fallback을 사용하지 않는다. CLI의 `registered Core process has no package identity` shell 오류와 상속된 외부 MCP 경고는 해당 기능을 사용할 때 실행 환경 문제로 조사한다.
2. Graft는 `node scripts/graft.mjs check`로 구조 freshness를 확인한다. 로컬 설치를 재구성할 때는 [공식 패키지 배포 경로](GRAFT.md)의 0.18.0을 사용한다. Windows에서 `tree-sitter-kotlin`의 사전 빌드가 없으면 기존 VS C++ Build Tools와 현재 Node 버전의 공식 헤더로 해당 모듈을 빌드한 뒤 `node scripts/verify-graft.mjs`를 실행한다. [업스트림 Windows 이슈](https://github.com/trailhq/Trail-Code/issues/323)
3. 프로젝트 로컬 RTK를 쓰는 새 PowerShell에서는 저장소 루트에서 아래 경로를 설정한다. 중요한 검증 증거는 원본 명령 출력도 확인한다. 로컬 설치를 새로 구성할 경우 공식 Windows 설치 명령은 `winget install --id rtk-ai.rtk --exact`다. [RTK 설치 안내](https://github.com/rtk-ai/rtk#install--forget)

   ```powershell
   $rtkDir = (Resolve-Path -LiteralPath 'outputs/tools/rtk').Path
   $env:Path = "$rtkDir;$env:Path"
   $env:RTK_DB_PATH = Join-Path $rtkDir 'tracking.db'
   $env:RTK_RECALL_DB = Join-Path $rtkDir 'recall.db'
   rtk --version
   rtk git status
   rtk gain --project
   ```
