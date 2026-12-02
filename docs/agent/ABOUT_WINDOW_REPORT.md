# SAME STUDIO About 창

2026-12-02 KST · `WEBSITE_ABOUT_PARTIAL`

기존 Dock의 About과 기존 Window System을 사용한다. About은 Apps와 Contact 사이에 한 개만 나타난다. 기본 데스크톱 레이아웃 참조 크기는 580×550이며 실제 bounds는 기존 viewport 규칙에 따른다. 좁은 창은 사업자 항목명과 값을 세로로 배치한다. 밝은 화면과 어두운 화면에 기존 테마 토큰을 사용하고 네 글씨 크기와 다섯 언어 설정을 반영한다.

## 공개 정보

공개 사이트와 기존 About·Footer에 표시된 상호, 대표자, 사업자등록번호, 공식 이메일, 웹사이트와 GitHub를 [공통 설정](../../app/lib/studioInformation.ts)에 정리했다. About, Footer, Contact가 같은 값을 사용한다. 다음은 공개 사이트에서 확인한 값이다. [공식 사이트](https://samestudio.kr/)

- 상호 세임스튜디오 (SAME STUDIO)
- 대표자 김동찬 KIM DONGCHAN
- 사업자등록번호 272-08-03608
- 공식 이메일 contact@samestudio.kr
- 공식 웹사이트 https://samestudio.kr/
- 공식 GitHub https://github.com/StuidoSame

사업자 유형, 개업일, 사업장 주소, 통신판매업 신고번호와 별도 개발자 소개는 공개할 값이 확인되면 공통 설정에서 추가할 수 있다. 해당 항목은 현재 숨겨진다. 기존 법적 문서 원문은 그대로다.

등록번호, 이메일, 웹사이트는 각각 복사할 수 있다. 성공과 실패는 화면에 표시되며 상태 메시지는 접근성 트리에 전달된다. About의 Contact 버튼은 기존 문의 창을 열거나 앞으로 가져오며 초안을 유지한다. JavaScript가 꺼지거나 데스크톱 코드 로딩에 실패하면 같은 공개 정보와 링크를 HTML로 읽을 수 있다. 문의 링크는 이 경우 이메일 작성으로 연결된다.

## 검증

- `/about`은 `/about/`으로 연결된다. 직접 접속에서는 인트로 없이 기존 데스크톱에 About을 표시한다. Dock을 통한 About 열기는 현재 URL을 유지한다. 기본 경로, 로케일별 제목·설명, canonical, 사이트맵과 HTML 대체 화면을 확인했다.
- Windows Edge 158.0.4370.45 9/9, Playwright WebKit 27.2 8/8을 통과했다. 창 열기, 560ms Genie 최소화, 창 크기·위치 복원, X 닫기, 최대화, Contact 초안, GitHub 링크, 다섯 로케일·네 글씨 크기·세 화면 모드를 확인했다. 각 엔진에서 320×568부터 3440×1440까지 7개 화면과 390×844 터치 에뮬레이션을 검사했다. 페이지 오류는 0건이다.
- Edge의 실제 Clipboard API로 세 값을 복사하고 읽어 대조했다. 두 엔진에서 권한 거부 시 실패 메시지를 확인했다. 테스트 도구가 복원 완료 전에 버튼 크기를 읽은 초기 실패는 전환 종료 후 측정하도록 수정했다.
- 별도 직접 경로 검사는 Edge와 WebKit 각각 3/3 통과했다. About→Support→뒤로·앞으로에서 같은 데스크톱을 유지하고, X로 홈에 복귀한다. JavaScript 미사용과 데스크톱 모듈 차단에서 공개 정보가 보였다.
- 타입 검사, 전체 린트, 단위 293/293, 현지화 10/10과 정적 카탈로그 검사, 프로덕션 빌드, 렌더링 HTML 28/28, Graft 6개 도구와 구조 freshness를 통과했다. Node 24.14.1, npm 11.11.0, Graft 0.18.0, RTK 1.3.0을 사용했다.
- 보고서와 스크린샷은 `outputs/about-window/`에 있다. 실제 macOS Safari/Chrome, iOS/iPadOS/Android 및 폴더블, 실제 zoom·OS 글꼴 확대는 미검증이다.

미리보기는 http://127.0.0.1:3013/about/ 에서 실행 중이다. 브라우저 검사 재실행은 `node --experimental-strip-types scripts/verify-about-browser.mjs --engine msedge` 또는 `--engine webkit`을 사용한다.

## 변경 이력과 실행 모델

시작 로컬 `d4a9643`, 원격 `cda7f70`, 작업 트리 clean이었다. fetch 후 앞섬 1·뒤처짐 0을 확인해 fast-forward-only pull을 수행했다. 기존 로컬 커밋과 사용자 설정을 유지했다. 운영 Push와 배포는 각각 0건이다.

공통 데이터 `048e544`, 창 UI·번역 `d1669c3`, 직접 라우트 `01e509f`, 브라우저 검사 `efda589`를 로컬 커밋으로 저장했다. 문서 기록 시점 HEAD는 `efda589`다. 별도 인수인계 커밋 이후 최종 HEAD는 Git으로 확인한다.

관리자 모델은 GPT-6.2 Sol이다. 역할별 실제 실행 기록에서 UI GPT-6.1 Terra Medium, 경로 GPT-6.2 Sol High, 번역 GPT-6.0 Luna High를 확인했다. 관리자 추론 수준과 실제 Fast Mode 제공 tier는 확인되지 않았다. Fast Mode 설정은 변경하지 않았다.
