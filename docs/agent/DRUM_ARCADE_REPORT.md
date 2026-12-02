# Drum Studio · Independent Games

2026-12-03 KST · `WEBSITE_DRUM_ARCADE_PARTIAL`

로컬 production 미리보기: http://127.0.0.1:3002/ . 작업 시작은 `main`의 `303d85981aab7484295a2dc9dc9c3a35adfa2986`이며 clean 상태에서 fetch·ff-only pull을 완료했다. 이번 작업은 push·원격 브랜치 생성·배포를 하지 않았다. 이전 Rounded Typography와 Desktop Home 변경은 보존한다.

## 구현

| 항목 | 구현·근거 |
| --- | --- |
| Dock | Mapary → PULTO → ZESTOC → Drum → Game → Apps → About → Contact 정확히 8개. 신규 SVG 2개 합계 1,570 bytes. 439px 이하 4×2, 작은 floating 폭에서는 간격 축소. |
| Game 선택 | 실제 Game 아이콘 위 portal 메뉴에 지뢰찾기·2048·Rhythm만 표시. 실행/최소화 상태, 방향키·Home/End·Enter·Escape·바깥 클릭·focus 복원. Dock transform 변경 시 같은 프레임에 위치 갱신. Game 자체 창은 없다. 표시 중에만 rAF로 실제 painted bounds를 따라가고 Escape는 focus 이동 전에도 문서 capture에서 처리한다. |
| 독립 창 | 기존 9개+신규 4개=13개. `drum`, `minesweeper`, `game-2048`, `rhythm`. 각각 동시에 열기·포커스·최대화·이동/resize·닫기·최소화/복원. 세 게임의 공통 목적지는 실제 Game 아이콘. 기존 모션 컨트롤러를 변경하지 않았다. |
| Drum 디자인 | 코랄·테라코타·크림 SVG kit. 킥·스네어·closed/open hi-hat·high/mid/floor tom·crash·ride의 9개 독립 hit 영역과 악기별 타격 모션. guide/settings, 음량·mute. |
| Drum 입력 | A/S/D/F/J/K/L/;/Space의 물리 키. focus·active·IME·modifier·repeat 방어. 마우스와 복수 pointer, pointer cancel cleanup. Edge에서 9개 키와 CDP 2-contact 입력 확인. |
| Drum 음원 | Virtuosity Drums CC0 1.0, 원본 revision과 SHA-256은 [manifest](../../public/assets/play/drums/sources.json). 9악기·18 stereo MP3, 770,188 bytes. 첫 9개는 386,767 bytes. mid-tom은 별도 off-center high-tom take를 0.84배속으로 재생한다. [상세 출처·가공·측정](DRUM_AUDIO.md). |
| 오디오 엔진 | 공유 AudioContext 1개, owner별 gain/voice group, 최대 48 voices/owner, compressor, hi-hat choke, 강도·take 변주. 다운로드/디코드 중에는 악기별 합성 fallback. 신규 dependency·API·인증·backend 없음. |
| Drum 지연 | 최종 Edge warm 입력→source scheduling 0.5–1.4ms. cold 첫 입력 115.4ms; 다른 cold 실행 82.4–186.6ms. cold 값은 native context 생성 등을 포함한다. 물리 스피커 지연·사람의 청음 평가는 UNKNOWN. |
| 메트로놈 | 40–240 BPM·tap tempo·박자 accent·독립 level. AudioContext scheduler. Edge 180 BPM 예약 간격 333.333ms. |
| 연주 기록 | 마이크를 사용하지 않는 timestamp/velocity 이벤트 기록. 최대 120초/2,048 hit, replay·삭제·versioned localStorage. Edge 기록한 235ms 간격이 재생 시 동일하게 예약됨. 오디오 파일 export 기능은 없다. |
| 지뢰찾기 | 쉬움 9×9/10, 중간 16×16/40, 어려움 30×16/99, 매우 어려움 36×24/180. 첫 3×3 안전, 수치·반복형 flood·flag·chord·long press·키보드. 난이도별 보드/기록·reset 확인·저장/복원·비활성 timer 정지. |
| 2048 | 4×4·한 이동에서 타일 1회 병합·유효 이동 후에만 90/10 확률 2/4 생성. ID를 유지한 실제 transform 이동·병합·spawn 모션. arrows/WASD·swipe, reset 확인·승리 후 계속·game over·best·진행 저장. |
| Rhythm | DFJK 4레인·멀티 pointer·tap/chord·3/2/1 시작·4개 직접 작성한 독립 차트. 실제 AudioContext clock/출력 timestamp 사용. 오리지널 합성 음악, 외부 상업 음원 없음. |
| Rhythm 판정 | ±45/90/140ms에 perfect/great/good, 100/75/40/0점. note별 단일 판정·combo·결과·chart version별 기록. 잘못된 레인 입력은 combo를 끊되 note 집계를 중복 증가시키지 않는다. |
| Rhythm 중단 | blur·hidden·다른 창 활성·최소화·방향 변경 시 음악/판정 정지. 복원 후 명시 재개. 설정/개인 best는 저장하며 진행 중 곡을 reload 후 자동 재생하지 않는다. |
| BGM 정책 | 홈·intro·Dock·네 창을 여는 것만으로 source 재생 0건. Drum/게임은 명시적 사용자 action 후만 소리. 기존 Watch 효과음 보존. |
| 현지화·설정 | ko/en/ja/zh-CN/zh-TW 카탈로그, 기존 Rounded fonts·4 글씨 크기·Light/Dark/System 상속. 신규 2개 카탈로그를 정적 현지화 검사에 포함. |

## 실제 Rhythm 차트

길이는 count-in 이후 차트 clock 기준이며 첫 음악적 한 마디의 여유를 포함한다. 랜덤 note를 생성하지 않는다.

| 난이도 | BPM | note 수 | 길이 | 최대 동시 chord |
| --- | ---: | ---: | ---: | ---: |
| 쉬움 | 90 | 52 | 34.667초 | 1 |
| 중간 | 120 | 141 | 34초 | 2 |
| 어려움 | 150 | 241 | 33.6초 | 2 |
| 매우 어려움 | 180 | 450 | 33.333초 | 3 |

Edge의 실제 화면 note와 키 입력을 자동으로 맞춘 검사는 중간 141·어려움 241·매우 어려움 450개를 모두 perfect로 집계했다. 쉬움은 1회 입력 후 pause/resume·minimize/restore를 거쳐 1 perfect+51 miss=52로 종료했다. 실제 사용자 실력이나 난이도 품질에 대한 청음·플레이 평가는 별도다. 출력 clock과 화면 note의 입력 시점 오차는 약 1.9px 이내였으며 이는 ms 단위 스피커 동기화 측정과 다르다.

## 검증

Windows NT 10.0.26300·Node 24.14.1/npm 11.11.0·Edge 158.0.4370.45·Playwright WebKit 27.2. 브라우저 엔진 자동화와 CSS viewport/touch 에뮬레이션 결과이며 실제 모바일 기기 검증이 아니다.

| 검사 | 결과 | 증거 (`outputs/`는 ignored) |
| --- | --- | --- |
| 전체 단위 | 313/313 PASS | `outputs/drum-arcade/unit-final.log` |
| 현지화 | 10/10, raw 0 issues | `outputs/drum-arcade/i18n-final.log` |
| SSR HTML | 28/28 PASS | `outputs/drum-arcade/html-final.log` |
| typecheck·영향 lint·production build | PASS | `outputs/drum-arcade/*-final.log` |
| 8개 Dock | 19 viewport PASS | `outputs/drum-arcade/dock-first/result.json` |
| Drum Edge | 18/18 PASS | `outputs/drum-browser/final-edge/report.json` |
| Drum WebKit | UI/persistence 8개 PASS, audio PARTIAL | `outputs/drum-browser/final-webkit/report.json` |
| Games Edge | 4개 차트 21개 검사 PASS, 별도 reload 포함 21개 PASS | `outputs/drum-arcade/games-msedge/report.json`, `games-msedge-reload/report.json` |
| Games WebKit | 14개 UI/규칙/저장·오디오 불가 안내 PASS | `outputs/drum-arcade/games-webkit-final/report.json` |
| 통합 Edge | 233개·71 layout·26 screenshot PASS | `outputs/drum-arcade/integration-msedge-final/` |
| 통합 WebKit | 232/233 PASS, Drum 투명 종료 extent 5.02px로 전체 PARTIAL·71 layout·26 screenshot·runtime/HTTP 오류 0 | `outputs/drum-arcade/integration-webkit-final/` |
| 기존 9개 창 Edge | 167/167 PASS·100 animations·12 viewport·오류 0 | `outputs/drum-arcade/native-regression-final/` |
| 기존 홈 Edge | 235개·73 layout·20 screenshot PASS | `outputs/drum-arcade/home-regression/` |

통합 검사는 5 locale×4 글씨 크기×3 theme의 60개 조합과 320×568, 390×844, 430×932, 844×390, 720×900, 768×1024, 800×680, 1024×768, 1280×720, 1920×1080, 3440×1440을 포함한다. 메뉴 위치·Dock target≥44px·가로 overflow·독립 창·최대화/복원·keyboard resize·Genie·focus를 확인한다. 매우 큰 지뢰 보드는 의도적인 내부 스크롤 대상으로 별도 검사한다.

WebKit 모션 병렬 부하 실행에서는 Drum의 완전히 투명해진 종료 프레임과 계속 축소 중인 Dock 사이에 최대 top 6.35px/center 3.56px 차이가 있었다. 한 단독 재측정에서는 4개 창 모두 center 1.83px/extent 3.26px 이내였지만, 다른 단독 실행에서도 Drum extent 5.02px가 재현됐다. 따라서 WebKit 종료 좌표 검사를 안정적인 PASS로 선언하지 않으며, 남은 UI 검사는 계속 실행하고 모션 실패는 `motionWarnings` 및 PARTIAL로 보존한다. 기존 컨트롤러의 두 차례 live-target retarget와 Windows WebKit의 프레임 지연이 관련되며, 마지막으로 보이는 프레임의 오차는 이 수치로 확정할 수 없다. 공통 모션을 바꾸거나 종료 시점을 억지로 snap하지 않았다. 초기 검사기의 서로 다른 프레임 비교도 수정하여 기존 native 검사와 같은 `cancel()` 직전 실제 bounds를 사용한다.

## 에셋·성능·보존

신규 음원 18개+CC0+manifest는 20개 파일, 784,953 bytes이며 두 launcher SVG까지 합계 786,523 bytes다. 이번 작업에서 삭제한 tracked 파일은 없다. 기존 앱 목록 7개와 스토어 링크·Contact/지원/정책·intro·배경·폰트 설정을 보존했다. 홈 최초 요청에서 신규 음원과 Drum/개별 게임 chunk 요청이 없음을 확인했다. Drum 최초 mount 시 첫 sample 9개를 받고 첫 명시 action 때 추가 9개를 준비한다.

빌드의 대표 raw chunk: shared audio 5,841 bytes, Drum JS 28,370/CSS 9,178, Mines JS 7,973/CSS 3,115, 2048 JS 6,933/CSS 3,477, Rhythm JS 16,632/CSS 4,784, GameWindow JS 1,311/CSS 2,190. 엔진·공통 dictionary 등 별도 chunk가 있으므로 이 숫자를 전체 전송량 합계로 해석하지 않는다. 기존 vinext middleware deprecation/route classification 안내는 빌드 실패가 아니다.

## 남은 확인과 상태

- 실제 macOS Safari/Chrome, iPhone/iPad/Android/태블릿/foldable의 touch·safe area·가상 키보드·회전·zoom·screen reader는 UNKNOWN이다. `WEBSITE_CROSS_PLATFORM_ADAPTIVE_PARTIAL`을 유지한다.
- Windows WebKit에는 AudioContext/OfflineAudioContext가 없으므로 Drum/Rhythm 오디오를 실행 검증할 수 없다. 해당 엔진 UI PASS를 Safari 오디오 PASS로 바꾸지 않는다.
- 물리 출력 지연, 실제 청음, 장시간 수동 연주·인간 난이도 평가와 원어민 문맥 검토는 남아 있다. 특히 최초 native AudioContext 생성의 cold 지연은 warm scheduling 값보다 크다.
- 운영 사이트는 이번 변경으로 갱신하지 않았다. 사용자 확인과 명시적 요청 전 push·배포하지 않는다. 현재 로컬 미리보기로 디자인·플레이를 검토할 수 있다.

## 실행·커밋 기록

`sol-high` 역할로 Drum과 세 게임의 복잡한 audio/input/timing 구현을 각각 한 번 위임했고 동일 게임 담당에게 모션 측정 진단을 후속 요청했다. `luna-high`는 5 locale 문구를 검토했다. 역할 설정은 GPT-6.2 Sol High / GPT-6.0 Luna High이며 실제 제공자 실행 식별자·관리자 모델/추론·Fast Mode는 확인 가능한 별도 세션 metadata가 없어 UNKNOWN이다. 설정을 변경하지 않았다.

Graft 도구의 이번 작업 추정 절감 합계는 1,232,386 tokens(관리자 420,159, Drum 407,612, Games 404,615)다. 제공자 청구량이나 실제 전체 세션 절감률이 아니다. 마지막 Graft 구조 freshness는 graph check OK(1,663 nodes, 3,849 edges)이며 비용을 발생시키는 deep build는 실행하지 않았다. RTK 1.3.0 한 status 명령은 25→12 tokens, 추정 13 절감이었다. 실제 비용·캐시/추론 토큰·사용 한도는 UNKNOWN이다.

로컬 커밋: `bc41a17`(Drum/audio/provenance), `b0f1078`(독립 games), `34c4c95`(Dock/창 통합), `23aaebf`(검사기), `98873ef`(Escape 포커스 방어), `9699ce6`(WebKit PARTIAL 진단 보존). 인수인계 문서까지 총 7개 로컬 커밋이며 최종 HEAD는 `git log 303d859..HEAD` 및 `git rev-parse HEAD`로 확인한다. 상태 문서 기록 이후의 최종 커밋 SHA를 문서 자체에 순환 삽입하지 않는다.
