# SAME STUDIO 최종 안정화 Phase 4

2026-12-03 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_4_PARTIAL`. 로컬 패치 및 테스트를 완료했다. 운영의 활성 revision과 배포 패치 여부, 기존 Watch Pad 세 음원의 권리 확인이 남았다. 시작 `main` `fd4a88ed4f3c37df117a072dbed8116bd9020884`, `origin/main` `04146b6c8a5e51756bb9138091cfef47397ab0c8`, fetch 후 43개 앞섬·0개 뒤처짐, 작업 트리 깨끗함. Phase 4 전 통합 커밋에 기존 Rhythm 파일 11개가 포함돼 있었다. [Phase 0 기준선](FINAL_STABILIZATION_BASELINE.md) · [Phase 1 정리](FINAL_STABILIZATION_PHASE_1.md) · [Phase 2 구조](FINAL_STABILIZATION_PHASE_2.md) · [Phase 3 성능](FINAL_STABILIZATION_PHASE_3.md).

## A. Critical 권고 및 운영 도달성

기준 manifest·lockfile 및 Phase 3 설치본의 직접 운영 의존성 Next.js는 `16.2.6`이었다. Worker 엔트리는 Vinext `0.0.50`의 App Router이며, Cloudflare `ASSETS`와 `IMAGES`를 쓴다. 프로젝트의 Next 서버 실행 경로, `next/og`, Cache Components, 앱의 `use cache`와 `use server` 선언을 소스와 로컬 번들에서 찾지 못했다. 이미지는 `/_vinext/image`가 로컬 `ASSETS`에서 받아 Cloudflare `IMAGES`에서 변환한다. 네이티브 Next Node 이미지 최적화나 임의의 외부 URL fetch 경로는 이 핸들러에서 관측하지 않았다.

| 공식 Critical 권고 | 16.x 수정 버전 | 현재 설정의 영향 분석 |
| --- | --- | --- |
| [GHSA-p293-qw3h-jr36](https://github.com/vercel/next.js/security/advisories/GHSA-p293-qw3h-jr36) | `16.3.3` | Windows에서 실행한 Next 파일시스템 라우터가 전제다. `dev`와 배포 입력 모두 Vinext 경로를 사용한다. |
| [GHSA-2xp9-vwfh-vxw4](https://github.com/vercel/next.js/security/advisories/GHSA-2xp9-vwfh-vxw4) | `16.3.3` | 네이티브 Next AVIF 최적화가 전제다. 해당 모듈의 Worker 진입 경로가 없다. |
| [GHSA-vcvr-r3jv-pc5j](https://github.com/vercel/next.js/security/advisories/GHSA-vcvr-r3jv-pc5j) | `16.3.6` | 입력을 받는 Node `ImageResponse` 경로가 전제다. 해당 import와 라우트가 없다. |
| [GHSA-2464-fhr4-w9xw](https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw) | `16.4.1` | glibc Linux의 네이티브 SVG 최적화 경로가 전제다. 현재 Cloudflare 이미지 핸들러에서 SVG 변환은 기본 비활성이다. |
| [GHSA-673q-mjm6-r5xr](https://github.com/vercel/next.js/security/advisories/GHSA-673q-mjm6-r5xr) | `16.4.1` | Cache Components와 해당 `use cache` 반환 형식이 전제다. 앱에서 사용하지 않는다. |

로컬 명시 버전은 Next `16.5.0`, React·React DOM·React Server DOM `19.2.9`다. `16.5.0`은 이번 npm 감사에 들어온 Next 직접 권고 25개의 수정 범위를 포함했다. RSC 디코더가 기준 Worker에 포함돼 있어 React 권고는 별도로 패치했다. 공식 Vite RSC 권고의 번들 내 복사본까지 포함하도록 플러그인 수정판 `0.5.38`을 반영했다. Worker는 GET·HEAD만 허용해 현재 사이트가 사용하지 않는 요청 본문 처리로 진입하는 것을 막는다. [Next 릴리스](https://github.com/vercel/next.js/releases/tag/v16.5.0) · [React RSC 권고](https://github.com/react/react/security/advisories/GHSA-xqc2-xf4c-x3h3) · [Vite RSC 권고](https://github.com/vitejs/vite-plugin-react/security/advisories/GHSA-59pf-q495-3c99).

최신 공식 Vinext 권고에는 npm 감사 집계 밖의 High `GHSA-8969-277p-8rrm`과 Moderate `GHSA-2956-r8mj-w5c4`가 있다. High의 앱 인라인 Server Action 및 인라인 캐시 진입점이 소스에 없고, 관련 Vite 플러그인 수정판과 Worker 메서드 제한을 적용했다. Moderate에 해당하는 앱 `unstable_cache`, 커스텀 ISR, Cloudflare KV 캐시 어댑터는 확인되지 않았다. 일반 HTML은 `no-store`로 제공한다. 공식 취약 버전 범위를 기록하며 운영 버전 영향은 `UNKNOWN`이다. [Vinext High 권고](https://github.com/cloudflare/vinext/security/advisories/GHSA-8969-277p-8rrm) · [Vinext Moderate 권고](https://github.com/cloudflare/vinext/security/advisories/GHSA-2956-r8mj-w5c4).

공개 홈·About·지원·개인정보·약관은 정상 GET에서 `Server: cloudflare`와 Vinext SSR 응답 특성을 반환했다. 공개 응답에는 실제 revision이나 패키지 버전 연결자가 없었다. Wrangler `whoami --json`은 인증 없음으로 종료했다. 운영 도메인의 라우팅·활성 revision·업로드 lockfile은 확인할 권한이 없어 도달성은 `UNKNOWN`이다. 공식 Next 5건의 최종 로컬 상태는 수정 버전과 검증을 근거로 `MITIGATED_WITH_EVIDENCE`를 사용한다. 운영 적용·캐시 설정 변경·배포·Push는 0회다. [Cloudflare 버전과 배포](https://developers.cloudflare.com/workers/versions-and-deployments/).

## B. 웹 보안, 의존성 및 노출

npm 11.11.0의 npm 레지스트리 Advisory DB를 같은 날짜에 조회했다. 숫자는 취약 패키지 행이며 고유 CVE/GHSA 개수는 아니다. npm 외 제조사 권고는 위에 별도로 기록했다. Lockfile에서 Worker 플랫폼 버전 Wrangler·Miniflare·Vinext를 유지하고 Next, React 계열, RSC 플러그인과 Vite를 패치했다. 나머지 변경은 실제 권고에 연결된 전이 의존성 및 호환 버전 해석이다. `npm audit fix --force`는 실행하지 않았다.

| 등급 | 전체 기준 → 최종 | 운영 기준 → 최종 |
| --- | ---: | ---: |
| Critical | 3 → 0 | 1 → 0 |
| High | 17 → 0 | 4 → 0 |
| Moderate | 16 → 8 | 1 → 0 |
| Low | 1 → 0 | 0 → 0 |

기준 감사와 최종 감사 원본은 `dependencies/audit-before-all.json`, `audit-before-prod.json`, `audit-final-all.json`, `audit-final-prod-rsc.json`이다. 남은 개발 그래프 Moderate 8행은 esbuild의 개발 서버 및 Drizzle 로더 경로, `fflate`와 `satori`의 OG 하위 경로를 포함한다. 해당 esbuild 서버와 OG 렌더러를 애플리케이션에서 직접 실행하지 않는다. 현재 그래프를 유지할 수 없는 Drizzle 다운그레이드 및 Vinext·React 묶음 마이그레이션은 Phase 4 범위에서 제외했다. Wrangler `4.92`, Vinext `0.0.50`, Vite `8.1.6`, `@vitejs/plugin-rsc 0.5.38`, Sharp `0.35.6`의 격리 설치에서 의존성 해석 오류가 없었다. 최종 Worker에서 `react-server-dom-webpack` edge 모듈과 `19.2.9`를 확인했다.

| ID · 평가 | 기준 상태 | 로컬 조치와 판단 |
| --- | --- | --- |
| SEC-01 · P1 | Contact 네 필드가 이름을 갖고 SSR에 포함됐다. 스크립트 실행 전에 실행되는 브라우저 기본 GET은 초안을 URL에 직렬화할 수 있었다. 브라우저 `FormData` 키로 확인했다. | 입력과 검증을 ID 기반으로 유지하고 네 필드를 네이티브 전송 대상에서 제외했다. 1,800자를 넘는 인코딩 URI는 전체 초안 수동 복사로 연결한다. 주소·제목·본문은 고정 수신자와 독립 인코딩을 사용하고, 외부 메일은 발송하지 않았다. |
| SEC-02 · P2 | 공개 HTML의 CSP, 프레이밍, nosniff, Referrer, Permissions 헤더가 없었다. | SSR마다 서버 난수 nonce를 발급하고 인바운드 CSP를 교체한다. 인트로·테마·글자 크기·직접 문서 진입은 기존 위치에서 허용하고, 실행 스크립트와 로컬 리소스 출처를 제한한다. 스타일 속성은 Dock과 창 등 동적 배치에 사용한다. |
| SEC-03 · P2 | 일반 공개 HTTP GET과 HEAD가 200으로 응답했고 HSTS·HTTPS Location은 없었다. | Worker가 직접 처리하는 정규 호스트의 HTTP를 HTTPS로 전환한다. HTTPS 정규 호스트의 Worker 응답에 `max-age=86400`만 설정한다. 정적 자산 우선 경로 전체에 적용되는 운영 HTTPS 강제는 Cloudflare 쪽 설정 확인이 필요하다. |
| SEC-04 · P2 | 클라이언트 자산 후보에 내부 자산 README 3개와 `.vite/manifest.json`이 있었다. Cloudflare 로컬 비밀값 파일명이 Git 무시 대상에 없었다. | `.assetsignore`로 README 세 경로와 `.vite/`를 제외했다. `.dev.vars`와 변형을 Git ignore에 추가했다. 원본 README 및 폰트·Drum 라이선스는 보존했다. |
| SEC-05 · P2 | 공개 JS에 React·Vinext 등 코드가 포함되고 소프트웨어 라이선스 공지가 배포 자산에 없었다. | Vite의 클라이언트 라이선스 출력으로 패키지 고지를 배포 빌드에 포함한다. |

HTML·RSC·별칭 리다이렉트·정적 자산은 서로 다른 응답 경로다. Worker는 `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`를 Worker 응답에 추가하고, 정적 자산은 Cloudflare `_headers`에 같은 값을 설정한다. 기존 `/assets/*` immutable 규칙을 유지했다. nonce가 있는 HTML은 응답 캐시를 차단하고, RSC의 기존 Vary 및 캐시 메타데이터를 보존한다. HTML CSP는 `default-src 'none'`, 스크립트의 동일 출처·nonce, 스타일 요소의 동일 출처·nonce, 스타일 속성, 동일 출처 연결·폰트·미디어, `data:`와 두 스토어 이미지 호스트로 범위를 제한한다. 브라우저 외부 위반 보고는 설정하지 않았다. 개발 모드 HMR에는 프로덕션 nonce 정책을 적용하지 않는다. [Cloudflare 응답 헤더](https://developers.cloudflare.com/workers/static-assets/headers/) · [CSP 스크립트 nonce](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src).

운영·로컬 라우트는 홈, About, 지원, 개인정보, 약관, 계정 삭제와 문서 별칭 3개다. 별칭은 고정 대상과 기존 쿼리를 유지한다. 동적 URL 스코프는 기존 레지스트리를 사용하며 raw HTML은 사전 정의된 스크립트 및 구조화 데이터가 주된 경로다. 고객 입력은 React 값 또는 URI 쿼리 값으로 처리한다. 활성 로그인·사용자 세션·앱 API·결제·서버 DB는 `N/A`다. 저장소의 Sites 인증 helper 및 D1 예제는 실제 라우트 그래프에서 연결되지 않았다. Worker 구성은 `ASSETS`·Cloudflare `IMAGES`이며 D1·R2·서비스 바인딩 0개였다. 운영 도메인의 안전한 정상 사용 외 취약점 재현 검사는 실행하지 않았다.

특정 토큰·개인 키·클라우드 키 문자열 패턴을 추적 소스 917개, 최근 Git 45개 스냅샷, Phase 3 클라이언트·서버 빌드와 일부 검증 로그에서 검사했다. 최종 빌드의 텍스트 산출물 162개도 검사했다. 최종 일치 후보 0건, 클라이언트 Source Map 0개였다. 최종 로컬 HTTP에서 제외 경로 4개는 정규화 후 404, 공개 아이콘과 소프트웨어 고지 파일은 200을 확인했다. 환경 파일 본문과 비밀값은 도구 출력과 보고서에 남기지 않았다. `baseline-http.json`, `build-exposure.json`, `runtime.json`.

## C. 개인정보와 라이선스

| 데이터 | 처리와 보존 | 전송 또는 삭제 |
| --- | --- | --- |
| 방문 요청·IP·접속 메타데이터 | Cloudflare 통신 과정에서 처리한다. 로컬 설정은 observability 활성이다. 운영 로그 샘플링·보존은 `UNKNOWN`. | 공개 애플리케이션에서 별도 추적 SDK를 확인하지 않았다. |
| 로케일 | `same-studio-locale-v1` 로컬 저장과 1년 `SameSite=Lax` 쿠키. HTTPS에 `Secure`. SSR은 쿠키·`Accept-Language`를 사용한다. | 방문 중 첫 당사자 요청에 쿠키가 포함된다. 메뉴에서 변경하거나 사이트 데이터 삭제. |
| 테마·글자 크기·위젯·창 | 테마·크기·위젯은 브라우저 로컬 저장. 위젯 개별·전체 초기화가 있다. 창의 방향·상태와 문서 탐색은 기록 ID, 세션 마커 및 문서 메모리의 스냅샷을 사용한다. | 앱에서 외부로 전송하지 않는다. 대상 환경의 새 세션 또는 사이트 데이터 삭제. |
| Minesweeper·2048·Rhythm | 게임 진행·카메라·기록·설정은 각각 브라우저 로컬 저장. Rhythm v2 곡·차트별 기록과 읽기 전용 v1 호환 기록이 있다. | 게임의 초기화 또는 사이트 데이터 삭제. 새 게임에서 기존 최고 기록을 보존하도록 설계돼 있다. |
| Drum·Watch | Drum 설정과 최대 2분·2,048개 연주 이벤트 한 녹음을 로컬에 저장한다. Watch 및 Drum은 로컬 음원 fetch. | 마이크 접근·주변 음성 녹음·업로드 경로 없음. Drum에서 해당 연주 삭제 가능. |
| Contact·계정 삭제 | 폼 초안은 컴포넌트 메모리에서 구성한다. 복사 기능은 사용자 동작에서 클립보드를 호출한다. 이름 없는 폼 필드와 네이티브 제출 제한을 적용했다. | 본인 메일 앱에서 발송할 때 메일 서비스와 수신자가 처리한다. 앱 서버 제출·삭제 API는 없다. |
| App Store·Google Play 이미지 및 링크 | 기본 홈·지원·정책·삭제 표본에서 외부 요청 0개. Mapary Apple 탭 9개, PULTO 7개, Mapary Google 탭 5개의 스토어 이미지 의도 요청을 외부 전송 전 Edge에서 각각 계측했다. | 공식 Apple·Google 이미지 호스트의 제삼자 요청이다. 앱스토어·SNS·GitHub 링크는 사용자 이동으로 열린다. |

일반 공개 페이지와 브라우저 표본에서 추적 스크립트·광고 요청·외부 폰트·제삼자 쿠키를 관측하지 않았다. `app-ads.txt`는 앱용 공개 선언 파일이다. SSR HTML은 계정별 데이터 없이 로케일별 응답을 만들고 `no-store`를 사용한다. Cloudflare 요청 로그의 실제 운영 기록·보존, 문의 메일 보존·삭제 운영 정책은 확인 권한이 없다. [Cloudflare Workers 로그](https://developers.cloudflare.com/workers/observability/logs/workers-logs/#invocation-logs).

사이트 정책에서 Cloudflare 처리와 앱의 클라우드·인증 등을 다루고 있으며 사이트 전용 로케일 쿠키, 게임·위젯·Drum 로컬 저장, 스토어 이미지와 메일 앱 인계의 설명은 찾지 못했다. 새 법적 약속을 만들기 전에 운영 담당자가 위 데이터·보존·메일 사실을 확인하고 다섯 언어의 사이트 전용 고지와 대조해야 한다. 모바일 앱별 정책은 그대로 보존했다. mailto 제목·본문의 인코딩은 유지했다. 본문 기존 LF 처리의 RFC 6068 CRLF 호환은 차후 메일 클라이언트 검토 항목이다. [RFC 6068 본문 인코딩](https://www.rfc-editor.org/rfc/rfc6068#section-5).

| 리소스 | 확인된 출처와 배포 근거 |
| --- | --- |
| NanumSquareRound·Nunito·Zen Maru Gothic·Resource Han Rounded SC·Chiron GoRound TC | 93 WOFF2와 5개 OFL, 수정과 예약 이름 처리는 기존 출처 기록을 확인했다. [폰트 출처](FONT_SOURCES.md) · [SIL OFL 가이드](https://openfontlicense.org/webfonts-and-reserved-font-names/) |
| Drum Studio 샘플 18개 | 고정된 Virtuosity Drums 원본의 CC0와 매니페스트. 변환본 및 출처 파일 보존. [Drum 출처](DRUM_AUDIO.md) · [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums) |
| Rhythm 4곡·16차트·커버 | 저장소 이벤트 스코어, 로컬 PCM 합성 및 CSS 디자인을 확인했다. 신규 배포 음악 파일 0개. [Rhythm 출처](RHYTHM_POP_MUSIC.md) |
| Watch Pad `kick.mp3`, `snare.mp3`, `hihat.mp3` | 기존 별도 음원 3개로 원본 출처와 재배포 권한은 `UNKNOWN`. 사용 중인 기능을 보존했으며 권리 확인을 운영 릴리스 검토 조건에 남긴다. |
| 앱 이미지·스토어 리소스 | 앱 공식 목록, 로컬 브랜드 이미지와 스토어 소스·스냅샷에서 실제 참조를 확인했다. 외부 이미지 전체의 별도 재배포 라이선스는 `UNKNOWN`. 기존 자산 출처를 보존했다. |
| npm 브라우저 런타임 | React·React DOM·Scheduler·Vinext 등 번들에 포함되는 코드의 MIT 고지를 Vite가 수집한다. 선택적 Node Sharp/libvips는 Worker/클라이언트 직접 전달과 구분한다. [Vite 라이선스 출력](https://vite.dev/config/build-options.html#build-license) · [React MIT](https://github.com/react/react/blob/v19.2.9/LICENSE) · [Vinext MIT](https://github.com/cloudflare/vinext/blob/v0.0.50/LICENSE) |

## D. 최종 검증

| 검사 | 결과 |
| --- | --- |
| 프로덕션 빌드 | 709파일·902,154,154 B·49.255초. Phase 3와 비교해 26,788 B 증가. 공개 Vite 고지 5,700 B. |
| TypeScript·ESLint | 통과. ESLint 오류 0, 기존 DesktopHome `<img>` 경고 1. |
| 단위 테스트 | 328/328. 격리 환경의 원본 폰트·브랜드 테스트 입력을 연결한 뒤 전체 재실행. |
| 렌더링 HTML | 32/32. 추가 4개는 nonce 일치·교체, Contact 네이티브 직렬화 제외, HTTPS와 HSTS 범위, 비지원 메서드 차단. |
| 현지화 | 정적 10/10, Edge 143/143, Windows WebKit 143/143. 다섯 언어와 7개 뷰포트 범위. |
| Edge 스모크 | 13/13. iMac 인트로, Dock, Genie, Drum 첫 타격, Rhythm 미리듣기·플레이, 두 다른 게임, 직접 문서와 계정 삭제. |
| Edge 보안·공개 파일 확인 | 14/14, CSP 위반 및 페이지 오류 각각 0. 최종 빌드 경로 `outputs/stabilization-phase4/preview-build/`. |

첫 Windows WebKit 실행은 매니페스트 요청 2개와 스크린샷용 스타일 1개가 차단됐다. 매니페스트의 `manifest-src 'self'`를 추가했다. 격리 재연에서 스타일은 Playwright가 스크린샷 시 삽입한 nonce 없는 `body {}`로 확인했다. CSP를 완화하는 대신 Windows WebKit 교차 검사는 `--no-screenshots`로 실행했다. Edge 스크린샷과 Windows WebKit 진단 로그를 보존했다. `webkit-screenshot-probe.log`.

Phase 3과 같은 한국어·다크·정상 모션의 Edge 조건을 사용했다. 데스크톱은 1440×900·DPR 1, 제한 모바일은 390×844·DPR 2·CPU 4배 감속·다운로드 500,000 B/s·지연 120ms다. 프로필별로 콜드·웜 각 세 번을 실행했다. 전송량은 Dock 조작 가능 시점 이후 400ms까지의 CDP 전송 바이트다.

| 중앙값 | 데스크톱 콜드 | 제한 모바일 콜드 |
| --- | ---: | ---: |
| 초기 전송 B | 1,696,164 → 1,709,647 | 1,900,644 → 1,913,728 |
| 초기 요청 수 | 44 → 45 | 42 → 43 |
| LCP ms | 328 → 400 | 3,624 → 3,784 |
| CLS | 0 → 0 | 0.00534 → 0.00534 |
| TBT ms | 0 → 0 | 82 → 106 |
| 인트로 연출 ms | 6,900.4 → 6,900.4 | 6,900.5 → 6,917.1 |
| Dock 조작 가능 ms | 7,230.7 → 7,310.6 | 10,675.3 → 10,855.7 |

한국어 초기 전송은 두 표본 모두 2MB 이하이고 CLS와 의도된 6.9초 인트로가 유지됐다. 콜드 LCP는 72ms·160ms 늘었다. 웜 LCP는 데스크톱 132→156ms, 제한 모바일 568→700ms였다. 이 수치는 로컬 소수 표본의 관측값이다. 운영 필드 지표, 네 언어의 초기 2MB 달성 여부는 미확인이다. `performance-comparison.json`, `final-desktop/`, `final-mobile/`.

물리 macOS와 iOS·Android는 `NOT_TESTED`다. 로컬 브라우저 검증의 합성 초안과 게임 시나리오는 격리 컨텍스트에서 실행했다. CSP가 적용된 정상 리소스와 브라우저 동작을 확인했다. 운영 사이트는 일반 공개 GET과 HEAD만 사용했다.

기존 사용자 파일 11개를 Phase 4 시작 통합 커밋과 대조했다. 10개는 Git blob이 동일하고, 나머지 `package.json`은 이번 버전과 전이 패치가 반영됐다. `test:rhythm:*`를 포함한 모든 npm 스크립트가 기존과 일치한다.

## E. 작업 범위와 Phase 5 인수인계

| SHA | 로컬 변경 |
| --- | --- |
| `5f6cdab` | Next·React RSC·Vite 및 영향받는 의존성 패치 |
| `ce8b810` | Cloudflare 로컬 환경 파일과 공개 자산 제외 규칙 |
| `6f210e1` | Contact 초안의 네이티브 제출 방지와 긴 초안 복사 |
| `3332dbd` | Worker의 CSP·HTTP·메서드 정책과 정적 헤더 |
| `75f6b66` | 클라이언트 번들 라이선스 고지 |
| `f64c6fc` | SSR 보안 집중 검증 |
| `e7947d8` | WebKit 동일 출처 매니페스트 허용 및 자동화 진단 조정 |
| 이 보고서의 커밋 | 최종 결과 및 인수인계 |

최종 미리보기는 [3014](http://127.0.0.1:3014/)다. 3011·3012·3013과 원래 `node_modules`를 보존했다. Phase 4는 새 의존성 격리 설치와 공개·테스트 자산 junction을 사용했다. 교체된 Phase 4 전용 중간 `node_modules`만 제거했다. 기존 루트 설치에서 실행할 때는 잠금 파일에 맞춰 다시 설치해야 하며, 최종 검증은 3014의 수정판을 사용했다. 최종 HEAD는 이 문서를 기록한 커밋이다.

지정 역할 호출 기록은 `sol-high` 의존성, `sol-extra-high` 독립 보안·개인정보 검토다. 관리자 실제 모델 실행 기록·Fast Mode·과금 토큰은 `UNKNOWN`이고 설정을 변경한 횟수는 0이다. 확인한 Graft 문맥 절감 추정은 516,970 토큰이고 구조 도구 검사 6/6을 통과했다. RTK 1.3.0으로 Git 상태를 확인했다.

Phase 4에서 실제 사용자 저장을 조작하거나 저장 키를 마이그레이션하지 않았다. Phase 5 승인 후 로케일·외관·시계·달력 위치, 창 스냅샷, Minesweeper·2048·Rhythm v1/v2·Drum의 스키마와 비정상 저장 복구를 격리 프로필로 확인한다. 운영 Next/RSC 권고 상태, HTTPS 전환, Cloudflare 로깅 정책 및 Watch Pad 음원 권리는 릴리스 판단 전에 확인해야 한다.
