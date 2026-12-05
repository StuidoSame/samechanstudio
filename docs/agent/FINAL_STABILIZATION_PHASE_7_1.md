# SAME STUDIO Phase 7.1 · 게임 동시 저장 안전성

2026-12-05 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_7_1_PASS` · 로컬 검증. 운영 상태는 `PRODUCTION_RELEASE_BLOCKED`다. [생산 설정의 로컬 미리보기](http://127.0.0.1:3022/).

## 기존 결함 재현과 저장 방식

Edge의 동일 Origin·프로필 두 탭에서 두 읽기가 완료될 때까지 쓰기를 막고, A 저장 후 B가 처음 읽은 값으로 저장하도록 했다. 2048의 최고점 12가 0으로 돌아가고, Minesweeper의 Easy 보드가 사라졌으며, Rhythm의 두 결과 중 하나와 최고점이 유실됐다. Drum은 BPM을 바꾼 탭이 다른 탭에서 저장한 Master .31을 .82로 되돌렸다. 4개 경로에서 저장 함수는 성공을 반환했다. 증거는 `legacy-game-races-edge.json`이다.

최신값 재읽기·revision 비교와 쓰기가 서로 다른 `localStorage` 호출이어서 같은 시작값을 기준으로 두 탭이 변경할 수 있었다. Phase 7에서는 Web Locks로 호출 순서를 정해도 한 렌더러에서 `storage` 이벤트 전 이전 값이 읽히는 현상을 확인했다. Web Locks는 검토했으며 제품 저장에서 사용하지 않는다. Phase 7.1에서 엔진별 Web Locks 지원 표는 따로 측정하지 않았다. [Phase 7 재현](FINAL_STABILIZATION_PHASE_7.md#d-이전-단계-잔여-항목) · [Web Storage](https://html.spec.whatwg.org/multipage/webstorage.html#localStorage) · [Web Locks](https://www.w3.org/TR/web-locks/).

브라우저 기본 IndexedDB를 사용한다. 같은 `readwrite` 트랜잭션이 읽기, 변경, 기록, 필요한 완료 ID 등록을 맡는다. 동일 저장소 범위에 겹친 쓰기는 브라우저가 직렬화한다. `strict` 내구성을 요청하고 `oncomplete` 이후에 저장 완료를 처리한다. 중단 시 변경과 완료 ID가 함께 취소되어 같은 ID로 다시 시도할 수 있다. 완료 ID는 이후 오래된 탭의 중복 제출도 차단하도록 보존한다. 보존 건수는 시간에 따라 늘며 할당량에 닿으면 기존 확정 데이터를 유지하고 새 저장에 실패 상태를 표시한다. [IndexedDB 트랜잭션 스케줄링 및 내구성](https://www.w3.org/TR/IndexedDB-3/#transaction-scheduling).

## 데이터 호환성과 충돌 정책

- `same-studio-game-saves` 버전 1의 `saves`와 `receipts`에 기존 게임 키를 사용한다. Minesweeper·카메라·2048·Drum 버전 1과 Rhythm 버전 2 JSON은 계속 읽는다. 새 데이터는 선택적인 라운드·세션·녹음 revision과 별도 완료 ID를 사용한다. Rhythm 버전 1은 이전 최고점을 복원하는 읽기 전용 입력이다. 유효한 버전 2는 손상되거나 과대한 버전 1과 독립적으로 열린다.
- 키별 최초 접근에 원래 `localStorage` 값을 같은 트랜잭션에서 가져온다. 원본 값은 그대로 남겨 두며 구버전 탭이 이후에 쓴 값은 분리하고 안내를 표시한다. 새 탭은 IndexedDB만 갱신한다. 구버전 변경이 이미 발생했다면 탭을 새로고침한 뒤 최신 버전에서 진행한다. 예전 코드로 되돌리면 예전 저장본이 열리고, 이번 버전에서 확정한 기록은 IndexedDB에 보존되어 같은 코드로 복구 시 다시 읽힌다. 이전 버전과 새 버전 사이의 진행 상태 병합은 지원 범위 밖이다.
- 저장소가 없거나 접근이 제한됐거나 스키마가 더 최신이면 저장을 제한한다. 다섯 언어의 상태 안내를 제공하며 실패한 게임에서는 열린 화면에서 가능한 재시도 경로를 제공한다. 탭·브라우저 강제 종료 시 아직 확정되지 않은 작업은 중단될 수 있다. 브라우저 사이트 데이터 삭제와 다른 프로필·기기 사이의 복원은 브라우저 저장 범위를 따른다.

| 영역 | 충돌 처리 및 확인한 실제 값 |
| --- | --- |
| Minesweeper | 라운드 ID로 독립 승패는 모두 반영하고 동일 종료는 한 번 센다. 같은 난이도의 더 빠른 완주를 보존한다. 난이도별 진행·카메라 저장을 독립 갱신한다. 같은 보드 분기는 이미 확정된 보드를 유지하고 현재 탭에 충돌을 표시한다. 예전 진행은 새 보드를 덮어쓰지 못한다. 두 실제 탭에서 독립 패배 2개와 확정 종료 보드를 확인했다. |
| 2048 | 한 보드만 이어서 진행하며 타일 배열을 합치지 않는다. 분기에서 만든 유효 최고점은 보드와 별도로 유지된다. 새 게임 세션은 이전 입력으로 되돌아가지 않는다. 두 탭에서 최고점 4·확정 1수·원본 분리, 강제 중단 후 실제 한 수 재시도를 확인했다. |
| RHYTHM POP | 곡·난이도별 변경만 적용한다. 독립 완료 및 기존 최고점·정확도·콤보를 보존하고 같은 실행의 재시도는 한 번 집계한다. 재생 중 중단·재개에도 같은 실행 ID를 사용한다. |
| Drum Studio | 설정은 변경한 필드만 기록한다. 변경하지 않은 BPM 입력의 포커스 해제는 쓰기를 만들지 않는다. 녹음 한 슬롯은 같은 revision을 읽은 교체·삭제 중 첫 확정을 남긴다. 충돌로 저장되지 않은 새 연주는 열린 창에서 재생할 수 있다. 이후 교체는 최신 상태 확인과 명시적 결정이 필요하다. 삭제 revision이 늦은 쓰기로 인한 녹음 부활을 막는다. |
| 데스크톱 위젯 | 두 탭이 겹쳐 저장한 시계·달력 위치가 모두 복구됐다. 시계만 초기화한 뒤 달력은 남고 다른 브라우저 프로필의 위치는 독립이었다. Phase 7의 같은 슬롯 쓰기·초기화 정책을 그대로 적용했다. |

## 실제 브라우저와 데이터 검증

| 확인 | 결과 | 증거 |
| --- | --- | --- |
| 공통 저장소 | Edge `158.0.4370.45`, Firefox `161.0.1`, Windows WebKit `27.2` 각각 11/11. 같은 Origin의 실제 두 탭, 동시 마이그레이션, 순서 교대, 의도적인 중단, 탭 종료, 접근 거부, 구버전 쓰기, 지원하지 않는 저장소, 두 탭 및 브라우저 재실행을 확인했다. 세 엔진에서 `strict`를 관측했다. | `transaction-core-*.json` |
| 네 게임의 제품 모델과 트랜잭션 | 세 엔진 각각 15/15. 공통 검사를 포함하며 엔진·게임별 정확한 겹침 100쌍, 두 탭 요청 200건이다. 총 1,200쌍·2,400건에서 해당 정책에 위배되는 기록 유실 0건, 실패 0쌍. 같은 결과, 다른 곡·난이도, 최고값, 초기화, 다른 설정 필드, 두 녹음 교체·삭제를 실제 저장값과 대조했다. | `release-models-*.json` |
| 최종 앱 화면의 겹침과 복구 | Edge·Windows WebKit 각각 3/3. 실제 게임 창에서 입력하고 IndexedDB 트랜잭션으로 두 탭 쓰기를 겹치게 했다. 두 탭 재실행, 이전 탭의 격리 및 경고, 저장 중단 뒤 재시도, 두 Minesweeper 종료 기록을 확인했다. | `final-ui-*.json` |
| 위젯 | Edge 동작 55/55, Windows WebKit 동작 45/45. 별도 동시 쓰기 장벽 시험도 두 엔진 통과. 단위 13/13. | `release-widgets-*/report.json`, `widget-slots-race-*.json`, `final-widget.log` |
| Windows Chrome, 실제 macOS, 물리 모바일, 실제 스크린 리더 | `NOT_TESTED`. 로컬 Chrome 실행 파일을 확인할 수 없었다. macOS Safari·iOS Safari·Android Chrome의 저장·복원 절차는 인수인계에 추가했다. | [macOS 인수인계](PHASE_7_MAC_HANDOFF.md#phase-71-저장-검증-추가) |

독립 데이터 무결성 검토를 `sol-extra-high` 역할의 GPT-6.2 Sol Extra High로 실행했다. 트랜잭션 범위, 마이그레이션과 구버전 탭, 중복, 초기화와 실패 경로를 검토했다. Minesweeper 종료 시 체크포인트, 2048 종료 대화상자의 저장 재시도, Rhythm의 손상된 구버전 자료 격리, Drum BPM의 늦은 덮어쓰기를 수정해 재검토했다. 독립 집중 단위 60/60과 겹친 저장 모델을 확인했다. 현재 열린 관리 세션 제공 tier는 `UNKNOWN`이다. 사용자의 Fast Mode 설정은 건드리지 않았다.

## 게임 동작과 성능

| 확인 | 결과 | 증거 |
| --- | --- | --- |
| 2048 | Edge 전체 258/258·레이아웃 73개, 최종 Edge 중단·입력·복원 29/29. 설치된 Firefox 10/10에서 브라우저의 키 입력, 이동·병합·생성 애니메이션과 확정 저장을 확인했다. 대표 Edge 프레임 간격 p95 8.6ms. | `release-2048-edge/report.json`, `final-2048-edge/report.json`, `final-2048-firefox/report.json` |
| Minesweeper | 최종 Edge 502/502·레이아웃 113개. 공통 게임 창 Edge 17/17. | `final-minesweeper-edge/report.json`, `release-games-edge/report.json` |
| Rhythm | 설치된 Firefox 54/54. Edge Candy Rush Easy의 실제 Audio Clock 기준 입력 93개·100,000점·S, 결과 1개가 새로고침 뒤에도 남았다. 정상 버전 2·과대한 버전 1이 함께 있는 앱도 성공했다. | `release-rhythm-firefox/report.json`, `release-rhythm-chart-edge/report.json`, `rhythm-v2-legacy-isolation-3021.json` |
| Drum | 최종 Edge 19/19에서 사용자 타격음·메트로놈·녹음·재생·다중 탭 BPM을 검증했다. 타격과 재생은 저장과 독립적으로 처리된다. | `final-drum-edge/report.json` |
| 저장 대기 | Edge·WebKit·Firefox 순서로 활성 트랜잭션 콜백 p95 2·14·4ms, 의도적으로 200건을 겹치게 한 대기 p95 276·3,049·490ms. 대기 수치는 일괄 경쟁 부하고 실제 조작은 트랜잭션과 독립적으로 반응했다. | `transaction-core-*.json` |
| 최종 초기 로드 | 한국어 모바일 제한 콜드 1,915,024 B·43요청, Phase 7 최대 표본보다 86 B 증가, 2 MB 이내. CLS 0.00534, LCP 4.30초, 인트로 6.90초, 초기 오디오 요청 0개. 이번에는 대표 표본을 다시 실행했다. | `final-performance/report.json` |
| 입력과 메모리 | 최종 Edge 스모크 13/13. 대표 클릭·키 입력의 핸들러 도달은 1.4·0.1ms, 다음 프레임은 12.0·3.7ms. 1분 반복 조작 4/4. 모든 창을 닫은 첫 반복의 JS 힙은 8.57 MB, 마지막은 8.54 MB였고 각 반복 뒤 활성 오디오 소스는 0개였다. Phase 7의 20분 증거는 기존 보고서에 있다. | `final-smoke/report.json`, `final-endurance/report.json` |

## 빌드, Git 및 운영 상태

- 최종 제품 소스 `6a6525a2a8e12fd3e5a3310e93e54d41a3f38729`와 빌드 사본 165개 경로의 SHA-256이 일치했다. Node `24.14.1`, npm `11.11.0`, Vinext `0.0.50`, Vite `8.1.6`의 생산 설정 빌드 성공. TypeScript 통과, ESLint 오류 0·기존 이미지 경고 1, 단위 340/340, SSR 32/32. 기존 Vinext middleware 사용 중단 경고가 있다. 자산·의존성 잠금·Worker·Contact·CSP는 이번 변경 범위에 포함되지 않았다.
- 기준 `0597d502f7fde99032f9dad809ea82e1905061f1`에서 fetch와 fast-forward 확인 후 작업했다. 신규 로컬 커밋 6개에는 코드·테스트 `caf8edd`, `16c59d4`, `6a6525a`, `70f8f52`, `891682e`와 이 보고서의 커밋이 포함된다. 보고서 커밋 SHA는 `git log -1 --format=%H -- docs/agent/FINAL_STABILIZATION_PHASE_7_1.md`로 확인한다. 작업 트리는 최종 응답의 Git 확인 결과를 참조한다. 브라우저 증거는 로컬 `outputs/stabilization-phase7-1/`에 있다.
- `PRODUCTION_RELEASE_BLOCKED`에는 활성 Cloudflare Worker와 배포 SHA 증거, 운영 패치와 HTTPS·Contact 반영, Watch Pad 3개 배포 권리 또는 제외 승인, 개인정보 고지 승인, 개발 의존성 잔여 위험이 남아 있다. Git push·운영 배포·Cloudflare 설정 변경 0회. Phase 8은 사용자 승인 대기다. [운영 차단 근거](FINAL_STABILIZATION_PHASE_4_1.md#h-phase-42-실행-준비).
