# 현재 작업 상태

2026-12-05 KST · `WEBSITE_PHASE_9A_USER_ACTION_REQUIRED` · `PRODUCTION_RELEASE_BLOCKED`

- Watch Pad MP3 3개 공개 제외 승인 반영으로 검증 후보가 `9c3eee3`으로 바뀌었다. Vite `8.1.7`을 재사용한 생산 빌드·dry run 통과. 정적 배포 대상 636파일, Watch·Drum·Rhythm GET/HEAD 12/12. [Phase 9A 최신 기록](FINAL_STABILIZATION_PHASE_9A.md#배포-차단-후속--최신-기록) · [후보 미리보기](http://127.0.0.1:3028/).
- 기존 SSR·Contact 단위 42/42, Contact 브라우저 5/5, 공개 URL·SEO 9/9와 운영 Contact 공개 표본을 재사용했다. 일부 운영 정적 URL은 HTTP 200이다. Wrangler는 미인증이며 활성 Worker와 서버 패치 출처는 미확인이다.
- 개인정보 고지에는 운영 정책 사실과 공개 승인이 필요하다. Mac용 후보와 로컬 번들을 준비했다. 실제 기기, 데이터 복구, 운영 설정 및 최종 배포 승인은 대기 중이다. [남은 승인](FINAL_STABILIZATION_PHASE_9A.md#운영자-인증-및-남은-승인) · [후보 전달](PHASE_7_MAC_HANDOFF.md#phase-9a-후보-전달).

2026-12-05 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_8_PASS`

- 공식 정규 URL 6개와 기존 문서 별칭을 검증했다. 스크립트 없이 홈페이지 앱·문서에 접근할 수 있고, 실제 404와 스튜디오 공유 카드를 제공한다. 다크 모드 문서 링크 대비를 수정했다. [Phase 8 보고서](FINAL_STABILIZATION_PHASE_8.md) · [로컬 미리보기](http://127.0.0.1:3026/).
- 최종 Worker SSR 34/34, Edge·Windows WebKit SEO 각 9/9, Edge 문서 30/30, 실제 Windows Chrome 집중 9/9. 초기 콜드 표본 약 1.93 MB, 인트로 6.90초, 초기 공유 이미지 요청 0개.
- 운영 `PRODUCTION_RELEASE_BLOCKED`. 실제 기기·스토어 등록·검색 관리 도구 및 배포 후 결과가 남아 있다. [Phase 9 배포 차단 목록](FINAL_STABILIZATION_PHASE_8.md#phase-9-배포-차단-및-승인-목록).

2026-12-05 KST · `WEBSITE_PHASE_7_2_USER_ACTION_REQUIRED`

- 서명된 Windows Chrome Stable `158.0.8127.108`에서 스모크 13/13·보조 4/4, 실제 게임 창 저장 3/3, IndexedDB 15/15와 80쌍의 동시 저장, 실제 구버전↔최신 빌드 저장 전환 3/3을 확인했다. 기존 생산 빌드와 165개 소스 해시가 일치했다. [Phase 7.2 보고서](FINAL_STABILIZATION_PHASE_7_2.md) · [로컬 미리보기](http://127.0.0.1:3022/).
- Windows Narrator의 실제 Speech Recap에서 메뉴·문의 창·입력 오류·게임 선택 안내를 확인했다. 전체 발화 체크리스트, 스피커 청취, 실제 macOS와 물리 모바일은 확인이 남아 있다. [실기기 인수인계](PHASE_7_MAC_HANDOFF.md#phase-72-실기기-확인-대기).
- 이전 코드로 롤백하면 기존 저장만 표시되며, 최신 저장은 같은 Origin과 프로필의 IndexedDB로 복귀할 때 복원된다. 운영 `PRODUCTION_RELEASE_BLOCKED`, Phase 8 승인 대기.

2026-12-05 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_7_1_PASS`

- 2048·Minesweeper·Rhythm·Drum을 IndexedDB 트랜잭션으로 저장한다. 기존 기록을 처음 접근할 때 복원하며, 완료 ID로 중복을 막고 충돌 시 확정 보드·녹음을 보호한다. [Phase 7.1 보고서](FINAL_STABILIZATION_PHASE_7_1.md).
- Edge·Firefox·Windows WebKit에서 게임별 100쌍씩 총 1,200쌍의 겹친 저장을 확인했다. 저장 정책 위반 0건, 위젯 동시 저장 회귀 0건. 생산 설정 빌드, 단위 340/340, SSR 32/32 통과. [로컬 미리보기](http://127.0.0.1:3022/).
- 실제 macOS·물리 모바일·스크린 리더 검증이 남아 있다. 운영 `PRODUCTION_RELEASE_BLOCKED`, Phase 8 승인 대기. [최신 기기 인수인계](PHASE_7_MAC_HANDOFF.md#phase-71-저장-검증-추가).

2026-12-03 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_7_PARTIAL`

- 창 크기 조절 도중 최소화할 때 Genie가 화면에 보이는 경계에서 시작하도록 수정했다. 위젯 위치는 시계·달력과 레이아웃별로 독립 기록한다. 기존 위치 데이터는 복구에 계속 사용한다. [Phase 7 보고서](FINAL_STABILIZATION_PHASE_7.md).
- 최종 후보 제품 소스 `ccd2d3b`의 Edge 창 181/181·현지화 513/513, Windows WebKit 메뉴 435/435, Firefox Rhythm 54/54를 기록했다. 최종 대표 콜드 전송량은 모두 2MB 이하였다. [최종 로컬 미리보기](http://127.0.0.1:3019/).
- 같은 프로필의 두 탭이 정확히 겹쳐 쓸 때 2048·Minesweeper·Rhythm·Drum의 복합 저장이 유실되는 조건을 재현했다. Web Locks만으로는 브라우저 렌더러의 저장 캐시를 맞출 수 없었다. 잔여 동시 쓰기와 실제 macOS·물리 모바일·스크린 리더 검증이 남아 있다. [macOS 인수인계](PHASE_7_MAC_HANDOFF.md).
- 운영은 `PRODUCTION_RELEASE_BLOCKED`다. Phase 8은 별도 승인 대기다. Phase 7 Git push·운영 배포 0회.

2026-12-03 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_6_PARTIAL`

- 다섯 언어의 정책 제목과 문서 직접 진입을 확인했다. CJK 첫 화면 폰트 분할과 인트로 글꼴 요청을 조정했다. Contact와 메뉴, Rhythm의 접근성 포커스를 수정했다. [Phase 6 보고서](FINAL_STABILIZATION_PHASE_6.md).
- 집중 단위 210/210, SSR 32/32, Edge 510/510과 60개 설정 조합, 최종 인트로 Edge 146/146, Windows Firefox Rhythm 54/54, Windows WebKit 대표 검사 143/143을 확인했다. 제품·테스트 확인 HEAD `b8ec3fe`. 실제 보조 기술과 물리 기기 검증은 Phase 7에 남긴다. [로컬 미리보기](http://127.0.0.1:3017/).
- 동일 최종 빌드의 다섯 언어 데스크톱·제한 모바일 첫 로드 10개가 모두 2MB 이하였다. 가장 큰 표본은 한국어 제한 모바일 1,913,738 B였다.
- Phase 7 통합 QA는 사용자 승인 대기다. Phase 4.2 운영 차단과 Phase 5 동일 키 동시 쓰기 제한이 남아 있다. Phase 6 Push·운영 배포 0회.

2026-12-03 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_5_PARTIAL`

- 사용자 저장 10개 키와 임시 창·문의 수명주기를 조사했다. 위젯과 게임·Drum 기록을 보존하고 저장 실패 및 오래된 탭에 대한 보호를 추가했다. 서로 다른 프로세스가 같은 키에 동시에 쓰는 동작의 원자성은 보장되지 않는다. [Phase 5 보고서](FINAL_STABILIZATION_PHASE_5.md).
- 집중 단위 160/160, SSR 32/32, 최종 Edge 복구 9/9 및 위젯 55/55를 통과했다. 제품 빌드 소스 `1864b7f`. [로컬 미리보기](http://127.0.0.1:3016/).
- Phase 4.2 운영 증거와 승인 항목은 계속 대기 중이다. Phase 5 Push·운영 배포 0회.

2026-12-03 KST · `WEBSITE_PHASE_4_2_USER_ACTION_REQUIRED`

- Wrangler `4.92.0`의 인증 부재와 OAuth 범위를 확인했다. 운영 Worker·배포 SHA·서버 버전은 `PRODUCTION_UNKNOWN`. Dashboard의 도메인 연결·버전·트래픽·배포 증거를 요청했다. [Phase 4.2 실행 준비](FINAL_STABILIZATION_PHASE_4_1.md#h-phase-42-실행-준비).
- 운영 기준 SHA 확보 후 전체 리뉴얼에서 분리해 적용할 Contact·RSC·CSP 변경과 apex HTTPS 전환·복구 절차를 정리했다. Watch 음원 세 경로의 공개 제외 후보는 실제 빌드 목록 대조와 격리 GET·HEAD 12/12를 통과했다. [Studio 전용 개인정보 고지 승인표](WEBSITE_PRIVACY_NOTICE_DRAFT.md#공개-승인-항목)를 준비했다.
- 같은 lockfile의 기존 Worker·SSR 검증을 재사용했다. 운영 그래프 0건, 전체 Critical·High 0건, 개발 Moderate 7행. 운영 설정 변경·Git Push·배포 0회.

2026-12-03 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_4_1_PARTIAL`

- 클린 설치에서 Next `16.5.0`, Worker RSC `19.2.9`, Vite RSC 내장 수정판을 재현했다. `fflate`·`esbuild` 잠금 파일 패치 후 Moderate 8→7, 운영·Critical·High 0건. 격리 프로덕션 빌드, SSR 32/32, TypeScript, 집중 단위 14/14, Worker 루프백 10/10을 검증했다. [Phase 4.1 보고서](FINAL_STABILIZATION_PHASE_4_1.md).
- 공개 HTTP 200과 운영 Contact의 기본 GET 보호 결손을 확인했다. 활성 Worker와 서버 패치 반영은 `PRODUCTION_UNKNOWN`. Watch Pad 3개는 현재 앱 호출 경로 미확인, 공개 배포 확인, 권리 미확인 상태다. [5개 언어 개인정보 고지 검토안](WEBSITE_PRIVACY_NOTICE_DRAFT.md)을 작성했다.
- 보안·개인정보 변경 기록 HEAD `58254ed`. Git Push·운영 배포·설정 변경 0회. Phase 5는 승인 대기다.

2026-12-03 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_4_PARTIAL`

- Next `16.5.0`, React·RSC `19.2.9`, Vite RSC 플러그인 `0.5.38`을 격리 빌드에서 확인했다. npm 운영 그래프 6→0건, 전체 Critical·High 0건, 개발 그래프 Moderate 8건. Contact 초안의 네이티브 직렬화를 제거하고 Worker CSP·프레이밍 제한·HTTPS 처리와 정적 헤더를 추가했다. [Phase 4 감사 보고서](FINAL_STABILIZATION_PHASE_4.md).
- 최종 빌드 709파일·902,154,154 B. 단위 328/328, SSR 32/32, 정적 현지화 10/10, Edge 스모크 13/13·보안 14/14, Edge·Windows WebKit 현지화 각 143/143. 코드·테스트 HEAD `e7947d8`. [로컬 미리보기](http://127.0.0.1:3014/).
- 운영 활성 Worker와 버전 증거가 없고 공개 HTTP는 200을 반환한다. 기존 Watch Pad 음원 권리와 사이트 개인정보 고지는 검토 대기다. Push·운영 배포 0회, Phase 5 승인 대기.

2026-12-03 KST · `WEBSITE_PRE_PHASE_4_GIT_CONSOLIDATION_PASS`

- Phase 3 이후 남은 Rhythm 작업 11개를 SHA-256으로 대조하고 포커스 복귀, 게임 화면 피드백, 전용 검사, 공통 게임 스모크, 문서로 커밋했다. 기존 소스·테스트 9개는 Phase 3 미리보기의 사본과 일치했다. 검증 결과와 인수인계만 보고서에 갱신했다. [Rhythm Pop 검증 기록](RHYTHM_POP_REPORT.md).
- 기존 Phase 3 단위 328/328·Rhythm 77/77을 재사용했다. 추가로 Edge 공통 게임 17/17, Firefox 54/54, Rhythm 단위 13/13, 네 곡 신호 검사 4/4, 영향 범위 ESLint·스크립트 구문 검사를 통과했다. 코드·테스트 통합 HEAD `d9a473c`.
- [로컬 미리보기](http://127.0.0.1:3013/)를 유지한다. Push·배포 0회. Next 권고 운영 도달성 및 실기기 검증은 미확인이고 Phase 4는 승인 대기다.

2026-12-03 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_3_PASS`

- 인트로 배경의 위치 이동을 제거하고 표시 크기별 이미지, 스토어 첫 열기 분리, 배포 PNG 무손실 처리로 초기 전송과 빌드 용량을 줄였다. 한국어 콜드 초기 전송은 데스크톱 4.99→1.70MB, 제한 모바일 4.99→1.90MB였다. CLS는 각각 0.139→0, 0.462→0.0053이었다. [Phase 3 성능·검증 보고서](FINAL_STABILIZATION_PHASE_3.md).
- 프로덕션 빌드 704파일·902,127,366 B, 단위 328/328, HTML 28/28, 현지화 10/10, Edge 13/13, Windows WebKit 142/142, Rhythm 77/77. 변환한 PNG 191개는 디코딩 픽셀 일치. 물리 macOS·모바일과 Next 권고의 운영 도달성은 미확인이다.
- 새 미리보기는 [3013](http://127.0.0.1:3013/)이고 기준 3011·3012도 유지한다. 검증한 코드·테스트 HEAD `7fef761`. 기존 Rhythm 변경 11개를 해시로 확인했다. Push·배포 0회, Phase 4 승인 대기.

2026-12-03 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_2_PASS`

- 창 제스처를 분리하고 명령당 상태 계산을 한 번으로 정리했다. 현재 렌더링 경로를 전환 준비 판단에 연결했다. 지뢰찾기·2048 대화상자 키보드와 활동 정리를 공통화하고 SectionCosmos 중복 선언 20개를 제거했다. [Phase 2 구조·검증 보고서](FINAL_STABILIZATION_PHASE_2.md).
- 단위 326/326, HTML 28/28, 현지화 10/10, Edge 스모크 13/13·창 167/167·위젯 55/55·게임 대화상자 9/9·Rhythm 77/77, Windows WebKit 142/142. 최종 빌드는 692파일·957,669,467 B. 실제 물리 macOS·모바일 및 Next 권고의 운영 도달성은 미확인이다.
- 새 빌드 http://127.0.0.1:3012/ 와 Phase 1 비교본 3011을 유지한다. 제품 변경 HEAD `dd22ca7`. 기존 Rhythm 작업 11개를 해시로 확인했다. Push·배포 0회, Phase 3은 별도 승인 대기다.

2026-12-03 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_1_PASS`

- 이전 우주 홈페이지 전용 코드와 검사, 초기 템플릿 아이콘, Finder 파일 30개·275,678 B를 제거했다. 번역은 로케일당 93개 말단 키, 직접 의존성은 3개 제거했다. Phase 0 보호 대상 548개와 기존 Rhythm 작업을 보존했다. [정리 보고서와 삭제 기록](FINAL_STABILIZATION_PHASE_1.md).
- 최종 빌드 9.462초, 692파일·957,662,831 B. Edge 13/13, Windows WebKit 142/142, 단위 320/320, HTML 28/28, 현지화 10/10, TypeScript 및 ESLint 통과. 물리 macOS·모바일 및 Next 경고의 운영 영향은 미확인이다.
- 새 미리보기 http://127.0.0.1:3011/ 과 기존 3002를 확인했다. 제품 변경 시점 HEAD `035e123`. Push·배포는 0회이며 Phase 2는 별도 승인 대기다.

2026-12-03 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_0_PASS`

- 시작·측정 HEAD `bd5428c216a138683d8929faa8265ae4a9fcba0f`의 기존 미커밋 작업을 포함해 조사했다. 초기 파일 52,284개, Git 관리 파일 925개, 프로덕션 빌드 13.172초와 957,860,784 B, 제거 검토 우선 후보 7개와 추가 검토 10개를 기록했다. [Phase 0 기준선](FINAL_STABILIZATION_BASELINE.md).
- 로컬과 운영을 각각 콜드·웜 3회씩 측정했다. 로컬 Edge 대표 기능 13/13, Firefox 2048 표본 10/10, 단위 333/333을 통과했다. 인트로 확대 CLS 약 0.138과 Next 운영 의존성 보안 경고를 기록했다. 실제 필드 INP, 물리 macOS·모바일, 패키지 경고의 운영 도달성은 미확인이다.
- 기존 Rhythm Pop의 추적 수정 5개와 미추적 파일 6개를 보존했다. 제품 소스·설정 수정, 파일 삭제, push, 배포는 0건이다. Phase 1은 별도 사용자 승인 대기다.

2026-12-03 KST · `WEBSITE_DRAGGABLE_WIDGETS_PARTIAL`

- 시계와 달력에 독립적인 500ms 롱프레스 이동, 키보드 이동, 개별·전체 초기화를 추가했다. 기존 위젯 카드와 기본 배치를 사용한다. 작업 공간에 맞춰 위치를 보정하고 화면 유형별 상대 좌표를 저장한다. [구현·검증 보고서](DESKTOP_WIDGET_DRAG_REPORT.md).
- Edge 55/55 및 Windows WebKit 45/45, 각각 5개 화면 표본과 런타임·HTTP 오류 0건. Edge CDP 터치로 이동·취소·초기화·컴팩트 스크롤을 확인했다. 단위 39, 현지화 10, 렌더링 HTML 28, 타입·관련 lint·프로덕션 빌드 통과. 실제 Mac·모바일·폴더블은 미검증이다.
- 로컬 미리보기 http://127.0.0.1:3002/ 유지. 구현 커밋 `1d26a6a`. 최종 HEAD는 Git에서 확인한다. 기존 Rhythm Pop 작업 트리 변경을 보존했고 push·배포는 없었다.

2026-12-03 KST · `WEBSITE_2048_FLUID_PUZZLE_PARTIAL`

- 2048을 cream/peach/caramel·따뜻한 brown, 두 score counter·기록/도움말·square board로 개편했다. 기존 ID/엔진/v1 save는 보존하고, 실제 slide 접촉 이후 merge/spawn·점수 피드백을 실행한다. active1+pending2 FIFO이며 포화 제한을 수락 입력과 구분한다. [원인·구현·검증 보고서](2048_FLUID_PUZZLE_REPORT.md).
- 최종 Edge258/258·WebKit252/252, 각73 layout·23 screenshots, 중단/입력 각29, 설치 Firefox10, 기존 게임21, unit322·i18n10·HTML28·typecheck·영향 lint·build PASS. 190ms 대기 입력8회는 두 엔진 모두8수락, 포화12회는3수락/8유효제한/1무효였다. WebKit의 낮은 rAF 계측 성능·실제 Mac/모바일·물리 입력/zoom/screen reader는 미확인 범위로 PARTIAL이다.
- 미리보기 http://127.0.0.1:3002/ 유지(Game → 2048). 다른 게임·Dock·Window Motion·홈·BGM 보존, push·배포0건. 기록 HEAD `c9b74cf`(UI `aa84eec`, 현지화 `0f23873`, 계획/FIFO `5598306`); 후속 문서 커밋 및 최종 HEAD는 Git에서 확인한다. Fast Mode 변경 없음.

2026-12-03 KST · `WEBSITE_MINESWEEPER_CLASSIC_SILVER_PARTIAL`

- 지뢰찾기만 실버/건메탈 compact toolbar·상태바·SVG smiley·기록/도움말 dialog·적응형 square board로 교체했다. fit/zoom/pan·pinch·hold·명시적 모바일 모드와 키보드를 제공하며 게임 엔진·v1 기록을 보존한다. 보드 camera는 별도 저장한다. [구현·검증 보고서](MINESWEEPER_CLASSIC_SILVER_REPORT.md).
- Edge502/502·WebKit496/496, 각113 layout·37 screenshot PASS. Edge CDP touch6경로·정상 Game Genie(19frames)·최대화/resize·저장/실제 승패 PASS. 기존 게임21·unit317·i18n10·HTML28·typecheck·영향 lint·production build PASS. 일반 화면 outer scroll0, 320×568 XL은50px·844×390 XL은12px의 접근성 scroll을 허용한다. 실제 Mac/모바일·browser zoom·screen reader는 UNKNOWN으로 Adaptive PARTIAL이다.
- 미리보기 http://127.0.0.1:3002/ 유지(Game → Minesweeper). 기존 다른 앱·Dock·모션/인트로/홈·BGM 정책 보존, push·배포0건. 기록 HEAD `2e138a7`(UI `bc0b455`, 현지화 `2d9047b`, geometry `8a760dc`); 후속 문서 커밋과 최종 HEAD는 Git에서 확인한다. Fast Mode 변경 없음.

2026-12-03 KST · `WEBSITE_DRUM_ARCADE_PARTIAL`

- Dock을 정확히 8개로 확장하고 Drum 및 Game 선택 메뉴를 추가했다. Game은 별도 창 없이 지뢰찾기·2048·Rhythm의 독립 창을 열고 복원한다. 총 창 13개, 기존 공통 Genie를 재사용한다. Drum 9악기·실제 CC0 음원·메트로놈·이벤트 기록, 지뢰찾기 4난이도·2048·오리지널 Rhythm 4차트와 로컬 저장을 구현했다. [통합 보고서](DRUM_ARCADE_REPORT.md), [음원 출처](DRUM_AUDIO.md).
- Unit313·i18n10·HTML28·typecheck·영향 lint·production build PASS. Edge Drum18, 4차트 게임21 및 reload21, 통합233/71 layout·홈235/73 layout PASS. WebKit 게임 UI/저장14 PASS, Drum UI8 PASS이나 Windows WebKit Web Audio 미지원이다. WebKit 통합232/233·71 layout PASS, Drum 투명 종료 extent 5.02px 오차로 전체 PARTIAL이다. 기존 9창 Edge167/167·100 animations·12 viewport PASS이다. 실제 Mac·모바일·물리 출력 지연·청음 미검증으로 Adaptive PARTIAL이다.
- 미리보기 http://127.0.0.1:3002/ 유지. Push·원격 브랜치·배포0건. 기록 시점 HEAD `9699ce6`(이전 소스 `bc41a17`·`b0f1078`, Dock `34c4c95`); 후속 커밋·최종 HEAD는 `git log 303d859..HEAD`와 `git rev-parse HEAD`로 확인한다. Fast Mode·사용자 설정 변경 없음.

2026-12-03 KST · `WEBSITE_DESKTOP_HOME_PARTIAL`

- 왼쪽 로컬 시계·월 달력, 중앙 공식 로고/기존 슬로건, 라이트·다크 CSS 웨이브와 로고 floating을 기존 Desktop Shell에 통합했다. Intro 이후 순차 등장, reduced motion/숨김/배경을 가린 창의 모션 중단, 작은 화면 내부 스크롤을 적용했다. [통합 보고서](DESKTOP_HOME_REPORT.md).
- 최종 Edge/WebKit 각235/235·60 설정 조합 포함73 layout 표본·20 screenshots PASS. Unit297·i18n10·폰트5·HTML28·typecheck·영향 lint·build PASS(로컬 img lint 경고1). 기존 창 모션 Edge167/167·100 animations·12viewport, 정상 intro→홈·theme·Genie 영상 PASS. 실제 Mac/모바일은 미검증이다.
- 미리보기 http://127.0.0.1:3002/ . Push·배포0건,사용자 디자인 검토와 실기기 QA 대기. 기록 시점 HEAD `b4bfdeae5b9b9c3a702d28b1214264333942c2bb`,최종 HEAD는 Git으로 확인한다. 설정/Fast Mode 변경 없음.

2026-12-02 KST · `WEBSITE_ROUNDED_TYPOGRAPHY_PARTIAL`

- 다섯 공식 Rounded 글꼴·공통 Nunito Latin·400/700·자체 호스팅 WOFF2를 적용했다. 원본 지역 문자 범위를 보존한 93개 파일 33,908,772 bytes이며 이전 LINE Seed/Noto 배포 파일을 제거했다. 전체 측정·삭제 목록은 [통합 보고서](ROUNDED_TYPOGRAPHY_REPORT.md), 라이선스·재생성은 [출처](FONT_SOURCES.md)를 따른다.
- 최종 build·typecheck·영향 lint·unit294·i18n10·HTML28 PASS. Windows Edge456/456(60 설정 조합·12 viewport·직접 URL20·80 screenshots), WebKit114/114(7 viewport), Edge 창 모션167/167·100 animations PASS. 바이너리 cmap93개와 각 굵기의 지역 source union 누락0을 확인했다. 실제 Mac/모바일/태블릿은 미검증으로 PARTIAL이다.
- 미리보기 http://127.0.0.1:3002/ . 운영 배포·Push0건. 기록 시점 HEAD `b1bf0b4690ff80ecaf80e58195e8d3a809350966`, 최종 HEAD는 Git으로 확인한다. `sol-high` 실제 위임, 관리자 실제 모델/추론 및 Fast Mode UNKNOWN·설정 변경 없음.

2026-12-02 KST · `WEBSITE_CROSS_PLATFORM_MOTION_PARTIAL`

- Windows Win32 앱 영역 애니메이션이 꺼져 있었으며, 운영 Firefox·Edge 격리 기본 세션에서 `prefers-reduced-motion: reduce`를 감지했다. 9창의 기본 경로는 열기·복원·닫기 이동 생략, 100ms 최소화다. 명시 정상 모션에서 운영 Firefox 9/9과 Edge 전체 177/177을 확인했다. 제품 모션과 접근성 정책을 보존하고 기본값 검사·프레임 기록을 추가했다. [창 모션 보고서](WINDOW_MOTION_PARITY_REPORT.md).
- 빌드·타입·관련 린트·단위 61·HTML 28 통과. 운영 에셋 지문을 대조했다. 기존 Firefox 프로필, Windows Chrome, macOS 실브라우저 및 Cloudflare 인증 조회는 미확인이다. Push·배포·캐시 갱신 0건.

2026-12-02 KST · `WEBSITE_ABOUT_PARTIAL`

- 기존 Dock About을 공식 로고, 스튜디오 소개, 공개 사업자 정보, 복사, GitHub·Contact 링크로 개선했다. 공개 데이터는 `app/lib/studioInformation.ts`로 통합하며 미확인 선택 항목은 숨긴다. `/about/` 첫 진입에서 인트로 없이 About을 열고 JavaScript 실패 시 공개 정보 HTML을 제공한다. [About 보고서](ABOUT_WINDOW_REPORT.md).
- Windows Edge 9/9·WebKit 8/8(각 7개 화면, 터치 에뮬레이션), 별도 직접 경로 검사 각 3/3, 단위 293·현지화 10·렌더링 HTML 28·타입·린트·빌드 통과. 로컬 미리보기 http://127.0.0.1:3013/about/ . 실제 Mac·모바일 미검증. Push·배포 0건.

2026-12-02 KST · `WEBSITE_GENIE_MINIMIZE_PRODUCTION_PARTIAL`

- 원격과 로컬 `cda7f70`를 동기화했다. 첫 운영 조회에서 새 560ms Genie 코드가 이미 제공됐다. 실제 samestudio.kr Windows Edge에서 9개 창의 최소화·복원과 기존 열기·닫기·최대화를 포함해 167/167·12개 뷰포트가 통과했다. 운영 HTML 참조 에셋 22개와 직접 경로 4개 HTTP 200, 새 인트로 이후 BGM 생성·재생·요청 0건. [운영 검증 보고서](GENIE_PRODUCTION_REPORT.md).
- Windows WebKit 두 실행은 각각 167개 개별 검사·12개 뷰포트·100개 모션을 통과했으나 네트워크 종료 검사에서 폰트 및 Cloudflare RUM 요청 취소가 각각 1건 보고돼 전체 PARTIAL이다.
- 새 production build·dry-run·typecheck·관련 lint·unit291·HTML27·Graft 구조 freshness가 통과했다. Wrangler OAuth 갱신 HTTP 400으로 활성 배포·버전 ID·배포 시각·복구 버전은 미확인이다. 이번 작업의 새 운영 배포·Push·캐시 갱신은 0건이며, 기록 시점의 배포 후보 HEAD는 `cda7f70`이다.

2026-12-02 KST · `WEBSITE_GENIE_MINIMIZE_PARTIAL`

- 노란 최소화만 560ms 목적지 방향 Genie 윤곽/transform으로 수정했다. 6개 Dock·3개 문서 메뉴/compact toggle, 진행 중 Dock 좌표 보정·재실행·취소·inert·Reduced Motion100ms와 기존 콘텐츠/스크롤/최대화 상태를 보존한다. 기존 열기550ms·닫기180ms·최대화360ms 유지. [Genie 보고서](GENIE_MINIMIZE_REPORT.md).
- Windows Edge158 및 Playwright WebKit27.2 각각 production167/167·12뷰·100모션 PASS, 정적 목적지0px, hover 최대0.268/0.353px. Firefox161 실제 Windows BiDi 집중9/9, Edge dev집중11/11 PASS. typecheck·lint·unit291/291·HTML27/27·build·Graft 구조 freshness PASS. 정상 속도 영상 outputs/genie-minimize/ 보존. dev bootstrap hydration 진단과 실제 Mac/mobile 미검증은 남아 PARTIAL이다.
- 시작4e8351e clean/원격동일·fetch/ff-only pull 완료. 구현47bca88·검증dcb2613과 별도 문서 커밋. 기록 시점 HEADdcb2613, 최신 HEAD는 Git 확인. 실제 담당gpt-6.2-sol/high, 기존 rootgpt-6.1-sol/low; Fast 제공tier UNKNOWN/설정 보존. Push/배포0. 최신 preview http://127.0.0.1:3012/ ·dev http://localhost:3011/ 유지, 기존3002 보존.

2026-12-02 KST · `WEBSITE_BGM_REMOVAL_PARTIAL`

- 웹사이트 BGM Provider·재생/입력 재시도·이벤트/타이머·헤더 음악 제어/CSS·5언어 전용2키(10값)·main.mp3 원본/빌드 사본을 실제 제거했다. 드럼 효과음3개와 전체 디자인·시각 모션·문서·앱 데이터는 보존했다. [BGM 제거 보고서](BGM_REMOVAL_REPORT.md), AGENTS의 WEBSITE_BGM = DISABLED 적용.
- 같은 Edge 정상 인트로→Dock 절차에서 BGM 객체/반복 play/요청1→0, 본문1,578,240→0bytes. dist 총량1,593,115bytes 감소. 두 엔진 각각57 assertion PASS·BGM/AudioContext/play/요청/예상 밖 오류0; hidden 상태는 headless/별도 headed에서도 관측되지 않아1항목 UNKNOWN/전체PARTIAL이다. 실제 reload 두 엔진·기존 BGM값false와 환경 설정 복원 PASS.
- 전체unit288/288·오디오2/2·현지화10/10+raw·HTML27/27·typecheck·전체lint·build·Graft6도구 freshness PASS. 기존 정상 모션 Edge147/147·12뷰·93모션 및 공유 Header/계정 삭제 두 엔진20/20 PASS. 음원은4→3(필요 효과음만), BGM은1→0. 현재 언어당UI키378/leaf588, 키 불일치0. 실제 Mac/mobile·물리 회전·hidden 복귀 검증은 남아 있다.
- 시작199fa4c clean/ahead19, fetch/ff-only pull 성공. 소스/검증3c614af·8b935cc·9a3506d·e87ddd4 및 별도 문서 커밋, 기록 시점 HEADe87ddd4. Push/배포0, 미리보기 http://127.0.0.1:3002/ 유지. 실제 기존 root6.1SolHigh·담당6.2SolHigh/LunaMedium/Max 확인; Fast 설정 보존·제공tier/청구토큰 UNKNOWN, RTK1.3.0 수동 사용.

2026-12-02 KST · `WEBSITE_LOCALIZATION_5_LOCALE_PARTIAL`

- 5언어 일반 UI·Dock/창·Header/Footer·인트로/a11y 라벨, cookie/Accept-Language SSR와 hydration/SEO/폰트 일치, 공식 스토어 날짜·원문 언어, 문서/삭제 app 범위를 수정했다. [현지화 감사 보고서](LOCALIZATION_REPORT.md). 승인된 디자인·브랜드·정책 원문/날짜·공식 snapshot 보존.
- 언어당380 UI schema키/590 leaf, 누락·빈값·타입·placeholder·중복0. 기존 값23개 수정·신규9키×5언어. Unit286/286·현지화10/10+raw audit·HTML27/27·typecheck·전체lint·최종build PASS. Edge 현지화436/436(60조합·12뷰·직접20), WebKit114/114(7뷰·일본어320XL), 계정 삭제 두 엔진20/20, 기존 정상 모션147/147·통합 라우팅50/50/fallback6 PASS. 마지막 변경별 재검증 범위는 보고서에 구분했다.
- 원어민·법적 번역 승인·일부 중국어 공식 원문 script·물리 Mac/mobile/foldable·screen reader/zoom은 UNKNOWN이므로 PARTIAL이다. legacy localStorage-only 첫 요청의 서버 언어 한계도 기록했다. 최종 loopback 미리보기 http://127.0.0.1:3002/ 유지, Push/배포0.
- 시작11b9e9c clean/ahead13·fetch/ff-only pull 성공. 소스/검증262f28c·0d32d85·16d53e5·c94ca41·3195334 및 별도 문서 커밋. 기록 시점 HEAD3195334, 최신 HEAD는 Git 확인. 기존 키/파일 삭제0; 신규 미사용 키 커밋 전 정리·중복 폰트 함수2개 제거. 실제 root6.1SolHigh/담당Sol6.2High·xhigh/TerraMedium/Luna3역할, 제공 Fast tier·청구토큰 UNKNOWN/설정 보존. Graft6도구 freshness·RTK1.3.0 수동 사용 확인.

2026-12-02 KST · `WEBSITE_GPT_6_2_SOL_MIGRATION_PARTIAL`

- 프로젝트 기본/하위 기본과 Sol3역할을 `gpt-6.2-sol`의 medium/high/xhigh로 전환했다. Luna/Terra4파일·기존7역할·한도2·7계층·보안/적응형 지침·과거 보고서16파일/검색일치48건을 보존했다. 현행 실행 설정의 구형 Sol 참조0. [모델 전환 보고서](GPT_6_2_SOL_MIGRATION_REPORT.md).
- Sol3역할 실제 호출/역할 인식/완료·세션 model/effort 일치 PASS. 모델/effort/tier override 없는 새 읽기 전용 CLI도 `gpt-6.2-sol/medium`, 선택 tier priority로 실제 응답 PASS. 현재 root는 실제 `gpt-6.1-sol/high` 유지, root/자식 제공 tier는 UNKNOWN이므로 PARTIAL이다. 전역 Fast 설정과 config hash 보존.
- `test:models` 6/6·7역할 정적 검사, TOML8파일·CLI strict config·Graft6도구/구조 freshness PASS. 홈페이지 app/public 변경0·의존성0, Build/브라우저 QA는 범위 밖으로 SKIP했다. JSON 증거 outputs/model-migration/ 보존. 기존 loopback 미리보기는 유지한다.
- 시작 f90987b clean/ahead9/behind0·fetch/ff-only pull 성공. 설정938fe06·정책7418a46·검증6b5a09d 및 별도 인수인계 커밋. 기록 시점 HEAD 6b5a09dca9475f8f6f64667f08d377aa2d3cdc38; 최종 HEAD는 Git 확인. Push/배포0·삭제파일0. 실제 Sol6.2 3역할/신규CLI 검증과 과거 Sol6.1 기록을 구분하며 전체 토큰/비용 UNKNOWN.

2026-12-02 KST · `WEBSITE_NATIVE_WINDOW_APPEARANCE_PARTIAL` / `WEBSITE_CROSS_PLATFORM_ADAPTIVE_PARTIAL`

- 실제 Dock/메뉴 클릭 bounds의 창 열기·최소화·복원, 기존 닫기180ms, 최대화360ms, 12px 컨트롤/8px 간격, Aa4단계·Light/Dark/System·저장/5언어·문서별 Dark 테마를 구현했다. WebKit의 앱 최소화 scroll 손실도 수정했다. [최신 모션·외관 보고서](NATIVE_WINDOW_APPEARANCE_REPORT.md).
- 최종 Windows Edge158.0.4370.45·Playwright WebKit27.2 각각147/147·12 viewport·93모션 기록·예상 밖 오류0 PASS. Unit282/282·HTML24/24·typecheck·전체lint·build PASS. 기존 직접 라우팅 Edge50/50·27뷰·fallback6/6, 두 엔진 touch 에뮬레이션, 인트로 워드마크 보존도 확인했다.
- 정상 속도 영상·JSON·PNG는 outputs/native-appearance/{edge-accepted-final,webkit-verified}/ 및 supplemental/performance-probe 자료에 보존했다. 미녹화 예열 앱 rAF median/p95: Edge8.3/8.4ms, WebKit16/33ms. 전체 녹화에서 더 큰 지연도 관찰해 보고서에 기록했다. 물리 Mac/mobile·zoom/safe area/키보드·screen reader·사용자 체감 확인은 남아 PARTIAL이다.
- 시작13d882f clean/ahead4/behind0·fetch/ff-only pull 성공. 설정6fd007c·모션3bff3fb·scroll86071bd·검증bd6ec35 및 별도 인수인계 커밋. 기록 시점 HEAD bd6ec358a7e0e7fa0ee2e09e75e6c73a9175cd60; 최신 HEAD는 Git 확인. 파일 삭제0/0bytes·미사용CSS/중복 초기화 정리, Push/배포0. loopback 미리보기 http://127.0.0.1:3002/ 유지. 실제 Sol High/Sol High/Terra Medium/Luna Max, Fast·청구 토큰 UNKNOWN/설정 미변경, Graft6도구·구조OK/RTK1.3.0 확인.

2026-12-02 KST · `WEBSITE_UNIFIED_DESKTOP_ROUTING_PARTIAL` / `WEBSITE_CROSS_PLATFORM_ADAPTIVE_PARTIAL`

- /privacy/·/support/·/terms/ 직접 진입을 기존 Desktop Shell·일반 창으로 통합했다. 기본 메인/명시 app·hash 전문, fresh root 인트로, 내부 close root/no-intro, URL/history·Contact 초안·reading 복원·SEO 및 native SSR fallback을 구현했다. [최신 통합 보고서](DOCUMENT_CENTER_REPORT.md#2026-12-02--unified-desktop-routing-and-direct-window-access). 이전 Direct Unfold는 역사 기록이며 현재 미사용이다.
- Windows Edge158.0.4370.45·Playwright WebKit27.2 각각 통합50/50·직접27/27 viewport·6/6메인 비교·fallback6/6·오류0 PASS. 기존 Edge 창 회귀30/30·36/36, 신규18 포함 unit252/252·HTML24/24·typecheck·lint·build PASS. 실제 resize/660px 읽기 복원/의도적 실행 실패 복구도 두 엔진 확인했다.
- 미사용8개/삭제 전52,016bytes 정리. 정상 진입 영상·PNG·JSON은 outputs/unified-desktop/에 보존. 미리보기 http://127.0.0.1:3002/privacy/ 유지. 실제 macOS/mobile·touch·실제 zoom/safe area/키보드·screen reader·사용자 확인이 남아 PARTIAL이다.
- 시작5e963d7 clean/원격동일·fetch/ff-only pull 성공. 소스abb2a5a·정리bc101fe·검증a305dd8 및 별도 인수인계 커밋. 기록 시점 HEAD a305dd814fc4614c203f60341cd66a487faaf9af; 최신 HEAD는 Git 확인. Push/배포0. 실제 Sol High/Sol High/Luna Max, Fast Mode 적용 UNKNOWN/미변경; Graft 구조OK·RTK1.3.0 수동 확인.


2026-12-02 KST · `WEBSITE_DIRECT_PAGE_UNFOLD_PARTIAL`

- 직접 `/privacy/`·`/support/`·`/terms/`에 최종 크기의 실제 문서를 중앙 창에서 전체 viewport로 펼치는 공통 1000ms 전환을 적용했다. SSR·원문·테마·기존 루트 iMac/내부 창·Delete Account는 보존했다. [직접 진입 최신 보고서](DOCUMENT_CENTER_REPORT.md#2026-12-02--direct-page-unfold-transition).
- Windows 실제 Edge158 및 Playwright WebKit27.2 각각 직접 진입23/23·7 viewport·오류0 PASS, 본문/테두리 actual animation currentTime 차이0ms·actual animationend 확인. 기존 desktop 기능30/30·화면36/36·로컬 URL13/13, unit273/273·HTML24/24·typecheck·lint·build PASS. 앵커·history 앱/660px 복원·reduced motion·no-JS/JS 실패 접근을 검증했다.
- 정상 속도 영상 `outputs/direct-unfold/privacy-unfold.webm`과 전체 증거 `{webkit-verified,edge-verified}/`를 저장했다. 최신 loopback 미리보기 `http://127.0.0.1:3002/privacy/` 유지. 실제 macOS/mobile·touch·실제 zoom/safe area/키보드·screen reader·Firefox BFCache·사용자 모션 승인은 남아 PARTIAL이다.
- 시작 c233844/ahead3/clean에서 기존 커밋 보존·fetch/ff-only pull 성공. 소스386e754·브라우저 검증166541f와 별도 인수인계 커밋. 기록 시점 HEAD `166541feb84422bd87889129fa77afc20f2e85fb`, 최종 HEAD는 Git 확인. Push/배포0. 실제 모델 Sol High/Sol High/Terra Medium 확인, Fast Mode 적용 UNKNOWN/미변경, Graft 구조OK·RTK1.3.0 실행.

2026-12-02 KST · `WEBSITE_THREE_DOCUMENT_EXPERIENCES_PARTIAL`

- Support 민트 검색·공식 앱 카드·실제 FAQ·Contact, Privacy 딥 퍼플 방패/궤도·정책 카드·전문, Terms 아이보리/피치 표지·책·실제 목차·날짜를 구현했다. 5 locale UI와 기존 문서/URL/아이콘/인트로/메뉴/Dock을 보존했다. [문서 센터 최신 보고서](DOCUMENT_CENTER_REPORT.md#2026-12-02--three-distinct-document-experiences).
- Windows WebKit27.2 및 실제 Edge158 각각 기능30/30·12 viewport×3창36/36 PASS, 오류0. WebKit 최소화 scrollTop 초기화 수정, 문서별 읽기/개요 위치 복원 확인. typecheck·전체lint·unit234/234·최신 HTML24/24·build PASS. 실제 macOS/mobile·touch/zoom/safe area/키보드·사용자 디자인 승인은 남아 PARTIAL이다.
- 최종 loopback 빌드 미리보기 `http://127.0.0.1:3002/` 유지. 실제 증거 `outputs/three-documents/{webkit-complete,edge-complete}/` 및 `three-visible-windows.png`. dev3001 optimize-dep504와 Windows vinext start 정적 자산 경로 문제는 환경 제약으로 분리하고 캐시·의존성·운영 설정을 수정하지 않았다.
- 시작 clean main/75eb51d, origin 동기화 성공. 소스8fb93b5·검증09efa19와 별도 인수인계 커밋. 기록 시점 HEAD `09efa19fb54df754e64c45aecc3a0366b65321b1`; 최종 HEAD는 Git 확인. Push/배포0. 실제 모델 세션 Sol High·Terra Medium·Sol High 확인, Fast Mode 적용 UNKNOWN/설정 미변경, Graft 구조 OK·RTK1.3.0 실행. 상세 측정 범위는 보고서에 기록했다.

2026-12-02 KST · `WEBSITE_MENU_BAR_LANGUAGE_PARTIAL`

- 메뉴바에 기존 투명 orbit 512px PNG를 24 CSS px로 재사용하고 Globe/Chevron/Check SVG, 밝은 라벤더 팝오버·180/140ms 전환·닫기 DOM 유지·키보드/resize/pointer/touch 포커스 복구를 적용했다. 기존 메뉴·5개 locale·인트로 정책·Dock·Contact 및 다른 앱/정책/폰트/에셋은 보존했다. [메뉴바·언어 UI 보고서](MENU_BAR_LANGUAGE_REPORT.md).
- 최종 WebKit27.2 19/19 viewport·435/435, IAB desktop/mobile/landscape·브랜드 실제 intro 재진입, 5개 locale Contact 초안/창 유지와 intro 추가 시작 없음 PASS. Unit232/232·HTML24/24·typecheck·lints·최종 build PASS. WebKit console/page/network errors 0, 기존 preload warning 8. 실제 macOS/iOS/iPadOS/Android·touch·zoom·safe area/fold는 UNKNOWN이므로 Adaptive PARTIAL.
- 검증된 최신 빌드 `http://localhost:3002/`를 loopback에 유지한다. 기존 dev3001은 후속 자동 검사에서 optimize-dep 504로 실패했으며 기존 서버 종료·캐시/node_modules 수동 수정·삭제를 하지 않았다. 현재 UI 구현 실패와 분리했다.
- 시작 HEAD318477d, fetch 후 originb6d88e6/ahead2/behind0, dirty lockfile로 pull 생략. 로컬 신규 소스32db672·4789512·b890d4e·785e52c, 테스트04b10bb, 인수인계 별도. 기록 시점 HEAD `04b10bb90c5b0702de6d7bfae28446ce0d753ef3`; 최종 HEAD는 Git에서 확인한다. 사용자 lockfile 25 deletions / SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190` 보존·제외, Push/배포 0.
- 실제 관리자 Sol High / 설정 기본 Sol Medium 구분, Luna Medium·Luna Max·Terra Medium 세션 메타데이터 확인. Fast Mode/Codex 설정 미변경, service tier UNKNOWN. Graft 구조953/2069/147 freshness OK·RTK1.3.0 수동 PATH 실행, 토큰 카운터 스냅샷35,273,362(캐시 포함·최종 청구 아님)을 보고서에 기록했다.

2026-12-02 KST · `WEBSITE_DOCK_PRODUCTION_VERIFIED`

- Mac Safari Contact 이탈을 Windows WebKit27.2에서 개발·수정 전 빌드·운영 모두 474px 배경/606px 내부로 재현했다. Dock button에 `width:80px`만 명시해 606px로 복구했으며 디자인·확대 수식·6개 항목을 보존했다. [운영 복구 보고서](DOCK_PRODUCTION_REPORT.md).
- 수정 후 현재 빌드·분리 검증 빌드·운영 WebKit 각각 19/19 viewport·48 hover PASS, IAB 5 locale/폰트·이미지·모바일·Contact 키보드/focus 확인. 새 운영 CSS는 로컬 빌드 SHA-256과 동일하고 사용자가 실제 Mac Safari 정상/Contact 포함을 확인했다(USER_REPORTED_PASS). 실제 모든 기기 검증을 의미하지 않는다.
- Unit232/232, HTML24/24, typecheck·전체lint·build PASS. 별도 운영 React hydration #418 page error 1건과 Cloudflare Deployment ID/SHA UNKNOWN은 보고서에 분리했다. node_modules/운영 설정/캐시를 바꾸지 않았다.
- 시작 HEAD `f998773`, 최초 origin57ce/ahead11. 작업 중 외부 원격 갱신으로 origin/main이 수정 커밋 `b6d88e6`까지 올라왔고 새 운영 CSS 반영을 관찰했다. 에이전트 Push/배포/cache purge 0. 로컬 source `b6d88e6`, test `05f486d`, 인수인계 별도; 최종 HEAD는 Git에서 확인한다. 이전 기준 검증 브랜치 `codex/dock-safari-hotfix`는 반영 대상이 아니며 임시 worktree를 정리했다.
- 사용자 lockfile25 deletions 및 SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190` 보존·제외. 실제 관리자 Sol High/설정Sol Medium 구분, Graft 구조OK·RTK1.3.0, 토큰 로그 스냅샷40,589,607(캐시 포함·최종 청구 아님) 기록. 개발3001/빌드3002 loopback preview 유지.

2026-12-02 KST · `WEBSITE_CONTACT_FORM_PARTIAL`

- 데스크톱 Contact 폼에서 이름을 제거하고 문의 앱·제목·이메일·문의 내용, 10개 앱 선택지와 마지막 Etc., 5개 locale placeholder 및 오류 상태, Support 컨텍스트 자동 선택을 구현했다. [Contact Form 보고서](CONTACT_FORM_REPORT.md).
- Contact helper 7/7, 영향 테스트 43/43, 전체 unit 232/232, 마지막 문구 후 locale/helper 9/9, 최신 HTML 24/24·production build·typecheck·관련 lint PASS; IAB 21개 CSS viewport 표본과 5 locale 검증 PASS, 최종 콘솔 오류/경고 0/0. IAB 보안 정책으로 실제 mailto 작성 화면 호출이 막혀 실제 메일 앱/필드 전달은 BLOCKED. 발송은 안 했고 수신은 UNKNOWN. 실제 macOS/Windows 및 모바일 네이티브·touch·키보드·safe area·zoom은 UNKNOWN이므로 PARTIAL.
- 시작 HEAD `64185816d05d5f28365a3216e191587d36eae60b`, main fetch 성공 후 ahead 7 / behind 0. dirty user lockfile SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190` / 25 deletions 보존, pull 생략. 소스 커밋 `138cfd4`, `604d052`, `26c3105` 및 별도 네 번째 인수인계 커밋. 실제 관리자 Sol High / 설정 기본 Sol Medium 구분, 세션 토큰 스냅샷 합계 23,725,757(캐시 포함, 최종 청구 아님). Graft 구조 OK, RTK 1.3.0 실행·경로 14/14 보존. 최종 HEAD는 Git에서 확인한다. Push/deploy 0건.

2026-12-01–02 KST · WEBSITE_DOCUMENT_CENTER_PARTIAL

- Support / Privacy / Terms 3개 독립 문서 창과 공통 Finder 스타일 렌더러를 완성했다. 전체 등록 창 9개, 기존 Dock 6개, 첫 진입 창 모두 닫힘. Studio·현행 7개·ZESTOC·PINI·PEPESNAP 총 11개 항목과 실제 아이콘 8개를 사용한다. 앱별 정책은 확인된 공통 적용 관계만 연결하며 ZESTOC/legacy 미확인 문서는 missing이다. [구현·검증·실행 보고서](DOCUMENT_CENTER_REPORT.md).
- 원본 정책·5개 locale·날짜·운영 URL·Delete Account 보존. 독립 검토 30 legal render / 원문 3,115값 누락 0, hostile 10 / contact-only 15 / query 4 통과. 법률 번역 승인 UNKNOWN. EVRUNE 삭제는 기존 메일 작성 경로이며 실제 삭제/발송하지 않았다.
- 최종 unit 227/227, built HTML 23/23, typecheck·관련 lint·production build PASS. 공개 URL 13/13, 최종 local 18/18 기대 응답 확인. 기존 `.html` 301과 raw query 보존; 정규화 전 handler가 기존 `_redirects`를 재사용한다.
- IAB 33개 앱/문서 조합, 8개 앱 상세 연결, 5 locale, 14 CSS viewport, 검색·FAQ·읽기 상태·창 복원·keyboard·직접 URL 검증 완료. 최종 콘솔 오류/경고 0/0. 실제 macOS/mobile/native browser·touch·실제 browser/OS zoom·safe area/가상 키보드는 UNKNOWN이므로 전체 상태 PARTIAL이다.
- 중복 UI 8개 파일 / 실제 작업 사본 45,141 bytes 정리, 참조 없음. Graft 구조 898 nodes / 1,942 edges / 144 cards OK; RTK 1.3.0 새 셸 수동 PATH 설정 후 실행. 관리 세션 actual Sol High / 설정 default Sol Medium 구분. 토큰 로그 스냅샷 합계 75,788,021은 캐시 포함 세션 카운터 단순 합산이며 최종 청구량이 아니다.
- 시작 HEAD `57ce533287462a3d304903def6d08673b08aae47`, main fetch 후 0 ahead/0 behind, 사용자 dirty lockfile로 pull 생략. 소스/정리 6개 커밋 `2a0e29f`, `1ad7e90`, `e54e2cc`, `4985e9b`, `0de2248`, `3fd5eab`; 인수인계는 별도 7번째 커밋이다. 최종 HEAD는 Git에서 확인한다. 사용자 lockfile 25 deletions / SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190` 그대로 보존·제외. Push/배포 0건. 로컬 `http://localhost:3001/?intro=full`.

2026-12-01 KST · WEBSITE_DUAL_STORE_PARTIAL

- Dock 및 Apps의 8개 앱 상세를 기존 창 시스템의 공통 Store Window로 연결했다. Apple·Google 탭은 OS별로 숨기지 않고 같은 창에서 전환한다. 실제 공개 정보와 상태만 제공하고 unverified/coming-soon 앱에는 스토어 다운로드 링크를 제공하지 않는다.
- Apple 공개 Lookup API 6개 앱·5 locale과 Google Play 공식 공개 데이터 3개 앱·5 locale로 45개 정적 스냅샷을 저장했다. Google 데이터에서 제공되지 않은 버전·평점·업데이트 정보는 만들지 않는다. Google Play SAMEORIGIN을 확인했고 Apple 정상 iframe 정책은 429로 UNKNOWN이다. 내부 iframe 없이 스냅샷을 쓴다. [스토어 데이터·제한](../store-data.md), [전체 구현·검증 보고서](DUAL_STORE_REPORT.md).
- 최종 Unit 206/206, store 대상 테스트 12/12, 빌드 후 HTML 20/20, typecheck·영향 lint·production build, 브라우저 8개 앱의 두 탭·검증된 URL, 다운로드 현재 탐색 문맥, 창 bounds 유지, Escape/ArrowRight 갤러리 및 포커스 복귀 PASS. 최종 로그는 `outputs/dual-store-build-final.log`다. 45건 전체 HTTP 503 주입 시 45건 유지·JSON 동일도 확인했다.
- 삭제한 것은 사용이 끝난 `public/assets/desktop-previews/README.md`와 Mapary/Pulto locale WebP 10개뿐이다. 원본 스크린샷·아이콘을 보존했다. Android 전용 로컬 스크린샷 폴더는 없으며 Apple 이미지로 대체하지 않는다.
- IAB 10개 viewport·5 locale의 양쪽 Mapary 스토어·창 컨트롤·실제 동일 탭 다운로드를 검증했다. Native OS/실기기·실제 touch·OS zoom은 남아 있으므로 `WEBSITE_DUAL_STORE_PARTIAL`이다. 공개 수집에 인증 자료나 비밀을 쓰지 않았고 push·배포하지 않았다.
- 시작 HEAD `a642a871b358601d4df2ea4bcf13d46381b9e55d`; `main`, fetch 후 ahead 8 / behind 0. 사용자 `package-lock.json` 25 deletions 및 SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190` 보존·제외. 소스 커밋 `bba2eb2`, `b57249b`, 정리 `d6a21e4`, 인수인계 및 품질 보완 기록 시점 HEAD `6d237d6c2eb5824822fd3e854b1e2c1561950191`. Google의 15개 스냅샷을 공개 srcset의 실제 2배 이미지(592px 높이)로 보완했고 확대 decode·테스트 12/12·최종 build를 다시 확인했다. 현재 HEAD는 Git으로 확인한다. 실제 모델과 측정 시각이 있는 토큰 차이는 보고서에 기록했다.

### Previous ZESTOC icon

2026-12-01 KST · ZESTOC 아이콘 적용

- 사용자 제공 `icon.png`를 변형 없이 `public/assets/icons/zestoc_icon.png`로 보존하고 Dock·Apps 목록에서 공통으로 사용한다. 원본 1024×1024 / 1,159,024 B, SHA-256 `E171A1F69B37C8663D0F5F844072606DEDBFCCBC1707B93E251AB6D061B7C91C` 일치. 출시 예정 표시와 빈 소개창을 유지했다.
- Typecheck·대상 lint·diff 검사, dev SSR 이미지 2개 및 HTTP 200/원본 bytes 일치 확인. IAB 347px 화면과 320×568·1280×800에서 두 이미지 decode·정사각 비율·overflow 없음, 목록 클릭과 빈 소개창(이미지·링크 0개)을 확인했다. 단순 아이콘 교체라 전체 빌드는 생략했다. Graft 구조 freshness와 RTK 1.3.0 실행 확인.
- 시작 HEAD `80e9724fa93261720aa65b9e1e0b5f988a6f8981`, 소스 및 기록 시점 HEAD `e185b82638da37846f846a099e4fe13556e75f13`. 기존 사용자 lockfile 변경을 보존·제외했으며 push·배포는 0건이다. 인수인계는 별도 로컬 커밋이다.

### Previous Global Typography

2026-12-01 KST · `WEBSITE_LINE_SEED_TYPOGRAPHY_PARTIAL`

- LINE Seed KR/EN/JP/TW와 Noto Sans SC를 기존 locale에 연결하고 400/700, prepaint font locale, bounded intro wait, active CJK subsets를 적용했다. 자산은 109 WOFF2 / 16,808,120 B와 4 licenses / 17,610 B. 출처/hash는 [FONT_SOURCES](FONT_SOURCES.md), 상세 검증은 [Typography report](LINE_SEED_TYPOGRAPHY_REPORT.md).
- Unit 194/194, SSR 20/20, typecheck·관련 lint·production build, 109 asset hashes, 한국어 Contact IAB 19 viewport, HTTP, 정상 인트로·새 글꼴 고정 프레임 및 console 0/0 PASS. Actual browser zoom, cold CLS, native OS glyph fallback/실기기·와이드 전체 시각은 미검증이므로 PARTIAL. BMJUA 1,302,452 B 삭제, net font storage growth 15,505,668 B.
- 시작 HEAD `9310eab46c3c7ed6891a873471b1a558ca465170`; commits `934ae1db5d851a1c0e532b0bf847c0790d1c8d1f`와 `9285db0b5c844c2725d7b3d8e709ae69f31ffedb`. 기록 시점 HEAD는 core commit, main origin 0 behind/5 ahead. user lockfile 보존; push/deploy 0.

### Previous Official Favicon

2026-12-01 KST · `WEBSITE_FAVICON_PARTIAL`

- 사용자 제공 라벤더 오비트 PNG에서 transparent favicon PNG/ICO, Apple 180px, manifest 192/512 아이콘을 생성하고 versioned root-relative SSR 링크 7개를 연결했다. 마스터 원본 hash 동일, 파생 foreground artwork 보존. [상세 검증](FAVICON_IMPLEMENTATION_REPORT.md)
- Unit 183/183, asset 6/6, SSR 19/19, TypeScript·target lint·production build PASS. IAB에서 다섯 route와 다섯 locale head, dev HTTP 응답·cache validator를 확인했다. 탭 UI 자체는 도구에서 관측 불가하며 16px 별 디테일, 404, Windows/macOS/mobile 실제 브라우저, production cache/SW는 미검증이라 PARTIAL.
- 시작 HEAD `f1c50971a12039f3b41711b77714a6823eee8aa1`; source commits `5a4db612916e2ec9810f65ebba6ccb02b9690a82`, `2a27582c4979cec8444ba393bdf75390ed0e106f`. 기록 시점 HEAD는 두 번째 SHA, main origin 0 behind/2 ahead. 현재 dirty tree는 사용자 lockfile 25 deletions SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190`만이다. 문서 handoff는 별도 커밋. Push/deploy 0.

### Previous Intro Zoom Screen-Fit

2026-12-01 KST · `WEBSITE_INTRO_ZOOM_SCREEN_FIT_PARTIAL`

- 인트로와 데스크톱이 공유하는 배경을 같은 웨이브의 SVG로 재구성하고, 글자를 확대되는 장치 레이어에서 분리했다. 실제 화면과 776×398 안전 영역을 기준으로 정렬하며 6.9초 재생과 원본 제품 사진을 보존했다. 사진과 벡터는 픽셀 단위로 동일하지 않다. [검증 보고서](INTRO_ZOOM_SCREEN_FIT_REPORT.md)
- IAB 7개 화면(390×844, 844×390, 768×1024, 1280×800, 1440×900, 1920×1080, 3440×1440)의 실제 크기·화면 맞춤을 확인했다. 고정 프레임 비교와 6.9초 정상 재생을 구분해 검증했다. 단위 177개·대상 54개·빌드 HTML 17개·타입·영향 파일 lint·프로덕션 빌드를 통과했다. 넓은 캡처의 잘림, 실제 macOS/모바일·DPR은 미검증이다.
- 소스 커밋과 기록 시점 HEAD는 `00bea4ae4d6c9a28d641260fdfea2bb155a4556f`다. `main`, origin 대비 6 ahead/0 behind이며 인수인계는 별도 문서 커밋이다. 사용자 lockfile 25 deletions와 SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190`을 보존·제외했다. Push·배포 0건.

### Previous Desktop UI revision

2026-12-01 KST · `WEBSITE_DESKTOP_UI_REVISION_PARTIAL`

- Desktop UI Revision으로 root 인트로 상시 재생과 all-closed 기본 데스크톱, 6항목 통합 Dock/App SVG magnification, 공통 Top Menu 및 5 locale 메시지를 구현했다. 정책 URL·지원 콘텐츠·앱 데이터·원본 인트로 아트를 보존했다. [상세 결과 및 증거](DESKTOP_UI_REVISION_REPORT.md)
- IAB에서 320×568, 360×800, 390×844, 768×1024, 1024×768, 1280×800, 1440×900, 1920×1080, 3440×1440의 실제 viewport, body overflow 및 Dock containment를 확인했다. 320/1440 창 조작, locale 선택·복구, 직접 route, resize cycle, Contact 초안 복구와 fresh console 0/0을 검증했다. 캡처 backend가 1024px보다 넓은 이미지를 잘라 wide 전체화면 시각검증은 `PARTIAL`.
- Typecheck·target lint·production build 통과. 최종 unit 152/152, rendered HTML 17/17 PASS. Fresh IAB console 0 errors/0 warnings. macOS·iOS·Android·Samsung Internet·실제 touch 및 zoom/keyboard/DPR 검증이 없어 `WEBSITE_DESKTOP_UI_REVISION_PARTIAL` 유지.
- 이번 작업 시작 HEAD `2890ceea6b98a63b6a77f1821119745d3a34dd3a`, `main`, origin fetch 후 ahead 0 / behind 0. 소스 커밋 4개: `cf404ae`, `777ebe8`, `9199074`, `16743a7`; source HEAD `16743a7f05facce2b202543fd6066256d506960d` (origin 대비 4 ahead). 이 보고서 handoff는 별도 문서 커밋 예정. 사용자 `package-lock.json` 25 deletions, SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190` 유지·제외. Push/deploy 0.
- Graft 구조 refresh/check는 source 완료 시 740 nodes로 통과했으며 Dock 심볼 탐색을 확인했다. RTK·모델·20:31 KST token snapshot 범위는 [보고서](DESKTOP_UI_REVISION_REPORT.md)에 기록.
- 서버 `localhost:3001` IPv6 loopback 유지. IAB override는 reset했고 실제 1440×900 root home 인트로는 완료된 상태.

### 이전 Adaptive First 상태

2026-12-01 KST · `WEBSITE_CROSS_PLATFORM_ADAPTIVE_PARTIAL`

- 기존 [CROSS_PLATFORM](CROSS_PLATFORM.md)에 `CROSS_PLATFORM_ADAPTIVE_FIRST = REQUIRED`를 추가하고 AGENTS·TESTING에 필수 연결했다. 인트로·브랜드·공식 앱 데이터·정책 문구와 ZESTOC 빈 상태를 보존했다.
- 휴대폰·세로 태블릿의 단일 활성 창, 좁은 콘텐츠의 한 열 배치, 여섯 Dock 항목, 실제 workspace 측정과 사용자 preferred bounds 복원을 구현했다. VisualViewport 키보드·pinch 구분, safe area, 입력 취소·실패 fallback과 글자 배율을 보완했다. 수정 후 실제 브라우저 QA는 아직 완료하지 못했다.
- 타입·영향 파일 lint·단위 147개·빌드 HTML 17개·최종 빌드·diff 검사를 통과했다. 요청한 19개 viewport는 Node 상태/기하 회귀로 확인했으며 실제 화면 검사와 다르다. 다섯 로컬 경로 HTTP 200과 중복 없는 viewport-fit=cover 태그를 확인했다. Vinext가 viewportFit 설정만으로 태그를 출력하지 않아 명시적 출력과 회귀 검사를 추가했다. [상세 결과·차단·모델·사용량](CROSS_PLATFORM_ADAPTIVE_REPORT.md)
- 변경 전 IAB 320px Dock 잘림·768px About 잘림을 실측했고 수정 후 9개 IAB viewport를 재검증했다. Windows Firefox 창 선택은 CUA URL 정책 지원 제한으로 중단됐으나 이후 IAB에서 QA를 완료했다. 이전 IAB의 320×568 override는 이후 reset 완료. 실제 macOS/모바일·touch·zoom·DPR·가상 키보드·물리 회전·FPS는 미검증이다.
- [전체 미리보기](http://localhost:3001/?intro=full)와 [데스크톱](http://localhost:3001/?intro=skip)의 기존 서버는 IPv6 loopback `::1:3001`로 유지한다. 실제 관리 모델은 목표 Medium과 다른 Sol High이며 상태 Sol High·UI Terra Medium·검사 Luna Max·문서 Luna Medium을 통합했다. Graft 구조 동기화와 RTK 실행을 확인했으며 deep 의미 그래프는 미생성이다.
- 기록 시점 HEAD는 `23e72039770dbd486cec8358e63cb0085b785e6b`다. 이번 커밋은 `d132891`, `3fbd25b`, `6f8c7ef`, `4430e1c`, `23e7203`이며 인수인계는 별도 문서 커밋이다. 기존 사용자 `package-lock.json`의 내용·해시를 보존·제외했다. fetch 후 pull은 미커밋 변경 때문에 생략했다. Push·배포는 0건이며 최신 HEAD는 `git rev-parse HEAD`로 확인한다.
