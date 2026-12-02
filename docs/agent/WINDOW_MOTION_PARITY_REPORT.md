# Windows·Mac 창 모션 검증

2026-12-02 KST · `WEBSITE_CROSS_PLATFORM_MOTION_PARTIAL`

## 재현과 원인

Windows 11 빌드 26300, 시스템 DPI 96 환경에서 읽기 전용 Win32 `SPI_GETCLIENTAREAANIMATION` 조회가 성공했고 값은 false였다. 창 최소화·복원과 메뉴 애니메이션도 false였다. 운영체제와 기존 사용자 브라우저 설정은 변경하지 않았다. [Microsoft Win32 API](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-systemparametersinfoa)

실제 설치된 Firefox 161.0에서 모션 설정을 지정하지 않은 격리 프로필로 운영 사이트를 열었다. `prefers-reduced-motion: reduce`가 true였다. 실제 브라우저 마우스 입력으로 Mapary를 열었을 때 위치 이동 애니메이션이 생성되지 않았고, 노란 버튼은 약 113ms에 끝나는 투명도 전환으로 최소화했다. 정상 모션 표본을 기대한 최초 도구는 이 동작을 실패로 기록했다. 이후에는 감지한 모션 설정에 맞는 동작을 검증했다. 첫 재현 증거는 `outputs/motion-parity/firefox-default-initial/report.json`에 있다.

기존 runner는 정상 모션 QA에서 `no-preference`를 명시했다. 그 결과는 정상 모션 실행 경로의 증거다. 이번 비교에서는 운영체제 기본값과 테스트 지정값을 각각 기록한다. Windows 앱 영역 효과와 Firefox 감지값이 일치하고 사이트가 해당 설정을 따라 동작했다. [Mozilla의 동작 감소 설정 설명](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/prefers-reduced-motion)

사용자가 원할 때 확인할 Windows 설정 경로는 **설정 → 접근성 → 시각 효과 → 애니메이션 효과**다. 접근성 목적으로 끈 경우 현재 사이트의 짧은 전환이 설정을 따른다. [Microsoft 설정 안내](https://support.microsoft.com/en-us/accessibility/windows/make-it-easier-to-focus-on-tasks)

## 소스 및 운영 에셋

시작 시 로컬과 `origin/main`은 모두 `efe7efc24aa198f3a25cdd6c7d5e7818e70bf562`였으며 작업 트리는 깨끗했다. fetch와 fast-forward-only pull을 완료했다.

`DesktopExperience`와 공통 컨트롤러는 `matchMedia` 결과에 따라 동작하며 OS 이름을 기준으로 분기하지 않는다. 기존 viewport 옵저버는 실제 bounds가 바뀔 때만 애니메이션을 정리한다. 테마·언어·글씨 크기 변경, 모션 설정 변경, 탭 비활성화는 기존 정리 경로를 사용한다. 열기 550ms, Genie 최소화 560ms, 닫기 180ms와 최대화 360ms의 앱 소스는 유지했다. 새 호환성 폴백은 추가하지 않았다.

- 운영 HTML은 `Cache-Control: no-store, must-revalidate`이고 JS/CSS 참조 23개가 HTTP 200이었다. `DesktopExperience-C6K9_ET6.js`는 Cloudflare HIT와 MISS가 같은 SHA-256 `0d578da9127d826f0bed5e16ed41ff2f807c4c1fe52e2ce281921ddeef530416` 및 ETag `W/"60b82ffda8a807d379f6c0bde8daa8dd"`를 반환했다.
- 운영 데스크톱 CSS `DesktopExperience-CzRjUBUV.css`는 같은 이름의 로컬 CSS와 일치했다. Windows Firefox와 Mac Safari의 User-Agent 헤더를 넣은 공개 요청에서는 동일한 23개 에셋 경로와 핵심 4개 JS/CSS 파일 지문을 확인했다. 이 HTTP 비교는 실제 Mac 브라우저 재생 검증과 구분된다. 저장소에서 자체 service worker 등록을 찾지 못했다.
- 현재 Worker 버전, 활성 Deployment ID와 배포 시각은 Wrangler 인증 갱신 HTTP 400으로 조회하지 못했다. 공개 자산으로 정확한 deploy SHA를 추정하지 않는다. 캐시 갱신·Git Push·운영 배포 0건이다.
- 증거는 `outputs/motion-parity/live-assets.json` 및 `outputs/motion-parity/live-user-agent-comparison.json`에 있다.

## 검증 범위

- Windows Edge 158.0.4370.45 격리 세션의 시스템 기본 동작은 `reduce=true`였다. 9개 창 모두 열기·복원·닫기 위치 이동을 생략하고 최소화에서는 설정 100ms, 실측 100.1–151.7ms의 투명도 전환을 완료했다.
- 같은 운영 Edge 실행 전체에서 177/177, 12개 화면과 정상 모션·재설정·중단 등 100개 전환을 기록했다. 명시 정상 모션 매트릭스의 실측 범위는 열기 546.9–589.1ms, Genie 최소화 569.2–576.4ms, 복원 544.7–561.9ms, 닫기 180.1–188.9ms였다. 6개 Dock과 3개 상단 메뉴의 좌표·창 상태 보존을 확인했고 오류는 0건이었다. 별도 명시적 reduce에서도 About의 100ms 전환이 완료됐다.
- Edge 영상은 `outputs/motion-parity/edge-live/videos/page@d9814a9befa971f112393b4d0ad6cafd.webm`, 수치와 프레임 좌표는 `outputs/motion-parity/edge-live/report.json`이다. 시작점은 기존 runner가 애니메이션의 시작 키프레임에서 검사한다. 25%·50%·75%는 재생 중 rAF에서 수집하고 최종점은 종료 신호에서 기록한다. 중단된 전환은 최종 100% 도달과 구분한다.
- Firefox 161.0 격리 세션의 시스템 기본과 명시적 reduce는 운영에서 각각 9/9 통과했다. 두 경로 모두 `reduce=true`였고 위치 이동 없이 복원과 닫기를 완료했다. 시스템 기본 최소화는 실측 108–153ms, 명시적 reduce는 107–144ms였다.
- Firefox 명시 정상 모션은 단독 재실행에서 9/9, 종료 신호 36/36을 통과했다. 열기 553–618ms, Genie 최소화 569–638ms, 복원 547–578ms, 닫기 186–217ms였다. 시작·25%·50%·75%·최종 프레임, 시작점 2px 이내·목적지 4px 이내, polygon, 창 상태 및 신뢰된 마우스 입력을 기록했다. 최초 검사에서는 Support 닫기가 189ms에 끝났으나 75% 표본을 한 번 놓쳤다. 페이지 오류는 0건이었다. Firefox의 세 모드 결과는 `outputs/motion-parity/firefox-{system,no-preference,reduce}-samestudio.kr/report.json`에 있다.

동일 소스의 프로덕션 빌드, 타입 검사, 관련 린트, 창 모션·뷰포트·창 상태 단위 검사 61/61, 빌드 HTML 28/28, Graft 구조 freshness가 통과했다. 로컬 프로덕션 미리보기 http://127.0.0.1:3013/ 의 최신 runner는 Edge 177/177, 12개 화면, 100개 전환과 오류 0건을 기록했다. 정상 9창의 최소화는 567.9–578.0ms였다. 시스템 기본 100ms 전환은 계측상 103.1–279.0ms였고, Mapary 표본 하나에서 느린 종료 알림과 rAF 6개를 관측했다. 명시 감소 About은 103.8ms였다. 36개 정상 전환이 다섯 프레임 지점을 모두 기록했고 중단은 완료와 구분됐다. `outputs/motion-parity/edge-preview/report.json`에 증거가 있다. 기존 개발 서버 3011은 응답하지 않았다.

기존 Firefox 사용자 프로필 창에 접근했으나 컴퓨터 사용 도구의 해당 브라우저 URL 정책 적용 미지원으로 중단했다. 프로필의 수동 override, 확장, 실제 브라우저 확대·GPU 설정은 미확인이다. 설치된 Chrome 바이너리를 표준 설치 경로, 사용자 설치 경로, Windows 앱 등록에서 찾지 못했다. 실제 macOS Safari·Chrome은 이번 세션에서 실행할 수 없었다.

## 재검증과 인수인계

`npm run test:native-window:browser -- --live --url https://samestudio.kr/ --engine msedge --motion system`은 시스템 감지값과 기본 동작을 먼저 기록한다. 동작 감소 시스템에서는 정상 모션 매트릭스와 명시 감소 검사를 별도 항목으로 표시한다. 기본 옵션은 기존 정상 모션 QA와 호환된다. 운영 옵션은 정확한 승인 URL로 제한하며 다른 공개 URL은 브라우저 시작 전에 거절한다.

추가된 제품 코드는 없다. 검사 커밋은 `e3bd3fe`이며, 문서 기록 시점의 HEAD다. 인수인계 커밋 이후 최종 HEAD는 Git으로 확인한다.

관리자는 GPT-6.2 Sol을 사용했다. 원인 분석·검증 담당 역할의 실행 기록은 GPT-6.2 Sol High였다. 관리자 추론 수준과 실제 Fast Mode 제공 여부는 UNKNOWN이며 사용자 Fast Mode 설정을 변경하지 않았다.
