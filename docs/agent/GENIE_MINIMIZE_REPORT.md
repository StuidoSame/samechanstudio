# Genie 최소화 애니메이션

2026-12-02 KST · `WEBSITE_GENIE_MINIMIZE_PARTIAL`

## 범위와 원인

시작은 clean `main`, HEAD `4e8351ec2843e497bb4ee9f6e9993e5121a69cff`였다. `git status` → `fetch origin` → 앞섬/뒤처짐 0/0 확인 → `pull --no-rebase --ff-only`를 완료했다. 기존 커밋과 사용자 설정을 보존하고 원격 쓰기·배포는 수행하지 않는다.

기존 최소화는 누락된 handler나 즉시 unmount가 아니라, 440ms의 두 사각형 transform과 전체 opacity 감소였다. 내부 콘텐츠는 전환 32%에서 이미 투명해지고, Genie 윤곽 변형은 없었다. 기준 Windows Edge 재생에서 약 439.5ms 실행, `clipPath: none`, 애니메이션 중 `hidden=false`를 확인했다. 별도로 compact 화면에서 다른 창을 열면 outgoing 창이 active 조건으로 일찍 숨겨질 수 있는 경로를 확인했다.

기준선 정상 속도 영상: `outputs/genie-minimize/baseline-edge/videos/page@0f742c10aa9da61fc3ed2abd2b169bda.webm`.

## 구현

- 기존 실제 창 레이어와 Web Animations API를 재사용한다. 신규 의존성·DOM 복제·음원은 추가하지 않는다.
- 최소화만 560ms, `cubic-bezier(.65, 0, .35, 1)`을 사용한다. 13개 단면의 26점 polygon 윤곽을 보간해 목적지 방향 가장자리가 먼저 모이도록 한다. 마지막 transform은 실제 아이콘/메뉴 bounds에 맞춘다.
- 콘텐츠는 46%까지 보존한 뒤 후반에 감추고, 외곽은 97%까지 불투명하게 유지한다. 창 전체를 초반에 fade-out하던 최소화 전용 경로를 대체한다.
- Dock의 실제 icon element와 상단 문서 메뉴를 사용한다. 접힌 메뉴는 표시되는 메뉴 toggle을 사용하고, 개별 Dock이 없는 앱은 기존 Apps를 사용한다. 유효 목적지가 없을 때만 짧은 안전 전환을 사용한다.
- 48%·72% 시점에 목적지 bounds를 다시 읽는다. 현재 구간은 유지하고 남은 keyframe만 보정하므로 매 프레임 layout을 읽거나 Dock 위치를 바꾸지 않는다.
- compact 화면에서는 최소화 중인 outgoing 창을 유지하며 입력·접근성 트리에서 제외한다. 실제 완료/취소/실패의 단일 정리 경로에서 타이머와 애니메이션을 정리한다. 완료 후 기존 reducer로 최소화한다.
- 열기/복원 550ms, 닫기 180ms와 최대화 360ms의 기존 프레임을 보존한다. 기존 콘텐츠 인스턴스·창 bounds·최대화 상태·입력·스크롤을 재사용한다.
- 최소화 도중 다시 선택하면 현재의 실제 윤곽·opacity에서 복원한다. Reduced Motion은 이동 없는 100ms 전환으로 완료한다.

## 검증과 제한

typecheck·전체 lint·unit 291/291·rendered HTML 27/27·production build를 통과했다. 소스 커밋은 `47bca88b97f54b194893be2327758f6c150e83e7`이다.

| 환경 | 실제 결과 | 증거 |
| --- | --- | --- |
| Windows Edge 158.0.4370.45 / production | 167 checks·12 viewport PASS, runtime/요청 오류·경고 0 | `outputs/genie-minimize/prod-edge-verified/report.json` |
| Windows Playwright WebKit 27.2 / production | 167 checks·12 viewport·100 motion PASS, runtime/요청 오류 0, EN bold font preload 경고 1 | `outputs/genie-minimize/prod-webkit-complete/report.json` |
| Windows Firefox 161.0 / production | BiDi headless 집중 9/9 PASS, 1440×900 DPR1 mouse action | `outputs/genie-minimize/firefox/report.json` |
| Windows Edge / dev | 집중 11/11 PASS: 1440×900 DPR1 mouse 9창, 390×844 DPR2 touch 에뮬레이션 Contact/Support | `outputs/genie-minimize/dev-focused-final/focused-report.json` |

Edge 최종 production 정상 속도 영상은 `outputs/genie-minimize/prod-edge-verified/videos/page@18b5dbbff66b14b0a93215a4f0899e45.webm`이다. dev 영상·중간 PNG는 `outputs/genie-minimize/dev-focused-final/`에 있다. 관리자는 Mapary·Privacy 중간 PNG의 목적지 방향 윤곽과 콘텐츠를 직접 확인했다. 정지 이미지 자체를 전체 애니메이션 검증으로 간주하지 않는다.

WebKit 최종 영상은 `outputs/genie-minimize/prod-webkit-complete/videos/page@bf2c0911aa9e11cc60bb4dd5c0341f38.webm`이다. 9창 기본 완료 실측 555–582ms, 정적 목적지 오차 0px, PULTO 전환 중 hover 최대 오차 0.353px였다. Windows WebKit은 실제 macOS Safari가 아니다. 검증 runner 커밋은 `dcb2613d3844603682f81c7ef5370277dac18287`이다.

Firefox는 설치된 실제 Windows 바이너리로 9창의 560ms polygon 진행 프레임(208–242ms), live/inert, 최소화→복원→닫기를 확인했다. 최초 profile에서 정상 모션을 명시하지 않아 표본을 못 얻었고, 격리 QA profile에 no-preference를 지정해 재검증했다. Chrome 설치는 확인하지 못했으므로 Windows Chrome은 UNKNOWN이다.

Edge에서 Mapary/PULTO/ZESTOC/Apps/About/Contact 각 Dock 및 Support/Privacy/Terms 각 메뉴의 최소화·복원이 모두 PASS였다. 기본 9창의 완료 신호 실측은 569.6–577.5ms이고 각 정적 목적지의 left/top/width/height 오차는 모두 0px였다. PULTO의 전환 중 실제 hover 확대 검사 최대 오차는 0.268px였다. 이는 그 실행의 수치이며 모든 환경에서의 오차 상한을 보증하지 않는다.

Contact 초안·scroll120, Mapary Google Play·scroll140, Apps EVRUNE 선택, Support 검색·scroll117, Privacy Mapary 선택·scroll67, Terms reader·scroll130, About 최대화 상태 보존을 확인했다. compact menu toggle 목적지, 진행 중 재실행/다른 앱 실행/viewport 회전, Reduced Motion 100ms, 기존 열기·닫기도 통과했다.

초기 실패도 별도 보존했다. dev 전체 검사는 변경 범위 밖 `bootstrapDesktopEntryCover` SSR/client script 차이 hydration 진단으로 중단됐고 집중 dev 실행에도 진단 2건을 기록했다. production에서는 이 오류가 없었다. Terms의 실제 scrollTop은 130으로 유지됐으나 scroll 최대값이 3–4px 달라진 비교와, About 최대화 상태를 복구하지 않은 테스트 fixture의 겹침을 수정했다. 병행 녹화 WebKit에서 255ms frame gap과 중간 표본 누락을 관찰해 단독 실행으로 재검증한다. 실패 자료를 최종 통과 자료로 대체하지 않는다.

실제 macOS Safari/Chrome 및 iPhone/iPad/Android/foldable 기기, 실제 OS/browser zoom·가상 키보드·safe area는 이번 Windows 세션으로 인증하지 않는다. 엔진 에뮬레이션은 실제 OS/기기 검증과 구분한다. 측정하지 않은 60FPS·성능 향상을 주장하지 않는다.

## 실행 정보

Node 24.14.1 / npm 11.11.0, Graft 0.18.0 및 RTK 1.3.0을 확인했다. Graft repo map과 RTK의 실제 `git status` 압축 출력을 사용했다. RTK gain은 이 호출 환경에서 추적 데이터가 없어 절감률은 UNKNOWN이다. 전체 토큰·비용은 UNKNOWN이다.

핵심 구현은 고정 역할 `sol-high`에 한 번 위임했다. 담당자가 확인한 실제 rollout의 새 turn_context는 `gpt-6.2-sol` / `high`, child session_meta 역할은 `sol-high`였다. 상속된 과거 turn_context와 구분했다. 현재 관리자는 이미 열린 세션의 `gpt-6.1-sol` / `low`로 확인되어 프로젝트 기본 Sol6.2 Medium과 같다고 보고하지 않는다. 구형 Sol을 신규 호출하거나 fallback하지 않았다. 두 세션의 tier는 비어 있어 Fast 실제 제공 여부는 UNKNOWN이며 사용자 설정은 변경하지 않았다.

최신 production 미리보기는 `http://127.0.0.1:3012/`, dev는 `http://localhost:3011/`이다. 기존 3002 서버는 보존했다. Push 0건, 실제 배포 0건. 빌드 생성물·영상·PNG·로그는 ignored outputs에 보존하며 커밋하지 않는다.

신규 로컬 커밋은 구현·브라우저 회귀·인수인계의 3개다. 문서 기록 시점 HEAD는 `dcb2613d3844603682f81c7ef5370277dac18287`이며 인수인계 커밋 이후 최종 HEAD는 `git rev-parse HEAD`로 확인한다. 파일 삭제 0건, 최소화 전용 기존 fade/타이밍을 대체했고 공통 열기·닫기 코드를 보존했다. Graft 최종 구조 freshness는 OK이며 선택적 deep 의미 manifest 부재와 구분했다.
