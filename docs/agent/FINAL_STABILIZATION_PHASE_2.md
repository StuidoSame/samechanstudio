# SAME STUDIO 최종 안정화 Phase 2

2026-12-03 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_2_PASS`. Phase 2 코드 구조 및 회귀 검증. [Phase 1 결과](FINAL_STABILIZATION_PHASE_1.md) · [Phase 0 기준선](FINAL_STABILIZATION_BASELINE.md).

## 변경과 우선순위

| 우선순위 | 실제 문제와 개선 | 제품 커밋 |
| --- | --- | --- |
| A · 창 상태와 입력 | `DesktopExperience.tsx`에서 명령마다 React·최신 참조·브라우저 히스토리가 반복 계산하던 상태를 한 번 계산한다. 나가는 히스토리 스냅샷을 먼저 저장하고 같은 결과를 들어오는 항목과 React에 전달한다. `useDesktopWindowGestures.ts`가 포인터 캡처, 이동·resize 미리보기, 키보드 조작 및 정리를 담당한다. 제목 포커스 rAF를 공통 예약 경로에서 취소한다. | `8f1bd6d` |
| A · 페이지 준비 판단 | `PageTransitionProvider.tsx`가 퇴역한 `.site-shell`과 현재 문서 페이지에 없는 archive body 표식을 참조해 정상 도착도 안전 타임아웃으로 처리했다. `HomeEntry`, `DesktopRoutePage`, `PolicyPageLayout`이 실제 페이지 표시 위치에서 route marker를 제공한다. `cosmicNavigation.ts`가 URL·쿼리·준비 표식·main·앵커를 함께 검사한다. 기존 모션 시간과 URL 규칙을 사용한다. | `a260ffd` |
| A · 게임 입력 생명주기 | `gameUI.tsx`에서 지뢰찾기·2048의 Escape 및 Tab 포커스 순환을 공통화했다. 각 게임의 선택 가능한 컨트롤 범위, 2048 결과창 동작, IME 필터를 유지한다. 비활성화 또는 언마운트 이후 대기 중인 가시성 microtask가 상태를 갱신하지 않는다. | `9aa7230` |
| B · 스타일 | `app/globals.css`에서 같은 무조건 selector·property·priority의 뒤 선언에 가려진 SectionCosmos 선언 20개를 제거했다. 뒤 선언의 값과 순서는 그대로다. 기존 Rhythm 사용자 CSS의 반복 1건은 변경하지 않았다. | `dd22ca7` |

창의 저장·최대화 기하, 시작 위치 고정 resize, 닫기와 최소화의 의미, 공통 모션 컨트롤러와 Genie pose는 기존 계약을 사용한다. 문서 선택과 읽기 상태를 한 갱신으로 반영한다. 이전 reducer와의 결정론적 비교에서 1,101개 연속 동작의 결과와 변경 없음 시 참조 동일성이 일치했다.

Dock은 기존 단일 목록에서 직접 창 목록을 구성하고 게임 선택기는 별도 창 3개로 위임한다. 시계의 단일 분 단위 타이머는 위젯 하위 영역에 있으며 달력은 날짜·로케일 입력을 사용한다. 전역 키 바인딩을 추가하지 않았다. 지뢰찾기·2048 규칙, 2048 타일 FIFO·ID, Rhythm 차트·판정은 이미 독립 모듈에서 테스트된다. Drum·Rhythm은 라이브 AudioContext를 공유하고, Drum의 KIT·TAKE·CLICK과 Rhythm의 gain/source는 각자 종료한다. 활성 게임 공통 저장 함수와 개별 파서, 환경 설정 Provider, 각 저장 키와 데이터 형식을 유지했다. Contact 임시 입력 정책과 공식 문서·번역 원문은 보존했다. 이 범위에서는 전역 React commit 횟수를 계측하지 않았다.

## 변경 전후 측정

시작 HEAD `3090bd4ac9c2a8efefe5f261b5a22619aefb2977`, origin/main `04146b6c8a5e51756bb9138091cfef47397ab0c8`, fetch 후 25개 앞섬·0개 뒤처짐. 기존 Rhythm 작업으로 작업 트리가 변경된 상태였다. Phase 2 시작의 제품 소스·설정 해시는 Phase 1과 동일했다. 기존 변경 11개는 개별 SHA-256으로 비교했다.

| 항목 | 변경 전 | 변경 후 |
| --- | ---: | ---: |
| 소스 확장자 파일 | 235 | 236 |
| 소스 물리 줄 | 48,234 | 48,386 |
| TypeScript 및 TSX 줄 | 17,428 | 17,474 |
| CSS 줄 | 13,845 | 13,807 |
| 최대 앱 TSX `SiteHeader.tsx` | 568줄 | 568줄 |
| `DesktopExperience` | 550줄, 분기 위치 106 | 448줄, 분기 위치 86 |
| 앱 TS AST 분기 위치 | 1,773 | 1,767 |
| 가장 깊은 앱 분기 중첩 | 10 | 10 |
| 앱 listener / timeout / interval / rAF 호출 위치 | 117 / 31 / 2 / 30 | 117 / 31 / 2 / 29 |
| 같은 조건·selector·property·값 CSS 묶음 | 21 | 1 |
| 리터럴 상대·별칭 import 순환 | 0 | 0 |
| ESLint | 기존 경고 1 | 기존 경고 1 |
| 단위 검사 | 320 PASS | 326 PASS |
| 빌드 파일 | 692 | 692 |
| 빌드 논리 크기 | 957,662,831 B | 957,669,467 B |
| 빌드 시간 | 9.462초 | 17.108초 |

물리 줄은 공백·주석과 검사 코드를 포함한다. 분기·호출 위치는 TypeScript AST의 정적 계측이며 런타임 동시 리소스 수는 별도다. 동적 import가 계산하는 경로는 순환 수에 포함하지 않는다. 빌드 변화는 총 +6,636 B, JS +6,754 B, CSS −364 B다. 단일 빌드 경과 시간은 하드웨어와 실행 부하의 영향을 받는다. 근거는 `structure-comparison.json`, `build-comparison.json`, `css-duplicates.json`에 있다.

Phase 1의 단위 검사 감소 13개를 Git diff와 로그로 확인했다. 폐기 캐러셀 4개, 우주 비행 7개, 혼합 파일 내 기존 오버레이·showcase 전용 2개였다. 앱 플랫폼·SEO 검사는 유지됐다. Phase 2에서는 창 기하·문서 상태 2개, 경로 도착 2개, 게임 입력·테어다운 2개를 추가했다.

## 검증과 차이

| 검증 | 실제 결과 |
| --- | --- |
| 타입·린트 | PASS. CSS로 크기를 정하는 동일 출처 로고 `<img>`의 기존 `no-img-element` 경고 1개. 이미지 최적화는 Phase 3 후보 |
| 단위 | 326/326. 폰트·에셋·No-BGM 및 게임 엔진 포함. 테스트 중 포트 24678 중복 WebSocket 메시지 1회, 검사 실패 0 |
| 현지화 | 10/10, 원본 카탈로그 문제 0 |
| 최종 Production / HTML | Node 24.14.1 및 npm 11.11.0, 빌드 성공, HTML 28/28 |
| Edge 대표 기능 | 158.0.4370.45, 1440×900 정상 모션, 13/13. 실제 클릭·타격·게임 키, 정책·설정 및 저장 포함 |
| Edge 창·위젯 | 창 167/167, 화면 12종, 애니메이션 표본 100회, 페이지·요청 오류 0. 시계·달력 55/55, 저장 복원과 터치·키보드 경로 확인 |
| Edge 게임 입력·오디오 | 지뢰찾기·2048의 실제 Tab·Shift+Tab·Escape와 Contact 입력 9/9. Rhythm gameplay 77/77에서 오디오 시간, 실제 타격·롱노트, 일시정지·재개, Contact 격리, 이전 저장 및 소스 종료 확인 |
| Windows WebKit 27.2 | 뷰포트 7종, 142/142. 다섯 언어와 테마 및 Contact 초안 검사 포함 |
| Edge 전환 비교 | 계정 삭제 안내에서 홈·지원·EVRUNE 정책으로 각 2종 모션. 이전 6/6의 안전 타임아웃 약 2.50–2.51초가 최신 0.17–0.47초에 완료되고 경고 0. 홈 인트로 관측 및 정책 query 유지 |
| Edge 화면 비교 | 홈과 계정 삭제 안내 각 1440×900 / 390×844에서 계측 위치·색·폰트 동일. 4쌍 중 3쌍 픽셀 동일. 데스크톱 홈 6픽셀은 RGB 채널 최대 1 차이 |
| 공개 경로의 로컬 응답 | 홈·About·문서 등 6개 HTTP 200. 별칭 3개는 기존 query를 보존하며 301→200 |

전환 시간은 루프백 빌드의 실제 DOM 전환 표식 관측값이다. 기존 Window animation 프리셋을 유지했다. Edge 대표 기능에서 확인한 초기·지연 요청 76개는 HTTP·네트워크 오류 0이었다. Drum·Rhythm을 순서대로 실행해 라이브 AudioContext 1개와 Rhythm 오프라인 컨텍스트 1개를 관측했다. 게임을 모두 최소화하거나 닫은 표본에서 활성 BufferSource는 0이었다. 물리 macOS Safari/Chrome, iOS·Android·폴더블, 실제 사용자 저장 기록은 이번 격리 검사의 범위 밖이다. `outputs/stabilization-phase2/`에 로그, 비교 스크린샷, 픽셀 계측 및 빌드 증거를 보존했다.

## Next 초기 보안 조사

설치본·manifest·lockfile은 Next `16.2.6`, Vinext `0.0.50`이다. Phase 0 감사의 운영 critical 패키지 1행에는 Windows 파일시스템과 AVIF(16.3.3), Node ImageResponse(16.3.6), SVG와 Cache Components(16.4.1)의 권고 5건이 포함된다. 전체 감사 수정 후보 16.5.0의 현재 구성 호환성은 미검증이다. 관련 공식 권고별 범위와 수정 버전은 Phase 1 보고서에 연결했다. [Next 공식 권고 목록](https://github.com/vercel/next.js/security/advisories?query=severity%3Acritical+ecosystem%3Anpm) · [16.5.0 릴리스](https://github.com/vercel/next.js/releases/tag/v16.5.0).

현재 Worker는 `/_vinext/image`와 Cloudflare Images 바인딩을 사용한다. 로컬 기존 빌드 두 개에서 네이티브 Next 이미지 최적화, Sharp 또는 Node `next/og` import를 확인하지 못했다. 앱의 Cache Components 설정·지시어도 없었다. 공개 홈의 정상 요청은 확인됐으며 실제 운영 origin·Worker revision 및 권고 도달성은 `UNKNOWN`, 상태는 `NEEDS_REVIEW`다. [Vinext](https://github.com/cloudflare/vinext/blob/v0.0.50/README.md#faq) · [Cloudflare Images 바인딩](https://developers.cloudflare.com/images/optimization/binding/).

## 재현 환경과 인수인계

- Phase 2 시작 시 3002와 3011 모두 수신 중인 프로세스가 없었다. Phase 1 산출물로 3011을 복구해 비교에 사용했다. 최종 빌드는 [3012](http://127.0.0.1:3012/)에서 실행하고 기존 3002의 `dist`는 보존했다. 기록 시점 `node.exe` PID는 비교 24992, 신규 13136이다.
- `outputs/stabilization-phase2/preview-build`는 Phase 1 `node_modules`와 원본 `public`을 읽는 두 junction을 사용한다. 설치·public 전체 복제는 0이다. 검사에 사용한 소스 247개·4,509,483 B와 빌드 포함 검증 폴더는 링크 대상을 제외해 962,527,056 B였다. 물리 할당량은 `UNKNOWN`이다. 미리보기 및 비교 증거를 유지했다.
- 호스트 관리자 모델 표시는 GPT-6.2 Sol이다. 보안 검토 Sol Extra High 1회, 창 및 게임 수명주기 Sol High 2회를 호출했다. 실제 제공자 추론, Fast Mode 및 청구량은 `UNKNOWN`이고 설정을 수정하지 않았다. Graft 구조는 208파일·1,869노드·4,521엣지, MCP 6개 확인을 통과했다. 문맥 읽기 절감 추정 합계 483,843토큰이다. RTK 1.3.0을 로컬 Git 상태 확인에 사용했다.
- 제품 기록 HEAD `dd22ca7`. 최종 문서 커밋을 포함한 HEAD는 `git rev-parse HEAD`로 확인한다. 기존 사용자 변경 5개와 미추적 6개를 보존했다. Push·배포는 각각 0회다.

## Phase 3 성능 후보

1. 인트로 확대 중 `.cinematic-display-wallpaper`의 Phase 0 CLS 약 0.138부터 계측한다. 연출 시간과 렌더링 흔들림을 분리하고 실제 Dock 조작 가능 기준 7.85초를 대조한다.
2. 운영 초기 4.12 MB 중 Mapary·ZESTOC 원본 PNG 약 2.81 MB의 표시 크기와 전송을 확인한다. 전체 빌드 약 958 MB의 대부분은 이미지이며 정적 배포 입력·최초 전송·앱 첫 실행 전송을 각각 측정한다.
3. CJK 폰트 범위·캐시, 초기 JS/CSS, 게임 첫 실행의 오디오 샘플 요청, 이미지·폰트 캐시를 실제 네트워크 기준으로 확인한다. 초기 미실행 게임과 음원 지연 로드, 배경 이동, 창 정지 후 메모리 및 리스너도 Phase 0과 비교한다.

Phase 3는 별도 승인 대기다. [다음 작업](NEXT_ACTION.md).
