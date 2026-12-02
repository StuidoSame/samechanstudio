# 위험도에 따른 검증

| 변경 | 필요한 검증 |
| --- | --- |
| MD 지침서 | Markdown 문법, 상대 참조, 규칙 충돌, `git diff --check` |
| 단순 텍스트 | 표시 문구, 오탈자, 관련 번역 |
| UI | `npm run typecheck`, 관련 파일 lint, 변경 화면·반응형·접근성, 관련 기존 테스트 |
| 스타일 | 관련 화면·브라우저 표시·반응형 확인 |
| 기능 | 관련 기능·단위 테스트, 빌드, 영향 범위의 화면·동작 |
| 상태 관리 | 상태 복구와 관련 회귀 |
| 로컬라이제이션 | `npm run test:i18n`, 정적 UI 문구·동적 키 후보 검토, 영향 화면별 browser 검사 |
| SEO | 메타데이터, 링크, 검색 설정 |
| 개인정보·보안 | 관련 안전성·회귀·영향 분석과 [MODEL_ROUTING](MODEL_ROUTING.md) 검토 |
| 배포 | 프로덕션 빌드, 통합 QA, 배포 전 검증 |

홈페이지 UI는 [CROSS_PLATFORM_ADAPTIVE_FIRST = REQUIRED](CROSS_PLATFORM.md)에 따라 변경 시점부터 적응형으로 설계한다. 변경 영향에 맞춰 CROSS_PLATFORM의 19개 viewport 표본 중 대표 화면과 breakpoint 전후를 선택하고, 실제 OS/브라우저 확인과 엔진 에뮬레이션을 구분한다. 공통 레이아웃·전역 CSS·공통 컴포넌트·라우팅·주요 의존성·보안·인증 변경과 프로덕션 출시 직전에는 중요 플랫폼을 포함한 통합 검증을 수행한다. 모든 조합을 매번 반복하지 않되 필요한 안전 검증을 생략하지 않는다.

### Adaptive UI 검증

변경 영향에 따라 자동 검사와 실제 브라우저 검사를 조합한다. 브라우저 automation 또는 현재 사용 가능한 도구가 있으면 재사용한다. Node geometry/SSR 검사는 브라우저 동작을 대신하지 않는다.

- 선택한 크기 및 breakpoint 양쪽에서 `window.innerWidth/innerHeight`, `documentElement.clientWidth`, 실제 container bounds를 기록한다. 본문 가로 overflow, 가려진/화면 밖 control, 이미지 aspect ratio와 레이아웃 shift를 확인한다.
- 좁은 폭에서 본문과 패널의 한 열 전환, 내부 스크롤, 메뉴 및 여섯 Dock 항목 전체 접근·실행을 확인한다. body overflow를 숨겨 콘텐츠를 잘라내지 않는지 확인한다.
- 확대 100%, 125%, 150%, 175%, 200%, 400%에서 콘텐츠와 텍스트가 겹치거나 잘리지 않는지 본다. 실제 브라우저 zoom, OS 글꼴 확대, CSS viewport proxy의 결과를 각각 구분해 기록한다.
- 방향 회전과 fold/viewport 크기 변경 후 창·패널 bounds, focus, active state가 접근 가능한 위치로 회복되는지 확인한다. 실제 회전 기기와 같은 CSS viewport를 에뮬레이션한 검사를 구분한다.
- 터치로 열기·닫기·drag·resize가 필요한 경우 실제 touch/pointer 입력을 확인한다. 동시에 키보드 Tab 및 조작 키, Escape, focus restoration과 mouse를 점검한다. hover 없는 입력에서도 기능이 남아 있어야 한다. Pointer cancel, 캡처 해제, unmount cleanup 후 stuck state가 없어야 한다.
- 실제 가상 키보드와 주소창 변화를 확인할 수 있으면 `VisualViewport`, safe area, 동적 viewport 처리 및 페이지 내부 스크롤을 점검한다. pinch zoom이나 키보드 동작을 흉내 낸 엔진 검사만으로 실제 OS 동작을 완료 처리하지 않는다.
- reduced motion, 취소/오류 복구, 직접 route 접근, 콘솔 오류, 기존 운영·정책 페이지 및 이미지 비율을 변경 영향에 맞게 회귀 확인한다.
- 실제 macOS Safari/Chrome과 실제 iOS/iPadOS/Android 기기에서 최소 한 번씩 대표 화면을 수동 확인한다. 접근할 수 없는 플랫폼은 `UNKNOWN`/`PARTIAL`로 남기고 필수 플랫폼 검증이 비어 있으면 Adaptive Ready를 선언하지 않는다.

수동 검증 절차:

1. macOS에서 공통 Node/npm 버전으로 저장소 개발 서버를 실행한다. Safari와 Chrome에서 대표 desktop·tablet·mobile viewport, 지원/정책 route 직접 접근, 메뉴/Dock 또는 해당 화면 실행, keyboard·focus, 콘솔과 overflow를 확인한다.
2. 실제 iPhone/iPad Safari와 Android 휴대폰/태블릿 브라우저에서 동일한 빌드/서버에 접속한다. 터치로 핵심 기능을 열고 닫고, 스크롤·가상 키보드·확대·portrait/landscape를 확인한다. 지원하는 foldable은 cover↔inner 전환과 상태 복구를 확인한다.
3. 지원되지 않는 OS·브라우저·폼팩터는 에뮬레이션 결과로 대체 완료 처리하지 않는다. 미실행 사유와 대기 플랫폼을 남긴다.

각 실행 기록에는 OS·브라우저·버전, 실제 기기 또는 automation/에뮬레이션 종류, 실제 CSS viewport와 DPR, 입력 방식, 확인한 항목과 상태를 남긴다. `PASS`는 수행한 범위만 의미한다. 필수 환경이 남아 있으면 `WEBSITE_CROSS_PLATFORM_ADAPTIVE_PARTIAL`, 선행 조건 때문에 수행할 수 없으면 `WEBSITE_CROSS_PLATFORM_ADAPTIVE_BLOCKED`로 보고한다.

| 상태 | 기록 기준 |
| --- | --- |
| `PASS` | 실행한 검사가 기준을 충족 |
| `FAIL` | 실행한 검사에서 요구사항 위반이나 실패 확인 |
| `PARTIAL` | 확인한 범위와 남은 범위가 함께 있음 |
| `SKIP` | 영향 범위 밖이거나 근거를 기록하고 생략 |
| `BLOCKED` | 필요한 선행 조건이 없어 진행 불가 |
| `UNKNOWN` | 확인 가능한 증거가 없음 |

## 실제 명령

```text
npm run typecheck
npm run lint
npm run test:unit
npm run build
node --test tests/rendered-html.test.mjs
node scripts/verify-graft.mjs
npm run test:audio
npm run test:audio:browser -- --url http://127.0.0.1:3002 --engine msedge
npm run test:audio:browser -- --url http://127.0.0.1:3002 --engine webkit
```

`test:audio`는 웹사이트 BGM의 provider·제어·상태·자산 참조가 제거되었는지와 WatchGroup kick/snare/hi-hat 오디오가 유지되는지 확인한다. `test:audio:browser`는 이미 실행 중인 로컬 서버에 연결해 지정된 설치 브라우저에서 BGM 객체·재생 시도·요청과 UI가 없는지 검사한다. 오디오 API는 계측하면서 원래 동작을 그대로 호출한다. 현재 데스크톱에서 노출되지 않는 Watch 데모의 실제 효과음 재생은 이 브라우저 검사의 대상이 아니며, 효과음 보존은 정적 검사와 자산 해시로 구분한다. Edge와 WebKit을 각각 실행하며 서버 및 브라우저 설치가 선행 조건이다. WebKit 자동화는 macOS Safari를 대신하지 않으며, 실제 macOS·모바일 OS·기기 확인은 별도로 수행해 기록한다. 실행하지 않은 환경은 `UNKNOWN` 또는 `PARTIAL`로 남기고 인증된 플랫폼으로 표기하지 않는다.

headless에서 두 탭이 계속 visible로 보고되면 백그라운드 복귀는 UNKNOWN, 전체는 PARTIAL(종료 코드1)로 남긴다. 실제 창을 표시할 수 있는 환경에서는 같은 명령에 `--headed`를 추가해 탭 전환을 검증한다. BGM 실패와 관측 불가를 report의 failures/errors 및 backgroundVisibility로 구분한다.

### 로컬라이제이션 검증

`npm run test:i18n`은 현재 카탈로그의 다섯 로케일 구조·placeholder·누락/불일치·중복 key와 정적 hardcoded 문구 후보를 검사한다. 기준 비교는 `node scripts/verify-localization.mjs --ref <로컬기준SHA>`를 명시할 때 추가한다. `live-candidate`, `reviewed-brand`, `internal`, `legacy` 분류는 검토를 돕는 후보일 뿐 실제 노출 여부의 증거가 아니다. 동적 로케일 조회와 화면의 런타임 접근성은 코드 경로 및 실제 렌더링으로 별도 확인한다.

로컬 서버를 실행한 뒤 다음 smoke 검사를 사용할 수 있다. 두 엔진은 각각 별도로 실행한다.

```powershell
npm run test:i18n:browser -- --engine msedge --smoke
npm run test:i18n:browser -- --engine webkit --smoke
```

Edge 명령에서 `--smoke`를 빼면 전체 viewport·60개 설정 조합·직접 URL 집합을 검사한다. WebKit은 대표 범위만 실행한다. 결과 report와 screenshot에서 다섯 로케일, direct route, 키보드·접근성, 폰트, 저장된 locale과 레이아웃을 검토한다. 정적 후보 검사는 live/dead 구분을 확정하지 않으며, WebKit 자동화는 Safari나 실제 iOS/iPadOS 기기 검증을 대체하지 않는다. 법률 문구의 의미·날짜와 승인 상태는 코드 검증만으로 승인 처리하지 않고, 법률 담당자의 확인이 없으면 `UNKNOWN`으로 기록한다. 실제 기기·OS 미검증 범위는 `PARTIAL` 또는 `UNKNOWN`으로 남긴다. 상세 locale, cookie/localStorage 및 provider 콘텐츠 정책은 [로컬라이제이션 지침](../../app/i18n/README.md)을 따른다.

`test:unit`은 package script에 등록된 app-data, carousel timing, cosmic intro/navigation, support inquiries, space flight, intro geometry/policy/motion/runtime, desktop state/viewport/runtime/contact 테스트 파일을 실행한다. 테스트는 `.ts` 직접 import를 사용한다. npm 명령은 manifest 최소 Node 22.13과의 호환성을 위해 `--experimental-strip-types`를 명시한다. package manifest의 Node 최소 요구는 `>=22.13.0`이며 공통 검증 핀은 Node 24.14.1/npm 11.11.0이다. 현재 지침에서 실제 실행된 런타임은 Node 24.14.1뿐이다. Node 22.13 및 macOS에서 실행했다고 주장하지 않는다. 공간 비행 검사는 카메라 연속성·투영·near clipping·개별 통과·별 재배치·resize 시 세계 좌표 보존·rAF 정리를 포함한다. 페이지 전환 검사는 즉시 이동 요청·최신 탐색 우선·지연/오류/취소·타이머 정리·인트로 연결·history 좌표 보존을 포함한다. `npm test`는 **빌드를 다시 수행한 후 rendered-html만** 실행한다. 이미 최신 빌드가 있으면 `node --test tests/rendered-html.test.mjs`로 불필요한 재빌드를 피한다. HTML 검사는 브라우저 hydration·WebGL·모바일 장치를 대신하지 않는다. 인트로의 개발 전용 재생과 시각 검증은 [COSMIC_INTRO](COSMIC_INTRO.md)를 따른다.

현재 린트는 ESLint flat config이며 build 소스는 기존 ignore 정책으로 제외되어 있다. 새 스크립트는 Node `--check`도 적용한다. 새 테스트는 동작의 의미 있는 실패를 잡을 때만 추가하고 사소한 문구 변경에 구현을 복제하는 테스트를 만들지 않는다.

## 서버 검증

기존 서버·포트 확인 → `npm run dev`의 준비 로그 → 프로세스와 listener → 실제 URL HTTP → 주요 route·자산 → 브라우저 콘솔과 상호작용 순서로 확인한다. 메인과 `/support/`, `/terms/`, `/privacy/`, `/delete-account/` 및 대표 icon/font를 검사한다. mailto·계정 삭제 요청의 실제 발송은 하지 않는다.

Windows/macOS 실행 여부를 각각 기록하고, 경고는 종료 코드 및 검사 결과와 함께 남긴다. 이전 실행 증거는 [BOOTSTRAP_REPORT](BOOTSTRAP_REPORT.md)에 있다. 변경이 요구하는 플랫폼 및 뷰포트 검증이 완료되지 않았으면 전체 변경을 `PASS` 또는 Adaptive Ready로 표기하지 말고 남은 환경과 영향 범위를 함께 적는다.
