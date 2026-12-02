# Genie 최소화 운영 검증

2026-12-02 KST · `WEBSITE_GENIE_MINIMIZE_PRODUCTION_PARTIAL`

## 배포 대상 및 확인 범위

시작 시 로컬 `main`과 `origin/main`은 모두 `cda7f70cc836459a3d80ef9ca8af356162a45e42`였다. 깨끗한 작업 트리에서 fetch와 fast-forward-only pull을 완료했다. Genie 구현 `47bca88`과 브라우저 검사 `dcb2613`이 이 이력에 포함된다.

이번 작업의 첫 운영 조회에서 이미 새 Genie JavaScript가 제공됐다. 따라서 이번 작업에서 운영 미적용은 재현되지 않았다. GitHub의 결합 커밋 상태는 비어 있었고 저장소에 배포 workflow가 없어, 기존 배포 경로와 배포에 사용된 정확한 SHA를 확정할 수 없었다.

`wrangler.jsonc`와 생성된 배포 설정에서 Worker `same-studio-interactive-portfolio`, Worker 엔트리, ASSETS와 IMAGES 바인딩을 대조했다. `npm run deploy:dry-run`에 포함된 새 프로덕션 빌드와 dry-run이 성공했다. 점검한 Windows 환경은 Node 24.14.1 / npm 11.11.0이며 typecheck, 관련 린트, 단위 291/291, 빌드 HTML 27/27이 통과했다. Graft 구조 freshness는 OK다. RTK 1.3.0으로 시작 작업 트리를 확인했다.

Wrangler의 읽기 전용 배포 조회에서 OAuth 갱신 오류 HTTP 400이 반환됐다. 이 세션에서 운영 배포는 0건이다. 현재 활성 Worker 버전, Deployment ID, 배포 시각, 도메인 연결의 Cloudflare 설정과 복구 버전은 UNKNOWN이다. 로컬에서 `npx --no-install wrangler login`으로 해당 계정을 재인증한 뒤 확인할 수 있다. [Cloudflare 버전·배포 문서](https://developers.cloudflare.com/workers/versions-and-deployments/)

## 공개 에셋과 캐시

- 새 세션의 루트 HTML은 HTTP 200과 `Cache-Control: no-store, must-revalidate`를 반환했다. 이번 응답의 HTML ETag 및 CF-Cache-Status는 없었다. 참조 JS/CSS 22개와 Support·Privacy·Terms·Delete Account 4개 URL은 각각 200이었다.
- 루트가 참조한 `DesktopExperience-BxoPYAwp.js`에서 560ms Genie, 방향 압축 polygon, Dock 좌표 보정과 기존 열기 550ms, 닫기 180ms, 최대화 360ms 지문을 확인했다. JS SHA-256은 `37f907fb5046d69872c47ba57fd2cdb8153106ca8ab020dc36f7ca3e01ff7013`이었다.
- 운영 JS의 `Cache-Control`은 `public, max-age=31536000, immutable`, ETag는 `W/"a248c6402ab323f67181d3109a34ac34"`였다. 첫 읽기의 Cloudflare MISS와 반복 HIT에서 같은 SHA-256을 확인했다. 데스크톱 CSS `DesktopExperience-CwT6yna_.css`는 같은 이름의 로컬 파일과 바이트가 일치했다.
- 로컬 Windows 빌드 JS 파일명은 `DesktopExperience-BzAwzIx7.js`이며, 운영과 기능 지문은 일치하고 전체 해시는 다르다. 공개 응답으로 Worker 버전이나 배포 SHA를 추정하지 않는다. 에셋 혼용 증거는 없었으며 캐시 갱신은 0건이다.
- 상세 HTTP 결과는 `outputs/genie-production/live-assets.json`에 기록했다.

## 운영 브라우저

기존 브라우저 runner의 URL 가드만 ignored 사본에서 `https://samestudio.kr`로 한정했다. 기존 테스트 흐름을 사용해 공개 화면을 실제 조작하고 화면을 녹화했다.

Windows Edge 158.0.4370.45에서 167/167 검사, 12개 뷰포트와 100개 모션을 확인했다. 런타임 오류와 요청 실패는 0건이다. Mapary, PULTO, ZESTOC, Apps, About, Contact가 각 Dock 아이콘으로 들어갔고, Support, Privacy, Terms는 각각 해당 메뉴로 들어갔다. 9개 창 모두 애니메이션 종료까지 창을 유지하고 복원했다. 기본 9창의 실제 종료는 567.2–577.3ms, 정적 목적지 좌표 오차는 각 축 0px였다. 기존 열기·닫기·최대화, 앱 선택·문의 초안·문서 스크롤, Dock 확대, 4개 글씨 크기, 3개 화면 모드, 5개 언어, compact 전환과 Reduced Motion도 검사했다. 실제 이메일 전송이나 삭제 요청은 하지 않았다.

Edge 증거는 `outputs/genie-production/live-edge/report.json`과 `outputs/genie-production/live-edge/videos/page@8df80b71e55b5d7f0c22de5b6da1f0cb.webm`에 있다. 실제 macOS Safari/Chrome과 물리 휴대폰·태블릿은 이번 Windows 검증 환경에서 미검증이다.

별도 Edge 새 홈 세션에서 인트로 레이어 시작·종료와 첫 Dock 클릭을 확인했다. 배경음악 객체, 재생 호출과 음원 요청은 각각 0건이었다. 결과는 `outputs/genie-production/live-intro.json`에 있다.

Windows Playwright WebKit 27.2의 첫 실행에서는 12개 뷰포트, 100개 모션과 167개 개별 검사가 통과했다. 종료 시 네트워크 검사에서 번체 중국어 글꼴 요청 `Load request cancelled` 1건이 보고돼 첫 실행의 전체 상태는 FAIL이다. 해당 글꼴을 별도 요청했을 때 HTTP 200, `font/woff2`, 3,426,920 bytes였다. 첫 실행은 `outputs/genie-production/live-webkit/report.json`에 보존했다.

새 WebKit 세션에서도 9개 창, 12개 뷰포트, 100개 모션과 167개 개별 검사가 통과했다. 번체 중국어 글꼴 취소는 재현되지 않았고, Cloudflare RUM 전송 `POST /cdn-cgi/rum`의 취소 1건이 최종 네트워크 검사를 실패시켰다. 전체 WebKit 상태는 PARTIAL로 기록한다. 재실행 결과는 `outputs/genie-production/live-webkit-retry/report.json`이다.

## 실행 기록

관리자 실행 모델은 `gpt-6.2-sol`이다. 역할에 고정된 `gpt-6.2-sol/xhigh`로 배포 사전 검토를 한 번 위임했다. Fast Mode 설정은 보존했고 실제 제공 tier는 UNKNOWN이다. 작업 중 운영 소스 수정과 원격 Push는 0건이다. 로컬 인수인계 기록 시점 HEAD는 `cda7f70`이다.
