# 2048 — Soft & Cozy · Fluid Tiles

2026-12-03 KST · `WEBSITE_2048_FLUID_PUZZLE_PARTIAL`

로컬 미리보기: http://127.0.0.1:3002/ → Game → 2048. 시작 HEAD `197277d08d6b22044df1f8c99fe073293ef3372a`, clean main의 기존 로컬 5개 커밋을 보존한 채 fetch·ff-only pull을 확인했다. 이번 변경도 push·원격 브랜치 생성·운영 배포를 하지 않았다.

## 원인과 새 시각적 구조

기존 엔진은 이미 안정적인 tile ID와 병합 목적지를 제공했다. 문제는 `TileGame.commit()`이 새 논리 보드·최종 숫자·신규 tile을 한 번에 그리면서, 텍스트의 merge/spawn 효과도 즉시 시작한 데 있었다. 다음 입력은 단일 retired/merged/spawned 표시를 덮어쓰고 230ms 정리 타이머를 다시 시작했다. CSS duration만의 문제가 아니며 key를 새로 만드는 방식으로 해결하지 않았다.

기존 production의 정상 모션 표본에서 입력 약 9.3ms 뒤 결과4가 이미 x589.7에 표시됐고, 합쳐질 원본2는 x854.4에 남아 있었다. 신규2와 점수 효과도 그때 이미 시작됐다. 원본 evidence는 `outputs/2048-cozy/before/report.json`, screenshots와 정상 속도 video에 있다.

새 `tileMotion.ts`는 변경하지 않은 `tileEngine.ts`의 결과와 이전 상태로 이동 경로·병합·생성을 계획한다. `useTileMotion.ts`가 시각적 scene을 관리하고, `TileGame.tsx`의 실제 상태는 입력 수락 시 즉시 기존 v1 형식으로 저장한다. Animation.finished나 시각적 취소는 논리 점수·spawn·저장을 수정하지 않는다.

| 항목 | 실제 구현 |
| --- | --- |
| ID·DOM | 각 tile의 기존 ID를 key로 유지한다. 이동 중 이전 값/ID/노드가 유지되고 실제 transform으로 목적지까지 이동한다. 고정16칸과 이동 layer는 분리되어 있다. |
| 병합 | 실제 slide Animation.finished 후 결과 값과 위치를 commit하고 소모된 두 번째 tile을 제거한다. 전체 face에 scale1→1.12→1 효과를 적용한다. 텍스트만 커지는 방식이 아니다. |
| 생성 | 접촉 단계에서 신규 tile의 전체 face가 opacity0/scale.55→1.05→1로 나타난다. 입력 직후 기존 tile처럼 다른 위치에서 날아오지 않는다. |
| 겹치는 효과 | slide160ms, 밀린 slide112ms, merge142ms, spawn150ms, score146ms 설정. easing은 cubic-bezier(.22,1,.36,1). 병합·생성·다음 slide는 필요한 만큼 겹친다. 주요 단독 이동의 설정상 slide+spawn은310ms이며 실제 종료 신호 시간은 따로 계측한다. |
| 추가 대기 제거 | 접촉 후 다음 대기 입력을 넘길 때 추가 rAF를 기다리던 첫 후보를 microtask로 바꿨다. 이미 목적지와 값이 commit되고 face 효과가 시작된 뒤에만 넘기며, 폐기된 queue entry의 작업은 무시한다. |
| 입력 한도 | active1+pending2의 FIFO다. 꽉 찬 뒤의 입력은 엔진/RNG를 호출하지 않고 제한한다. 무제한 대기를 만들지 않는다. 포화 입력과 자연스러운 간격의 입력 결과를 아래에서 구분한다. |
| 점수 | 실제 점수/저장은 즉시 갱신하고 표시 숫자는 단조 증가한다. 실제 병합 값의 +gain, best 갱신 별을 작게 표시한다. 기록에는 항상 실제 데이터를 사용한다. |
| 중단 | blur/숨김/비활성/board resize/reduced-motion 변경에 마지막 수락 상태로 정리한다. reset/close/복원 후 예전 callback이 새 보드를 덮어쓰지 않는다. pointer capture는 modal·비활성·resize·VisualViewport·회전·두 번째 contact에서 정리한다. |

## UI·규칙·저장

크림·피치·캐러멜 Light와 따뜻한 브라운 Dark를 전용 CSS로 적용했다. 2→2048 및 이후 값은 서로 구분되는 배경/글자색을 사용하며 전체 색상 반전이나 새 font를 추가하지 않았다. 기존 제안색 중 가독성이 부족한 흰 글자는 어두운 잉크로 조정했다.

- compact 2048/슬로건·새 게임, 실제 점수/best 두 counter, 남은 공간의 square board, 기록/도움말 footer만 기본 화면에 남겼다. moves/biggest는 records dialog로 옮기고 상시 details와 네 큰 카드는 제거했다.
- 낮고 넓은 창은 controls 왼쪽·board 오른쪽으로 전환한다. container 실제 너비·높이의 작은 쪽으로 보드를 계산하고 padding/gap/font를 비례 조정한다. 보통 사용의 outer scroll을 제거하되 극단적인 글씨에서는 최소 접근성 reflow를 허용한다.
- 새 게임 확인, 실제2048 승리·계속 플레이, 실제 no-move 종료·retry/best 보존을 제공한다. dialog는 Escape·focus 반환·Tab 순환·배경 inert를 사용한다.
- arrows/WASD와 pointer swipe를 사용한다. 짧은 touch·대각선·취소·두 번째 contact·회전으로 이동이 중복되지 않도록 한다. 기본 가상 방향키·BGM·효과음·API·새 의존성을 추가하지 않았다.
- `same-studio-2048-v1`, 4×4·한 번만 병합·유효 이동 후 spawn·90/10 확률·score·win/continue/loss 판정은 기존 엔진 그대로다. source schema·사용자 기록 삭제/마이그레이션은 없다. 시각적 queue는 저장하지 않으며 새로 열면 마지막 논리 보드를 그린다.
- 다섯 locale·Rounded fonts·네 글씨 크기·Light/Dark/System을 유지하고 2048 전용9개 문구를 추가했다. 다른 게임의 UI·엔진·Dock·Window Motion·Genie·홈·인트로·정책/BGM 코드는 변경하지 않았다.

## 검증과 측정

Windows NT 10.0.26300·Node24.14.1/npm11.11.0, 설치 Edge158.0.4370.45·Firefox161.0, Windows Playwright WebKit27.2. 자동화는 격리된 로컬 컨텍스트만 사용했다. 기존 사용자 프로필과 실제 저장소는 건드리지 않았다. UI fixture는 기존 validator를 통과하는 v1 자료이며, 점수와 확률 검사는 실제 엔진·실제 입력 결과와 비교했다.

| 검사 | 근거 |
| --- | --- |
| 기존 엔진·새 motion unit | 전체322 PASS. tile motion5+기존 games9=14 PASS. 네 요구 row pattern, 병합 ID/목적지, 제한 FIFO, swipe threshold를 검증했다. |
| i18n·타입·lint·SSR·build | i18n10/raw0, typecheck·영향 lint·HTML28·production build PASS. 기존 vinext deprecation/route classification 안내는 별도이며 실패가 아니다. |
| 최종 Edge | 258/258·73 layout·23 screenshots PASS·page/HTTP 오류0 (`edge-final/report.json`). |
| 최종 WebKit | 252/252·73 layout·23 screenshots PASS·page/HTTP 오류0 (`webkit-final/report.json`). 영상 기록을 켠 정상 모션 실행이다. |
| 실제 브라우저 pointer 경로 | Edge CDP 네 방향 touch가 한 번씩 정확한 엔진 결과를 만들고, short/diagonal/cancel/resize touch는 이동하지 않았다. 상호작용을 단순 함수 호출로 대신하지 않았다. |
| 자연스러운 연속 입력 | 190ms 대기를 둔8회는 Edge/WebKit 모두8 수락/0 제한. 최종 실제 keydown 간격은 Edge193.5–205.4ms, WebKit193–219ms였다. 입력마다 실제 RNG draw로 엔진을 재생해 순서·점수·ID·spawn을 비교했다. |
| 포화 입력 | 반복 방향을 포함한 최종12회 burst는 두 엔진 모두3 수락/8 유효 입력 제한/1 no-op이었다. 각 시도와 RNG·before/after는 runner의 rapid ledger에 보존한다. 제한을 전부 수락한 것으로 보고하지 않는다. |
| Edge frame 표본 | 최종 실제 rAF 간격67개: 중앙8.3ms, p95 8.6ms, 최대9.7ms. isolated slide/merge/spawn의 WAAPI 종료 신호·중간 위치·원본 값·노드 ID를 기록했다. 이 수치를 전체 기기의 FPS 보장이나 보편적인 개선율로 해석하지 않는다. |
| 설치 Firefox | BiDi 격리 프로필의 정상 모션10 PASS. rAF 표본25개는 중앙24ms/p95 59ms/최대70ms였으며, trusted keyboard·물리 중간 위치·slide/merge/spawn·score/DOM·Escape·portrait/landscape square/no-scroll·runtime0을 확인했다. |
| 최종 중단/입력 | Edge/WebKit 각29/29 PASS: maximize·theme·locale·font·rotation·reset·close·Contact 입력 격리·물리 WASD·modifier 보호. IME composing 방어는 명시적으로 synthetic event로 검사했다. |
| 기존 게임 회귀 | 지뢰찾기4난이도·v1 저장 복원·실제 Rhythm AudioContext/countdown/pause/resume·기록 포함21/21 PASS (`games-regression/report.json`). 기존 runner는 CSS transition뿐 아니라 새 WAAPI tile-slide도 인식한다. |

프레임 evidence는 이동 전/중간/접촉/merge/spawn/정착의 위치·값·ID·opacity와 WAAPI duration/finished 시점을 포함한다. 5 locale×4 font×3 theme=60 설정과10개 viewport, 큰 글씨3개를 합쳐73 layout을 검사한다. 표본은320×568·390×844·430×932·844×390·720×900·768×1024·1024×768·1280×720·1920×1080·3440×1440이다. 65536 같은 큰 값은 실제 glyph 범위와 tile bounds를 비교하고, Light/Dark 전체 tile palette의4.5:1 대비를 확인한다.

Windows WebKit의 rAF가 영상 유무 모두 약85–95ms였고, 첫 handoff 구현의 영상 기록 실행에서는 자연 입력8개 중1개가 제한됐다. 이 실패는 `outputs/2048-cozy/webkit-before-handoff/report.json`에 보존했다. 불필요한 추가 프레임 대기를 제거한 최종 실행은 같은 자연 입력8/8을 수락했다. 최종 WebKit의 스타일/geometry 프레임 표본6개는 중앙89ms/p95 93ms였고, 영상·geometry 수집 없이 timestamp만 수집한 별도 실행8개도 중앙84ms/p95 94ms였다(`webkit-plain-raf.json`). 따라서 느린 표본을 영상 기록만의 탓으로 확정하지 않으며 제품 전체 또는 macOS의 프레임 성능을 인증하지 않는다. Windows WebKit의 느린 프레임 표본을 숨기거나 실제 macOS Safari 성능으로 대체하지 않는다.

WebKit은 viewport 변경 시 container 크기·glyph 재계산을 두 차례 반영했다. 별도100ms 간격16개 표본에서 board387→198px로 약200ms 내 안정되고 이후15개는 stage198px와 일치했다(`webkit-size-probe.json`). 검사기는 선언된 stage/board/glyph와 outer scroll을 같은 안정 프레임에서 비교한다. 일시적 resize 표본과 지속적인 clipping을 구분한다.

## 재사용·정리·한계

`TileGame.tsx`, `tile-game.css`, `tileMotion.ts`, `useTileMotion.ts`가 전용 변경이다. 이전 retired DOM 합치기·230ms 정리 타이머·텍스트만의 CSS 애니메이션·네 metrics/상시 details를 제거했다. tracked 파일 삭제는 없고 새 이미지·음원·font·외부 애니메이션 라이브러리는 없다. 최종 lazy TileGame raw JS16,486 bytes/CSS10,207 bytes다. gzip 전송량·기기 전체 CPU/GPU·물리 지연은 측정하지 않았다.

가장 큰 글씨에서는 320×568에서 client278→scroll314px의36px 접근성 scroll을 허용한다. 390×844 XL은554→554, 844×390 XL은196→196으로 유지됐다. 일반 화면은 선택한 표본 모두 outer scroll이 없었다.

실제 macOS Safari/Chrome·iPhone/iPad/Android/태블릿/foldable·safe area·주소창/가상 키보드·실제 browser zoom·screen reader·장시간 수동 플레이는 UNKNOWN이다. Chrome은 표준/사용자 설치 경로에서 실행 파일을 확인하지 못해 이번에 실행하지 않았다. Firefox/Edge는 실제 설치 바이너리의 headless automation이며 물리 화면에서 사람이 느끼는 전 환경 품질 인증이 아니다. 전체 상태는 `PARTIAL`을 유지한다.

원본 JSON·screenshots·정상 속도 영상은 ignored `outputs/2048-cozy/`에 있다. 대표 Light는 `edge-final/cozy-initial.png`, Dark는 `edge-final/warm-dark-en.png`, 가로 화면은 `edge-final/cozy-844x390.png`다. Edge 정상 속도 영상: `outputs/2048-cozy/edge-final/video/page@61c30fe80c322bef64523f5dce0ef034.webm`. WebKit 영상: `outputs/2048-cozy/webkit-final/video/page@ea4e7f7b599a67718b463057356b99f8.webm`. 사용자 디자인 검토와 명시적 요청 전 push·운영 배포하지 않는다.

## 모델·도구·커밋 기록

실질 motion/input 구현은 `sol-high`, 번역은 `luna-high` 역할에 위임했다. 설정 조합은 GPT-6.2 Sol High/GPT-6.0 Luna High이며 실제 provider session ID·관리자 model/reasoning·Fast Mode 상태는 UNKNOWN이다. 사용자 Fast Mode 설정은 변경하지 않았다.

Graft 추정 절감 합계476,935 tokens(관리자474,370+위임 보고2,565), RTK1.3.0 status1회39→15 tokens로 추정24 절감이다. 실제 청구/cache/reasoning tokens·전체 절감률·자동 hook 적용은 UNKNOWN이다. 마지막 구조 freshness는 graph check OK(1,786 nodes·4,183 edges)이며 deep build는 실행하지 않았다.

로컬 커밋 시작: `0f23873`(다섯 언어), `5598306`(시각 계획/FIFO·단위 검사), `aa84eec`(Cozy UI·접촉 기반 모션), `c9b74cf`(브라우저 QA/명령). 인수인계까지 총5개 로컬 커밋이며 최종 HEAD는 `git log 197277d..HEAD`, `git rev-parse HEAD`로 확인한다. 문서 자체에 후속 커밋 SHA를 순환 삽입하지 않는다.
