# SAME STUDIO Phase 7.2 · 실기기 및 플랫폼 동등성

2026-12-05 KST · `WEBSITE_PHASE_7_2_USER_ACTION_REQUIRED` · `PRODUCTION_RELEASE_BLOCKED`

## 환경 및 같은 빌드 확인

작업 시작 시 `main`의 HEAD는 `fa152dc687ebd4c7543c90ef893bc7f45d171a89`, fetch 후 `origin/main`은 `0597d502f7fde99032f9dad809ea82e1905061f1`이었다. 로컬이 6개 앞서고 0개 뒤처졌으며 작업 트리는 깨끗했다. 원격에서 받을 커밋이 없어 로컬 이력을 사용했다. Node `24.14.1`, npm `11.11.0`, Lockfile SHA-256 `8a51fe9571d04d3f3a8074a9870b70d92a98d5aec9f0db1c5d4b4cad7ee846bd`를 확인했다. Git Push·Cloudflare 설정 변경·운영 배포 0회.

Phase 7.1의 최종 제품 커밋 `6a6525a2a8e12fd3e5a3310e93e54d41a3f38729` 기준 생산 사본을 재사용했다. 현재 작업 트리와 빌드 사본 165개 경로의 SHA-256을 대조해 불일치 0건을 확인했다. 로컬 `127.0.0.1:3022`는 HTTP 200이다. 제품 수정이 없어 Phase 7.1의 빌드·TypeScript·단위 340/340·SSR 32/32 결과와 ESLint 이미지 경고 1건을 재사용했다. [Phase 7.1 보고서](FINAL_STABILIZATION_PHASE_7_1.md) · [로컬 미리보기](http://127.0.0.1:3022/).

| 환경 | 실제 결과 |
| --- | --- |
| Windows Chrome | Gigabyte H510M H, Windows 빌드 `26300` AMD64. Google LLC Authenticode가 유효한 일반 Chrome Stable `158.0.8127.108`을 공식 패키지에서 QA 폴더로 추출했다. 기본 설치·프로필 변경 없이 사용했다. 자동 브라우저 뷰포트 1440×900 CSS px, DPR 1. 같은 바이너리의 실제 창도 열었다. |
| macOS Safari·Chrome·Firefox | `NOT_TESTED` · 같은 소스가 있는 macOS 세션이나 장치에 접근할 수 없었다. |
| iPhone Safari·iPad Safari | `NOT_TESTED` · 연결된 기기와 원격 세션을 확인할 수 없었다. |
| Android Chrome 휴대폰·태블릿·폴더블 | `NOT_TESTED` · `adb devices -l`에 연결된 기기가 0개였다. 실제 회전·접힘, 주소창, Safe Area, 가상 키보드와 터치는 기기 검증 대상으로 남았다. |
| Windows Narrator | `PARTIAL` · Chrome 실제 창에서 메뉴·문의·게임 선택의 실제 발화 기록을 읽었다. |
| macOS VoiceOver·iOS VoiceOver·Android TalkBack | `NOT_TESTED` · 실제 OS와 기기가 필요하다. |

참고 증거로 공식 Chrome for Testing `158.0.8127.107`도 별도 격리 폴더에서 실행했다. 일반 Chrome Stable의 서명과 버전은 `chrome/signed-binary.json`에, 테스트용 배포본 정보는 `chrome/binary.json`에 있다. [Google 테스트용 Chrome 안내](https://developer.chrome.com/docs/automation-and-testing/download-test-binaries).

## Windows Chrome 동작과 시각 기준

일반 Chrome Stable 스모크 13/13에서 인트로 타이핑·확대·데스크톱 진입, Dock 8개와 포인터 확대, Mapary 창 이동·Resize·최대화·Genie 복원, 시계 드래그와 재로드 복원, 앱·Contact 창, 지원·개인정보·약관 직접 경로, 게임 4개 진입과 조작을 확인했다. 기존 글꼴 스택과 Light 전환, 대표 입력·키보드 조작도 통과했다. 실행 오류 0건. 음원 재생 이벤트와 종료 후 활성 소스 0개를 확인했고 스피커로 직접 듣는 음질은 `NOT_TESTED`다. 증거는 `chrome-stable-smoke/report.json`과 `chrome-stable-smoke/desktop-final.png`다.

보조 스모크 4/4에서 다섯 언어 전환 `en`, `ko`, `ja`, `zh-CN`, `zh-TW`와 문서 제목, Light·Dark, 달력 드래그 이후 재로드와 시계 독립 위치, Enter·Space로 연 창의 최소화·복원·Dock 포커스 회귀를 확인했다. 대표 클릭·키 입력의 다음 프레임은 각각 16.4ms와 3.5ms였다. 콘솔 오류·동일 Origin HTTP 오류 0건. 증거는 `chrome-stable-focused.json`이다.

macOS 디자인·폰트·그림자·창과 Genie·위젯·게임·오디오 동등성은 `NOT_TESTED`다. 비교할 Windows 기준 1440×900 화면과 Phase 7의 정상 모션·감소 모션 영상 경로를 인수인계에 연결했다. Phase 7.1의 한국어 제한 모바일 초기 전송 1.92 MB와 인트로 6.90초를 기존 기준으로 사용했다. 이번 실행은 물리 모바일 성능 측정 범위에 해당하지 않는다. [실기기 인수인계](PHASE_7_MAC_HANDOFF.md#phase-72-실기기-확인-대기).

## Windows Narrator와 키보드

Windows Narrator `10.0.26100.9949`를 실행해 Chrome의 실제 창을 탐색했다. Speech Recap에 지원 경로와 메뉴, 언어 선택 및 외관 옵션, 달력, 문의 창 제목 표시줄·닫기, 빈 문의 양식의 필수·유효하지 않음 상태, 게임 선택에서 지뢰찾기 메뉴 항목이 나타났다. 문의 오류로 포커스가 첫 필드에 갔으며 실제 발송은 없었다. Speech Recap의 실제 발화 기록과 앱 조작을 확인했고, 스피커로 들리는 발음·음질을 직접 확인하지 못했다. 최소화·최대화의 발화, 글씨 크기 변경·게임 결과·대화상자·저장 충돌 발화, 전체 키보드 순회와 OS IME는 `NOT_TESTED`다. 검증 후 Narrator를 종료했다. 관찰 기록은 `windows-narrator-observation.txt`다. [Microsoft Speech Recap 안내](https://support.microsoft.com/en-us/accessibility/windows/narrator/chapter-2-narrator-basics).

## IndexedDB, 마이그레이션과 롤백

| 확인 | 결과 | 증거 |
| --- | --- | --- |
| 일반 Chrome Stable 실제 게임 창 | 3/3. 두 탭의 2048 진행 충돌·최고점 4 및 확정 1수, 트랜잭션 중단 뒤 실제 재시도, Minesweeper 독립 종료 2개를 확인했다. | `chrome-stable-game-windows.json` |
| 일반 Chrome Stable 네 게임 저장 모델 및 공통 저장소 | 15/15. 게임별 20쌍, 총 80쌍·쓰기 160건의 실제 겹침에서 정책에 위배되는 유실 0건. 라운드·곡·최고점·중복·보드 초기화·Drum 기록과 설정을 검사했다. 접근 제한·강제 중단·재시도와 브라우저 재실행 복원도 확인했다. | `chrome-stable-idb.json` |
| 실제 구버전·최신 빌드 교대 | 일반 Chrome Stable, Chrome for Testing, Edge 각각 3/3·페이지 오류 0건. 이전 제품 `ccd2d3b`와 최신 `6a6525a`의 사본을 동일 Origin에서 격리 프로필로 전환했다. 두 탭 최초 이전, 기록·진행 복원, 이전 중 탭 종료와 재시도, Rhythm 손상 v1과 정상 v2의 분리를 확인했다. | `storage-transition-chrome-stable.json`, `storage-transition-chrome-for-testing.json`, `storage-transition-msedge.json` |
| 실제 Safari·iOS Safari·Android Chrome IndexedDB | `NOT_TESTED`. 다중 탭 동시 실행, 백그라운드 중 쓰기와 재실행은 같은 소스로 실기기에서 확인해야 한다. | [기기별 저장 절차](PHASE_7_MAC_HANDOFF.md#phase-71-저장-검증-추가) |

구버전이 기록한 보드는 12점·4수, 새 버전에서 확정한 보드는 16점·4수였다. 최고 60점을 유지했다. 구버전 탭의 쓰기는 원래 `localStorage`에 남았고, 최신 탭은 충돌 안내와 함께 IndexedDB의 확정 진행을 표시했다. 브라우저를 재실행해 구버전에서는 기존 진행이, IndexedDB 지원 버전으로 돌아오면 최신 진행이 복원되는 것을 확인했다. 격리 빈 프로필에 합성 구버전 값을 시드했을 때 구버전 보드를 다시 가져올 수 있었으나 제품에는 두 기록을 내보내고 가져오거나 합치는 사용자 기능이 없다.

따라서 IndexedDB 도입 전 버전으로 되돌리는 동안 최신 저장을 화면에서 열 수 없다. 롤백이 필요한 경우 같은 Origin과 브라우저 프로필의 두 저장소를 보존하고, 가능한 빨리 IndexedDB를 읽는 빌드로 복귀하는 절차가 필요하다. 이전 버전으로 되돌아간 상태에서 발생한 진행은 별도 분기로 남는다. 확정 전 브라우저 종료와 사이트 데이터 제거도 별도 경계다. 이 호환성 제약과 사용자 안내는 이후 배포·복구 계획의 검토 항목이다.

## 발견 사항, 기존 단계 판정 및 전달

- 구버전 저장 격리는 재현된 호환성 제약 1건으로 기록했다. 양쪽 데이터가 격리 보존됐으며 신규 브라우저 시험에서 제품 결함은 발견하지 못했다. 제품 수정과 추가 UI는 없다.
- Phase 5의 게임 동시 저장 실패는 Phase 7.1에서 해결했다. 과거 성능·실기기 범위는 Phase 5 기록을 따른다. Phase 6 현지화 및 시각 접근성은 법적 번역 승인·실제 보조기기·실기기가 남았다. Phase 7의 플랫폼 동등성과 물리 오디오 역시 `PARTIAL`이다. [Phase 5](FINAL_STABILIZATION_PHASE_5.md) · [Phase 6](FINAL_STABILIZATION_PHASE_6.md) · [Phase 7](FINAL_STABILIZATION_PHASE_7.md).
- 실행 역할은 자료 조사 `luna-medium`의 GPT-6.0 Luna Medium과 저장 전환 `sol-extra-high`의 GPT-6.2 Sol Extra High였다. 현재 열려 있는 관리 세션의 실제 모델 조합·Fast Mode 적용 확인은 `UNKNOWN`이다. Graft 심볼·호출 조회와 RTK 1.3.0 Git 요약을 사용했다. 증거는 `outputs/stabilization-phase7-2/`에 보존했다. 문서 커밋은 `git log -1 --format=%H -- docs/agent/FINAL_STABILIZATION_PHASE_7_2.md`로 확인한다.
- `PRODUCTION_RELEASE_BLOCKED`에는 활성 Cloudflare Worker와 배포 SHA, 운영 Next/RSC 패치, HTTPS·Contact 반영, Watch Pad 3개 권리 또는 제외 승인, 개인정보 고지 승인과 개발 의존성 잔여 위험이 남아 있다. [Phase 4.2 운영 차단 근거](FINAL_STABILIZATION_PHASE_4_1.md#h-phase-42-실행-준비).

## Phase 8 인수인계 후보

- 현재 페이지는 `/`, `/about/`, `/support/`, `/privacy/`, `/terms/`, `/delete-account/`다. SSR 검사는 `tests/rendered-html.test.mjs`와 기존 `outputs/stabilization-phase7-1/final-ssr.log`를 참고한다. 페이지별 `generateMetadata`와 공통 `app/lib/seo.ts`에 다섯 언어 메타데이터, canonical, robots, Open Graph, X 카드, 파비콘 연결이 있다. `app/components/SeoLocaleSync.tsx`는 전환 후 메타데이터를 맞춘다.
- `public/sitemap.xml`, `public/robots.txt`, `public/site.webmanifest`, `public/assets/favicon/`이 배포 입력이다. 문서 별칭은 `public/_redirects`와 `build/document-redirects.ts`, 앱 링크는 `app/lib/apps.ts`와 `app/lib/storeCatalog.ts`에서 확인한다. 별도 `not-found.tsx`는 소스에서 발견되지 않았으며 미등록 경로 동작은 Phase 8 확인 대상으로 남아 있다. Phase 8 작업 개시는 별도 승인 대기다.
