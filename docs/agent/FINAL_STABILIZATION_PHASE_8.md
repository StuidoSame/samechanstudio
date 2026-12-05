# SAME STUDIO Phase 8 · 검색 노출 및 공개 URL

2026-12-05 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_8_PASS` · `PRODUCTION_RELEASE_BLOCKED`

## 기준과 공개 URL

시작 HEAD `947ddd3ae5c7bdaed451ab68c2d854040193041d`, 브랜치 `main`. fetch 후 `origin/main`은 `0597d502f7fde99032f9dad809ea82e1905061f1`, 앞섬 7·뒤처짐 0이었다. 원격에서 받을 변경이 없어 기존 로컬 이력을 기준으로 검증했다. Node `24.14.1`, npm `11.11.0`. Lockfile SHA-256 `8a51fe9571d04d3f3a8074a9870b70d92a98d5aec9f0db1c5d4b4cad7ee846bd`.

| 공식 정규 경로 | 공개 콘텐츠 및 호환성 | 운영 HTTPS GET |
| --- | --- | --- |
| `/` | 스튜디오 소개, 앱 포트폴리오, 정책 및 문의 링크. 대화형 데스크톱은 JS를 사용한다. | 200 |
| `/about/` | 스튜디오 소개, 공개 사업자 정보, 연락처, 공식 링크. | 200 |
| `/support/` | 스튜디오와 등록 앱 지원. 기존 앱 문맥 `?app=…`과 `/support.html`을 보존한다. | 200 |
| `/privacy/` | 기존 공식 정책과 앱 선택, PULTO 등 공용 문서 안의 앱 정책. 기존 `?app=…` 및 `/privacy.html` 등록 경로를 보존한다. | 200 |
| `/terms/` | 기존 공개 이용약관과 앱 문맥. 기존 `/terms.html` 호환성을 유지한다. | 200 |
| `/delete-account/` | EVRUNE 계정·연결 데이터 요청 안내 및 메일 작성 전 단계. | 200 |

공개 HTML 정규 경로 6개 모두 응답 확인. 기존 `.html` 별칭 3개는 운영과 로컬에서 301이고, 운영 HEAD 및 로컬에서 앱 query 전체를 유지했다. 로컬의 슬래시 없는 문서 경로 5개는 308이다. 운영 임의 미등록 경로는 404였다. 앱이나 게임의 내부 Window ID로 독립 공개 URL을 만들지 않았다. 기존 앱 문서는 앱 문맥이 있는 공용 정규 URL로 유지하고 canonical은 추적·UI query를 제외한다. 운영의 HTTP apex에서 HTTPS로 가는 308을 관찰했다. `www.samestudio.kr`는 현재 실행 환경에서 DNS로 확인되지 않았고 코드·스토어의 공식 URL은 apex를 사용한다. 운영 소스 SHA·활성 Worker·DNS/엣지 설정은 별도 증거가 필요하다. 증거는 `outputs/stabilization-phase8/local-baseline.json`, `external-public-audit.md`, `external-alias-query.json`이다.

## SSR, 문서와 검색 메타데이터

초기 홈페이지에서 창을 열어야 보이던 앱 소개·문서 연결을 JavaScript 비활성 상태에서도 읽을 수 있도록 기존 현지화 자료와 실제 링크를 제공한다. 메뉴의 Support·Privacy·Terms는 실제 `href`로 통하며 일반 조작은 기존 창과 URL 상태를 사용한다. 기존 홈 바로가기 `#about`, `#apps`, `#contact`는 대응하는 창을 연다. 미등록 경로는 현지화된 HTTP 404, `noindex`와 홈 복귀 링크를 제공한다. 기존 문서 별칭과 계정 삭제 주소를 유지한다. 개인정보를 브라우저가 Contact의 GET 필드로 직렬화할 수 없는 기존 폼 계약을 검증했다.

각 문서에는 독립적인 제목·설명·HTTPS canonical이 있다. 실제 locale ID는 `ko`, `en`, `ja`, `zh-CN`, `zh-TW`다. 서버 요청은 저장한 언어 쿠키 또는 `Accept-Language`를 사용한다. 브라우저 전환 후에도 표시 언어의 메타데이터를 맞춘다. 언어별 독립 주소가 없는 현재 라우팅은 `hreflang` 적용 대상이 아니다. 검색 엔진이 모든 언어를 별도 페이지로 색인하는 구조는 아니다. [Google 다국어 주소](https://developers.google.com/search/docs/specialty/international/localized-versions) · [Canonical](https://developers.google.com/search/docs/crawling-indexing/canonicalization).

기존 로봇 설정은 공개 페이지·CSS·JS에 접근을 허용하고 공식 sitemap을 가리킨다. Sitemap에는 정규 문서 6개만 포함하며 리다이렉트·임시 URL·미등록 페이지를 제외한다. 로컬 `robots.txt`와 운영 파일은 내용이 다르다. 운영 GET에서 추가 크롤러별 지시를 관찰했으며 생성 주체와 정책은 계정 증거가 필요하다. [Google Sitemap 지침](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) · [네이버 사이트 진단](https://searchadvisor.naver.com/guide/diagnose-site) · [Bing Webmaster Guidelines](https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a).

## 공유 카드, 구조화 데이터와 파비콘

운영 HTML 6개가 공유 이미지로 Mapary 앱 아이콘을 사용한다. 로컬 후보는 승인된 SAME STUDIO 로고와 라벤더 배경, 기존 슬로건의 PNG `1200×630`, `99,333 B`를 제공한다. OG/X에 공식 HTTPS 이미지와 설명을 선언한다. 스튜디오의 이미지 URL은 별도의 정적 경로를 사용한다. 기존 파비콘과 Touch Icon·Manifest는 기존 승인 자산을 사용한다. [Open Graph 규격](https://ogp.me/) · [Google 파비콘 지침](https://developers.google.com/search/docs/appearance/favicon-in-search).

홈페이지 JSON-LD의 Organization·WebSite는 기존 공식 브랜드·연락처·로고를 사용한다. 앱 항목은 공개 등록 앱과 기존 OS 및 확인된 스토어 주소를 사용한다. 표시되는 앱 설명은 요청 언어와 일치한다. 확인되지 않은 가격·별점·리뷰·다운로드 정보를 추가하지 않는다. JSON-LD는 기존 직렬화 이스케이프 및 상속된 CSP 아래에서 제공된다. [Google 구조화 데이터 정책](https://developers.google.com/search/docs/appearance/structured-data/sd-policies).

## 외부 링크와 검색 플랫폼

| 항목 | Phase 8 관측 |
| --- | --- |
| App Store | Mapary `6760998507`, Pulto `6762429079`, EVRUNE `6766725193`, Tocobi `6782831874`, SKKOO `6791977588`, Teru Bozu `6789223358`의 최종 GET 200. Apple의 제목 주소 301 4개는 제품 ID를 유지한다. 공개 개발자 웹사이트는 공식 apex를 사용하고 개인정보 링크는 `/privacy`, EVRUNE은 `/privacy.html`이다. 공개 지원 앵커는 Apple 지원으로 연결되며 App Store Connect의 지원·약관·삭제 등록값은 `UNKNOWN`. |
| Google Play | `com.samechan.Locary`, `com.samestudio.Runtronome`, `com.samestudio.waesseum` 최종 GET 200. 공개 웹사이트는 공식 apex, 개인정보 링크는 `/privacy` 또는 `/privacy/`, 지원은 공식 이메일이다. 약관·계정 삭제와 기기별 설치 조건의 Play Console 등록값은 `UNKNOWN`. |
| Google Search Console·Naver Search Advisor·Bing Webmaster Tools | 소유권 및 계정 연결 `NOT_VERIFIED`. 앱에 추가 검증값을 만들지 않았고 관리 플랫폼에서 변경을 수행하지 않았다. |
| KakaoTalk·X·Discord·Facebook·LinkedIn의 실제 미리보기 | HTML 카드 선언과 파일만 검증했다. 외부 서비스 표시·캐시 상태는 `NOT_TESTED`. |
| Sitemap 제출·색인·순위 | 제출이나 색인 요청을 실행하지 않았다. 실제 색인과 검색 결과 반영은 `NOT_VERIFIED`. |

점검한 기존 공식 페이지·스토어 제품 링크에서 깨진 링크를 발견하지 않았다. Apple 제목 변경 전의 주소는 제품 ID를 그대로 전달한다. 기존 `app-ads.txt`, 대표 로고·웹폰트·라이선스·Drum 음원, manifest 및 아이콘의 최종 로컬 MIME과 응답을 확인했다. GitHub 프로필과 저장소 페이지는 공개 접근을 확인했다. [프로필](https://github.com/StuidoSame) · [저장소](https://github.com/StuidoSame/samechanstudio).

## 최종 빌드와 검증

| 검증 | 실제 결과 |
| --- | --- |
| 생산 빌드 | 최종 제품 소스 `b81574f8def4583fb58f445e0a50cdab3aa93a44`. 빌드와 현재 소스 173개 해시 불일치 0건. 잠금 파일과 일치하는 Vite `8.1.6`, Vinext `0.0.50`, Wrangler `4.92.0`, Next `16.5.0`, React/RSC `19.2.9`를 사용했다. 초기 진단에서는 작업 폴더의 이전 의존성과 차이를 발견해 최종 검증에서 제외했다. |
| 정적 및 Worker SSR | TypeScript 통과, ESLint 오류 0·기존 이미지 경고 1. SSR 34/34, 현지화 10/10 및 카탈로그 검사 통과, 기존 파비콘 6/6, 집중 공개 문서·카탈로그·라우팅 39/39, 보조 단위 19/19. 빌드 공개 자산 646개 경로에서 내부 문서·테스트 파일 표본 이름을 확인했으며 발견 0건. |
| 브라우저 SEO 및 문서 | Windows Edge `158.0.4370.45`와 Windows WebKit `27.2` 각각 9/9. 브라우저별 30개의 JS 비활성 페이지·언어 조합, 6개 canonical, Sitemap과 robots, 공유 매체 MIME 및 초기 미요청, 문서 링크와 404를 확인했다. Edge 문서 통합 30/30, viewport 관찰 36개. |
| Chrome과 다크 모드 | 서명된 Windows Chrome `158.0.8127.108` 9/9에서 JS 비활성 320·1440px, 뒤로·앞으로, 창 최소화·복원·포커스, Ctrl+클릭 새 탭과 홈 바로가기, 404를 확인했다. Chrome 탭에서 파비콘을 확인했다. 다크 모드에서 신규 문서 링크가 너무 어둡게 나타나는 문제를 수정했고 Edge·WebKit의 데스크톱·390px에서 기존 메뉴와 같은 색상과 hover를 재검증했다. |
| 초기 로드 대표 표본 | Edge 한국어 제한 모바일 콜드 `1,927,501 B`로 Phase 7.1 대비 `12,477 B` 증가, 2 MB 이내. CLS `0.00534`, LCP `4.096초`, 콜드·웜 인트로 각각 `6.900초`. 공유 카드 초기 요청 0개. 전체 성능 매트릭스는 이전 기록을 사용했다. |

증거는 `outputs/stabilization-phase8/`의 `release-build.log`, `release-ssr.log`, `release-seo-*.json`, `release-documents-edge/result.json`, `ssr-audit-chrome-3026.json`, `release-public-inventory.json`, `release-performance/report.json`에 있다. 기존 Worker 보안 설정, 잠금 파일, 게임 및 IndexedDB 소스는 작업 diff에 없다. 실제 macOS·물리 모바일, 남은 실제 스크린 리더와 스피커 확인은 Phase 7.2 인수인계 상태를 따른다. [최종 로컬 미리보기](http://127.0.0.1:3026/).

공개 조사 GPT-6.0 Luna Medium, SSR·라우팅 GPT-6.2 Sol High, 브랜드 시각 검증 GPT-6.1 Terra Medium 역할을 실행했다. 관리 세션의 실제 모델·서비스 tier·Fast Mode 관측값은 `UNKNOWN`이다. Graft의 확인 가능한 조회 추정은 최소 약 7,993 토큰이다. RTK `1.3.0`으로 Git 상태를 확인했다. 코드 `b81574f`, 브라우저 검증 `e04ac80` 및 이 보고서로 로컬 커밋 3개를 기록했다. 최종 보고서 커밋 SHA는 `git log -1 --format=%H -- docs/agent/FINAL_STABILIZATION_PHASE_8.md`로 확인한다. push·운영 배포·Cloudflare 변경·검색 도구 변경 0회.

## Phase 9 배포 차단 및 승인 목록

| 영역 | 필요한 작업과 담당·승인 | 판정 |
| --- | --- | --- |
| 운영 보안 | 운영 소유자가 Dashboard의 연결 Worker·활성 버전·트래픽·배포 SHA를 확인한다. 패치 적용, HTTP→HTTPS 전환과 예외 처리, Contact 보호의 운영 증거를 검증한다. 남은 개발 의존성 위험은 사용 범위를 기준으로 재검토한다. 설정 변경과 배포는 사용자 승인 후에만 가능하다. | `PRODUCTION_RELEASE_BLOCKED` |
| 개인정보 및 음원 | 권리 담당자가 Watch Pad 세 음원의 배포 권리 또는 공개 제외 방안을 승인한다. 사용자와 운영 소유자가 로그 및 문의 처리 방식, 개인정보 고지의 공개 승인과 기존 앱 정책 보존 범위를 확인한다. | 공개 승인 대기 |
| 실기기 QA | 접근 가능한 사용자가 실제 Mac Safari·Chrome·Firefox, iPhone·Android, 태블릿·폴더블과 보조기기에서 검증한다. Windows Narrator의 잔여 발화와 실제 스피커 청취도 확인한다. | 실기기 결과 대기 |
| 데이터·롤백 | 운영 소유자가 같은 Origin·프로필에 있는 기존 `localStorage`와 IndexedDB를 보존하는 롤백 및 재진입 계획을 승인한다. 구버전 탭 쓰기는 별도 저장소에 남는다. 새 기록을 읽는 호환 빌드, 안내, 원본을 지우지 않는 복구 절차가 필요하다. | 복구 계획 승인 대기 |
| 운영 URL·SEO | 승인한 운영 배포가 끝난 후 공개 HTTPS·6개 정규 URL·별칭·404·최종 HTML과 카드·robots·sitemap·JSON-LD·파비콘을 재검증한다. 운영 소유자가 공개 상점 등록 정보와 검색 도구 연결을 확인한다. 소유권 등록·DNS·인증 태그·Sitemap 제출·색인 요청은 각각 별도 승인 후에만 수행한다. | 운영 재검증 및 별도 승인 대기 |

[운영 증거와 승인](FINAL_STABILIZATION_PHASE_4_1.md#h-phase-42-실행-준비) · [개인정보 고지 검토안](WEBSITE_PRIVACY_NOTICE_DRAFT.md#공개-승인-항목) · [실기기 인수인계](PHASE_7_MAC_HANDOFF.md#phase-72-실기기-확인-대기) · [IndexedDB 전환 증거](FINAL_STABILIZATION_PHASE_7_2.md#indexeddb-마이그레이션과-롤백).
