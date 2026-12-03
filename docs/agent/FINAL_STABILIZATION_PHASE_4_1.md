# SAME STUDIO 최종 안정화 Phase 4.1

2026-12-03 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_4_1_PARTIAL`. 로컬 보안 패치의 재현성과 운영 응답 차이를 점검했다. 활성 Worker의 서버 의존성, 공개 HTTPS·Contact 보호, 음원 권리와 개인정보 고지 승인이 남아 있다. 시작 `main` `cdd3ba6b2d6aba62ccdf729224894a15814065c8`, `origin/main` `04146b6c8a5e51756bb9138091cfef47397ab0c8`, fetch 후 51개 앞섬·0개 뒤처짐, 작업 트리 깨끗함. Phase 0~4와 Rhythm 통합 이력은 시작 커밋에 포함됐다. [Phase 3 성능](FINAL_STABILIZATION_PHASE_3.md) · [Phase 4 감사](FINAL_STABILIZATION_PHASE_4.md).

## A. 운영 Worker 및 긴급 보안 배포 판단

| 항목 | 증거 및 판단 |
| --- | --- |
| 로컬 Next·RSC | `LOCAL_PATCHED`. 직접 Next `16.5.0`, React·React DOM·`react-server-dom-webpack` `19.2.9`, `@vitejs/plugin-rsc` `0.5.38`. 클린 격리 설치로 배포 tarball과 lockfile에서 재현했다. Vite 플러그인에 배포된 별도 RSC 패키지 사본은 `19.3.1`이며, Worker 실행 번들에서 쓰는 직접 패키지는 `19.2.9`다. 로컬 `node_modules` 사후 수정에 의존하지 않는다. |
| 운영 활성 Worker | `PRODUCTION_UNKNOWN`. 로컬 Wrangler `4.92.0`에서 `deployments status --json`, `versions list`를 지원하며 `whoami --json`은 인증 없음으로 종료했다. `same-studio-interactive-portfolio`는 저장소 구성 이름이다. 운영 이름, 지역·환경, 활성 Deployment·Version ID와 트래픽 비중, 배포 시각, 도메인 연결 라우트, 배포 SHA와 lockfile은 확인되지 않았다. 공개 GitHub Deployments API는 HTTP 200과 0개 기록을 반환했다. |
| 운영 패치 단서 | 공개 홈과 직접 문서 HTML에서 Cloudflare와 Vinext RSC 전달 특성이 관찰됐다. 공개 프런트엔드 `framework-CXnKph_e.js`에는 `19.2.6`, 로컬 `framework-CRpp3ldO.js`에는 `19.2.9` 표식이 있었다. 공개 HTML의 Phase 4 nonce CSP와 Contact 직렬화 보호가 빠져 있다. 운영 서버 RSC 버전, Next 버전, 플랫폼과 권고의 실제 도달성은 `PRODUCTION_UNKNOWN`이다. |
| 긴급 배포 판단 | 현재 증거로 운영 Critical 영향을 확정할 수 없다. 공개 HTTP 미전환과 기존 Contact 보호 결손은 확인된 P1이며, 전체 리뉴얼과 분리한 우선 해결 대상으로 기록한다. 운영 릴리스 ID를 추정해 패치를 배포하지 않았다. |

| 공식 Critical 권고 | 이번 프로젝트 관련 취약 범위 | 공식 수정 버전 |
| --- | --- | --- |
| Next Windows 서버 · [GHSA-p293-qw3h-jr36](https://github.com/vercel/next.js/security/advisories/GHSA-p293-qw3h-jr36) | `>=16.0 <16.3.3` | `16.3.3` |
| Next AVIF · [GHSA-2xp9-vwfh-vxw4](https://github.com/vercel/next.js/security/advisories/GHSA-2xp9-vwfh-vxw4) | 16.x에서 `<16.3.3` | `16.3.3` |
| Next `ImageResponse` · [GHSA-vcvr-r3jv-pc5j](https://github.com/vercel/next.js/security/advisories/GHSA-vcvr-r3jv-pc5j) | `>=16.2.0 <16.3.6` | `16.3.6` |
| Next SVG · [GHSA-2464-fhr4-w9xw](https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw) | `>16.0.0 <=16.4.0` | `16.4.1` |
| Next Cache Components · [GHSA-673q-mjm6-r5xr](https://github.com/vercel/next.js/security/advisories/GHSA-673q-mjm6-r5xr) | `>=16.0.0 <=16.4.0` | `16.4.1` |
| React RSC · [GHSA-xqc2-xf4c-x3h3](https://github.com/react/react/security/advisories/GHSA-xqc2-xf4c-x3h3) | `19.2.0–19.2.8`, `19.3.0` | `19.2.9`, `19.3.1` |
| Vite의 내장 RSC · [GHSA-59pf-q495-3c99](https://github.com/vitejs/vite-plugin-react/security/advisories/GHSA-59pf-q495-3c99) | `<0.5.38` | `0.5.38` |

Windows Next 라우터, 네이티브 AVIF·SVG, Node `ImageResponse`, Cache Components에 대한 현행 Worker 영향 검토는 Phase 4 결과를 재사용했다. [Phase 4 권고별 근거](FINAL_STABILIZATION_PHASE_4.md) · [Next `16.5.0` 릴리스](https://github.com/vercel/next.js/releases/tag/v16.5.0).

운영 증거를 확보하면 Dashboard의 Custom Domain·Route가 실제 가리키는 Worker와 활성 버전별 트래픽을 기록하고, 배포 기록 또는 CI의 커밋·lockfile·빌드 해시와 대조한다. 영향받는 운영 버전이 확인되면 그 버전을 기준으로 필요한 RSC·Next 수정과 Contact 경계만 분리해 준비한다. 빌드·SSR·nonce·GET/HEAD·지원·메일 초안·정적 자산 호환성을 승인 전 격리 검증한다. 배포 승인을 받은 경우에만 이전 활성 Version ID, 자산 버전 불일치와 롤백 순서를 기록한 뒤 배포한다. 장애 시 검증된 이전 버전과 정적 자산 호환성을 확인하고 복귀한다. 저장소의 원격 `main`을 운영 기준 SHA로 간주하지 않는다. [Cloudflare Versions와 Deployments](https://developers.cloudflare.com/workers/versions-and-deployments/) · [Worker 롤백](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/).

## B. HTTP, HTTPS 및 헤더

| 대상 | 운영 HTTP | 운영 HTTPS | Phase 4 로컬 HTTP |
| --- | --- | --- | --- |
| 홈 GET·HEAD | 200, Location 없음 | 200, Location 없음 | 홈 GET 200. 루프백은 HTTPS 전환 대상에서 제외 |
| 지원, PULTO 개인정보, 약관, EVRUNE 계정 삭제 | 200, HTTP에서 종결. 정상 앱 쿼리 유지 | 200, HTTPS에서 종결 | 200, 정상 앱 쿼리 유지 |
| `/support.html`, `/privacy.html`, `/terms.html` | 301 → 각 HTTP 문서 200, 쿼리 그대로 | 301 → 각 HTTPS 문서 200, 쿼리 그대로 | 301 → 정규 경로. 세 별칭의 쿼리 확인 |
| 매니페스트·PNG | 200, HTTPS 전환 없음 | 200, Cloudflare Cache HIT | 200, manifest 재검증과 PNG immutable 유지 |
| 없는 경로 | 404 일반 텍스트 | 404 일반 텍스트 | 404 일반 텍스트 |
| `www.samestudio.kr` | DNS 확인 불가 | DNS 확인 불가 | 해당 없음 |

`www`는 시스템 조회 `ENOTFOUND`, 독립 Cloudflare DNS-over-HTTPS 질의의 A 응답 `NXDOMAIN`이다. 정규 apex는 정상 응답과 A 레코드 두 개가 관찰됐다. 확인한 리다이렉트 체인에는 루프가 없었다. HTTP의 `/`는 `text/html`, `no-store, must-revalidate`, RSC `Vary`와 SSR 표식을 반환했다. 정적 아이콘·manifest에 한정된 HTTP 현상이 아니다. 정적 파일은 저장소의 Cloudflare asset-first 구성에서 Worker를 거치지 않을 수 있다. 실제 운영에서 엣지 규칙·Route·구버전 Worker 중 어느 설정이 현재 결과를 만드는지는 인증된 구성 없이는 특정할 수 없다. [Cloudflare asset-first 규칙](https://developers.cloudflare.com/workers/static-assets/binding/#run_worker_first).

운영 HTML에서 CSP, `frame-ancestors`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS를 관측하지 못했다. 로컬 HTML은 nonce CSP, `frame-ancestors 'none'`, `DENY`, `nosniff`, `strict-origin-when-cross-origin`, 카메라·위치·마이크·결제·USB 제한을 반환한다. 정적 자산과 일반 텍스트 404에는 공통 헤더가 있고 HTML nonce CSP는 적용되지 않는다. 별칭 301은 별도 경로이며 샘플에는 해당 헤더가 없다. 동일 로컬 홈을 두 번 요청해 두 응답의 nonce가 서로 다르고, 각 응답에서 모든 인라인 실행 스크립트의 nonce가 해당 CSP와 일치하는 것을 확인했다. 양쪽 모두 `no-store`였다. `http-matrix.json`, `focused-browser.json`.

### 적용 계획 · Cloudflare 변경 승인 대기

1. Dashboard에서 apex의 프록시 DNS, Custom Domain 또는 Worker Route, TLS 모드, 기존 HTTP 리다이렉트 적용 순서를 읽어서 기록한다. 기존 엣지 규칙이 있으면 새 규칙을 만들기 전에 그 범위를 보완할 수 있는지 확인한다.
2. 다른 호스트의 HTTPS 지원이 확인되지 않았으므로 1순위는 **apex에 한정된 Single Redirect**다. 조건은 `(http.host eq "samestudio.kr" and not ssl)`, 동적 대상은 `concat("https://samestudio.kr", http.request.uri.path)`, 쿼리 보존은 켜기로 제안한다. 승인된 시험에서 307로 검증한 뒤 308로 전환하면 영구 리다이렉트가 클라이언트에 캐시되기 전에 복귀를 시험할 수 있다. 전체 호스트의 HTTPS 지원과 정책 범위를 확인한 경우에만 zone-wide Always Use HTTPS를 대안으로 검토한다. [Cloudflare `ssl` 필드](https://developers.cloudflare.com/ruleset-engine/rules-language/fields/reference/ssl/) · [Single Redirect 설정](https://developers.cloudflare.com/rules/url-forwarding/single-redirects/settings/) · [Always Use HTTPS](https://developers.cloudflare.com/ssl/edge-certificates/additional-options/always-use-https/).
3. 승인 후 홈과 정적 파일은 HTTP에서 HTTPS로 한 번에, 문서 별칭은 기존 정규화 단계까지 도달하는지 GET·HEAD로 점검한다. 쿼리의 중복 키·인코딩과 기존 앱별 정책·계정 삭제 URL을 포함한다. 루프·TLS 오류·경로 또는 쿼리 유실·4xx/5xx가 생기면 해당 규칙만 비활성화하고 이전 동작을 재확인한다. 현재 저장소의 apex HTTPS Worker HSTS는 `max-age=86400`이며, 하위 호스트 확대나 preload는 검증 범위에 포함하지 않았다.

## C. 남은 개발 의존성 권고

2026-12-03 KST에 npm 레지스트리를 새로 감사했다. 전체 **8 → 7 Moderate**, Critical·High **0 → 0**, 운영 `--omit=dev` **0 → 0**행이다. 집계는 같은 권고를 상속하는 패키지 행을 포함한다. `fflate 0.7.4 → 0.7.5`, `esbuild 0.28.0 → 0.28.2`와 esbuild 플랫폼 패키지를 lockfile에 반영했다. 앱 manifest의 범위와 직접 버전은 유지했다. `fflate` 행이 제거됐고 esbuild 행에는 구형 개발 서버 권고만 남았다. `dependencies/fresh-audit-all.json`, `fresh-audit-prod.json`, `candidate-audit-all.json`, `candidate-audit-prod.json`.

| 기준 감사 행·버전 | 권고·영향 및 의존 관계 | 해결 판단 |
| --- | --- | --- |
| `fflate 0.7.4` | Moderate [GHSA-px8p-9vwx-vf98](https://github.com/advisories/GHSA-px8p-9vwx-vf98), `>=0.7.0 <0.7.5`. Vinext → `@vercel/og` → Satori → `@shuding/opentype.js`의 글꼴 처리 경로. 수정 `0.7.5`. | `PATCHED`. 기존 `^0.7.3` 범위 안에서 수정. |
| `esbuild 0.18.20`, `0.28.0` | [GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99) Moderate, 개발 서버 `<=0.24.2`, 수정 `0.25.0`. [GHSA-g7r4-m6w7-qqqr](https://github.com/advisories/GHSA-g7r4-m6w7-qqqr) Low, Windows `>=0.27.3 <0.28.1`, 수정 `0.28.1`. npm 행은 최대 심각도 Moderate. | `0.28.2`로 Windows 권고 `PATCHED`. `0.18.20`은 개발 서버 미사용 근거로 `NOT_AFFECTED_WITH_EVIDENCE`를 현행 실행에만 적용. |
| `@esbuild-kit/core-utils 3.3.2` | 간접 Moderate 행. `~0.18.20` esbuild 개발 서버 권고를 상속한다. 실제 사용은 로더의 변환 API다. | 노출 전제 없음. 기존 호환 범위에는 수정판이 없으며 강제 교체는 보류. |
| `@esbuild-kit/esm-loader 2.6.5` | 간접 Moderate 행. `core-utils → esbuild`로 연결되는 모듈 로더. | 같은 개발 서버 미사용 근거 적용. |
| `drizzle-kit 0.31.10` | 직접 개발 의존성 Moderate 행. `esm-loader → core-utils → esbuild`. `db:generate`의 개발 CLI 경로. | 같은 개발 서버 미사용 근거 적용. npm이 제시하는 비호환 다운그레이드는 보류. |
| `satori 0.16.0` | 간접 Moderate [GHSA-wx4j-mvgx-mqwp](https://github.com/advisories/GHSA-wx4j-mvgx-mqwp), `>=0.0.27 <0.33.5`, 수정 `0.33.5`. 프로젝트에 `next/og`·`ImageResponse` 소비 라우트가 없다. | 현행 실행 경로 `NOT_AFFECTED_WITH_EVIDENCE`. `@vercel/og`가 구버전을 정확히 고정하므로 강제 해석은 보류. |
| `@vercel/og 0.8.6` | 간접 Moderate 행. Satori 권고를 상속하는 Vinext 선택적 OG 렌더러. | 현재 앱의 OG 기능 비사용. 호환 수정판 적용은 보류. |
| `vinext 0.0.50` | 직접 개발 의존성 Moderate 행. `@vercel/og → satori` 권고를 상속. 프레임워크 코드 자체는 Worker에 쓰이며 해당 취약 기능의 진입점은 없다. | 기존 프레임워크 유지. npm이 제시하는 묶음 메이저 전환은 보류. |

프로젝트 `dev`는 Vinext·Vite를 사용한다. Rhythm 테스트는 esbuild 빌드 API를 사용하며 esbuild 개발 서버를 실행하는 앱·CI 경로는 찾지 못했다. 보호하는 환경은 현재 체크아웃의 실행 방식이다. 외부 작업에 해당 API나 렌더러를 사용하는 환경은 별도 확인이 필요하다. 패키지에 남은 경고는 유지하고 사용자 위험 수용으로 처리하지 않았다. Phase 4에 기록한 npm 바깥의 Vinext 권고 및 운영 버전 `UNKNOWN`도 그대로 추적한다. [Phase 4 공식 권고 분석](FINAL_STABILIZATION_PHASE_4.md).

## D. Watch Pad 음원 권리

| 공개 상대 경로 | 크기 B | SHA-256 | 소스 포맷 | Edge 디코딩 길이 |
| --- | ---: | --- | --- | ---: |
| `public/assets/mp3/hihat.mp3` | 9,195 | `fca6405e400cd0ff3e827974c3b8a387d95978400b49b5c15587e4fa7c160db1` | MPEG-1 Layer III · 256kbps · 44.1kHz · 스테레오 | 0.28733초 |
| `public/assets/mp3/kick.mp3` | 17,664 | `6d5c17f3ca69cee54cd625c4186b5ef60aa50ad8847c63aa4967fc6c75ebb9f5` | MPEG-1 Layer III · 256kbps · 48kHz · 스테레오 | 0.552초 |
| `public/assets/mp3/snare.mp3` | 48,384 | `17b565f81167b15a3021f34e44de64bddd42ce940fa6c4b3e3ed194937dace51` | MPEG-1 Layer III · 256kbps · 48kHz · 스테레오 | 1.512초 |

세 파일은 `8bbc9b300bd6c001f08ff7cc18555c0370583d2e`에서 바이너리로 추가됐다. 기존 `WatchGroup.tsx`에서 사용자 타격의 샘플과 합성 폴백을 정의하지만 앱 내 호출자·importer를 찾지 못했다. Phase 4 클라이언트 JS에 세 MP3 경로가 없으며 Worker의 문자열은 정적 자산 목록이었다. 운영 홈에서도 제시된 Watch 플레이어 흔적을 확인하지 못했다. 반면 운영은 `/assets/mp3/...` 세 경로에 `200 audio/mpeg`를 반환했고 파일 바이트는 로컬 원본 및 기존 빌드와 모두 일치했다. 트래픽 로그를 확인할 수 없어 모든 외부 소비 경로의 부재는 검증하지 못했다. [기존 보호 의도와 검사](TESTING.md).

파일별 원본·저작자·Attribution·권리 문서가 없으며 상업 이용, 앱·웹 동기화, 스트리밍·다운로드 재배포, 편집·재인코딩 및 표시 의무는 세 파일 모두 `UNKNOWN`이다. Drum Studio 18개 샘플의 별도 CC0 근거는 이 파일에 적용할 수 없다. 원본과 공개 URL을 보호했다. 배포 전 동일 음원에 대한 원본 출처·권리 증빙을 확보하거나, 외부 소비 관계를 확인하고 공개 제외 또는 권리가 확인된 대체 소스를 별도 승인한다. [Drum Studio 소스와 라이선스](DRUM_AUDIO.md).

## E. 개인정보 고지와 Contact

운영 HTTP·HTTPS 홈의 SSR Contact에는 이름이 있는 `appId`, `subject`, `email`, `message` 필드 네 개와 action 미지정 기본 GET이 있었다. 운영 CSP `form-action` 제한은 관찰되지 않았다. 초기 창은 운영과 로컬 모두 `hidden`·`inert`로 제공된다. 제출 핸들러가 정상 작동하지 않는 상태에서 양식이 조작 가능해질 때 생기는 조건부 노출이며, 실제 제출이나 유출 여부는 확인되지 않았다. 운영 보호 조치의 결손은 직접 확인했다.

로컬에서는 JavaScript를 끈 Edge에서 네 필드의 `FormData` 직렬화 키 0개와 `form-action 'none'`을 확인했다. 별도 격리 컨텍스트에서 합성 긴 초안이 전부 표시·복사됐고 저장소나 네트워크에 문의 내용을 남기지 않았다. 짧은 초안은 기존 고정 수신자와 독립 subject/body 인코딩을 검증했다. 자동 테스트에서 사용한 클립보드는 스텁이며 실제 메일 발송은 0건이다. 사용자가 메일을 보내면 이메일 서비스와 수신자가 처리한다.

웹사이트 데이터는 언어 선택의 브라우저 저장·사이트 쿠키, 테마·글자 크기·위젯, 게임 진행·설정·기록, Drum 연주 이벤트, 세션 탐색 마커로 구분했다. 게임과 Drum 데이터는 브라우저에 남는다. 로케일 쿠키는 최대 365일로 구성됐다. 앱스토어 화면을 열면 Apple·Google 이미지 CDN 요청이 발생할 수 있다. 브라우저와 소스 표본에서 별도 분석·광고 SDK 및 사이트 IndexedDB 사용을 확인하지 않았으며, Cloudflare 운영 로그·트래킹 설정·메일 보관 기간은 `UNKNOWN`이다. 기존 모바일 앱별 안내를 유지한다.

[웹사이트 개인정보 고지 검토안](WEBSITE_PRIVACY_NOTICE_DRAFT.md)에 한국어·영어·일본어·중국어 간체·번체 문안을 마련했다. 기술 사실을 독립 검토하고 문의 양식과 계정 삭제의 복사 동작 차이를 반영했다. 공개 전에 운영 주체 표시, 적용일, 실제 Cloudflare 처리 항목·저장·내보내기·보관 기간, 문의 수신 후 삭제 절차와 법적 조건의 승인 및 Contact 배포 확인이 필요하다. [Cloudflare Workers 로그](https://developers.cloudflare.com/workers/observability/logs/workers-logs/#invocation-logs).

## F. 릴리스 차단 목록

| ID · 등급 | 증거와 현재 상태 | 운영 배포 판단 |
| --- | --- | --- |
| OPS-01 · P1 | 활성 Worker·RSC·Next 및 배포 SHA `PRODUCTION_UNKNOWN`. 공개 React 표식과 헤더 차이는 증거 범위를 제한해 해석한다. | 서버 권고 판단에 필요한 읽기 전용 근거 확보. 실제 Critical 영향 확인 시 별도 승인된 최소 보안 배포 검토. |
| OPS-02 · P1 | 공개 HTTP 200·별칭 HTTP 잔존. 로컬 Worker 정규 호스트 308과 정적 자산 우선 라우팅 확인. | apex 엣지 HTTPS 정책을 별도 승인 후 검증해야 함. |
| PRIV-01 · P1 | 운영 Contact 기본 GET 직렬화 보호 결손. 로컬 방어와 비제출 확인. | 운영 기준 버전에서 좁은 Contact 패치를 우선 검토. 적용 전 이용자 고지에 로컬 동작을 운영 사실로 게시하지 않음. |
| LIC-01 · P1 | Watch 세 파일 실제 공개 배포와 권리 `UNKNOWN`. 현재 앱 호출 경로 없음. | 출처·권리 증명 또는 안전한 공개 제외·대체 승인 필요. |
| PRIV-02 · P1 | 웹사이트 개인정보 고지 5개 언어 검토안 작성. 현재 운영 설정·정책 검토 필요. | 사실관계와 최종 문구 승인 후 별도 반영. |
| DEV-01 · P2 | 남은 개발 패키지 감사 행과 비노출 실행 근거 기록. | 운영 의존성 경고 0. 강제 프레임워크 교체 없이 개발 트리 잔여 항목을 추적하며, 사용 방식 변경 시 재평가. |
| QA-01 · P2 | 물리 macOS 및 모바일 기기 `NOT_TESTED`. | Phase 7 교차 플랫폼 검증으로 인계. |

공개 요청에서 P0 운영 취약점이나 사용자 데이터 유출을 입증한 증거는 없었다. 운영 트래픽·로그·버전 접근 제한 때문에 이 판단에 범위가 있다.

## G. 검증과 전달

| 검사 | 결과 |
| --- | --- |
| 격리 클린 설치·의존 트리 | `npm ci --ignore-scripts`, `npm ls` 통과. 설치 패키지 509개. 최종 lockfile SHA-256 `8a51fe9571d04d3f3a8074a9870b70d92a98d5aec9f0db1c5d4b4cad7ee846bd`로 대조. |
| 프로덕션 빌드·실행 번들 | 902,148,586 B, Phase 4보다 5,568 B 감소. JS 86개를 스캔해 Worker의 RSC edge `19.2.9`와 `19.2.0–19.2.8` 버전 표식 0개 확인. 앱의 렌더 경로에는 esbuild·OG·Satori·fflate의 패키지 경로 표식이 없었다. |
| SSR·TypeScript·집중 단위 | SSR 32/32, TypeScript 통과, Contact·별칭·오디오/BGM 정책 14/14. |
| 최종 Worker 루프백 | 10/10. HTML CSP·nonce, 지원·개인정보·계정 삭제, 세 별칭의 쿼리와 정적 헤더를 확인하고 전용 임시 서버를 종료했다. |
| 기존 로컬 Edge | JavaScript 끈 Contact 직렬화 0필드, 긴 초안 전체 복사·저장/외부 요청 0, nonce 2회 일치/상이, Watch 오디오 3개 디코딩. |

기존 [3014 미리보기](http://127.0.0.1:3014/)의 프로세스와 설치 트리를 보존했다. 변경 잠금 파일은 별도 프로덕션 빌드로 검증했다. Phase 3 성능 측정과 전체 브라우저 조합을 반복하지 않았다. 증거는 `outputs/stabilization-phase4-1/`의 `http-matrix.json`, `extra-aliases.json`, `public-corroboration.json`, `worker-access.json`, `focused-browser.json`, `candidate-runtime.json`, `focused-unit.log`, `dependencies/`에 있다.

| 로컬 커밋 | 변경 |
| --- | --- |
| `6ab279e` | `fflate`·`esbuild`의 호환되는 lockfile 패치 |
| `58254ed` | 웹사이트 개인정보 고지 다섯 언어 검토안 |
| 이 보고서의 커밋 | 실제 운영 응답 비교, 배포 차단 목록과 인수인계 |

역할은 `sol-high` 의존성 검증, `luna-medium` 음원 조사, `sol-extra-high` 독립 개인정보·보안 검토를 호출했다. 관리자 쪽 실제 제공자 추론·Fast Mode·청구 토큰은 `UNKNOWN`이며 사용자 설정 변경은 0회다. Graft 구조 검사는 6/6이고 확인된 읽기 절감 추정은 15,243토큰이다. RTK `1.3.0`으로 Git 상태를 확인했다. 최종 HEAD는 이 보고서를 남긴 커밋이다. Git Push·운영 배포·Cloudflare 운영 설정 변경 0회. Phase 5는 `NOT_STARTED`다.
