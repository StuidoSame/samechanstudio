# Windows / macOS 개발

## 공통 런타임과 명령

`package.json` 요구 사항은 Node **>=22.13.0**이며, 저장소 개발·검증 공통 핀은 **Node 24.14.1 / npm 11.11.0**이다. Node 버전은 `.nvmrc`와 `.node-version`에 함께 고정되어 있다. 두 파일이 자동으로 Node를 설치하지는 않으므로 Windows와 macOS의 버전 관리자에서 같은 핀을 선택한다. 버전을 갱신할 때 두 파일과 검증 결과를 함께 변경한다.

Windows는 Git, Node/npm, PowerShell/Windows Terminal을 사용한다. macOS는 Git, Node/npm, Terminal/zsh를 사용한다. Codex는 같은 [AGENTS.md](../../AGENTS.md)를 진입점으로 사용한다.

두 OS에서 저장소 루트 기준으로 동일하게 실행한다.

```text
npm install
npm run dev
npm run typecheck
npm run lint
npm run test:unit
```

서버 로그의 실제 Local URL을 사용한다. Vinext 기본값이나 README의 예시 포트를 실행 결과로 간주하지 않는다. 프로젝트에 다른 패키지 매니저 lockfile을 추가하지 않는다.

## 경로와 셸

`scripts/with-wrangler.mjs`는 패키지의 실제 bin을 읽어 Node로 실행하며 `WRANGLER_LOG_PATH`를 자식 환경에 전달한다. Windows 기본 npm 셸에서 실패하는 `VAR=value command` 문법을 사용하지 않는다. `&&`는 두 npm 기본 셸에서 지원된다. 서버 실행·빌드와 배포의 의미는 기존과 같다.

새 스크립트는 Node `path`, `URL`, `fs` API와 저장소 상대경로를 사용한다. 경로에 공백이 있어도 shell 문자열 조합을 피하고 spawn의 인자 배열을 사용한다. import 대소문자는 파일과 정확히 일치시킨다. 사용자별 경로는 ignored `.graft/local.json`처럼 로컬 설정에만 둔다.

Graft 네이티브 parser는 OS별 설치가 필요하다. Windows에서 만든 `node_modules`와 Graft 설치를 macOS로 복사하지 않는다. [GRAFT](GRAFT.md)의 동일 버전을 각 OS에서 설치한다.

## CROSS_PLATFORM_ADAPTIVE_FIRST = REQUIRED

하나의 코드베이스에서 Windows·macOS와 iOS·iPadOS·Android 브라우저에 같은 브랜드, 콘텐츠와 핵심 기능을 제공한다. UI는 구현 시작부터 데스크톱·태블릿·휴대폰에 맞게 적응한다. 데스크톱은 멀티윈도, 태블릿 세로는 활성 작업 중심, 휴대폰은 단일 활성 화면을 제공할 수 있다. 좁은 컨테이너에서는 본문을 한 열로 전환하고 필요한 콘텐츠 내부 스크롤을 허용한다. 화면 전체의 overflow를 숨겨 콘텐츠나 컨트롤을 가리거나 잘라내지 않는다. 여덟 Dock 항목과 메뉴 항목을 좁은 화면에서도 모두 찾아 실행할 수 있어야 한다.

레이아웃은 User-Agent 분기가 아니라 실제 CSS viewport 너비·높이, 구성요소 container 크기와 입력 기능으로 정한다. CSS viewport, device pixel ratio, 브라우저 확대, 글꼴 배율은 다른 값으로 취급한다. 100%, 125%, 150%, 175%, 200%, 400% 확대 또는 해당 CSS viewport를 대리한 경우 이를 명확히 구분해 검증한다. 브라우저의 실제 zoom으로 CSS viewport가 변한 결과를 고정 기기 해상도와 혼동하지 않는다.

적응형 UI의 기본 요건:

- 텍스트 확대와 줄바꿈을 보존하고, 창·패널에는 최소 콘텐츠 크기와 필요한 내부 스크롤을 적용한다. Dock·메뉴·창 컨트롤을 겹치거나 화면 밖에 고정하지 않는다.
- 상단·좌우·하단 safe area inset을 반영한다. `dvh` 및 `VisualViewport`를 feature detect하고 `vh`, layout viewport, 안전한 재배치 fallback을 제공한다. 모바일 가상 키보드의 viewport 변화와 pinch zoom을 구분한다.
- `PointerEvent` 지원과 실제 입력 기능을 확인해 touch·pen·mouse를 다루고 `pointercancel`, capture 해제와 unmount cleanup을 처리한다. 미지원 환경에도 핵심 조작 fallback을 둔다. 키보드 대체 조작, Escape, 포커스 복귀를 제공한다. hover 전용 기능은 만들지 않으며 필요하면 `(hover: hover)` / `(pointer: fine)` 기능 미디어 쿼리를 사용한다.
- Container Queries, `dvh`, backdrop/filter, `inert`, `ResizeObserver`, `VisualViewport`는 지원 여부를 확인하고 미지원 환경에서 콘텐츠와 핵심 동작을 보존할 fallback을 둔다.
- 창의 사용자 지정 bounds가 있는 경우 회전, fold 상태 변경, 가상 키보드 표시·숨김 후 접근 가능한 범위로 복구한다. reduced motion, 오류·취소·중단에서도 상태와 입력이 유한하게 복구되어야 한다.
- 기존 디자인, 앱 카탈로그·스토어 링크, 지원·정책 페이지, SEO와 사용자 데이터를 유지한다. 반응형 수정을 이유로 이 내용을 삭제하거나 숨기지 않는다.

## 뷰포트 표본

아래 19개 CSS viewport는 화면 크기별 레이아웃을 살피는 표본이며 기기의 물리 해상도 보장이 아니다. 지원 대상·변경 위험에 맞춰 대표 크기, breakpoint 직전/직후, 회전·fold·zoom 사례를 고른다. 모든 크기×브라우저×OS 조합을 매 변경마다 반복하지 않는다.

| 그룹 | CSS viewport |
| --- | ---: |
| Compact Mobile | 320 × 568 |
| Small Mobile | 360 × 800 |
| iPhone Size | 375 × 812 |
| Standard Mobile | 390 × 844 |
| Large Mobile | 430 × 932 |
| Mobile Landscape | 844 × 390 |
| Foldable Cover | 360 × 840 |
| Foldable Inner | 720 × 900 |
| Compact Tablet | 600 × 960 |
| Tablet Portrait | 768 × 1024 |
| Large Tablet | 1024 × 1366 |
| Tablet Landscape | 1024 × 768 |
| Small Laptop | 1280 × 720 |
| Laptop | 1366 × 768 |
| MacBook Size | 1440 × 900 |
| Desktop | 1920 × 1080 |
| QHD | 2560 × 1440 |
| Ultrawide | 3440 × 1440 |
| 4K | 3840 × 2160 |

지원할 때 DPR과 OS display scaling도 영향에 맞게 추가 확인한다. 테스트 결과는 실제 OS/브라우저, 브라우저 엔진 에뮬레이션, Node geometry/SSR 검사 중 무엇인지 구별한다. 하나를 다른 검증으로 간주하지 않는다.

## 검증 상태

[초기 환경 구축](BOOTSTRAP_REPORT.md)에서는 Windows 명령을 실제 실행했고 macOS는 npm 명령·Node 경로·셸 문법·Seatbelt polling 구성을 정적으로 확인했다. macOS 설치, dev, HTTP·브라우저, 타입·lint·관련 테스트는 macOS 환경에서 처음 사용할 때 확인한다. 현재 작업은 [검증 지침](TESTING.md)에 따라 OS별 실제 결과를 기록한다.

검증하지 않은 OS·브라우저·실기기는 `UNKNOWN` 또는 영향 범위에 따른 `PARTIAL`로 기록한다. 필수 플랫폼의 검증이 불가능하면 완료 상태를 `WEBSITE_CROSS_PLATFORM_ADAPTIVE_READY`로 올리지 않는다. 부분 확인은 `WEBSITE_CROSS_PLATFORM_ADAPTIVE_PARTIAL`, 선행 조건이 없어 진행할 수 없을 때는 `WEBSITE_CROSS_PLATFORM_ADAPTIVE_BLOCKED`로 기록한다. 어느 상태도 배포 승인을 뜻하지 않는다.
