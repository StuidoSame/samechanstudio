# Cinematic Motion Refinement — 로컬 작업 기록

2026-12-01 KST · `WEBSITE_CINEMATIC_MOTION_LOCAL_READY` · 로컬 구현/필수 검증 완료, 최종 시각 승인 또는 배포 아님

## 결과 요약

라벤더 iMac 아트워크와 기존 제품 배치·형태·조명·색상, 데스크톱 데이터·창 배치·6개 Dock 순서를 보존하면서 인트로 타이밍, 카메라 궤적, 화면 내부 진입, 배경 handoff와 데스크톱 도착을 하나의 연결된 동작으로 조정했다. ZESTOC의 기존 빈 상태도 그대로 보존했다. 수정 범위는 cinematic intro 구성요소·기하 계산·모션 CSS와 데스크톱 CSS의 애니메이션 선택자에 한정했다.

Sites 및 computer-use 스킬의 기존 로컬 구현·브라우저 확인 흐름을 재사용했다. 배포는 수행하지 않았다.

| 단계 | 개선 후 시간 / 검증 |
| --- | --- |
| 초기 장면 | 0–800ms, 제품 아트와 장면이 먼저 안정적으로 표시 |
| 타이핑 | 800–2340ms, 첫 글자 940ms, 마지막 글자 2340ms, 글자 간격 약 140ms |
| 브랜드 정지 | 2340–3200ms, 860ms |
| 단일 카메라 이동 | 3200–5800ms, 2600ms, 공유 quintic log-scale 궤적 |
| Wallpaper handoff | 5600–6100ms, 500ms crossfade. 카메라 이동과 200ms 겹침 |
| Desktop arrival | 6100–6900ms, 800ms. 메뉴바·Dock·창이 차례로 나타남 |
| 전체 일반 모션 | 브라우저 관찰 6900.3ms, rAF callback 827회 |
| Reduced Motion | 브라우저 관찰 425.1ms, rAF callback 52회; 전체 장면 생략 후 도착 상태 |

개선 전 기존 duration 기록은 일반 4185.5ms, reduced 362.2ms였다. 별도 before 프레임 캡처의 관찰 종료는 약 4325ms이며, 로드·캡처 표본의 종료값이므로 duration 기록과 동일 계측으로 비교하지 않는다. before/after 연속 프레임 클립은 진단용 재생물로, 정밀 화면 녹화나 FPS 증거가 아니다.

## 원인과 바뀐 동작

개선 전 관찰에서는 제품이 인트로 시작 직후 opacity로 나타났고, 타이핑이 약 1.21초에 끝난 뒤 카메라가 약 1.5초 이동했다. 별도 단어 확대와 복제된 도착 텍스트가 있었으며, 화면 crop 중심이 약 1.5px 어긋나고 확대된 배경과 최종 배경 사이 연결이 맞지 않았다. resize 때 easing이 재시작됐고 문서 visibility 중단 처리가 없었다. `?intro=full` 개발 경로만 강제 재생이 일관됐으며 데스크톱 CSS는 OS reduced-motion 설정을 별도로 적용해 화면이 갑자기 나타날 수 있었다.

개선 후에는 제품 장면이 먼저 안정되고, 타이핑을 고정 위치에서 완성해 충분히 읽을 시간을 준 뒤 제품과 문자를 하나의 디스플레이 중심 카메라 변환으로 함께 이동시킨다. 도착 문구 복제와 별도 word scale은 제거했다. 기존 wallpaper의 780 × 402 crop을 동일 좌표와 cover 로직(1.02)으로 맞춰 카메라가 지나가는 중에 겹쳐 연결한다. coverage가 확보된 뒤 crossfade하고, handoff 후에는 확대된 제품 bitmap 대신 기존 데스크톱 native CSS 배경으로 이어진다. 기존 이미지 에셋은 그대로이며 새 이미지 생성이나 리샘플링은 하지 않았다. 문구는 투영 너비가 뷰포트의 65%에서 82%에 이르는 사이 opacity만 줄여 잘리기 전에 사라진다. 이후 기존 메뉴바·Dock·창이 순차 등장하며 모든 레이어와 입력 상태를 정리한 뒤 완료 콜백을 호출한다.

resize 시 현재 화면 자세와 속도를 이어받아 Hermite 방식으로 다시 맞추고 easing을 처음부터 재시작하지 않는다. rAF는 문서 visible 시간만 누적하며, outer fade의 WAAPI 및 native CSS motion도 pause/resume한다. 이미지 decode 실패 시 즉시 skip하고 미완료 대기는 6초 deadline으로 제한하며 Escape, unmount cleanup, route pause를 처리한다. 개발 전용 root 옵션만 일반 모션 재생을 강제하며 production은 OS reduced-motion을 따른다. 개발 진단은 UI를 바꾸지 않는 root data attribute와 최대 600개 rAF interval 표본을 쓴다.

## 실제 검증과 요청 매트릭스

검증 증거는 ignored `outputs/cinematic-motion/` 아래 저장했다. PASS는 표에 적은 브라우저나 하네스 범위에 한정한다.

| ID | 결과 | 실행한 확인과 범위 |
| --- | --- | --- |
| MOTION-01–04 | PASS | 일반 모션을 브라우저에서 처음부터 연속 재생: 초기 장면, 타이핑 진행, 문구 위치, 860ms 브랜드 정지 확인. |
| MOTION-05–09 | PASS | 실제 브라우저 재생에서 가속·중간 이동·감속, 디스플레이 중심 정렬, 제품/텍스트의 공통 확대를 연속 장면으로 확인. 개별 곡선 수치의 시각적 허용 오차를 별도 계측한 것은 아님. |
| MOTION-10–15 | PASS | 주변 제품 요소 이탈, 베젤 통과, 화면 진입, 780×402 cover crop과 wallpaper 색 연속성 및 텍스트 전환을 연속 재생으로 확인. |
| MOTION-16–17 | PASS | 동일 인앱 Chromium의 반복 연속 재생에서 검정/흰 화면, 화면 점프 또는 깜빡임을 관찰하지 못함. 제한된 재생 범위 내 관찰 결과. |
| MOTION-18–20 | PASS | 메뉴바, 6개 Dock, 기존 창의 순차 등장과 최종 입력 복구를 확인. |
| MOTION-21–23 | PASS | 1440×900 기준 및 1920×1080, 2560×1080, 1280×720, 1024×768, 768×1024, 390×844, 844×390에서 실제 치수 assert. overflow 없음. Desktop/tablet/mobile 크기 확인. |
| MOTION-24 | PARTIAL | 1440×900에서 390×844로 실제 resize 도중 전환을 완료했고 마지막까지 도착/입력 복구. 6908.8ms, rAF 최대 간격 33.3ms, 33ms 초과 1회. 회전은 별도 실제 기기 검증하지 않음. |
| MOTION-25 | PASS | OS reduced-motion 상태의 `?intro=replay`에서 브라우저 관찰 425.1ms 후 도착; Escape는 즉시 중단하고 레이어와 inert 상태를 제거. |
| MOTION-26 | PARTIAL | 1440×900 no-capture 계측 6900.3ms/827 samples, median 8.3ms, p95 8.4ms, max 16.6ms, 33ms 초과 0회. 이는 rAF callback 간격이지 실제 presented FPS, paint 또는 long-task 계측이 아님. |
| MOTION-27 | PASS | 정상 완료, reduced 경로, Escape 후 입력 가능 상태를 확인. Contact 임시 `Motion QA` 초안의 최소화/복구, Support 왕복, Dock 6개 유지 확인. |
| MOTION-28 | PASS | 기존 데스크톱 동작 및 데이터 보존; Contact 초안 복구, Dock 6개, ZESTOC 빈 상태 확인. |
| MOTION-29 | PASS | Support route 왕복 시 인트로 재실행 없음, 기존 페이지 제목 유지 확인. |
| MOTION-30 | PASS | production build 성공. rendered HTML 16/16, unit 112/112 통과. typecheck 및 영향 파일 ESLint도 통과. |

추가로 visibility clock, 첫 visible frame 재정렬, hidden pause, resize, 종료 및 callback cleanup을 다루는 runtime execution harness 6개 검사가 통과했다. 브라우저 호스트가 실제 `document.hidden` 상태를 만들지 않아 숨김 탭의 실제 브라우저 동작은 별도로 검증하지 못했다. Safari, Firefox, 실기기, 장시간 재생과 실제 화면 present/FPS는 UNKNOWN이다. 확대/고대비, OS/브라우저별 캡처도 수행 범위에 포함되지 않는다.

## 전후 미디어와 로컬 확인

- before 진단 WebM: `outputs/cinematic-motion/before-motion-sampled.webm` (1,388,052 bytes)
- after 진단 WebM: `outputs/cinematic-motion/after-motion-sampled.webm` (2,257,807 bytes; 최종 재생성본)
- before/after 진단 플레이어: `outputs/cinematic-motion/before-playback.html`, `outputs/cinematic-motion/after-playback.html`; 0.5×/0.25× 재생과 탐색 지원. 영상은 브라우저의 연속 캡처 프레임과 timestamp를 보존해 만든 진단물이며 화면녹화/FPS 증거가 아님.
- 장면 캡처: `brand-hold.jpg`, `camera-start.jpg`, `camera-middle.jpg`, `screen-entry.jpg`, `wallpaper-handoff.jpg`, `desktop-arrival.jpg`, `completed.jpg`.
- 로컬 미리보기는 `http://localhost:3001/?intro=full` 및 OS reduced-motion 경로 `http://localhost:3001/?intro=replay`에서 유지 중이다.

## 도구·모델·Git 기록

| 항목 | 확인 결과 |
| --- | --- |
| 기존 UI 및 사용자 파일 | 제품 아트, 기존 데스크톱 정보·창 배치·Dock, 운영 페이지는 보존. 사용자 `package-lock.json` 변경은 유지. SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190`, 25 deletions. |
| 세션 모델 스냅샷 | 프로젝트 관리 목표 GPT-6.1 Sol Medium과 실제 root 세션 GPT-6.1 Sol High는 다르다. desktop-state GPT-6.1 Sol High, desktop-shell GPT-6.1 Terra Medium, motion-tests GPT-6.0 Luna Max. 자동 위임의 native custom role 식별은 호스트에서 미지원; 역할 지침을 재사용한 명시적 model override 실행 기록. |
| 이번 작업 토큰 스냅샷 | 2026-12-01 10:04:27.250–10:27:22 UTC 측정. root 12,612,164 total; desktop-state 4,661,892; desktop-shell 3,100,459; motion-tests 731,142. 입력/캐시/출력/추론 세부값은 `outputs/cinematic-motion/models-usage.json`. 각 세션의 해당 구간 스냅샷이며 청구액은 UNKNOWN; 보고·커밋 이후 사용량 미포함. |
| Graft | 본 저장소 구조 탐색 및 freshness 확인. graph 666 nodes/1,353 edges, semantic graph 미생성(0%, pending 666). 도구 로그 `outputs/cinematic-motion/graft.log`. |
| RTK | 1.3.0, git status 11개 명령 누적 input 1,208/output 546, 추정 절감 662. 도구 추정치이며 청구량이 아님. |
| 시작 상태 | `main`, 시작 HEAD `66eb0d4b18533b6bcac5b5a1c03ffad58a6a6f98`. fetch 완료, ahead 11 / behind 0. 사용자 lockfile 변경으로 pull 생략. |
| 이번 구현 커밋 | 2개: `f2e2184` (geometry/timeline), `88ab2fa` (visible-time entry/runtime/handoff). 문서 커밋은 이 보고서 다음 별도 작업. |
| 기록 시점 HEAD | `88ab2fa7e8c87b7db08d42956f255a36dee40701`. 사용자 lockfile 변경은 그대로 남겨 보존. |
| Push / 배포 | 0건 / 0건. |

Vinext build 출력에 route classification을 정적으로 결정할 수 없다는 기존 도구 경고가 있었지만 build는 성공했다. 원격 push, 실제 배포, 최종 사용자 시각 승인은 수행하지 않았다.

## 남은 범위

- 실제 presented FPS·paint·long tasks와 장시간 메모리는 UNKNOWN.
- 실제 background tab visibility, Safari/Firefox, 실기기와 회전은 미검증.
- 진단 WebM은 연속 프레임 재생용이며 화면 녹화나 기기 성능 인증 자료가 아니다.
- `LOCAL_READY`는 요청된 로컬 구현과 필수 자동 검증 완료를 뜻하며 최종 시각 승인/배포를 뜻하지 않는다.
