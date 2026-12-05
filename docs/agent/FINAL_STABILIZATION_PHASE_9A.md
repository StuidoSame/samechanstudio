# SAME STUDIO Phase 9A · 최종 릴리스 준비

2026-12-05 KST · `WEBSITE_PHASE_9A_USER_ACTION_REQUIRED` · `PRODUCTION_RELEASE_BLOCKED`

## 배포 차단 후속 · 최신 기록

Watch Pad MP3 3개에 대한 웹사이트 공개 제외 승인을 받았다. 검증 후보는 `9c3eee3a5ed6caf9b335614119995efa9e9e4736`이다. 잠금 파일 SHA-256은 `e617c784d631d70c9d670c66e49f7e4900c95290156efe6bb64baffdc52f14ca`이고, 앱 소스 변경은 `public/.assetsignore`의 경로 3줄이다. 워크스페이스의 Vite `8.0.13`은 그대로 두고, 이전 격리 설치의 Vite `8.1.7`, Next `16.5.0`, 직접 RSC `19.2.9`, Vite RSC 플러그인에 포함된 별도 RSC `19.3.1`을 대조해 재사용했다. [검증 후보 미리보기](http://127.0.0.1:3028/).

새 생산 빌드와 Wrangler dry run이 통과했다. 빌드 매니페스트 SHA-256은 `117307445624aa2d2a5168787691d3121e2c78da84d7e92710f4d97f40cc4a2b`다. Worker는 비압축 `2,613.85 KiB`·gzip `630.85 KiB`, 정적 배포 대상은 636개·`899,060,822 B`다. 같은 빌드에 이전 규칙과 승인된 규칙을 적용한 결과, 세 Watch 경로만 제외됐다. 로컬 GET·HEAD 12/12에서 세 파일은 308 뒤 404, Drum·Rhythm 런타임 제어 파일 3개는 200을 확인했다. Drum 자산 20개의 해시, 세 원본 MP3와 Git 이력은 그대로 유지했다. `WatchGroup`은 운영 진입점에서 참조되지 않아 UI 변경이 필요 없었다. 기존 운영 URL·캐시는 승인된 배포 후 별도로 확인한다. 증거는 `outputs/final-release-closure/`의 `build-evidence.json`, `build-manifest.json`, `dry-run/cli.log`, `watch/runtime-http-check.json`이다. [Cloudflare 자산 제외 규칙](https://developers.cloudflare.com/workers/static-assets/binding/#ignoring-assets).

### 운영자 인증 및 남은 승인

Wrangler `4.92.0`은 미인증 상태다. 터미널에서 저장소 루트 기준으로 아래 두 줄을 실행하고, 브라우저에서 운영 계정을 선택한 뒤 표시되는 권한을 검토하고 동의한다. 인증 완료 여부만 공유한다. 토큰·비밀번호·OAuth 링크와 콜백 내용은 로컬에 둔다. 이 버전의 OAuth 범위는 Worker 조회 전용 권한을 제공하지 않으므로 조회만 필요한 운영자는 Dashboard의 읽기 전용 권한으로 자료를 확인할 수 있다. [Wrangler 로그인](https://developers.cloudflare.com/workers/wrangler/commands/general/#login) · [Workers 읽기 권한](https://developers.cloudflare.com/workers/authorization/workers/).

```powershell
Set-Location outputs/stabilization-phase9a/release-preview
node scripts/with-wrangler.mjs wrangler login
```

| 항목 | 현재 상태 | 필요한 사용자 행동 | 해결 조건과 이후 작업 | 배포 차단 |
| --- | --- | --- | --- | --- |
| 운영 Worker·버전·GitHub 자동 배포 | `USER_ACTION_REQUIRED` · CLI 미인증. 운영 Worker·서버 Next/RSC·배포 SHA 미확인. 공개 Contact 보호는 Phase 9A 증거를 재사용한다. | Wrangler 인증을 완료하거나 Dashboard에서 `samestudio.kr`의 Worker·환경, 전체 활성 Version ID·트래픽·시각, 연결 SHA 또는 빌드 기록 및 자동 트리거·운영 브랜치를 제공한다. | 관리 증거가 있으면 해당 운영 대상만 읽기 전용으로 대조하고 서버 패치 근거를 확인할 수 있다. | 예 |
| HTTPS·Observability | `PRODUCTION_ACTION_REQUIRED` · HTML은 HTTPS 전환, 일부 정적 URL은 HTTP 200. 실제 운영 로그 설정은 미확인이다. | Dashboard의 도메인 연결·HTTPS/TLS·규칙 순서·Observability 증거를 제공한다. 확인 후 필요한 정책 변경을 별도로 승인한다. | 관리 설정과 기존 공개 응답을 검토한다. 필요한 운영 수정은 별도 승인에 따라 진행하고 직접 URL로 확인한다. | 예 |
| Watch Pad 음원 | `LOCAL_RESOLVED` · 공개 제외 승인, 후보의 세 경로 제외 및 직접 URL 검증 완료. | 공개 제외 승인 완료. | 승인된 운영 반영 후 이전 버전·직접 URL·캐시 재노출 여부를 확인한다. | 해소 |
| 개인정보 고지 | `USER_ACTION_REQUIRED` · 정책 사실과 문안의 공개 승인 대기. 다섯 언어 초안에 로컬 저장 구조를 반영했다. | 실제 Workers 로그 수집·보관·내보내기, 문의 메일 접근·보관·삭제, 운영 주체·시행일을 확인하고 문안 공개를 승인한다. | 확인된 사실로 다섯 문안을 정리한 뒤 승인된 문안을 Studio 웹 고지에 반영하고 검증한다. | 예 |
| Mac·모바일·스크린 리더·청취 | `NOT_TESTED` · 번들 복원과 후보·잠금 파일 대조 완료. | 전달 방식을 정하고 실제 기기와 청취·보조 기술 결과를 제공한다. | [번들](PHASE_7_MAC_HANDOFF.md#phase-9a-후보-전달)의 동일 후보로 물리 기기 잔여 항목을 확인할 수 있다. | 예 |
| IndexedDB 복구 | `USER_ACTION_REQUIRED` · 구버전과 신규 IndexedDB 기록은 별도로 유지된다. | 최신 저장 구조와 보안 패치를 유지하는 복구 기준을 승인한다. | 동일 Origin·프로필과 두 저장소를 보존한다. 호환 버전이 확인되면 해당 버전으로, 그렇지 않으면 fix-forward로 복구한다. | 예 |
| 개발 의존성의 잔여 위험·최종 배포 | `USER_ACTION_REQUIRED` · 기존 감사의 운영 0건 및 전체 High·Critical 0건을 재사용한다. 개발용 Moderate 7행은 승인 대기다. | 잔여 위험의 수용 조건과 최종 SHA, 자동 배포가 연결된 경우 push의 효과까지 명시적으로 승인한다. | 선행 차단을 해결하고 최종 환경과 산출물을 대조한 뒤 승인된 실행 경로를 확정한다. | 예 |

Phase 0–9A 전체 검사와 공개 운영 검사를 반복하지 않았다. Push·Cloudflare 운영 설정 변경·배포·소스 외부 전송 0회. Phase 9B는 승인 대기다. 원격을 fetch한 뒤 변경 수신이 필요한 커밋이 없어서 기존 로컬 이력을 유지했다.

### 최종 배포 환경 확인 절차

1. 승인으로 제품 소스가 바뀌면 먼저 새 후보를 확정한다. 최종 배포 환경의 별도 작업 폴더에서 `git rev-parse HEAD`와 `package-lock.json` SHA-256을 후보 기록과 대조한다. PowerShell은 `Get-FileHash -Algorithm SHA256 package-lock.json`, macOS는 `shasum -a 256 package-lock.json`을 쓴다.
2. 승인된 후보의 잠금 파일로 `npm ci --ignore-scripts`를 실행한다. [Mac 전달 절차](PHASE_7_MAC_HANDOFF.md#phase-9a-후보-전달)의 명령으로 실제 Vite·Next·직접 RSC·내장 RSC를 읽고 `@vitejs/plugin-rsc`가 `0.5.38`인지 확인한다. 내장 RSC는 잠금 파일의 무결성 값으로 검증한 플러그인 배포본에서 재현한다. [내장 RSC 수정 근거](FINAL_STABILIZATION_PHASE_4_1.md).
3. `npm run build` 후 운영 자격이 없는 격리 셸에서 `node scripts/with-wrangler.mjs wrangler deploy --config dist/server/wrangler.json --dry-run --outdir <local-directory>`를 실행한다. 생성 설정의 Worker 진입점과 정적 자산 디렉터리를 확인하고, Worker 크기·정적 자산 목록과 해시·Watch 세 경로 제외를 기록한다. 해시가 다르면 빌드 입력과 산출물 차이를 확인한 뒤 최종 승인을 요청한다.

## 최초 Phase 9A 기준과 변경

`samechanstudio` 저장소의 `main`에서 시작했다. 시작 HEAD `860bd81b5741a7a69f57b6b9578330ab2b8183c9`, fetch 후 `origin/main` `0597d502f7fde99032f9dad809ea82e1905061f1`, 앞섬 10·뒤처짐 0, 작업 트리는 깨끗했다. pull로 적용할 원격 커밋이 없었다. 이전 안정화 커밋을 보존했다. Git push·Cloudflare 운영 변경·배포·검색 도구 변경 0회. [Phase 8 검증](FINAL_STABILIZATION_PHASE_8.md).

이번 재감사에서 확인한 Vite 개발 서버 권고 `GHSA-p4f5-76q4-ffq7`의 수정 버전 `8.1.7`로 직접 고정값을 올렸다. 변경은 `package.json`과 `package-lock.json`이며 Rolldown `1.1.8`을 유지한다. 이 권고의 대상은 네트워크에 노출된 Vite 개발 서버다. 운영 Worker 영향은 확인된 서버 버전과 실행 경로로 별도 판단한다. 새 잠금 파일을 정리한 뒤 공식 게시 권고도 별도로 대조했다. [Vite 권고](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7) · [공식 수정판](https://github.com/vitejs/vite/releases/tag/v8.1.7).

## 최초 동결 후보와 배포 dry run

| 항목 | 실측 |
| --- | --- |
| 후보 SHA | `e91b0ca9f896149f97b711d89ef47a6fa5d65182` (`main`). 이번 제품 변경은 Vite 고정과 해당 잠금 항목이다. 권리·고지 등 승인으로 제품 소스가 바뀌면 새 SHA를 별도로 동결한다. |
| 실행 및 잠금 파일 | Node `24.14.1`, npm `11.11.0`; Lockfile SHA-256 `e617c784d631d70c9d670c66e49f7e4900c95290156efe6bb64baffdc52f14ca`. 격리 `npm ci --ignore-scripts`와 생산 빌드 성공. 실제 설치 Vite `8.1.7`, Rolldown `1.1.8`, Vinext `0.0.50`, Wrangler `4.92.0`, Next `16.5.0`, Vite RSC `0.5.38`, React·React DOM·React RSC `19.2.9`가 lockfile과 일치했다. 저장소 루트에 남아 있던 Vite `8.0.13`은 검증 후보에서 제외했다. |
| 산출물 정체성 | 소스와 격리 사본 848개 경로 SHA-256 일치. 생산 `dist` 714개 파일, `902,428,844 B`. 파일별 매니페스트 SHA-256 `455150d4244f22a14ee3700da3734ee219ee10ef32d341408262590b528359aa`. [로컬 미리보기](http://127.0.0.1:3027/). |
| 배포 설정 | Vinext와 Cloudflare Vite 플러그인이 생성한 `dist/server/wrangler.json`, Worker `index.js`, 정적 `../client`, `nodejs_compat` 및 `2026-05-22`, `ASSETS`·`IMAGES`. 생성 설정의 일반 변수, Secret Store·D1·R2 바인딩, 명시 라우트는 0개이며 관측 설정은 활성화됐다. 격리 사본에 환경 파일을 넣지 않았다. Dashboard 관리 변수 이름과 `keep_vars` 적용 여부, 별칭·Preview·`workers.dev` 공개 범위와 실제 apex 바인딩을 승인 전에 비교한다. |
| Wrangler dry run | 운영 자격을 전달하지 않은 환경에서 `wrangler deploy --config dist/server/wrangler.json --dry-run --outdir <local-directory>` 종료 코드 0, `--dry-run: exiting now`. Worker `2,606.46 KiB` 비압축·`630.29 KiB` gzip. 업로드·버전 생성 0회. |
| 정적 자산 | Worker 디렉터리와 분리된 `dist/client` 646파일·`899,154,330 B`. Wrangler의 재귀 조회 795항목은 폴더 149개를 포함한다. 기본 메타파일과 생성된 `.assetsignore`를 적용하면 대상은 639파일·`899,136,067 B`, 최대 개별 파일 `5,676,599 B`. 검사 대상인 내부 문서·테스트·환경 파일 이름은 배포 목록에서 0개였다. Watch 세 파일은 현재 포함되며 승인 후 제외 시 예상 636파일·`899,060,824 B`다. 실제 전송량은 원격 자산 재사용 여부에 따라 달라지며 `UNKNOWN`. |
| Cloudflare 공개 한도 | Free/Paid Worker 비압축 `64 MiB`, 정적 파일 수 Free 20,000·Paid 100,000, 개별 파일 `25 MiB`. 후보 실측은 공개 수치 이내다. 실제 계정 플랜·원격 검증·시작 시간 수락은 미확인이다. [Workers 한도](https://developers.cloudflare.com/workers/platform/limits/) · [Wrangler 명령](https://developers.cloudflare.com/workers/wrangler/commands/workers/). |

## 집중 회귀와 성능

| 확인 | 실제 결과 |
| --- | --- |
| 정적 검사·Worker·Contact 단위 | TypeScript 통과, ESLint 오류 0·Phase 8의 이미지 경고 1. SSR 34/34와 Contact 단위 8/8, 합계 42/42. CSP nonce·프레이밍·SSR 리다이렉트·문의 GET 직렬화 0·mailto 인코딩·길이 제한을 확인했다. |
| Windows Edge `158.0.4370.45` | 최종 후보 SEO·URL 집중 9/9, Contact 다섯 언어 5/5 및 페이지 오류 0. 합성 4,104–4,700자 초안은 복사 처리에 전체가 도달했다. 주소·요청·브라우저 영구 저장에 초안이 들어가지 않았고 OS 클립보드는 쓰지 않았다. |
| 성능 대표 표본 | 한국어 제한 모바일 콜드 `1,927,487 B`, CLS `0.00534`, LCP `3.852초`, 인트로 약 `6.90초`, 초기 공유 이미지 요청 0. 기존 물리 환경·게임·장시간·현지화 전체 매트릭스 증거를 재사용했다. |

근거는 `outputs/stabilization-phase9a/`의 `source-hashes.json`, `candidate-build.log`, `build-manifest.json`, `candidate-build-evidence.json`, `candidate-dry-run/cli.log`, `candidate-audit/summary.json`, `candidate-ssr-contact.log`, `contact-browser.json`, `candidate-public-edge.json`, `candidate-performance/report.json`에 있다. 운영 준비 검토는 GPT-6.2 Sol High와 독립 GPT-6.2 Sol Extra High, 추가 보조 기술 확인은 GPT-6.1 Terra Medium 역할로 진행했다. RTK `1.3.0` 및 Graft를 사용했으며 확인된 조회 절감 추정은 약 2,739 토큰이다. 관리 세션의 실제 추론 수준·Fast Mode 관측은 `UNKNOWN`이다. 신규 로컬 커밋은 의존성 패치와 이 보고서 두 개다. 최종 문서 커밋 SHA와 작업 트리는 `git log -1 --format=%H -- docs/agent/FINAL_STABILIZATION_PHASE_9A.md`와 `git status -sb`로 확인한다.

## 최초 Phase 9A 운영 확인 근거

| 항목 | 상태와 이번 증거 | 필요한 확인·승인 |
| --- | --- | --- |
| Cloudflare 인증·활성 Worker | `USER_ACTION_REQUIRED` · Wrangler `4.92.0`의 `whoami --json`은 `UNAUTHENTICATED`. `same-studio-interactive-portfolio`는 로컬 설정명이다. 실제 운영 이름, 환경, Deployment·Version ID, 비율, 시각, SHA와 플랜 모두 미확인. | 운영자가 Dashboard의 Domains & Routes 및 Deployments에서 일치하는 버전·트래픽·시각과 연결 Git SHA를 확인한다. 운영 로그 원문·토큰·계정 식별값은 공유 자료에서 제외한다. |
| 서버 Next/RSC 보안 | `LOCAL_RESOLVED` · Next `16.5.0`, React·React DOM·RSC `19.2.9`, Vite RSC 플러그인 `0.5.38`의 로컬 적용을 확인한다. 운영 공개 브라우저 chunk에 React `19.2.9` 표식을 확인했으나 서버 상태는 `PRODUCTION_UNKNOWN`. | 활성 Worker 버전을 빌드 기록의 SHA·잠금 파일 및 실제 서버 모듈과 연결한다. 운영 영향이 확인되면 전체 리뉴얼과 분리한 최소 보안 릴리스를 검토하고 별도 승인한다. |
| HTTPS | `PRODUCTION_ACTION_REQUIRED` · 대표 5개 HTML 경로는 HTTP 308→HTTPS 200, 기존 문서 별칭은 301과 쿼리 보존. 같은 공개 도메인의 manifest와 대표 이미지의 HTTP GET·HEAD는 200. 관측 체인에 루프는 없었다. `www`는 현재 조회 환경에서 DNS 해석 불가. | 운영자가 기존 규칙 우선순위와 TLS를 확인하고 apex 기준으로 정적 파일을 포함해 경로·쿼리 보존 전환을 승인한다. `www`는 별도 별칭 정책과 DNS 확인이 필요하다. |
| Contact 개인정보 보호 | `LOCAL_RESOLVED` · 운영 HTTPS 홈의 Contact도 네 필드에 `name`이 없고 CSP `form-action`·nonce와 초기에 닫힌 상태가 관찰됐다. 확인한 공개 표본에서는 `RESOLVED`. | 관리자에서 활성 배포 및 트래픽별 일관된 보호를 확인한다. 기존 Phase 4의 과거 결손을 현재 공개 표본에 적용하지 않는다. 운영 제출과 실제 메일 발송은 0회다. |
| 개발 의존성 잔여 | Vite 위 권고 `LOCAL_RESOLVED`. 새 lockfile의 npm 감사 결과 운영 0건, 전체 High·Critical 0건, 개발 Moderate 7행이다. 기존 esbuild 로더와 Satori 계열 권고가 포함된다. | 사용자 또는 운영자가 현재 도달성, 완화 조치와 재검토 조건을 확인한다. 수용 승인이 확인되기 전까지 `ACCEPTED_RESIDUAL_RISK`로 처리하지 않는다. |
| Watch Pad 음원 | `USER_ACTION_REQUIRED` · 세 MP3의 권리 증빙을 확인하지 못했다. 세 원본은 원격 기준과 같은 Git 객체이며, 현행 배포 자산 규칙에는 포함된다. 기존 격리 제외 후보는 GET·HEAD 12/12를 통과했다. | 권리 자료를 제공하거나 원본을 보존하는 세 경로 공개 제외를 승인한다. 승인 후 배포 전용 제외 규칙, UI 사용 여부와 Drum·Rhythm 보호, 과거 자산 캐시·기존 경로를 각기 확인한다. 원격에 이미 있는 Git 원본의 조치는 별도다. |
| 웹사이트 개인정보 고지 | `USER_ACTION_REQUIRED` · 기존 다섯 언어 초안은 검토용이다. 프로젝트에서 observability를 켜지만 실제 운영 로깅·보관·내보내기는 미확인이다. | 운영 주체·시행일, Workers 로그의 항목·쿼리 처리·샘플링·마스킹·보관·접근·내보내기, 문의 수신 후 저장·삭제 정책, 외부 요청과 현행 브라우저 데이터 안내를 사실 확인한다. 사이트 고지만 승인하고 기존 모바일 앱 정책은 그대로 적용한다. |
| 실제 기기 | `NOT_TESTED` · 현재 Windows 호스트에 `adb devices -l` 연결 기기 0대. 실제 Mac·iPhone·iPad·Android·태블릿·폴더블 결과가 필요하다. | 운영자가 동일 후보 SHA의 기기 세션에서 입력·회전·Safe Area·오디오·저장·복원을 확인한다. 소스 전달이나 LAN 공유가 필요하면 신뢰 가능한 범위와 승인부터 정한다. |
| 실제 보조 기술·스피커 | Windows Narrator는 Phase 7.2에서 Speech Recap으로 메뉴·Contact 오류·게임 선택 일부를 확인했다. 이번에는 기존 미리보기 `:3026`의 격리 Chrome에서 2048 기록 대화상자 제목·닫기·기록·초기 포커스를 접근성 트리로 확인했다. Narrator 업데이트 대화상자에서 캡처 제한 시간에 도달해 최종 후보의 실제 발화는 `NOT_TESTED`다. 실제 macOS·모바일 AT 및 물리 스피커 품질도 `NOT_TESTED`. | 남은 게임 설정·결과·저장 안내와 VoiceOver·TalkBack, Drum·Rhythm 실제 청취를 기록한다. |
| IndexedDB 버전 전환·복구 | `LOCAL_RESOLVED` · Phase 7.1·7.2의 겹침 1,280쌍 유실 0, 구버전↔최신 3/3 증거가 있다. 운영 롤백 대상과 최신 데이터·보안 호환은 `USER_ACTION_REQUIRED`. | 아래 기준으로 호환 버전 또는 fix-forward, 사용자 안내와 이전/신규 기록 보호를 승인한다. |
| 최종 운영 승인 | `USER_ACTION_REQUIRED` · Watch 권리·고지·운영 증거·실기기·복구 승인 대기. GitHub 저장소에서 공개 Actions·Deployments 0건이었고 Cloudflare Builds 설정은 미확인. | push 전에 자동 배포 연결·운영 브랜치·배포 실행 경로를 확인한 뒤 최종 SHA 및 실행 방식에 명시적으로 승인한다. |

운영 확인은 일반 GET·HEAD로 한정했다. 원본 증거는 `outputs/stabilization-phase9a/production-public.json`, `production-public-extra.json`, `production-wrangler-auth.json`이다. [Cloudflare 버전·배포](https://developers.cloudflare.com/workers/versions-and-deployments/) · [apex 전환 설정](https://developers.cloudflare.com/rules/url-forwarding/single-redirects/settings/) · [Next.js 보안 권고](https://github.com/vercel/next.js/security/advisories) · [React 보안 공지](https://react.dev/blog) · [개인정보 승인표](WEBSITE_PRIVACY_NOTICE_DRAFT.md#공개-승인-항목) · [실기기 체크리스트](PHASE_7_MAC_HANDOFF.md#phase-72-실기기-확인-대기).

운영자 인증이 필요하면 [Cloudflare Dashboard](https://dash.cloudflare.com/)의 공식 로그인에서 직접 진행한다. Worker의 **Settings → Domains & Routes**, **Deployments**에서 활성 Version ID 전부와 트래픽, 배포 시각, 연결 SHA 또는 빌드 기록을 확인한다. Cloudflare Builds의 운영 브랜치, 자동 트리거, 실행 루트, 배포 명령, `workers.dev`·Preview 주소, 실제 바인딩과 변수 이름도 비교한다. 이미 적절한 CLI 권한이 있는 경우 운영자가 확인한 Worker에 한해 읽기 전용 배포 상태 조회를 사용할 수 있다. [Wrangler 로그인 및 조회](https://developers.cloudflare.com/workers/wrangler/commands/general/#login) · [Workers 권한](https://developers.cloudflare.com/workers/authorization/workers/) · [빌드 브랜치](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/) · [Wrangler 설정 적용](https://developers.cloudflare.com/workers/wrangler/configuration/).

### 개인정보 고지에 반영할 소스 사실

- 로케일 쿠키 최대 기간은 365일이다. 로케일·테마·글씨 크기·위젯 위치는 브라우저 설정으로 남는다.
- 게임 진행·완료 기록·Drum 저장은 웹사이트 Origin의 IndexedDB에 있으며 이전 `localStorage` 값은 복구를 위해 보존한다. 사용자는 브라우저의 해당 사이트 데이터 관리에서 설정과 기록을 함께 관리할 수 있다.
- Contact는 화면에서 초안을 작성하고 복사 또는 사용자의 메일 앱에 전달한다. 선택한 앱, 제목, 메일 주소, 문의 내용을 서버 저장 또는 브라우저 영구 저장에 추가하는 동작은 검증에서 확인되지 않았다. 공개 문의 주소는 `contact@samestudio.kr`이다.
- 일부 스토어 상세의 공식 이미지 출처는 Apple·Google 배포 서버다. 사용자 선택으로 외부 스토어를 열 수 있다. Cloudflare의 실제 로그·보관과 수신 메일 처리·삭제 정보는 운영자 사실 확인 대상이다. 기존 앱별 개인정보 문서와 이 웹사이트 고지를 각각 유지한다. [5개 언어 승인표](WEBSITE_PRIVACY_NOTICE_DRAFT.md#공개-승인-항목).

## IndexedDB 롤백과 Phase 9B 계획

| 복구 방식 | 실행 전 조건 |
| --- | --- |
| 검증된 호환 기존 Version 복귀 | 현재 활성 Version과 롤백 후보를 확보한다. 최신 IndexedDB 스키마·Origin, 보안 수정·권리 제외, 바인딩과 정적 청크를 같이 검증한 버전에만 적용한다. |
| 현재 저장 구조를 유지한 최소 복구 | UI나 배포 회귀만 완화하고 현재 IndexedDB·기존 `localStorage`를 읽을 수 있게 유지한다. 두 저장소 원본과 스키마를 보존한다. |
| 보안 보존 fix-forward | 기존 버전이 최신 데이터를 읽지 못하거나 보안 상태가 불명확할 때의 기본안이다. 현재 보안 수정과 저장 구조를 유지한 패치를 같은 경로에서 재검증한다. |

실제 이전 버전으로 전환하면 `localStorage` 기록을 표시하고, 같은 Origin·프로필에서 IndexedDB를 읽는 버전으로 돌아올 때 새 기록이 보인다. 이전 탭의 추가 기록은 따로 남는다. 사이트 데이터를 지우거나 두 저장소를 자동 병합하지 않는다. 기존 탭이 참조하는 지연 로드 청크가 버전 전환 후에도 제공되는지 확인한다. 구버전과 신버전이 동시에 트래픽을 받으려면 두 버전 모두 보안·권리·데이터 기준을 충족해야 한다. 실기기와 LAN 테스트 Origin의 저장 영역은 공개 사이트와 독립이다. [Phase 7.2 저장 전환 증거](FINAL_STABILIZATION_PHASE_7_2.md#indexeddb-마이그레이션과-롤백) · [Cloudflare 롤백](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) · [버전별 자산 차이](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/).

1. 차단 목록과 승인 기록을 검토한다. Watch 제외나 고지 승인이 코드를 바꾸면 새 SHA·빌드·dry run·변경 범위 검증을 확보한다.
2. 운영 Version별 트래픽과 연결 SHA, 보안·데이터·자산 호환 롤백 대상을 기록한다. `main` 원격과 최종 작업 트리, 빌드 해시, Workers Builds의 자동 트리거를 확인한다.
3. 최종 SHA와 효과를 승인받고 승인 범위의 push 한 번을 실행한다. 연결된 Cloudflare Builds가 배포한다면 그 결과를 사용한다. 수동 배포를 승인한 구성에는 저장소의 `deploy:built`가 사용하는 `vinext deploy --skip-build`와 검증된 생성 설정을 대조해 경로를 고른다. 자동·수동 두 경로를 함께 실행하지 않는다.
4. 승인된 운영 반영 후 Version·시각·비율을 기록한다. HTTPS 문서·정적 자산과 Contact 보호, 기존 앱 문서·별칭·쿼리·계정 삭제, SSR·404·OG·파비콘·구조화 데이터·robots·sitemap 및 대표 스토어 링크를 정상 GET·HEAD와 제품 조작으로 검증한다.
5. 운영 상태가 일치하면 승인된 담당자가 검색 관리 도구의 연결을 확인한다. 소유권·DNS·Sitemap 제출·색인은 각각 별도 승인이 필요하다. 현재 Google Search Console·Naver Search Advisor·Bing Webmaster Tools는 `NOT_VERIFIED`다. [Phase 8 확인 기준](FINAL_STABILIZATION_PHASE_8.md#외부-링크와-검색-플랫폼).
