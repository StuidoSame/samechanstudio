# SAME STUDIO 최종 안정화 Phase 3

2026-12-03 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_3_PASS` · 로컬 성능 최적화 및 검증. [Phase 0 운영 기준선](FINAL_STABILIZATION_BASELINE.md) · [Phase 2 구조 기준선](FINAL_STABILIZATION_PHASE_2.md).

## 변경 범위

| 영역 | 적용한 최적화 | 보존 근거 |
| --- | --- | --- |
| iMac 인트로 | `.cinematic-display-wallpaper`는 고정된 viewport 박스를 사용한다. rAF는 SVG의 `background-position`과 `background-size`만 갱신한다. | 기존 카메라 좌표, 클립, 글자 위치, 타이핑, 페이드와 시간표를 유지한다. 격리 Edge 재연에서 움직이던 레이아웃 프레임이 118→0, 측정한 10개 화면 포즈에서 평균 채널 차이 최대 0.293/255였다. |
| 초기 이미지 | Mapary·ZESTOC Dock PNG에 96/240px 후보, 중앙 로고에 240/480/720px 후보를 제공한다. 메뉴의 24px 로고에는 기존 96px 파비콘을 사용한다. | 원본과 공개 URL, SEO 이미지, 릴리스 파비콘·매니페스트를 보존했다. 원본 크기와 표시용 크기, 리사이즈 후 손실·투명도, SHA는 `asset-variants.json`에 기록했다. |
| 앱 코드 | 스토어 화면과 스냅샷 JSON의 모듈 요청을 첫 열기 또는 Apps에서 앱 선택 시로 옮겼다. 닫힌 About 창의 512px 로고는 가시화 뒤 요청한다. | 열린 스토어의 탭과 스크롤 상태, About 직접 URL과 Contact SSR을 유지한다. 격리 Edge에서 스토어 첫 요청을 차단했을 때 오류 표시와 재시도 복구를 확인했다. |
| 패키징 | 빌드의 `dist/client/assets/screenshot/`에 복사된 PNG만 검사한다. 색상·필터와 투명도 조건을 충족하는 불투명 PNG에서 alpha를 제거하고 IDAT를 재압축한다. | 원본 Git 파일, PNG URL, 해상도·색상 픽셀·유효한 기존 메타데이터를 유지한다. 포맷 조건이 다르거나 더 작아지지 않는 파일은 원래 출력으로 남는다. 새 패키지 없음. |

초기 통합 측정에서 제한 모바일이 2.082 MB였고, 닫힌 About 창이 생성한 `<link rel="preload">`가 181,519 B를 전송했다. 임베디드 창에만 `loading="lazy"`를 적용해 다시 빌드했다. 직접 About 페이지는 같은 공식 이미지를 미리 로드한다. 첫 통합 빌드의 측정 자료도 별도로 보존했다.

## 빌드 분석

Phase 3 시작 `38b4ba69f19cc766bf7fc89f798168e4d2ce5688`, `main`, origin/main `04146b6c8a5e51756bb9138091cfef47397ab0c8`, fetch 후 30개 앞섬·0개 뒤처짐. 사용자 변경이 있는 상태에서 로컬 작업을 이어갔다. 기존 Rhythm 변경 11개는 Phase 2 해시를 대조했다. 기준 빌드는 [3012](http://127.0.0.1:3012/), 최신 빌드는 [3013](http://127.0.0.1:3013/)이다. 두 빌드는 Node 24.14.1, npm 11.11.0과 같은 잠금 파일을 사용한다.

기준 빌드에서 스토어 스크린샷 405개가 **907,865,960 B**, 전체 빌드의 약 **94.8%**를 차지했다. 가장 큰 파일은 SKKOO iPad `ko/5.png` 6,447,849 B였다. 가장 큰 앱 초기 JS 중 `desktopRouting`은 208,246 B였고, 스토어 스냅샷 JSON 원본은 197,324 B였다. `before-build.json` 및 `after-build.json`은 두 빌드의 상위 파일·디렉터리 각 20개, 범주별 크기와 비율, 동일 내용의 해시 그룹 및 개별 경로를 기록한다.

`dist/client`는 Wrangler의 정적 자산 입력이고 `dist/server`에는 Worker와 SSR이 있다. 번들의 파일 합계, Wrangler가 실제로 업로드한 바이트, 최초 브라우저 요청 전송량은 각각 다르다. 배포를 실행하지 않았으므로 실제 Cloudflare 업로드 크기는 `UNKNOWN`이다. 두 빌드의 공개 Source Map, 정적 HTML 파일, 영상, GIF는 각각 0개였다. 코드는 기존 Vite/Rolldown 배포 minification과 tree shaking을 사용한다. 동일 해시 favicon 두 경로와 서버·클라이언트 공통 CSS의 역할이 유지된다.

| 항목 | 전 | 최종 |
| --- | ---: | ---: |
| 전체 파일 | 692 | 704 |
| 전체 빌드 B | 957,669,467 | 902,127,366 |
| 정적 자산 입력 `dist/client` B | 954,563,821 | 899,017,631 |
| Worker JS B | 708,233 | 708,544 |
| 나머지 서버 JS B | 1,791,875 | 1,795,576 |
| 클라이언트 JS B | 1,071,163 | 1,073,923 |
| CSS B | 1,301,550 | 1,301,704 |
| 래스터·SVG B | 917,985,374 | 862,435,484 |
| 스크린샷 PNG B | 907,865,960 | 851,993,356 |
| 폰트 / 오디오 B | 33,908,772 / 845,431 | 33,908,772 / 845,431 |
| JSON / 기타 B | 23,545 / 33,524 | 24,408 / 33,524 |

전체 **55,542,101 B 감소(5.80%)**. 스크린샷 405개 중 191개는 55,872,604 B를 절감했다. 빌드 시간이 17.108→45.278초로 늘었고, 최종 빌드에서 무손실 처리는 34.323초였다. 최적화는 빌드 시에만 실행된다. 새 반응형 파일과 앱 코드 분리로 파일 12개가 늘었다. 동일 해시 그룹의 중복량은 기준 17개 그룹·616,311 B로, 전체 용량의 0.07% 미만이었다.

## 벤치마크 방법

Windows 11 10.0.26300, Intel i5-10400F 논리 CPU 12개, RAM 34,221,142,016 B, Edge 158.0.4370.45. 두 URL 모두 로컬 프로덕션 미리보기, 한국어, 다크, 정상 모션, 새 프로필 컨텍스트의 콜드 탐색과 같은 컨텍스트 웜 재로드를 각 세 번 실행했다. 데스크톱은 1440×900·DPR 1·제한 없음. 모바일 프로필은 390×844·DPR 2·터치 에뮬레이션, CPU 4배 감속, 다운 500,000 B/s·업 125,000 B/s·추가 지연 120ms다. 물리 모바일에서 얻은 수치는 없다.

CLS는 브라우저 layout-shift 세션 윈도우 최대치, 전송량은 탐색부터 Dock hit-test 성공 후 400ms까지 CDP `encodedDataLength`다. TBT는 같은 구간 중 FCP 이후 50ms를 넘는 작업의 초과 합으로 계산했다. Dock 클릭과 창 제목 키보드 입력은 브라우저 신뢰 이벤트에서 다음 프레임까지 계측했다. 필드 INP, 전체 프로세스 RSS, GPU 메모리와 사용자 청음 평가는 `UNKNOWN`이다. 공개 Phase 0의 4.12 MB·LCP 936ms·Dock 7.85초는 참고용 운영 수치다.

## 같은 조건의 측정 결과

| 중앙값 | 데스크톱 콜드 전 → 후 | 데스크톱 웜 전 → 후 | 제한 모바일 콜드 전 → 후 | 제한 모바일 웜 전 → 후 |
| --- | ---: | ---: | ---: | ---: |
| 초기 전송 B | 4,990,701 → **1,696,164** | 73,522 → 59,124 | 4,988,679 → **1,900,644** | 73,506 → 59,132 |
| 초기 요청 수 | 44 → 44 | 44 → 44 | 42 → 42 | 42 → 42 |
| TTFB ms | 22.2 → 17.7 | 18.0 → 17.3 | 122.6 → 122.8 | 122.8 → 122.7 |
| FCP / LCP ms | 448 → 328 | 176 → 132 | 4,756 → 3,624 | 628 → 568 |
| CLS | 0.13872 → **0** | 0.13958 → **0** | 0.46226 → **0.00534** | 0.45641 → **0.00534** |
| TBT ms | 0 → 0 | 0 → 0 | 96 → 82 | 37 → 56 |
| 인트로 시작 ms | 405.9 → 291.7 | 125.6 → 86.8 | 4,593.5 → 3,521.4 | 594.1 → 537.5 |
| 인트로 연출 ms | 6,900.4 → 6,900.4 | 6,900.4 → 6,900.4 | 6,908.5 → 6,900.5 | 6,900.4 → 6,900.4 |
| Dock 조작 가능 ms | 7,356.7 → 7,230.7 | 7,094.6 → 7,025.5 | 11,776.9 → 10,675.3 | 7,639.8 → 7,582.0 |

콜드 전송량은 데스크톱 **66.0%**, 제한 모바일 **61.9%** 감소했다. 콜드 데스크톱의 이미지 3,221,589→133,398 B, JS 727,761→540,293 B, CSS 443,171→438,682 B다. 한국어 표본의 폰트는 519,429 B, 초기 오디오는 0 B로 같았다. Cold LCP는 양쪽 모두 인트로 이미지였다. 초기 게임과 Drum의 전용 JS·음원 요청은 관측하지 않았다. 제한 모바일의 남은 위치 이동은 `.studio-desktop__workspace`에서 관측했다. 모바일 웜 TBT가 19ms 증가했고 콜드 TBT와 웜·콜드 LCP는 감소했다. 원시 저장 위치는 `before-desktop`, `before-mobile`, `final-desktop`, `final-mobile`이다.

공개 홈 일반 요청에서 HTML은 Brotli와 `no-store, must-revalidate`, 해시 CSS는 Brotli 및 immutable, 기존 Mapary PNG는 별도 HTTP 압축 없이 이미지 파일 크기 1,647,466 B와 immutable을 반환했다. 로컬의 `dist/client/_headers`에는 기존 Vinext의 `/assets/*` 규칙이 있다. 정적 스크린샷의 픽셀을 동일하게 유지했고 새 표시용 에셋에는 버전 경로를 사용했다. 운영 설정의 변경이나 캐시 무효화는 0건이다. [공개 홈](https://samestudio.kr/) · [Mapary 공식 원본 경로](https://samestudio.kr/assets/icons/Mapary_icon.png).

## 앱 로딩, 입력과 메모리

| 순차 실행 표본 | 첫 단계 전송 B 전 → 후 | 단계 완료 ms 전 → 후 |
| --- | ---: | ---: |
| Mapary 첫 열기 | 1,402,560 → 1,598,307 | 897 → 671 |
| Drum 열기 | 432,990 → 432,990 | 836 → 805 |
| Drum 첫 킥 클릭 | 414,092 → 414,092 | 188 → 167 |
| 지뢰찾기 열기 | 44,613 → 44,613 | 803 → 795 |
| 2048 열기 | 27,071 → 27,071 | 801 → 792 |
| Rhythm 열기 | 60,616 → 60,616 | 804 → 802 |
| Rhythm 첫 미리 듣기 준비 | 0 → 0 | 17,832 → 13,298 |

Mapary는 이전에 홈에서 가져오던 스토어 모듈을 첫 창 열기에 받아 첫 실행 바이트가 늘었다. Mapary 복원, Drum 재실행, 지뢰찾기·2048·Rhythm 복원은 양쪽 모두 추가 전송 0 B였다. 앱별 표는 동일 순서 한 번의 시나리오다. 공유 모듈은 세션 안에서 재사용됐다. 첫 킥 값은 Playwright 클릭 완료까지이며 물리 오디오 지연을 포함한 값은 `UNKNOWN`이다. Rhythm 음악은 로컬 합성으로 준비되므로 첫 미리 듣기의 긴 단일 표본을 인코딩 개선으로 간주하기 어렵다.

| Edge JS 힙 표본 | 전 B | 후 B |
| --- | ---: | ---: |
| 첫 데스크톱 | 7,611,964 | 5,851,044 |
| 지뢰찾기·2048 | 9,295,812 | 8,224,564 |
| 세 게임 최소화 | 9,348,720 | 9,312,988 |
| 모든 창 닫고 1초 | 9,655,740 | 9,628,916 |
| About 3회 추가 후 닫고 1초 | 10,010,532 | 9,970,960 |

첫 데스크톱의 CDP DOM 노드는 2,090→1,655, 리스너는 965→711이었다. 모두 닫은 뒤는 DOM 1,555→1,539, 리스너 741→743이었다. About을 세 번 더 열고 닫은 뒤에는 DOM 수가 각 빌드에서 유지됐고 리스너가 각각 1,425와 1,427이었다. 강제 GC 없는 단일 시나리오로 반복 횟수와 GC 조건을 통제한 누수 재현은 확인되지 않았다. 게임을 실행하기 전 오디오 컨텍스트·활성 BufferSource는 0이었다. 실행 중 라이브 컨텍스트 1개와 Rhythm 오프라인 컨텍스트 1개, 전부 최소화 또는 닫은 뒤 활성 BufferSource 0개를 확인했다. Dock 클릭→다음 프레임 14.8→11.6ms, 창 방향 키→다음 프레임 4.6→3.5ms는 신뢰 이벤트 표본이다.

## 최종 검증과 품질 비교

| 검사 | 결과 | 증거 |
| --- | --- | --- |
| 프로덕션 빌드, TypeScript, ESLint | 통과. ESLint 오류 0, 기존 `<img>` 경고 1 | `build.log`, `typecheck.log`, `lint.log` |
| 단위 테스트 | 328/328. PNG 전용 분리 실행 2/2 | `unit.log`, `screenshot-rgba.log` |
| 현지화, 서버 HTML | 10/10, 28/28. 홈은 숨은 About 로고의 preload 없음, 직접 About은 preload 유지 | `i18n.log`, `html-final.log` |
| Edge, Windows WebKit | 스모크 13/13, 교차 뷰포트 142/142. Contact 포함 | `final-smoke/`, `final-webkit/` |
| Rhythm Pop 플레이 | 77/77 | `final-rhythm/` |
| Delete에서 홈·지원·정책 전환 | 6/6, 브라우저 경고·오류 0, 118.6–463.2ms 표본 | `final-handoff.json` |
| 스토어 모듈 네트워크 오류 | 요청 차단 후 오류 표시와 재시도로 복구 | `intermediate-store-retry.json` |
| 스크린샷 배포 변환 | 변환한 191개의 디코딩 sRGB RGBA 픽셀과 크기가 원본과 동일. 원본 PNG 405개 보존 | `screenshot-rgba-verification.json` |
| Graft 구조 검사 | 6/6 | `verify-graft.log` |

인트로 시작·확대, 데스크톱, Dock hover, 위젯 이동, Mapary, Drum, 세 게임, 지원·개인정보·약관을 같은 1440×900 뷰포트에서 전후 26장으로 기록했다. 13쌍에서 평균 RGB 채널 차이는 각각 255분의 1 미만이었다. 확대·hover·위젯 이동의 시간 의존 표본 세 곳에서 계측한 박스 좌표에 차이가 있었다. 데스크톱 표본의 평균 채널 차이는 0.045/255이고, 확대 장면의 동일 포즈 비교는 격리 검사에 있다. `visual-regression.json`, `quality-comparison.json`, `intro-texture-paint-fixture.json`.

다섯 로케일의 홈에서 요청한 폰트 경로 집합은 각각 같았다. 폰트 원본 합계 기준 한국어 518,428 B, 영어 39,128 B, 일본어 2,020,380 B, 중국어 간체 2,250,420 B, 중국어 번체 2,436,112 B다. 2MB 초기 전송 목표의 달성 범위는 한국어 데스크톱·제한 모바일 표본이다. 일본어와 중국어의 다중 폰트 조각은 추가 성능 후보이며, 다섯 언어의 실제 글리프 사용 범위를 보존하는 방식의 절감은 미검증이다. `font-audio-audit.json`, `quality-comparison.json`.

Drum·Watch 음원 21개의 파일 인코딩 샘플률은 44.1kHz 또는 48kHz였고, 원본 합계는 845,431 B다. 48kHz 오프라인 컨텍스트에서 모두 디코딩했다. PCM을 동시에 유지할 경우 총 21,364,904 B이며, 실제 플레이의 피크는 `UNKNOWN`이다. 첫 플레이와 판정은 브라우저 자동화에서 검증했다. 물리 타격 지연과 음질 청음은 `NOT_TESTED`다. `font-audio-audit.json`, `final-rhythm/`.

## 안전 및 Phase 4 인수인계

드럼과 Watch 파일의 원본 음질과 기존 리듬 음악·차트·판정은 유지했다. 라이브 AudioContext는 기존 사용자 제스처에서 시작하고, 앱별 소스 종료와 창 일시정지 동작을 사용한다. 다섯 언어의 폰트 자산, 글리프 범위와 fallback을 유지했다. 게임·설정 저장 키와 사용자 초안 정책을 보존했고, 홈페이지 BGM은 계속 비활성 상태다. 물리 macOS·iOS·Android·폴더블은 `NOT_TESTED`다.

Next 16.2.6과 Vinext 0.0.50을 확인했다. 제조사 권고 5건의 16.x 수정 버전은 Windows 파일시스템·AVIF `16.3.3`, Node ImageResponse `16.3.6`, SVG·Cache Components `16.4.1`이다. 공식 GHSA 범위와 개별 링크는 [Phase 1의 보안 조사](FINAL_STABILIZATION_PHASE_1.md)에 있다. 전체 패키지 감사 수정 후보 16.5.0과 기존 빌드의 호환성은 미확인이다. 공개 홈은 정상 응답과 Cloudflare 엣지 표식을 반환했다. 공개 GitHub 배포 목록과 확인한 응답 헤더·HTML에서 운영 Worker revision을 연결할 근거를 찾지 못했다. 운영 도달성 `UNKNOWN`, 상태 `NEEDS_REVIEW`다. [Next 공식 권고 목록](https://github.com/vercel/next.js/security/advisories?query=severity%3Acritical+ecosystem%3Anpm) · [공개 배포 목록](https://api.github.com/repos/StuidoSame/samechanstudio/deployments?per_page=1).

Phase 4에서 실제 도메인 라우팅과 트래픽을 받는 Worker 버전을 빌드 증거와 연결하고, 패치 호환성을 운영 배포 전 확인한다. 공개 자산과 Source Map, 외부 스토어 URL, Contact의 기존 mailto 경계, HTTP 보안 헤더와 사용자 데이터 저장 구조는 보안 점검 후보에 포함한다. [Cloudflare 버전·배포 문서](https://developers.cloudflare.com/workers/versions-and-deployments/).

기존 3011·3012를 유지했다. 첫 Phase 3 프로세스는 교체했고 최종 3013이 실행 중이다. 검증의 `node_modules`와 `public`은 프로젝트 내부 junction으로 참조했다. `outputs/stabilization-phase3/`에는 로컬 증거와 현행 미리보기 빌드가 있다. junction 참조를 제외한 검증 파일은 논리 크기 약 943 MB이며, 그중 미리보기 작업 경로가 약 907 MB다. 물리 디스크 점유량은 `UNKNOWN`이다.

모델은 GPT-6.2 Sol 관리자 표시에 따라 GPT-6.2 Sol Extra High 보안과 GPT-6.2 Sol High 인트로·빌드·번들 역할을 호출했다. 실제 제공자 추론·Fast Mode·토큰 사용량은 `UNKNOWN`이고 설정 변경은 0건이다. Graft의 확인된 문맥 절감 추정은 486,774 토큰이고 RTK 1.3.0을 Git 상태 확인에 사용했다.

## 로컬 커밋과 작업 트리

| SHA | 목적 |
| --- | --- |
| `2aa675f` | 인트로 배경의 레이아웃 이동 제거 |
| `b07e8d1` | 표시 크기에 맞춘 Dock·브랜드 이미지 제공 |
| `b3d8fc0` | 스토어 화면 첫 열기 지연 로딩 |
| `16c3d6e` | 배포 스크린샷 무손실 최적화 |
| `2721822` | 모바일 제한과 창 재열기 성능 측정 추가 |
| `b2403fa` | 숨은 About 이미지 초기 로딩 지연 |
| `7fef761` | About preload 경계의 SSR 회귀 검증 |
| 이 문서의 커밋 | 전후 측정 및 Phase 4 인수인계 |

최종 HEAD는 이 보고서를 기록한 커밋이다. 작업 트리에 기존 Rhythm 사용자 변경 11개가 남아 있으며, 추적 수정 5개와 미추적 6개의 SHA-256이 Phase 2와 일치한다. 잠금 파일과 원본 스크린샷 변경 0건, Git Push 0회, 운영 배포 0회. Phase 4는 승인 대기다.

## 빌드 용량 상위 파일 및 디렉터리

경로는 `dist/` 기준이고 크기는 B 단위다. 디렉터리 수치는 중첩 경로를 포함한다.
동일 해시 그룹의 상세 경로는 `before-build.json`과 `after-build.json`에 있다.

| 순위 | 기준 파일 | 최종 파일 |
| ---: | --- | --- |
| 1 | `client/assets/screenshot/skkoo/ko/ipad/5.png` · 6,447,849 | `client/assets/screenshot/skkoo/ko/ipad/5.png` · 5,676,599 |
| 2 | `client/assets/screenshot/skkoo/ko/ipad/4.png` · 6,081,431 | `client/assets/screenshot/skkoo/ko/ipad/4.png` · 5,355,312 |
| 3 | `client/assets/screenshot/skkoo/ko/ipad/1.png` · 5,491,128 | `client/assets/screenshot/skkoo/ko/ipad/1.png` · 4,811,990 |
| 4 | `client/assets/screenshot/tocklist/zhb/ipad/5.png` · 5,096,484 | `client/assets/screenshot/mapary/ko/ipad/5.png` · 4,746,851 |
| 5 | `client/assets/screenshot/tocklist/zhg/ipad/2.png` · 4,919,756 | `client/assets/screenshot/terubozu/ja/ipad/2.png` · 4,503,760 |
| 6 | `client/assets/screenshot/tocklist/en/ipad/5.png` · 4,899,549 | `client/assets/screenshot/terubozu/en/ipad/2.png` · 4,491,065 |
| 7 | `client/assets/screenshot/tocklist/ko/ipad/5.png` · 4,883,106 | `client/assets/screenshot/terubozu/zhg/ipad/2.png` · 4,486,481 |
| 8 | `client/assets/screenshot/tocklist/en/ipad/4.png` · 4,877,199 | `client/assets/screenshot/terubozu/zhb/ipad/2.png` · 4,480,852 |
| 9 | `client/assets/screenshot/tocklist/ja/ipad/5.png` · 4,801,666 | `client/assets/screenshot/terubozu/ko/ipad/2.png` · 4,472,974 |
| 10 | `client/assets/screenshot/tocklist/zhg/ipad/5.png` · 4,781,801 | `client/assets/screenshot/tocklist/zhb/ipad/5.png` · 4,431,089 |
| 11 | `client/assets/screenshot/mapary/ko/ipad/5.png` · 4,746,851 | `client/assets/screenshot/mapary/ko/ipad/2.png` · 4,289,967 |
| 12 | `client/assets/screenshot/tocklist/ko/ipad/2.png` · 4,700,177 | `client/assets/screenshot/tocklist/en/ipad/5.png` · 4,277,867 |
| 13 | `client/assets/screenshot/tocklist/zhb/ipad/2.png` · 4,626,346 | `client/assets/screenshot/tocklist/zhg/ipad/2.png` · 4,270,807 |
| 14 | `client/assets/screenshot/skkoo/ko/ipad/2.png` · 4,604,524 | `client/assets/screenshot/tocklist/en/ipad/4.png` · 4,243,649 |
| 15 | `client/assets/screenshot/tocklist/ja/ipad/4.png` · 4,559,644 | `client/assets/screenshot/tocklist/ko/ipad/5.png` · 4,227,079 |
| 16 | `client/assets/screenshot/terubozu/ja/ipad/2.png` · 4,503,760 | `client/assets/screenshot/tocklist/ja/ipad/5.png` · 4,193,806 |
| 17 | `client/assets/screenshot/terubozu/en/ipad/2.png` · 4,491,065 | `client/assets/screenshot/tocklist/zhg/ipad/5.png` · 4,160,587 |
| 18 | `client/assets/screenshot/terubozu/zhg/ipad/2.png` · 4,486,481 | `client/assets/screenshot/terubozu/ja/ipad/1.png` · 4,137,393 |
| 19 | `client/assets/screenshot/terubozu/zhb/ipad/2.png` · 4,480,852 | `client/assets/screenshot/terubozu/zhb/ipad/1.png` · 4,122,722 |
| 20 | `client/assets/screenshot/terubozu/ko/ipad/2.png` · 4,472,974 | `client/assets/screenshot/terubozu/en/ipad/1.png` · 4,120,252 |

| 순위 | 기준 디렉터리 | 최종 디렉터리 |
| ---: | --- | --- |
| 1 | `client` · 954,563,821 | `client` · 899,017,631 |
| 2 | `client/assets` · 920,611,348 | `client/assets` · 865,064,295 |
| 3 | `client/assets/screenshot` · 907,865,960 | `client/assets/screenshot` · 851,993,356 |
| 4 | `client/assets/screenshot/skkoo` · 179,736,769 | `client/assets/screenshot/skkoo` · 161,790,331 |
| 5 | `client/assets/screenshot/tocklist` · 176,292,175 | `client/assets/screenshot/tocklist` · 154,807,413 |
| 6 | `client/assets/screenshot/waesseum` · 155,006,471 | `client/assets/screenshot/terubozu` · 144,416,287 |
| 7 | `client/assets/screenshot/terubozu` · 144,416,287 | `client/assets/screenshot/waesseum` · 140,500,931 |
| 8 | `client/assets/screenshot/mapary` · 122,102,073 | `client/assets/screenshot/mapary` · 122,102,073 |
| 9 | `client/assets/screenshot/evrune` · 71,802,999 | `client/assets/screenshot/evrune` · 71,802,999 |
| 10 | `client/assets/screenshot/runtronome` · 58,509,186 | `client/assets/screenshot/runtronome` · 56,573,322 |
| 11 | `client/assets/screenshot/skkoo/ko` · 48,590,912 | `client/assets/screenshot/skkoo/ko` · 42,871,026 |
| 12 | `client/assets/screenshot/tocklist/zhg` · 35,971,941 | `client/fonts/rounded` · 33,931,359 |
| 13 | `client/assets/screenshot/tocklist/en` · 35,942,012 | `client/fonts` · 33,931,359 |
| 14 | `client/assets/screenshot/tocklist/ja` · 35,558,104 | `client/assets/screenshot/tocklist/en` · 31,597,999 |
| 15 | `client/assets/screenshot/tocklist/zhb` · 35,479,653 | `client/assets/screenshot/tocklist/zhg` · 31,566,140 |
| 16 | `client/assets/screenshot/waesseum/ko` · 34,298,185 | `client/assets/screenshot/tocklist/ja` · 31,259,042 |
| 17 | `client/assets/screenshot/skkoo/en` · 33,999,921 | `client/assets/screenshot/tocklist/zhb` · 31,156,606 |
| 18 | `client/fonts/rounded` · 33,931,359 | `client/assets/screenshot/skkoo/en` · 31,092,281 |
| 19 | `client/fonts` · 33,931,359 | `client/assets/screenshot/waesseum/ko` · 30,771,693 |
| 20 | `client/assets/screenshot/tocklist/ko` · 33,340,465 | `client/assets/screenshot/skkoo/zhg` · 29,532,404 |
