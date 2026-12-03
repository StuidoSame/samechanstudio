# SAME STUDIO 최종 안정화 Phase 0 기준선

2026-12-03 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_0_PASS`. 기준선 조사와 측정 증거를 기록한다. 제품 소스·설정 변경, 파일 삭제, Push, 배포는 각각 0건이다. Phase 1은 별도 승인 전 대기한다.

## 측정한 소스와 환경

- 시작 및 빌드 HEAD `bd5428c216a138683d8929faa8265ae4a9fcba0f`, `main`, 작업 폴더 `samechanstudio`. Fetch 전후 로컬 18개 앞섬·0개 뒤처짐, 원격 추적 HEAD `04146b6c8a5e51756bb9138091cfef47397ab0c8`. 기존 Rhythm Pop 관련 추적 수정 5개 및 미추적 6개가 있어 pull 없이 보존했다. [StuidoSame/samechanstudio](https://github.com/StuidoSame/samechanstudio).
- 빌드 소스는 위 HEAD에 기존 미커밋 작업을 포함한 작업 트리다. `inventory.json`의 소스 코드·파이프라인 설정 SHA-256 지문은 `2dbe0403b21cbdff2f127304840f5f4d7c1c7810ce22708d49d15fc6b029a626`이다. 순수 HEAD 빌드나 운영 배포 revision과 등치하지 않는다. 초기 절대 경로는 로컬 Git 및 실행 증거에서 확인한다.
- Windows NT 10.0.26300, Intel Core i5-10400F, 논리 CPU 12개, RAM 34,221,142,016 B, Node 24.14.1, npm 11.11.0. Windows Edge 158.0.4370.45 격리 프로필에서 1440×900 화면·CSS viewport, DPR 1, 한국어, 다크, 정상 모션을 명시했다. 네트워크·CPU 제한 없이 같은 컴퓨터에서 수행했다. OS 기본값과 강제 정상/감소 모션 결과는 별도로 기록한다.
- 기존 로컬 프로덕션 미리보기 `http://127.0.0.1:3002/`를 사용했다. 초기 응답의 JS·CSS·폰트·이미지 43개가 새 빌드 `dist/client`와 SHA-256이 일치했다. 공개 사이트는 별도의 탐색 전용 실행으로 측정했다. 로컬과 운영의 압축·CDN·배포 상태가 달라 성능 개선율로 비교하지 않는다. 공개 [홈](https://samestudio.kr/), [지원](https://samestudio.kr/support/), [개인정보](https://samestudio.kr/privacy/), [약관](https://samestudio.kr/terms/), [계정 삭제 안내](https://samestudio.kr/delete-account/)의 직접 GET 5개가 HTTP 200을 반환했다. 제출·삭제·인증 동작은 호출하지 않았다.

## 파일·용량과 빌드

초기 스캔 시점의 일반 파일 52,284개, 9,210,836,897 B. Git 인덱스 925개 중 4개는 원본·생성 매니페스트로 따로 분리했다. 초기 목록에는 이미 생성된 빌드와 첫 감사 스크립트 파일이 있으며, 작업 전의 사용자 미추적은 6개다. `initial/files.jsonl`은 모든 경로와 크기, 분류, 확장자를 보존한다. 파일 크기는 논리 바이트 기준이며 디스크 압축·할당량과 다르다.

| 분류 | 파일 | 바이트 |
|---|---:|---:|
| 추적 프로젝트, 원본 분리 후 | 921 | 957,070,194 |
| 추적 원본·매니페스트 | 4 | 1,257,276 |
| 프로젝트 미추적, 감사 스크립트 1개 포함 | 7 | 88,040 |
| 설치 의존성 `node_modules` | 32,346 | 771,275,387 |
| 초기 `dist` | 695 | 957,860,784 |
| 로컬 캐시·증거·도구 등 ignored | 16,499 | 4,048,438,271 |
| Git 내부 | 1,812 | 2,474,846,945 |

비어 있는 디렉터리 138개는 빌드 6, 캐시·로컬 129, 의존성 1, Git 2다. 초기 스캔에서 접근 실패 및 건너뛴 심볼릭 링크 0. 확장자별 수와 크기, 빈 디렉터리 목록, 대형 파일 순위는 `initial/inventory.json`에 있다. 바이너리는 크기와 동일 크기인 미디어 해시만 비교했다.

| Git 관리 미디어 | 파일 | 바이트 |
|---|---:|---:|
| 이미지와 SVG | 450 | 918,900,076 |
| 폰트 | 93 | 33,908,772 |
| 음원 | 21 | 845,431 |
| 영상 | 0 | 0 |

기준 시점 소스 확장자 파일 260개, 59,547 물리 줄이다. 공백 및 주석을 포함하고 마지막 줄바꿈은 한 줄로 추가하지 않는다. 개발·테스트와 공개 아카이브도 포함한다. Git 관리 코드 확장자만 보면 255개다. 앱·worker·db·build·루트 코드 범위는 185개/39,479줄이다.

| 언어·확장자 | 파일 | 물리 줄 |
|---|---:|---:|
| TS | 88 | 11,524 |
| TSX | 63 | 13,190 |
| JS | 1 | 138 |
| MJS | 73 | 16,391 |
| CSS | 34 | 18,084 |
| Python | 1 | 220 |

`npm run build`를 한 번 실행하여 13,172ms에 성공했다. prebuild 스크린샷 매니페스트를 포함한 경과 시간이다. Vinext `middleware.ts` deprecation과 동적 경로 분류 메시지는 빌드 로그에 보존했다. 전체 파일·용량 계측은 재빌드 후 `final/inventory.json`을 기준으로 삼는다. 정적 배포본 크기는 서버 파일을 포함하며 실제 최초 전송량은 아래 브라우저 표에 따로 기록했다.

| 최종 빌드 항목, 압축 전 | 파일 | 바이트 |
|---|---:|---:|
| 전체 `dist` | 695 | 957,860,784 |
| JS | 77 | 3,655,273 |
| CSS | 29 | 1,407,392 |
| 이미지 | 449 | 917,987,185 |
| 폰트 | 93 | 33,908,772 |
| 음원 | 21 | 845,431 |
| 영상 | 0 | 0 |

클라이언트 JS 1,113,177 B, 클라이언트 CSS 751,031 B. 가장 큰 서버 JS는 `dist/server/index.js` 703,666 B, 브라우저 JS는 `desktopRouting-DPDCoM7d.js` 208,135 B, 전체 최대 에셋은 `screenshot/skkoo/ko/ipad/5.png` 6,447,849 B다. 빌드 미디어에서 내용이 동일한 파일은 버전·기본 경로에 각각 제공되는 ICO 한 그룹이다. 한 사본의 크기는 5,903 B다.

## 로컬과 운영의 초기 성능

Edge에서 각각 새로운 컨텍스트 콜드 3회 및 같은 컨텍스트 재로드 웜 3회의 중앙값이다. 공개 응답과 로컬 응답은 모두 HTTP 200. 요청은 탐색부터 Dock hit-test 성공 후 400ms까지 집계했다. CDP `encodedDataLength`는 캐시 응답·조건부 요청을 반영한 네트워크 전송 관측치다. 디스크 파일 크기, TLS 바이트, 브라우저 프로세스 메모리와 다르다. `TBT`는 FCP부터 Dock 조작 가능 시점 사이 long task의 50ms 초과분으로 계산한 실험실 지표다.

| 측정 | 로컬 콜드 | 로컬 웜 | 운영 콜드 | 운영 웜 |
|---|---:|---:|---:|---:|
| TTFB ms | 20.0 | 17.6 | 380.6 | 251.7 |
| First Paint ms | 168 | 56 | 700 | 348 |
| FCP ms | 348 | 140 | 936 | 372 |
| 관측 마지막 LCP ms | 348 | 140 | 936 | 372 |
| CLS | 0.13879 | 0.13875 | 0.13870 | 0.13787 |
| TBT ms | 0 | 0 | 0 | 0 |
| 인트로 DOM 감지 ms | 319.6 | 102.3 | 823.9 | 332.2 |
| 인트로 완료 이벤트 ms | 7,225.6 | 7,006.1 | 7,801.3 | 7,238.9 |
| Dock 조작 가능 ms | 7,277.8 | 7,042.1 | 7,845.9 | 7,282.9 |
| 요청 | 44 | 44 | 43 | 43 |
| JS B | 769,557 | 0 | 256,137 | 0 |
| CSS B | 496,092 | 0 | 99,855 | 0 |
| 이미지 B | 3,221,589 | 0 | 3,220,624 | 0 |
| 폰트 B | 519,429 | 960 | 519,906 | 1,384 |
| 오디오 B | 0 | 0 | 0 | 0 |
| 전체 전송 B | 5,085,369 | 73,465 | 4,118,715 | 17,306 |

LCP 값은 이 관측 구간에서 브라우저가 보고한 값이다. 데스크톱 준비 시간을 LCP로 바꾸어 보고하지 않는다. 인트로 자체의 완료 이벤트는 6,900.4–6,900.5ms 중앙값으로, 시작하기 전 로딩과 종료 후 Dock 도달 시간을 분리했다. Lighthouse가 설치되어 있지 않아 Lighthouse 점수는 `UNKNOWN`. 실제 사용자 필드 INP도 `UNKNOWN`. 로컬 샘플의 신뢰 이벤트→다음 rAF는 About 클릭 15.1ms, 창 제목 표시줄 방향키 3.4ms였으며 입력→물리 픽셀 지연을 직접 측정한 값이 아니다.

추가 진단의 콜드/웜 각 1회에서 LCP 요소는 `.cinematic-artwork`였다. CLS 0.13788/0.13958의 원본 85/87개가 모두 `.cinematic-display-wallpaper`를 가리켰다. 콜드는 탐색 4.873–5.573초의 확대 단계였다. 진단 표본은 3회 중앙값에 합산하지 않았다. `layout-attribution/report.json`에 이전·이후 rect와 단계 표본이 있다.

콜드 초기 게임 코드, 드럼 샘플, Rhythm 음원은 요청하지 않았다. Drum Dock 아이콘 SVG는 시각 에셋이다. 초기 폰트는 Nunito Latin과 NanumSquareRound 400/700만 관측했다. 비선택 언어 폰트 요청 0건, 초기 오디오 요청 0건. 로컬·운영 측정 표본에서 HTTP 4xx/5xx 및 페이지 오류 0건. 각 탐색의 이미지 요청 12개 중 동일 경로 반복은 0건이었다. Mapary·ZESTOC Dock 원본 PNG 두 개가 공개 콜드 표본에서 각각 1,648,253 B와 1,159,694 B로 가장 큰 초기 이미지였다.

| 로컬 첫 실행, 같은 순차 세션 | 추가 요청 | 추가 전송 B |
|---|---:|---:|
| Drum 열기 | 12 | 432,990 |
| 첫 Drum 타격 | 10 | 414,092 |
| 지뢰찾기 열기 | 6 | 44,580 |
| 2048 열기 | 2 | 27,384 |
| Rhythm 열기 | 2 | 60,616 |
| Rhythm 미리 듣기 | 0 | 0 |

Drum 열기 때 9개 샘플, 첫 타격 때 대체 샘플 9개의 요청을 관측했다. 게임 순서에서 로드한 공통 `GameWindow`·오디오 코드는 재사용되어 각 행을 독립적인 콜드 비용으로 읽으면 안 된다. Rhythm은 합성 PCM으로 미리 듣기와 시작을 확인했다. 위 수치는 첫 실행 각 1회 표본이다.

## 수명주기·기능 스모크

동일 Edge 빌드 13/13. 인트로 타이핑·확대, 기본 데스크톱, 시계·달력, 실제 위젯 이동/리로드 복원, 8 Dock 항목·확대, 대표 창의 이동·리사이즈·최대화·Genie 복원, 6개 앱 창 독립 상태, Drum 타격, 지뢰찾기 4개 메뉴/안전한 첫 칸, 2048 2+2 병합/저장, Rhythm 곡 전환·미리 듣기·시작·D 키·최소화 후 정지, 언어 5/글씨 4/테마 3 옵션과 대표 변경, 직접 문서 4개 HTTP/제목을 확인했다. 스토어 설치, 외부 제출, 전체 곡·언어·장치 매트릭스는 Phase 0의 대표 스모크 범위 밖이다.

| Edge 수명주기 표본 | JS 사용 힙 B | CDP DOM nodes | CDP 리스너 | DOM 요소 | 활성 오디오 소스 |
|---|---:|---:|---:|---:|---:|
| 첫 데스크톱 | 7,734,232 | 2,090 | 965 | 735 | 0 |
| 리로드 복원 후 전부 닫힘 | 13,165,856 | 4,015 | 1,971 | 735 | 0 |
| Mapary | 10,094,612 | 2,290 | 1,250 | 735 | 0 |
| 앱 6개 | 8,087,488 | 1,255 | 670 | 735 | 0 |
| Drum 타격 | 7,919,848 | 1,708 | 478 | 1,110 | 1 |
| 지뢰찾기·2048 | 8,294,748 | 1,561 | 618 | 934 | 0 |
| Rhythm 미리 듣기 | 8,799,124 | 1,664 | 642 | 992 | 1 |
| 게임 3개 최소화 | 9,320,512 | 1,645 | 756 | 976 | 0 |
| 전부 닫고 1초 | 9,785,236 | 1,508 | 734 | 748 | 0 |
| About 3회 추가 열고 닫고 1초 | 10,184,332 | 1,508 | 1,418 | 748 | 0 |

CDP DOM·리스너는 살아 있는 화면 요소와 범위가 다르다. 강제 GC 없이 각 단계에서 한 번 읽었으며 활성 JS 힙과 화면 DOM 수가 단조 증가하지 않았다. 브라우저 RSS, GPU·오디오 PCM 할당 바이트, 숨은 컴포넌트 실제 렌더 횟수는 `UNKNOWN`. 초기 timeout 2개, 안정화 후 1개가 추적됐다. 샘플 시점에 interval과 대기 rAF 0, 끝난 후 활성 BufferSource 0. 라이브 AudioContext 생성 누적 1개, Rhythm offline context 생성 1개. 전체 Web Audio 노드나 모든 코드 경로의 타이머를 세는 지표는 아니다. 반복 About 후 리스너 카운트 변화는 재측정 후보이며 누수 확정 증거는 아니다.

## 구조·의존성과 Phase 1 인수인계

- 현재 루트는 `app/page.tsx` → `HomeEntry` → `DesktopExperience`다. 기존 우주 홈페이지 진입점 `HomeExperience.tsx`는 현재 조립 그래프에 연결되지 않았다. 삭제 계정 페이지의 `CosmicInteractionLayer`·`SectionCosmos`, `PageTransitionProvider`의 `introLifecycle`, 현재 인트로와 폰트 매니페스트, 드럼 및 Watch 효과음은 공유 사용을 확인했다. `archive.css`는 현재 정책 CSS가 읽는다. 파일 기반 경로·직접 공개 URL·CSS URL·테스트·매니페스트 의존성을 후보별로 구분했다.
- 디스크 최대 소스 `app/globals.css` 8,945줄, 공개 `archive.css` 3,340줄. TSX 최대 `HomeExperience.tsx` 2,357줄이며 주 함수 약 1,931줄은 캐러셀·포인터·씬·타이머·렌더를 함께 소유한다. Phase 1에서 실제 진입점 제외를 우선 확인하고, 재사용 코드만 추린 뒤 Phase 2에서 분리 판단한다. `DesktopExperience`의 상태 조율·히스토리·13창 연결, iPhone/iPad 날짜 갱신 정책 중복, 공통 스타일의 책임 집중을 별도 후보로 기록했다. 파일 길이 자체는 결함 판정 근거가 아니다.
- TS AST의 상대·별칭 리터럴 입력 그래프 419개 엣지에서 자기/다중 노드 순환 0개. 비리터럴 경로, 외부 모듈, 런타임 레이어는 이 결과 밖이다. 앱·빌드 범위의 정적 사이트 수는 분기 2,263, `addEventListener` 158, timeout 43, interval 3, rAF 58, 오디오 생성 패턴 3이다. 이벤트와 생성 패턴의 정적 위치이며 실제 동시 개수를 뜻하지 않는다. 로케일·테마·글씨·위젯·각 게임은 각자의 저장 계약을 유지한다. Drum·Rhythm의 공통 라이브 컨텍스트와 Rhythm 오프라인 렌더는 의도적으로 역할이 다르다.
- AST 분기 중첩 상위는 `rhythmAudio.ts` 10, `desktopState.ts` 9, `introMotion.ts`와 `introLifecycle.ts` 각각 7이다. 조건·반복·삼항식을 같은 깊이 계측에 포함했다. Window Motion·Dock 확대·Game 선택 메뉴는 분리된 진입점과 대표 창으로 점검했다. 지뢰찾기와 2048의 게임 규칙은 독립 엔진에 있고, Rhythm은 차트 데이터와 오디오 시계를 분리한다. 이 상태에서 미사용 지역 상태, 하드코딩 설정의 결함 여부와 실제 렌더 비용은 `UNKNOWN`이다.
- 직접 runtime 의존성 6개, 개발 18개, lockfile 패키지 경로 732개, 고유 이름 598개. 이름별 2개 이상 버전은 68개이며 esbuild 플랫폼별 선택 의존성이 포함된다. React/Next 호환층을 Vinext/Vite로 조립하고 Cloudflare Worker로 제공한다. Node 테스트·Playwright를 재사용한다. Three와 React Three Fiber는 서로 다른 역할을 하며 레거시와 공유 WebGL 진입점을 확인해야 한다. Next, RSC, Vite, Wrangler의 build/runtime 경계는 설치 여부만으로 제거하지 않는다.
- 전체 `npm audit` 37개 항목(critical 3, high 17, moderate 16, low 1). `--omit=dev` 6개(critical 1, high 4, moderate 1), `next`가 직접 critical로 표시됐다. 실제 Worker 번들에서의 사용 표면·공개 도달 가능성·악용 여부는 `UNKNOWN`. Phase 4에서 우선 매핑할 패키지 증거로 기록한다. 설치·업데이트·lockfile 변경은 없다.

| 후보 분류 | 파일 | 바이트 | Phase 1 판단 |
|---|---:|---:|---|
| `SAFE_CANDIDATE` | 7 | 143,554 | 기존 홈페이지 전용 코드·CSS. 관련 테스트와 런타임 진입점을 마지막으로 대조한 후 승인 범위에서 묶어 검토 |
| `NEEDS_REVIEW` | 10 | 36,098 | showcase-planets 8개, 기존 CSS 계약 테스트의 `cosmic-showcase.css`, 공개 `archive.js`. 외부 경로·테스트·출처 확인이 선행 |
| `PROTECTED` | 548 | 944,318,096 | 런타임·라이선스·원본·파일 URL 보존 대상의 조사된 부분집합 |

`phase1-candidates.json`에 565개에 대한 개별 경로·종류·정확한 바이트·참조·확인 메모를 남겼다. 143,554 B는 후보 원본 파일의 합계다. 두 favicon ICO는 버전 경로와 `/favicon.ico` 대체 경로 계약에 포함된다. 폰트 자산 단위 검사에서 기존 LINE Seed·Noto Sans SC 경로와 관련 선언의 제거 상태가 유지됨을 확인했다.

## 현재 검사와 플랫폼 범위

| 검사 | 현재 빌드 결과 |
|---|---|
| TypeScript | PASS |
| 전체 ESLint | PASS, 기존 DesktopHome 로고 `<img>` 경고 1개 |
| 기존 단위 | 333/333 PASS. 게임·모션·폰트·오디오 정책 포함 |
| 위젯 위치·모델 역할 단위 | 13/13 PASS. 제공자 모델 라우팅 실호출을 대신하지 않음 |
| 번역 | 10/10 PASS, raw 문제 0개 |
| 기존 렌더링 HTML | 28/28 PASS. 프로덕션 빌드 재사용 |
| Edge 기능 | 13/13 PASS 및 런타임 오류 0개 |
| 설치 Firefox 161.0 | 격리 프로필·정상 모션에서 2048 실제 키/애니메이션/대표 화면 10/10 PASS |
| Edge와 Windows WebKit 27.2 모션 | 각각 기본/정상/감소 모션 3/3 로드, HTTP 200 및 Dock 접근 |

격리 Edge/WebKit의 기본 `prefers-reduced-motion`은 두 실행에서 `false`였다. 사용자 개인 프로필 설정은 `UNKNOWN`. 정상 모션 1440×900에서 Dock 도달 Edge 7,248.6ms, WebKit 7,503ms. 감소 모션 390×844에서 각각 874.2ms, 882ms로, 크기도 달라 서로를 개선율로 직접 비교하지 않는다. 플랫폼 확인은 Windows Edge, Windows WebKit 엔진, 설치 Firefox에 한정한다. 설치 Chrome 표준 경로, macOS 브라우저, 물리 모바일·태블릿·폴더블, 실사용 INP와 장시간 수명주기 검증은 `NOT_TESTED` 또는 `UNKNOWN`. 이전 HEAD의 Rhythm 16개 전체 재생과 위젯 독립 터치 증거는 과거 보고서에 있고 이번 실행에 합산하지 않았다.

## 이슈 분류와 권장 순서

확인 범위에서 재현된 P0 서비스 중단·데이터 손실·노출 0건, P1 기능 실패 0건이다. 아래의 P1은 보안 우선 조사 항목 1개다. P2는 측정으로 확인한 성능 현상 2개, P3는 유지보수 후보 4개다. 후보와 검증된 기능 실패를 합산하지 않는다.

| ID | 우선순위·상태 | 재현·증거와 원인 | 후속 Phase |
|---|---|---|---|
| BASE-01 | P1 · 보안 영향 미확인 | `npm audit --omit=dev`에서 Next critical. 설치·lockfile 경고 확인, Worker 공개 경로 도달성 미검증 | 4 의존성 범위·운영 노출 우선 확인 |
| BASE-02 | P2 · 계측 확인 | Windows Edge 첫 탐색/재로드 CLS 약 .138. `CinematicIntro.tsx`의 `.cinematic-display-wallpaper` 확대 구간에 진단 표본 전부 귀속 | 3 연출을 유지하면서 위치 이동 최소화 검토 |
| BASE-03 | P2 · 계측 확인 | 공개 초기 Mapary/ZESTOC PNG 두 개 약 2.81 MB. 실제 Dock 표시 크기·원본 용도를 구분해야 함 | 3 파생 이미지 프로파일링 |
| BASE-04 | P3 · 정리 후보 | `HomeExperience` 계열 7개/143,554 B와 검토 보류 10개. `phase1-candidates.json` | 1 의존성 최종 확인 후 승인 범위에서 정리 |
| BASE-05 | P3 · 구조 후보 | `DesktopExperience`의 앱·윈도우·히스토리 조율, iPhone/iPad 날짜 갱신 유사 구현. CSS의 동일 selector·조건·property·값 묶음 21개. cascade·접근성 fallback 가능성 검토 필요 | 2 동작 증거 기반 책임 분리·중복 검토 |
| BASE-06 | P3 · 용량 후보 | 빌드 이미지 917,987,185 B, 가장 큰 스크린샷 6,447,849 B. 스토어 매니페스트의 공식 자산 계약 확인 | 3 이미지·출력 용량 검토 |
| BASE-07 | P3 · 수명주기 후보 | About 3회 추가 후 리스너 734→1,418, DOM 노드 1,508 유지. GC·React 리스너 범위 영향 미확인 | 3 동일 상태 반복 샘플/힙 비교 |

`npm audit`는 항목 수와 패키지 분류를 기록했으며 트래픽 악용이나 침해를 재현하지 않았다. 미사용 번역 키와 동적 CSS 클래스는 안전 제거로 확정하지 않았다. 정책·사용자 저장 또는 운영 파일 변경보다, Phase 1에서는 BASE-04의 연결 집합부터 검토한다.

## 재현과 증거

```text
node scripts/audit-stabilization-inventory.mjs outputs/stabilization-baseline/initial
npm run build
node scripts/audit-stabilization-inventory.mjs outputs/stabilization-baseline/final
node scripts/audit-stabilization-browser.mjs --mode performance
node scripts/audit-stabilization-browser.mjs --mode performance --url https://samestudio.kr/
node scripts/audit-stabilization-browser.mjs --mode smoke
node scripts/audit-stabilization-browser.mjs --mode motion --engine webkit
```

브라우저 명령은 프로덕션 미리보기가 제공되는 동안 실행한다. 로그 및 수치는 ignored `outputs/stabilization-baseline/`에 저장한다. 로컬 스크립트 커밋은 `25e9f64`다.

## 개발 운영 기록

- 기존 7계층에서 지침·Graft 구조 조회, RTK 출력 압축, 승인된 역할 호출, 반복 계측 자동화, 영향 범위 검증, 증거 보존의 각 단계를 적용했다. 최종 Graft 구조 그래프는 227개 파일, 2,049개 노드, 4,887개 엣지이며 `check` 동기화 확인을 통과했다. 의미 요약 레이어의 진행률은 0%다. 구조 조회가 제시한 문맥 읽기 추정 약 189만 토큰은 도구 추정치다. RTK 1.3.0의 `gain`에는 계측 기록이 없었다. 두 도구의 실제 모델 토큰 절감량은 `UNKNOWN`이다.
- 호스트 관리자 모델 표시는 GPT-6.2 Sol이다. Luna Medium 역할 2개로 구조 및 후보 분류를 조사하고, Luna Max 역할 1개로 감사 스크립트 검증을 요청했다. 일감에는 지정 역할 설정을 적용했으며 실제 제공자 추론 수준, 청구 토큰과 Fast Mode 적용 표시는 `UNKNOWN`이다. 관련 설정 수정은 0건이다.
