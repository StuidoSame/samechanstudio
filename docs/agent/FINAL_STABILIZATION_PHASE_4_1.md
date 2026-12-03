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

역할은 `sol-high` 의존성 검증, `luna-medium` 음원 조사, `sol-extra-high` 독립 개인정보·보안 검토를 호출했다. 관리자 쪽 실제 제공자 추론·Fast Mode·청구 토큰은 `UNKNOWN`이며 사용자 설정 변경은 0회다. Graft 구조 검사는 6/6이고 확인된 읽기 절감 추정은 15,243토큰이다. RTK `1.3.0`으로 Git 상태를 확인했다. Phase 4.1 종료 HEAD는 `96f83a0`이다. Git Push·운영 배포·Cloudflare 운영 설정 변경 0회. Phase 5는 `NOT_STARTED`다.

## H. Phase 4.2 실행 준비

2026-12-03 KST · `WEBSITE_PHASE_4_2_USER_ACTION_REQUIRED`. 시작 `main` `96f83a09ca4ae040ab7045d5259c65e2d5e358ae`, 작업 트리 깨끗함. fetch 후 `origin/main` `04146b6c8a5e51756bb9138091cfef47397ab0c8` 대비 54개 앞섬·0개 뒤처짐. 로컬이 앞서 있어 pull을 적용할 원격 커밋이 없었다.

### H.1. Cloudflare 조회에 필요한 증거

저장소 래퍼로 Wrangler `4.92.0`의 `whoami --json`, `login --help`, `login --scopes-list`와 `deployments status --json`, `versions view --json` 지원을 확인했다. 인증 상태는 `not-authenticated`였다. OAuth 목록에서 Worker 메타데이터 조회에 필요한 `workers_scripts:read`·`workers_routes:read` 범위는 확인되지 않고 해당 쓰기 범위가 제공된다. `account:read`·`user:read`·`zone:read`만으로는 Worker 배포를 조회할 권한을 확보하지 못한다. 별도로 Cloudflare API와 Dashboard 계정 역할에는 Workers Metadata Read-Only 등 읽기 권한이 있다. 이번에는 Dashboard 증거 제공을 요청했으며 로그인이나 토큰 발급을 실행하지 않았다. [Wrangler OAuth 옵션](https://developers.cloudflare.com/workers/wrangler/commands/general/#login) · [Workers 접근 권한](https://developers.cloudflare.com/workers/authorization/workers/) · [배포 조회 권한](https://developers.cloudflare.com/api/resources/workers/subresources/scripts/subresources/deployments/methods/list/).

1. 사이트 운영 권한이 있는 계정으로 [Workers & Pages Dashboard](https://dash.cloudflare.com/)에 로그인한다. **Settings → Domains & Routes**에서 `samestudio.kr`에 연결된 Worker 이름·환경·경로를 확인한다. 로컬 `wrangler.jsonc`의 `same-studio-interactive-portfolio`는 검색 단서다.
2. 해당 Worker의 **Deployments**에서 현재 Deployment ID, Version ID별 트래픽 비율, 배포 시각을 확인한다. 버전 상세에 Git SHA가 없으면 해당 배포의 CI 빌드 기록이나 배포 메모에서 SHA와 lockfile 또는 산출물 해시를 찾는다. 운영 Worker 소스와 연결할 수 있는 범위만 공유한다. 계정 식별 정보·토큰·고객 로그·문의 내용은 가린다. [Cloudflare 버전과 배포](https://developers.cloudflare.com/workers/versions-and-deployments/).
3. 이미 적절한 조회 권한이 있는 CLI 세션이 준비된 경우, 확인된 Worker 이름과 환경을 사용해 프로젝트 래퍼로 `deployments status --json` 및 `versions view <version-id> --json`을 조회한다. 환경을 추정하지 않고 확인된 곳에만 `--env`를 쓴다. 이번 세션에서 운영 계정·Worker·환경·Route·Deployment·Version ID·비율·시각·SHA는 확인되지 않아 `PRODUCTION_UNKNOWN`이다.

초기 상태는 Phase 4.1의 공개 응답을 기준으로 한다. 당시 apex HTTP가 200을 반환했고 HTTPS Contact에도 기본 GET 직렬화 가능 필드 4개가 있었으며, 공개 클라이언트 React 표식은 `19.2.6`이었다. 초기 Contact는 닫혀 있고 `inert` 상태였다. 제출 핸들러가 작동하지 않는 채로 폼이 사용 가능해지는 경우에 보호가 부족하다. 실제 고객 데이터 유출이나 서버 RSC 영향은 입증되지 않았다.

작업 도중 원격 `main`이 `96f83a0`으로 변경됐다. `origin/main` reflog에 `update by push`가 기록됐고 `ls-remote`에서 같은 SHA를 재확인했다. 이번 작업에서 실행한 Push는 0회다. GitHub에서 해당 SHA의 push 워크플로 실행과 결합 상태 항목은 각각 0개였다. 원격 갱신 뒤 홈페이지 HTTP HEAD와 HTTPS GET만 추가 확인했다. HTTP는 여전히 `200` 및 `Location` 없음, HTTPS 홈은 CSP 없이 기본 GET 직렬화 가능 Contact 필드 4개를 반환했다. 활성 Worker와 소스의 연결은 여전히 Dashboard 증거가 필요하다. `remote-change.json`, `public-check-after-remote-change.json`.

### H.2. 최소 보안 릴리스 조건

운영 기준 SHA와 활성 버전의 대응이 확인되면 그 SHA에서만 별도 로컬 worktree를 준비한다. 이번에는 기준 SHA가 없어 브랜치·worktree·운영 패치 커밋을 만들지 않았다. 로컬 `main`의 54개 선행 커밋 전체를 릴리스 대상으로 잡지 않는다.

| 범위 | 재사용할 근거와 예상 파일 | 적용 게이트 |
| --- | --- | --- |
| Contact 우선 보호 | `6f210e1`의 `app/components/desktop/ContactForm.tsx`, `app/i18n/desktopMessages.ts` 및 해당 검증 선택자. 기존 `contactMailto.ts`의 고정 수신자, 제목 제어문자 제거와 subject/body 개별 인코딩을 재사용한다. 네 필드의 `name`을 제거하고 ID·레이블과 긴 초안 복사를 유지한다. | 배포 기준의 컴포넌트·번역 구조를 매핑한다. 합성 데이터로 비활성 JS 직렬화 키 0, URL·요청·영구 저장에 개인 입력 없음, 5개 언어 인코딩과 기존 mailto/전체 복사 동작을 검증한다. 실제 메일은 보낸 횟수 0회다. |
| Next 및 React RSC | `5f6cdab`의 `package.json`·lockfile에서 실제 적용되는 수정판만 선별한다. 로컬 확인 기준은 Next `16.5.0`, React RSC `19.2.9`, Vite RSC 플러그인 `0.5.38` 및 수정된 내장 사본이다. | 실제 서버 패키지·peer graph를 확인하고 클린 설치, 배포 방식과 같은 빌드, Worker의 실행 RSC 모듈 버전 및 SSR을 검증한다. `6ab279e`의 개발 도구 패치는 긴급 런타임 범위에서 별도 평가한다. |
| CSP·프레이밍 | `3332dbd`의 `worker/index.ts`, `worker/security-policy.ts`, `public/_headers`, SSR 초기 스크립트 경로를 대조한다. nonce CSP를 택하면 `e7947d8`의 같은 출처 manifest 규칙도 포함한다. | 기준 버전이 지원하는 메서드와 인라인 스크립트를 먼저 확인한다. 전역 GET/HEAD 제한은 활성 API가 없는 것이 확인된 경우에만 적용한다. 반복 응답 nonce 일치와 캐시·프레이밍·manifest·정적 파일·404를 검증한다. |
| 내부 빌드 파일 | `ce8b810`의 `public/.assetsignore`에서 `/.vite/`와 내부 README 3개를 제외하는 규칙을 실제 빌드 입구에서 확인한다. | 배포 후보에서 제외 파일은 404이고 앱 정적 파일은 정상 응답인지 확인한다. 현재 배포 트리가 다르면 실제 공개되는 경로만 제외한다. |
| HTTPS | 아래 apex 엣지 규칙으로 별도 진행 가능하다. Worker만으로는 asset-first 경로 전체에 적용할 수 없다. | 기존 리다이렉트 우선순위, TLS, 별칭·쿼리 보존을 확인하고 개별 승인으로 진행한다. |

운영 RSC·Next의 Critical 영향이 확인되면 전체 리뉴얼의 출시 일정과 별도로 대응한다. 승인 요청에는 운영 버전과 SHA·lockfile, 실제 바뀐 파일·버전·릴리스 커밋, 검증 결과, 예상 영향과 이전 활성 버전을 포함한다. 배포 후 정상 GET·HEAD로 도메인, 활성 버전, SSR/nonce, 별칭·앱별 정책·계정 삭제와 정적 파일을 확인한다. 문제 발생 시 검증된 이전 활성 버전과 정적 청크 호환성을 확인해 복구하고, 복귀로 다시 열린 보안 결손을 기록한다. 운영 SHA를 확보하기 전에는 실제 패치 파일 목록·목표 커밋·배포 승인 요청이 확정되지 않는다. [Worker 롤백과 자산 버전 불일치](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/).

### H.3. apex HTTPS 전환 승인안

기존 프록시 DNS, TLS 인증서와 모드, 현재 Redirect Rules 우선순위를 확인한 뒤 `samestudio.kr`에 한정해 Single Redirect의 초안을 준비한다. 검토된 조건은 `(http.host eq "samestudio.kr" and not ssl)`, 대상은 `concat("https://samestudio.kr", http.request.uri.path)`, 쿼리 보존은 켜기다. 승인된 시험은 307로 시작한다. 홈·정적 자산·지원·앱별 정책·약관·계정 삭제·별칭이 경로와 중복 쿼리를 보존하며 HTTPS 최종 주소에 도달하면 308을 검토한다. 리다이렉트 루프나 경로 유실이 발생하면 추가한 규칙만 비활성화한다. zone-wide Always Use HTTPS 및 광범위한 HSTS는 적용 대상으로 잡지 않았다. [Cloudflare 규칙 설정](https://developers.cloudflare.com/rules/url-forwarding/single-redirects/settings/) · [asset-first](https://developers.cloudflare.com/workers/static-assets/binding/#run_worker_first).

### H.4. Watch Pad 공개 제외 승인안

Phase 4.1 기준 공개 응답으로 `hihat.mp3`, `kick.mp3`, `snare.mp3`의 전송과 원본 일치를 확인했다. 당시 활성 UI 호출자는 발견되지 않았고 세 파일의 권리 증빙은 없었다. 별도 권리 자료가 제공되지 않으면 원본을 그대로 둔 채 공개 배포 목록에서 세 경로만 제외하는 방안을 적용 후보로 삼는다.

- 승인 후 실제 릴리스의 `public/.assetsignore` 또는 배포 자산 루트의 같은 규칙에 `/assets/mp3/hihat.mp3`, `/assets/mp3/kick.mp3`, `/assets/mp3/snare.mp3`를 각각 추가한다. 이전 단계에서 실제 앱 호출자를 찾지 못했으므로 UI 변경은 기본 범위에서 제외한다. 릴리스 기준 소스에서 Watch 사용이 발견되면 기존 합성 폴백 등 권리 의존을 없앤 동작을 별도 검토·승인한다.
- 업로드할 자산 목록과 세 직접 URL의 GET·HEAD가 404 또는 승인된 차단 응답을 반환하는지 격리 검증한다. Drum CC0 음원, Rhythm 코드·차트, Watch 원본 파일과 Git 이력의 보존을 확인한다. 운영 전환 후에도 구버전에 트래픽이 있거나 다른 공개 도메인·버전 주소에서 접근 가능하면 해당 경로를 함께 확인한다. asset-first에서 Worker 가드만으로는 기존 정적 파일을 차단할 수 없다.
- 권리 보류 중인 파일이 운영 캐시에서 계속 응답하면 적용된 키·호스트·변형 URL을 확인해 별도 승인으로 해당 URL만 무효화한다. 기존 브라우저 캐시와 이미 받은 사본은 회수할 수 없다. 버전 롤백 시 파일이 다시 공개되지 않도록 별도 승인한 엣지 차단을 유지하거나, 동일 제외를 포함한 복구 빌드를 사용한다. [정적 자산 제외 규칙](https://developers.cloudflare.com/workers/static-assets/binding/#ignoring-assets) · [Cloudflare 단일 파일 캐시 제거](https://developers.cloudflare.com/cache/how-to/purge-cache/purge-by-single-file/).

읽기 전용 로컬 검증에서 Wrangler 4.92.0과 같은 제외 매처를 Phase 4.1 빌드 자산 643개에 적용했다. 기존 제외 7개에서 후보 10개가 됐고 새 제외 목록은 지정한 MP3 세 개와 정확히 같았다. 합성 자산의 매처 검증도 6/6 통과했다. 같은 후보 규칙을 격리 Worker에 적용해 GET·HEAD 12/12를 확인했다. 제외한 세 경로는 404, 보존 대상으로 만든 Watch 원본·Drum·Rhythm 대조 파일은 200이었다. 테스트 Worker는 종료했다. 결과는 `outputs/stabilization-phase4-2/audio/manifest-inventory-verification.json`과 `fixture-runtime.json`에 있다. 운영 자산을 공개 목록에서 제외하는 변경은 승인 대기다.

### H.5. 개인정보 고지 승인 및 잔여 경고

[기존 다섯 언어 검토안](WEBSITE_PRIVACY_NOTICE_DRAFT.md#공개-승인-항목)의 한국어 기준 문안과 번역을 유지하고, 게시 전 확인할 정책과 실제 적용 범위를 추가했다. 적용 후보는 `/privacy/`의 Studio 범위다. Cloudflare 운영 로그 항목·샘플링·보관·접근·내보내기, 메일 수신 후 처리·보관·삭제 절차, 운영 주체·시행일과 최종 문구를 별도로 확정한다. 기존 앱별 정책과 PULTO의 정책 링크·앵커는 그대로 유지한다. 적용 시 다섯 언어의 SSR과 향상 화면에서 Studio에만 나타나는지 검증한다.

Phase 4.1에서 감사·빌드한 잠금 파일 SHA-256 `8a51fe9571d04d3f3a8074a9870b70d92a98d5aec9f0db1c5d4b4cad7ee846bd`가 현재와 같다. 기존 감사 결과를 재사용해 전체 Critical·High 0, 개발 Moderate 7행, 운영 그래프 0행을 기록했다. `esbuild 0.18.20`의 잔여 경고와 상위 Drizzle 로더 3행은 개발 서버를 실제 호출하지 않는 경로로 평가했다. `satori 0.16.0`, `@vercel/og 0.8.6`, `vinext 0.0.50`의 3행은 앱에 OG 진입점이 없고 선택적 개발 트리에서 상속한 경고다. 공식 수정 가능 범위와 현재 고정 조건은 [Phase 4.1 감사표](#c-남은-개발-의존성-권고)에 있다. 개발·CI에서 두 기능을 사용하기 시작하면 도달성을 다시 판단한다. 위험 수용은 별도 승인 대기이며 새 강제 업데이트는 0건이다.

### H.6. 최종 릴리스 차단 목록

| 범주 | 실제 증거와 상태 | 다음 행동·차단 조건 |
| --- | --- | --- |
| `LOCAL_RESOLVED` | 같은 lockfile의 클린 설치·Worker RSC `19.2.9`, SSR 32/32·집중 단위 14/14·루프백 10/10, 로컬 Contact 직렬화 0과 긴 초안 전체 복사 증거 재사용. | 새 운영 SHA에서 해당 범위를 다시 검증한다. |
| `PRODUCTION_ACTION_REQUIRED` | Wrangler 인증 없음, 활성 Worker·운영 기준 SHA `PRODUCTION_UNKNOWN`. 기존 공개 HTTP 미전환 및 Contact 보호 결손. | 사용자 Dashboard 증거 확보 후 필수 패치를 분리한다. apex HTTPS 적용과 실제 보안 배포는 각각 별도 승인한다. |
| `USER_APPROVAL_REQUIRED` | Watch Pad 권리 미확인, 고지 초안 5개 언어, 실제 운영 로그·문의 보관 미확정. | 권리 증빙 또는 원본 보존형 공개 제외 승인, 고지 사실·문안·게시 승인. 이 항목은 최종 공개 릴리스의 차단 조건이다. |
| `VERIFIED_RESIDUAL_RISK` | 개발 Moderate 7행. 현행 사용 경로와 완화 근거 있음. | 위험 수용은 승인 대기. 사용 방식이 바뀌거나 호환 패치가 나오면 재평가한다. |

설치된 Wrangler의 기능과 인증을 새로 확인하고, 현재 잠금 파일을 기존 검증본과 대조했다. 제품 소스에 변경이 없어 전체 빌드나 전체 통합 QA는 반복하지 않았다. 증거는 `outputs/stabilization-phase4-2/wrangler-readiness.json`, `evidence-reuse.json`과 기존 Phase 4.1 자료에 있다. 호출 역할은 `sol-high` 최소 릴리스 설계, `luna-max` 음원 제외 검증, `sol-extra-high` 개인정보·인증 독립 검토다. 관리자 실제 제공자 추론·Fast Mode·청구 토큰은 `UNKNOWN`이며 설정 변경은 0회다. RTK 1.3.0, Graft 구조 확인 및 위임 검토에서 확인된 읽기 절감 추정 14,804토큰을 기록했다. Git Push·운영 배포·Cloudflare 설정 변경 0회, Phase 5 `NOT_STARTED`.

로컬 커밋 `715a517`은 개인정보 승인표다. 이 보고서와 상태 문서는 별도 커밋으로 기록한다. 최종 HEAD는 Git에서 확인한다.
