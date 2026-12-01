# Intro Zoom Quality & Screen-Fit — 검증 및 인수인계

2026-12-01 KST · **`WEBSITE_INTRO_ZOOM_SCREEN_FIT_PARTIAL`**

이번 범위는 라벤더 iMac 인트로의 확대 중 선명도와 디스플레이→브라우저 screen-fit이다. 디자인은 고정했다. IAB에서 요청한 7개 viewport를 확인했으며, macOS·모바일 실기기·DPR은 미검증이라 전체 상태는 `PARTIAL`이다.

## 최종 상태

| 항목 | 결과 |
| --- | --- |
| 확대 중 화면 맞춤 | PASS — 7개 IAB viewport에서 SVG safe view가 viewport에 맞고 가장자리 seam 없이 덮임. macOS/실기기·DPR 미검증. |
| SAME STUDIO 텍스트 선명도 | PASS — 별도 DOM 텍스트가 390–3440px에서 화면 안에 있고 parent transform scale 1. 고DPR/물리 패널은 미검증. |
| 배경 시각 비교 | PASS (IAB 범위) — frozen 5800/6100ms 비교에서 어두운 seam 없음. SVG 파동은 사진의 충실한 근사이며 원본 픽셀과 동일하지 않음. |
| Desktop / Tablet / Mobile viewport | PASS (IAB viewport 범위) — 390×844, 844×390, 768×1024, 1280×800, 1440×900, 1920×1080, 3440×1440의 실제 inner dimensions와 root bounds 일치. 실기기 미검증. |
| 연속 재생 / 화면 출력 | PASS (IAB 범위) — 390×844 및 1024×768에서 6900.4ms 정상 완료, 창 닫힘 유지. rAF 표본은 GPU/presented FPS 측정이 아님. |
| 실제 사용 모델 | 실제 세션 기록: root GPT-6.1 Sol High, 카메라 Sol High, SVG/UI Terra Medium, tests Luna Max, docs Luna Medium. root의 기본 Sol Medium과 다름. 승인된 role/model 사용 기록 통합. |
| Source commit / 기록 HEAD | `00bea4ae4d6c9a28d641260fdfea2bb155a4556f` (`fix(intro): preserve sharp zoom and align screen handoff`). 기록 시점 HEAD는 이 SHA, branch `main`, origin 0 behind / 6 ahead. 이 handoff 문서 변경은 별도 커밋 대상. |
| Working Tree / Push / Deploy | 8개 source/test 파일, +371/−81 lines. 사용자 `package-lock.json` 25 deletions 보존·제외, SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190` 확인. Push 0, deploy 0. |
| 남은 이슈 | macOS·실제 모바일/태블릿·DPR 검증과 전체 wide screenshot 캡처. 1280px 이상 캡처는 도구가 폭을 잘라 전체 시각 검토가 불가함. |

## 변경과 자산 근거

- 디자인·구도·라벤더 톤과 원본 제품 이미지는 변경하지 않았다. 원본 전체 WebP는 1672×941, 50,778 bytes; 기존 display crop WebP는 780×402, 14,240 bytes다. 확인된 1672×941 PNG 원본은 Downloads의 `미니멀 라벤더 아이맥 데스크셋업.png`(1,433,867 bytes)이며 desktop WebP와 동일 장면이다. 더 높은 해상도 입력은 찾지 못했다.
- 780×402 저해상도 crop을 최종 확대까지 계속 쓰는 대신 같은 파동 형태를 충실히 재현한 별도 native SVG wallpaper를 만들었다. 원본 이미지와 새로운 벡터 배경은 유사하되 pixel-identical이 아니다. 안전 화면 crop(447,170,776,398)에서 RGB mean absolute difference 7.21/255, wave 영역 8.77/255다. 이는 사진과 근사 벡터 간 차이를 정량화한 값이며 “원본 픽셀 보존” 주장이 아니다. full-plane SVG는 safe 영역 외 확장만 더했고 중첩 safe 영역 색상은 보존했다.
- SVG는 공통 화면 좌표를 사용한다: root 776×398, `viewBox="-20 -2 820 406"`; `#safe` viewBox `2 2 776 398`. HTML 텍스트는 SVG 배경과 별도이며 화면 좌표계에 투영한다. 기존 전체 원본 이미지의 mask/frame은 수정하지 않았다.
- 원본 좌표에서 화면으로의 배율은 `max((viewportWidth + 2) / 776, (viewportHeight + 2) / 398)`이며, 카메라 scale은 이를 실제 contain 배율로 나눠 계산한다. 예전 2% overscan 대신 1 CSS px guard를 둔다. Intro와 desktop은 동일 SVG mapping을 사용한다. SVG2 표준: [Links Into SVG](https://www.w3.org/TR/SVG2/linking.html#LinksIntoSVG), [Intrinsic Sizing](https://www.w3.org/TR/SVG2/coords.html#IntrinsicSizing).
- 기존 6.9초 카메라 타임라인은 유지하며 device-layer scale/projection만 화면 viewport 기준으로 갱신한다. 현재 frame containment와 VisualViewport-derived desktop metrics를 사용하고 pinch zoom만으로 camera resize하지 않는다. 메뉴·Dock·i18n·앱 데이터·윈도우 상태·운영 URL은 변경하지 않았다. CSS 수정은 wallpaper URL과 shared inset mapping에 한정했다.

## 실제 IAB 증거

- IAB에서 390, 768, 1440, 3440px 폭의 4500ms DOM wordmark 크기는 각각 36.225, 41.35, 53.09, 99.00px. parent는 `cinematic-intro`, transform scale 1이며 글자 bounds는 viewport 안에 있다. 3440px 중앙 글자의 전체 시각 검토는 캡처 폭 제한으로 미실행이다. SVG full-plane의 왼쪽 seam은 실제 캡처에서 발견 후 수정했고 재캡처에서 사라졌다.
- Frozen frame 진단 URL은 `?intro=full&introAt=4500`, `?intro=full&introAt=5800`, `?intro=full&introAt=5950`, `?intro=full&introAt=6100`. 일반 `?intro=full`은 실제 6.9초 연속 재생이다. production query는 무시된다.
- 5800/6100ms crop JPEG의 per-channel MAE/255 범위는 0.06–0.30: 390×844 0.2987, 844×390 0.2262, 768×1024 0.1390, 1280×800 0.0956, 1440×900 0.08649, 1920×1080 0.0923, 3440×1440 0.0622. 모든 쌍에서 RGB<30인 어두운 pixel은 0. 390/844/768 캡처는 전체 폭, 1280/1440/1920은 1248px, 3440은 1339px로 잘려 저장됐다. 따라서 wide 전체 시각은 미검증이며 DOM bounds 결과와 구분한다.
- 1024×768에서 `?intro=skip`과 frozen 6100의 (50,100,900,450) 배경 crop MAE는 0이다. 실제 `?intro=full` 연속 재생은 390×844와 1024×768 모두 6900.4ms에 완료되고 창은 닫힌 상태였다.
- rAF 계측: 829 callbacks, median 8.3ms, p95 8.4ms, max 8.6ms/8.5ms, 33ms 초과 interval 0. interval 표본은 첫 600개(약 첫 5초)에 제한되며 GPU/presented FPS 또는 120Hz 성능을 뜻하지 않는다.
- 증거는 `outputs/intro-screen-fit/`의 `running-browser-evidence.json`, `fit-browser-evidence.json`, `pixel-comparison.json`, `zoom-final.jpg`, `after-1440-*`, `before-*`에 있다.
- 정상 viewport별 DPR·실제 패널의 물리 해상도는 별도 관측하지 못했다. 따라서 IAB CSS 화면 맞춤 PASS를 고DPR 광학 선명도나 모든 장치 성능으로 확장하지 않는다.
- 로컬 미리보기는 기존 `localhost:3001`에서 유지된다. 최종 IAB 기본 화면은 1280×720, 일반 인트로 완료, 열린 창 0개, 한국어였다.

## 자동 검사 및 리스크

- 최종 unit tests 177 PASS, target tests 54 PASS, production build PASS, built SSR HTML 17 PASS. TypeScript 검사와 영향 파일 ESLint PASS. 테스트의 미사용 import 경고 1건을 제거하고 해당 파일 lint를 재검증했다. Fresh frozen IAB console 0 errors/0 warnings.
- Graft refresh/check는 750 nodes로 통과했다(deep graph 미생성). 이번 작업 실제 세션 기록: root GPT-6.1 Sol High, 카메라 Sol High, SVG/UI Terra Medium, tests Luna Max, docs Luna Medium. 12:04 UTC(21:04 KST) token snapshot은 진행 중 시점이며 root total 14,139,555; 후속 종료분 미포함, 비용 UNKNOWN. 상세 수치는 `outputs/intro-screen-fit/token-snapshot.json` 참고.
- RTK 1.3.0 project local path는 재사용했다.
- scope 밖 앱/메뉴/정책 변경 0, 새 dependency 0, 원본 PNG/WebP overwrite 0. 사용자 lockfile diff는 보존한다.
- Production `dist/client/assets/cinematic-intro/lavender-display.svg`와 검증된 source SVG의 SHA-256이 일치하고 빌드 산출물에 포함됐다. RTK project cumulative estimate: 15 commands, input 1,886 / output 833 / saved 1,053 (55.83%); billing 절감액이 아니다.

## 다음 단계

1. macOS·실제 mobile/tablet·DPR 환경에서 확대 선명도, safe rectangle 정렬, 전환을 확인한다. wide full screenshot 캡처가 가능한 환경에서는 전체 프레임도 확인한다.
2. 미실행 환경은 PASS로 올리지 않는다. 사용자 `package-lock.json`을 보존하며 push/deploy하지 않는다.
