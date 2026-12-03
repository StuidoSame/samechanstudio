# 최종 안정화 Phase 7 · 교차 플랫폼 통합 QA

2026-12-03 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_7_PARTIAL`

## A. 검증 기준

| 항목 | 실제 환경 |
| --- | --- |
| 시작 기준 | 깨끗한 `main`과 `origin/main`이 `4a6bf68b780d3277d6d7adf495fb11223b1d3ece`였다. `git fetch origin` 및 fast-forward 전용 pull 뒤 동일했다. |
| 테스트 소스 | 최종 제품 커밋 `ccd2d3bc5cd419213608aaf2c8f63a3b208a3300`, `release-source-hashes.json`. `npm run build` 격리 출력과 [루프백 3019](http://127.0.0.1:3019/)를 사용한다. 3017은 Phase 6 기준, 3018은 채택하지 않은 Web Locks 비교 후보로 표시한다. |
| 잠금과 도구 | `package-lock.json` SHA-256 `8a51fe9571d04d3f3a8074a9870b70d92a98d5aec9f0db1c5d4b4cad7ee846bd`. Node `24.14.1`, npm `11.11.0`, Vinext `0.0.50`, Vite `8.1.6`, Wrangler `4.92.0`, Playwright `1.65.1`. Windows 기존 잠금 일치 종속성 설치를 재사용했다. |
| Windows | 26H2 빌드 `26300.9974` x64, Edge `158.0.4370.45`, 설치된 Firefox `161.0.1`, Playwright WebKit `27.2`. 설치된 Chrome을 찾지 못했다. |
| 적응형 입력과 뷰포트 | 기본 실 엔진 환경과 320×568부터 3440×1440까지의 CSS 뷰포트, 대표 DPR·스크롤·회전·터치·키보드, 시스템 및 강제 정상·감소 모션을 검사한다. 대상별 실제 범위는 아래 매트릭스와 러너 결과에서 확인한다. |
| 연결 가능 기기 | Android Debug Bridge에서 승인된 연결 기기는 0대였다. Mac, iPhone·iPad, Android 휴대폰·태블릿·폴더블의 물리 검증은 `NOT_TESTED`다. Narrator 실행 파일은 확인했으나 발화를 듣고 검증할 수 있는 세션은 없었다. |

## B. 재현 및 수정

제품 결함 세 묶음을 확인했다. P1 두 묶음 중 독립 위젯 위치 유실을 수정했고 P7-03이 남아 있다. P2인 Genie 경계 문제도 수정했다. P0는 관찰되지 않았다. 이 표의 P3는 제품과 별도로 재현된 검증 러너 문제다.

| ID | 수준과 재현 | 원인과 적용 파일 | 재검증 |
| --- | --- | --- | --- |
| P7-01 | P1. 같은 Edge Origin 및 프로필의 두 탭에서 시계·달력 이동을 동시에 완료했다. 두 쓰기가 4ms 차이로 같은 빈 값을 읽은 뒤 모두 성공을 반환했지만 다시 열었을 때 한 위젯 위치만 남았다. | `desktopWidgetPositions.ts`와 `useDesktopWidgetDrag.ts`에서 위치 하나를 해당 위젯과 레이아웃에 대응하는 키에 기록한다. 위젯별 초기화 및 전체 초기화는 각각 한 토큰에 기록한다. 기존 v1 레이아웃을 복구 입력으로 보존한다. | 기준 충돌 `storage-race-baseline.json`. 최종 앱 재검증은 D절. |
| P7-02 | P2. About 창에서 포인터를 놓기 전에 키보드로 최소화했다. 창의 보이는 크기는 574×564.25 CSS px였다. Genie 첫 프레임은 520×520.25로 되돌아갔다. | `app/components/desktop/DesktopExperience.tsx`에서 포인터 해제 및 기하 복원 전에 화면에 그려진 경계를 얻는다. 복원은 마지막으로 확정한 창 위치와 크기를 사용한다. | 동일 Edge 입력의 최종 Genie 첫 프레임 574×564.25, 실제 560ms 모션 종료 후 복원 520×520.25. |
| P7-03 | P1. 같은 프로필의 두 탭이 같은 2048·Minesweeper·Rhythm·Drum 레코드를 읽은 뒤 모두 성공을 반환했다. 다시 연 저장소에서 최고 기록, 난이도 진행, 플레이 합계 또는 설정이 유실됐다. | 네 복합 레코드를 단일 `localStorage` 키에 다시 쓰는 구조에서 실제 경쟁이 발생한다. 검토한 Web Locks 후보는 렌더러 저장 캐시가 갱신되기 전에 다음 읽기를 허용했다. | **미해결.** 정확한 운영 모델 함수와 두 실제 Edge 탭을 사용한 진단 `storage-game-races-edge.json`. 세부 결과는 D절. |
| P7-QA-01 | P3 검증 도구. Windows WebKit 문서 검사의 모든 기능 검사는 통과했으나 스크린샷 직후 CSP 콘솔 오류가 발생했다. | 같은 `/support/` 응답에서 촬영하지 않으면 0건이었고, Playwright 촬영 옵션 두 가지는 각각 `style-src-elem` 위반 1건을 생성했다. `scripts/verify-documents-browser.mjs`에 `--no-screenshots`를 추가해 CSP 검증과 캡처를 독립 실행할 수 있다. | `webkit-screenshot-csp.json`. 제품 CSP와 검증의 콘솔 오류 판정은 그대로 적용된다. |
| P7-QA-02 | P3 검증 도구. Edge 현지화 실행 중 문서를 바꿀 때 진행 중이던 RSC 요청 12개가 취소됐다. 현지화와 레이아웃 검사는 통과했다. | 테스트의 직접 탐색 호출 시점에 실제로 진행 중인 같은 출처 RSC 요청만 추적해 취소 여부를 기록한다. 기타 HTTP·네트워크·렌더링 오류 판정은 적용한다. | 기존 512/513 원시 결과와 최종 재실행을 모두 보존한다. |
| P7-QA-03 | P3 검증 도구. 데스크톱 홈 테스트가 반응형 로고의 선택 파일에 고정된 400px 하한을 요구했다. | `verify-desktop-home-browser.mjs`는 실제 선택 파일과 고유 크기, 렌더링 경계, DPR을 대조한다. | 원래 `232×221` CSS 보정 측정과 최종 실제 파일 크기를 각각 보존한다. |
| P7-QA-04 | P3 검증 도구. 메뉴 러너가 이전 512px 로고를 고정하고 세 설정 버튼의 화살표에 하나의 선택자를 썼다. | `verify-menu-browser.mjs`에서 현행 96px 브랜드 소스와 언어 버튼의 화살표를 각각 검사한다. | 최종 Windows WebKit 메뉴 19개 뷰포트, 435/435. |

## C. 교차 플랫폼 결과

macOS의 실제 브라우저 시각·모션·오디오 동등성과 물리 장치의 접힘·Safe Area·소프트 키보드·스피커 출력은 `NOT_TESTED`다. [동일 소스 macOS 인수인계](PHASE_7_MAC_HANDOFF.md).

격리 빌드의 TypeScript, 기존 단위 339/339, 위젯 단위 13/13, 렌더링 HTML 32/32, 현지화 단위 10/10과 정적 카탈로그, 폰트 6/6, BGM 정책 2/2를 통과했다. ESLint 오류는 0개이며 `DesktopHome.tsx`의 기존 `<img>` 경고 1개가 있다. 렌더링 검사에서 응답별 CSP nonce·헤더, Contact 무명 폼 필드, HTTPS 정책, 문서 직접 진입과 별칭을 재검사했다. Windows WebKit의 문서 브라우저 러너는 30/30과 36개 레이아웃 표본을 통과했고 콘솔 오류는 0개였다.

Mapary와 PULTO의 공식 Apple 및 Google Play 상품 페이지는 GET 200을 반환했고 상품 제목이 일치했다. 이전 PULTO App Store 슬러그는 동일 앱 ID의 현재 상품 URL로 이동했다. ZESTOC은 카탈로그의 출시 예정 항목이다. [Mapary App Store](https://apps.apple.com/kr/app/id6760998507) · [Mapary Google Play](https://play.google.com/store/apps/details?id=com.samechan.Locary&hl=ko&gl=KR) · [PULTO App Store](https://apps.apple.com/kr/app/pulto/id6762429079) · [PULTO Google Play](https://play.google.com/store/apps/details?id=com.samestudio.Runtronome&hl=ko&gl=KR).

Apps 창의 EVRUNE·TOCOBI·SKKOO·Teru Bozu·WAESSEUM 상품 링크도 5/5 GET 200이었다. 이전 슬러그에서 리다이렉트된 경우 기존 상품 ID를 확인했다. [EVRUNE](https://apps.apple.com/kr/app/evrune/id6766725193) · [TOCOBI](https://apps.apple.com/kr/app/tocobi/id6782831874) · [SKKOO](https://apps.apple.com/kr/app/skkoo/id6791977588) · [Teru Bozu](https://apps.apple.com/kr/app/terubozu/id6789223358) · [WAESSEUM](https://play.google.com/store/apps/details?id=com.samestudio.waesseum&hl=ko&gl=KR).

### 최종 QA 매트릭스

| 영역 | Windows 실제 브라우저 | 모바일 CSS·터치 에뮬레이션 | macOS | 물리 모바일 |
| --- | --- | --- | --- | --- |
| iMac Intro | PARTIAL · Edge 정상 약 6.9초, 감소 모션 콜드 편차. 직접 문서 경로는 인트로 생략 | PASS · 일반 세로·가로에서 확대와 인수인계 | NOT_TESTED | NOT_TESTED |
| Desktop | PASS · 홈 235/235, 로고·시계·달력과 닫힌 창으로 시작 | PASS · 73개 레이아웃 표본에 크기별 재배치와 스크롤 포함 | NOT_TESTED | NOT_TESTED |
| Dock | PASS · 포인터 확대, 순서·활성·최소화 | PASS · 작은 화면과 가로·태블릿 크기 | NOT_TESTED | NOT_TESTED |
| Window System | PARTIAL · 최종 Edge 181/181. Windows WebKit 전체는 울트라와이드 프레임 지연 뒤 미완료 | PASS · 단일 창 및 크기 전환 | NOT_TESTED | NOT_TESTED |
| Genie Effect | PASS · 중심 경로와 조절 중 최소화 | PASS · Dock 기점과 모바일 복원 | NOT_TESTED | NOT_TESTED |
| Widgets | PASS · Edge 55/55, Windows WebKit 45/45. 독립 위치 저장 및 기존 위치 복원 | PASS · 길게 누르기, 회전·리사이즈 에뮬레이션 | NOT_TESTED | NOT_TESTED |
| App Windows | PARTIAL · Mapary·PULTO·ZESTOC·Apps·About 실행. PULTO Google Play 이미지 일부에 대체 표시 | PASS · 좁은 너비와 글씨 설정 | NOT_TESTED | NOT_TESTED |
| Contact | PARTIAL · 초안 수명·오류 포커스·발송 전 입력 경로. OS 한국어 IME 미검증 | PASS · 모의 터치와 조합 입력 브라우저 범위 | NOT_TESTED | NOT_TESTED |
| Legal Documents | PASS · 본문·쿼리·별칭·HTML·복원 | PASS · 리플로와 스크롤 | NOT_TESTED | NOT_TESTED |
| Drum | PARTIAL · Edge 18/18에서 실제 타격·소스, 설정·녹음. 물리 출력 미검증 | PARTIAL · 모의 터치와 악기 타깃 | NOT_TESTED | NOT_TESTED |
| Minesweeper | PARTIAL · Edge 502/502·Windows WebKit 496/496. 정확히 겹치는 저장 충돌 미해결 | PASS · 113개 레이아웃 표본, 타일·Pan·Pinch·회전 | NOT_TESTED | NOT_TESTED |
| 2048 | PARTIAL · Edge 258/258·Firefox 10/10·Windows WebKit 재실행 252/252. 정확히 겹치는 저장 충돌 미해결 | PASS · 스와이프와 크기별 보드 | NOT_TESTED | NOT_TESTED |
| Rhythm POP | PARTIAL · 네 곡·16차트 모델과 브라우저 실제 오디오·입력. 동시 기록과 물리 출력 미확인 범위 | PARTIAL · 모의 터치 UI 및 레인 | NOT_TESTED | NOT_TESTED |
| Localization | PASS · Edge 513/513·Windows WebKit 143/143, 폰트와 60개 설정 조합 | PASS · 다섯 언어와 경계 화면 | NOT_TESTED | NOT_TESTED |
| Appearance | PASS · 4개 글씨 크기와 3개 테마 | PASS · 큰 글씨·스크롤·반응형 | NOT_TESTED | NOT_TESTED |
| Data Recovery | PARTIAL · 기존 손상·쿼터·재접속과 위젯의 독립 저장. P7-03 남음 | PARTIAL · 에뮬레이터 저장 수명 범위 | NOT_TESTED | NOT_TESTED |
| Accessibility | PARTIAL · 키보드, 포커스와 트리. Narrator 실제 발화 미검증 | PARTIAL · 접근성 이름·접촉 영역. TalkBack·VoiceOver 미검증 | NOT_TESTED | NOT_TESTED |
| Performance | PARTIAL · 최종 대표 콜드 전송량 및 지속 사용 측정 | PARTIAL · 제한 CPU/네트워크 에뮬레이션 | NOT_TESTED | NOT_TESTED |

- 최종 Edge 창 검사는 12개 뷰포트와 105개 모션을 포함해 181/181이었다. Windows Edge 실제 설정은 감소 모션이었다. 정상 모션을 지정한 최초·새로고침 인트로는 6.909초 및 6.900초, 실제 시스템의 웜 감소 모션은 425ms였다. 콜드 감소 모션 두 표본은 758–825ms였다. 동일 모션 소스의 Windows WebKit 전수 시도는 168개 통과 후 3440×1440 Mapary 닫기에서 프레임이 지연돼 제때 애니메이션 종료 신호를 받지 못했다. 최종 WebKit 집중 Genie 검사는 실제 560ms 종료를 확인했다.
- 동일 창·Dock·인트로 관련 파일 9개를 두 후보에서 해시로 대조했다. 3018의 Edge·Windows WebKit Dock 검사는 각 19개 뷰포트·604개 검사를 통과했다. 촬영을 끈 Windows WebKit 3018 문서·창 통합 검사 50/50에서 Support 진입 CSS 타이밍은 350ms로 재현됐다. 그 이전 단계의 Support 타이밍 실패는 재현되지 않았다.
- 최종 설치형 Windows Firefox 161.0.1에서 2048 집중 모션 10/10, Rhythm 실제 브라우저 오디오·입력·수명주기 54/54를 확인했다. Edge에서 Candy Rush, Neon Drive, Pixel Party, Hypernova의 Easy 차트를 실제 오디오 시간으로 끝까지 실행했다. 각각 93·99·115·97개 노트에 합성 게임 입력을 넣어 4곡 모두 100,000점, MISS 0개, 결과 저장과 새로고침 복원을 확인했다. 네 난이도·16개 차트 전체의 노트·롱 노트·판정·종료는 단위 실행에서 확인했다. 동일 음악 소스의 실제 Edge Offline Audio 렌더는 4/4였고 신호 클리핑 및 비유한 샘플은 없었다. 실시간 브라우저에서 16개 전곡 완주와 물리 스피커 지연은 `NOT_TESTED`다.
- 실제 Chrome DevTools 입력 프로토콜로 데스크톱과 390×844 모의 터치의 Contact 제목에 한글 조합 과정과 `한글 입력 & 例`를 입력했다. 주소는 루트로 유지됐고 네 필드에는 네이티브 직렬화 이름이 없었다. Windows OS 한국어 IME의 실제 키 입력과 스크린 리더 실발화는 별도 범위다.
- 최종 Edge에서 Mapary Apple 12장·Google Play 4장과 PULTO Apple 6장은 실제로 로드됐다. PULTO Google Play는 4장 중 2장을 표시했고 Google CDN의 브라우저 로드가 차단된 2장에는 현행 대체 상태가 나타났다. 각 앱의 제공 문서 링크와 ZESTOC의 출시 예정 표기를 확인했다. `release-store-gallery.json`.
- `WEBSITE_BGM = DISABLED`. Edge 전체 정책 러너에서 57개 검사와 오디오 요청 0건을 확인했다. 러너의 두 페이지가 계속 visible이어서 가시성 행은 `PARTIAL`이었다. 같은 Edge 창의 두 번째 탭으로 홈과 Rhythm 메뉴를 연 별도 재현에서 실제 `hidden` 이벤트와 사용자 재생 전 AudioContext·미디어 호출 0건을 확인했다. Drum과 Rhythm의 사용자 동작 후 실제 Web Audio는 별도로 실행했다.

## D. 이전 단계 잔여 항목

- [Web Locks](https://www.w3.org/TR/web-locks/) 진단에서는 같은 프로필의 별도 창이 네이티브 잠금을 공유했고 별도 프로세스의 새 프로필에 독립 저장소가 있었다. 실제 앱의 두 탭에서는 첫 잠금이 시계 위치를 쓴 뒤 1ms 후 다음 잠금이 여전히 빈 값을 읽었다. `storage` 이벤트는 그 뒤 도착했다. 잠금 대기 중 창을 닫으면 대기 쓰기가 취소되는 것도 확인했다. 이 후보의 제품 변경은 제외했다. `storage-widget-trace-edge.json`, `storage-lock-contexts*.json`.
- 네 저장 모델의 격리 재현에서 2048의 높은 이동 점수 12가 최종 최고점 0으로 덮였다. 지뢰찾기의 쉬움 첫 공개는 사라지고 중간 난이도만 남았다. Rhythm의 같은 차트에 두 결과를 저장했으나 100,000점이 사라졌고 플레이 횟수는 1이었다. Drum에서는 Master 변경을 잃고 BPM 146만 남았다. 각 재현은 두 탭이 동일한 원래 값을 실제로 읽은 후 두 `setItem`을 성공시키고 다시 열어 마지막 결과를 확인했다. Edge의 두 별도 프로필 저장은 독립적이다.
- 최종 위젯 후보는 두 브라우저에서 시계와 달력의 독립 위치를 보존했다. 고정 최대 위치 슬롯 8개와 초기화 토큰 3개를 사용한다. 기존 집계는 읽기 전용 복구 입력으로 남는다. 정확히 같은 위젯·레이아웃의 동시 이동은 마지막 물리 쓰기가 이긴다. 오래된 초기화 전 토큰을 읽은 이동이 다른 탭의 초기화 후 동일 슬롯에 덮이는 합성 테스트에서는 최신 위치를 기본값으로 처리했다. 이 조합의 실제 브라우저 재현은 `NOT_TESTED`다. `widget-slots-race-*.json`, `widget-reset-same-slot-residual.json`.
- Phase 5의 13개 결함을 단위와 브라우저 경로로 다시 확인했다. 잘못된 글씨 크기 값과 위젯 구버전·손상·쿼터·순차 충돌(1–4), Drum 오래된 탭과 손상 저장(5–6), 난이도별 손상·현재 보드·끝난 기록(7–9), 2048 ID와 오래된 진행(10–11), Rhythm v1 복구(12), 문서 복원 쿼리(13)를 포함한다. 최종 Edge 통합 복구 첫 실행은 11/12였고 Rhythm 시작 대기가 30초를 초과했다. 격리된 동일 빌드 재실행은 28.8초 만에 시작해 실제 361점 및 1건 저장, 새로고침 후 자동 재생 없이 복원까지 통과했다. 단일 실행과 재실행을 각각 보존했다. [Phase 5](FINAL_STABILIZATION_PHASE_5.md) · [Phase 6](FINAL_STABILIZATION_PHASE_6.md).

## E. 수명주기

`audit-stabilization-browser.mjs --mode endurance`는 실제 화면의 창 이동·크기 조절·최소화·복원, 운영 문서 창, Drum 타격, 세 게임 동시 실행, 외관·로케일, 위젯 드래그를 반복한다. CDP로 GC 전후 힙·DOM·리스너와 앱 타이머·rAF·AudioContext·실시간 소스 수를 수집한다. 합성 저장은 격리 프로필에만 기록한다.

최종 Edge 세션은 1,200.038초 동안 20/20회 통과했다. Mapary 열기·이동·크기 조절·최소화·복원, 문서 창 변경, Drum의 실제 소스 시작, 세 게임 동시 실행, 다크·라이트와 한국어·영어 전환, 위젯 이동을 반복했다. 실제 Rhythm 플레이를 4회 시작하고 최소화·복원 뒤 일시정지를 확인했다. 클릭부터 준비까지는 약 15.6–47.5초였다. 브라우저 크래시·콘솔 오류·처리되지 않은 거절은 0건, 계측 요청 295건에서 예상 밖 실패는 0건이었다.

| 모든 창을 닫은 뒤 GC 표본 | 힙 B | DOM 노드 | JS 리스너 | 타이머 / 인터벌 / 대기 rAF | 실시간 오디오 소스 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 콜드 | 4,003,940 | 985 | 339 | 1 / 0 / 0 | 0 |
| 5회 | 8,536,408 | 1,177 | 556 | 1 / 0 / 0 | 0 |
| 10회 | 9,079,276 | 1,188 | 556 | 1 / 0 / 0 | 0 |
| 15회 | 9,225,308 | 1,177 | 556 | 1 / 0 / 0 | 0 |
| 20회 | 9,431,128 | 1,188 | 556 | 1 / 0 / 0 | 0 |

앱 모듈을 연 뒤 힙이 늘었고 이후 표본에서 리스너와 타이머 수는 일정했다. 마지막에는 재사용한 실시간 AudioContext 1개가 열려 있었고 활성 재생 소스는 0개였다. 오프라인 렌더 컨텍스트는 4개 생성됐다. 이 세션의 자동화 탭 전환 중 홈의 `visibilitychange`는 관측되지 않았다. 실제 숨김과 무배경음은 C절의 별도 두 번째 탭 재현에서 확인했다. `endurance-release/report.json`, `endurance-release/endurance-final.png`.

## F. 성능

Phase 6에서 동일 조건의 다섯 언어 콜드 데스크톱·제한 모바일 10개 표본이 2,000,000 B 이하였다. 한국어 제한 모바일 최대 1,913,738 B, 번체 제한 모바일 1,692,466 B였다. 기준 원시 결과와 지표는 [Phase 6 성능표](FINAL_STABILIZATION_PHASE_6.md#d-초기-로딩-성능)에서 확인한다.

| 최종 대표 콜드 프로필 | 전송 B | 폰트 B / 요청 | LCP ms | CLS | 준비까지 TBT ms | Dock 조작 가능 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 한국어 제한 모바일 | 1,914,916 | 519,993 / 3 | 5,376 | 0.0053 | 1,218 | 12,114 |
| 일본어 데스크톱 | 1,352,216 | 159,651 / 3 | 912 | 0.0000 | 0 | 7,857 |
| 번체 제한 모바일 | 1,693,682 | 299,161 / 3 | 4,340 | 0.0053 | 465 | 11,749 |

대표 세 표본에서 첫 화면의 게임 코드·오디오 요청은 0건이었다. 지역 폰트 및 공용 Nunito의 전송량은 해당 Phase 6 표본과 같았고 세 표본 모두 2,000,000 B 이하였다. 모바일은 390×844·DPR 2, CPU 4배 감속, 120ms 지연과 다운로드 500,000 B/s 조건이며 네이티브 기기 체감 성능은 `NOT_TESTED`다. 최초 세 표본의 타이밍에는 같은 호스트에서 창 QA와 실제 오디오 렌더가 겹친 부하가 포함됐다.

집중 브라우저 검사가 끝난 뒤 같은 제한 모바일 조건으로 한국어와 번체를 다시 실행했다. 한국어는 1,914,938 B, LCP 3,840ms, TBT 104ms, Dock 준비 10,893ms였다. 번체는 1,693,690 B, LCP 4,012ms, TBT 135ms, Dock 준비 11,098ms였다. 두 프로필의 CLS는 0.0053이었다. 최초 표본의 지연과 전송량도 보존했다. `release-performance-repeat/`.

최종 Edge의 별도 통합 성능 스모크는 13/13이었다. 처음 일반 앱 6개 실행·창 복원·2048 입력, Drum 실제 첫 타격·Rhythm의 명시적 미리 듣기와 플레이, 뒤이은 창 종료의 요청과 시간을 기록했다. 브라우저의 신뢰된 클릭과 키 입력은 이벤트 핸들러까지와 다음 프레임까지를 계측했다. `release-smoke-edge/report.json`.

대표 Edge 데스크톱에서 Mapary 첫 창 준비 699ms, 복원 575ms와 추가 요청 0건, Drum 창 준비 795ms, 첫 타격 조작 141ms 및 초기 샘플 요청 10건이었다. 지뢰찾기·2048·Rhythm 창은 795–821ms에 준비됐다. 같은 실행의 명시적 Rhythm 미리 듣기는 준비에 13,974ms가 걸렸다. 표본 클릭·키 입력 다음 프레임은 각각 14.7ms와 3.4ms였으며 게임의 물리 입력 지연은 따로 계측하지 않았다.

## G. 운영 릴리스 차단

`PRODUCTION_RELEASE_BLOCKED`. P7-03 동시 게임·Drum 저장 결함을 해결해야 한다. `samestudio.kr`에 트래픽을 보내는 활성 Cloudflare Worker·배포 SHA·RSC 패치, apex HTTPS와 운영 Contact 개인정보 보호의 반영은 운영 증거가 필요하다. Watch Pad 음원 3개 권리 또는 공개 제외 승인, Studio 개인정보 고지 승인이 필요하다. 기존 개발 의존성 Moderate 7개 기록도 유지한다. [Phase 4.2 차단 조건](FINAL_STABILIZATION_PHASE_4_1.md#h-phase-42-실행-준비).

## H. 전달과 증거

| 로컬 커밋 | 내용 |
| --- | --- |
| `96cfbcda3b39dca959a277bcc59af5c546f1d110` | Genie 시작 창 경계 수정 |
| `ccd2d3bc5cd419213608aaf2c8f63a3b208a3300` | 독립 위젯 위치 저장 및 회귀 · 정확한 제품 빌드 기준 |
| `2dc6fb7` | 창 모션·Dock·통합 데스크톱 사용자 입력 검사 |
| `8e459ce1435dc281d73ddb2de6eab700b89de107` | 브라우저 수명주기, 검증 도구 및 저장 복구 시나리오 |
| `b289e86ad68404e5964c33179582dc5db451ac4c` | 현행 브랜드·언어 메뉴 검증 |

빌드와 작업 트리에서 제품 파일 161개의 SHA-256이 일치했다. 클라이언트 출력은 643개 파일, 899,038,509 B였다. 빌드에 기존 middleware 이름 경고가 있다. 문서 전달 커밋은 `git log -1 -- docs/agent/FINAL_STABILIZATION_PHASE_7.md`로 확인할 수 있다.

기존 Phase 5·6 및 비교 후보의 미리보기와 검증 자료를 보존했다. 두 Phase 7 후보에는 필요한 소스만 격리했고 종속성·공개 에셋은 기존 설치와 원본을 참조했다. 출력의 바이트 수는 클라이언트 파일 논리 합계이며 기기 전체의 실제 할당 용량과는 별개다.

| 증거 | `outputs/stabilization-phase7/` 상대 경로 |
| --- | --- |
| 빌드와 정적 게이트 | `release-build.log`, `release-source-hashes.json`, `release-static-gates.json`, `release-model-policy.log` |
| 최종 Edge 모션·실제 프레임 | `window-release-edge-system/report.json`, `intro-release-edge-standard/result.json`, `intro-release-edge-system/result.json`, `resize-interruption-release-edge-retry.json` |
| 최종 Windows WebKit 집중 시험과 기준 Dock | `resize-interruption-release-webkit.json`, `dock-final-edge/result.json`, `dock-final-edge/screenshots/dock-1280x720.png`, `dock-final-webkit-no-capture/result.json` |
| 위젯 UI·재현과 기존 저장 복구 | `widgets-release-edge/arranged.png`, `widgets-release-webkit/report.json`, `widget-slots-race-msedge.json`, `widget-slots-race-webkit.json`, `persistence-release-edge.json`, `persistence-rhythm-release-edge-retry.json`, `storage-game-races-edge.json` |
| 문서 및 현지화 | `release-documents/result.json`, `release-localization-edge/report.json`, `release-localization-webkit/report.json`, 기준 화면 `documents-baseline-webkit/support-mobile.png` |
| 오디오·게임·성능 | `firefox-release-rhythm/report.json`, `firefox-release-2048/report.json`, `rhythm-music-final-edge/report.json`, `release-rhythm-chart-smoke/report.json`, `no-bgm-home-secondary-tab.json`, `release-performance-summary.json`, `endurance-release/` |

저장과 모션을 각각 승인된 `sol-extra-high`, `sol-high` 역할에 한 번 배정하고 결과를 통합했다. 역할의 설정은 GPT-6.2 Sol Extra High·High다. 이 세션의 활성 루트 모델·추론 수준과 Fast Mode 실제 전송 상태는 개별 실행 메타데이터가 없어 `UNKNOWN`이다. Fast Mode 설정은 유지했다. `test:models`의 일곱 역할과 기본값 검사 결과는 정적 설정 검증이다. Graft로 러너 API, 스토어 URL과 Worker 보안 정책을 탐색했고 루트 호출의 도구 추산 절감은 약 9,488토큰이다. RTK 1.3.0으로 Git 시작·변경 상태와 이력을 점검했다.

이 단계의 Git push와 운영 배포는 각각 0회다. Phase 8 SEO·정규 URL·사이트맵·robots·OG·파비콘·스토어 링크와 404 최종 점검은 별도 요청 후 시작한다.
