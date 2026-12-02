# Minesweeper — Classic Silver

2026-12-03 KST · `WEBSITE_MINESWEEPER_CLASSIC_SILVER_PARTIAL`

로컬 미리보기: http://127.0.0.1:3002/ . Game → Minesweeper에서 실행한다. 시작 HEAD `04146b6c8a5e51756bb9138091cfef47397ab0c8`, clean main에서 fetch·ff-only pull을 완료했다. 기존 로컬 이력과 저장 데이터는 보존했으며 push·원격 브랜치 생성·운영 배포는 하지 않았다.

## 화면과 조작

| 항목 | 구현·검증 범위 |
| --- | --- |
| Classic Silver | 민트 배경·버튼·보드 CSS를 제거하고 회백색/실버, Dark 차콜/건메탈로 교체했다. 숫자 2의 규칙상 초록색은 유지한다. 창 제목만 남기고 중복 내부 제목·설명·큰 정보/통계 카드·상시 도움말을 제거했다. |
| 타일 | 닫힌 타일은 얕은 밝은 면/그림자, 열린 타일은 평평한 표면·구분선. 숫자 1–8 색상, 빨간 SVG 깃발, 진회색 SVG 지뢰·오류 깃발 X·직접 밟은 지뢰 배경을 제공한다. 작은 숫자의 대비를 위해 초기 제안색 일부를 어둡게 조정했다. 확대 후 테두리 두께를 화면 픽셀 기준으로 보정한다. |
| 상태바 | 실제 남은 지뢰·경과 시간·노란 SVG smiley. 숫자는 Nunito Bold/tabular 숫자, 3자리 지뢰 수와 시간. 준비/진행 미소·누르는 동안 놀람·승리 선글라스·패배 X눈이 실제 상태를 따른다. |
| 새 게임 | 상단 버튼과 smiley가 동일한 reset 함수를 호출한다. 진행/깃발이 있는 보드는 확인 후 초기화하며 취소 시 상태를 보존한다. |
| 기록 | 현재 난이도·best·플레이 수·승/패·승률을 dialog 안에서 네 난이도별로 조회한다. 기존 v1 기록을 읽으며 새 가짜 통계를 만들지 않는다. |
| 도움말 | 키보드·좌/우클릭·chord·touch·hold·pinch·pan 안내를 dialog로 이동했다. Escape·닫기·바깥 클릭·focus 복원·Tab 순환과 배경 inert를 사용한다. |
| 기본 구조 | 고정 toolbar → 상태바 → 남은 공간의 보드 viewport → 작은 footer controls. 지뢰찾기 content에만 padding 제거를 적용했다. 기존 Window Manager의 scroll을 전역으로 숨기지 않는다. |
| 보드 크기 | 실제 content/toolbar/status/footer 이후 viewport를 ResizeObserver로 측정해 셀·간격·frame을 계산한다. 셀은 정사각형이며 쉬움은 최대 44px, 나머지는 최대 38px의 fit 기준을 사용한다. |
| 확대·이동 | fit·확대·축소·현재 배율, mouse drag·두 손가락 pinch·확대 보드 pan. 작은 fit 셀은 전체 보기이며 정확한 입력을 위해 확대 안내를 제공하고 작은 touch 입력은 막는다. 확대 버튼 첫 입력은 약 28px 셀 크기를 목표로 한다. |
| 입력 안전 | 짧은 tap·430ms hold·5px mouse/8px touch drag·복수 contact를 구분한다. drag/pinch/hold 이후 호환 click으로 공개하지 않는다. pointercancel·캡처 해제·blur·숨김·resize에서 gesture를 정리한다. board 밖 브라우저 확대를 차단하지 않는다. |
| 모바일 모드 | 칸 열기/깃발의 명시적 두 버튼, 선택 배경·아이콘·텍스트. 일반 tap으로 깃발만 처리하는 모드를 제공하며 hold·desktop 우클릭도 유지한다. 조작 버튼/선택 영역은 모바일·coarse·낮은 높이에서 최소 44×44px다. |
| 키보드 | arrows·Enter/Space·F 유지. roving focus와 확대된 화면 밖 셀의 자동 표시. modifier/IME/repeat·비활성 입력을 방어한다. |
| 창 | 새 기본 크기만 500×570으로 줄였다. 수동 resize·최대화/기존 크기 복원·최소화·Game 아이콘 Genie를 기존 시스템으로 처리한다. 난이도 변경 때 사용자가 조정한 창을 강제로 다시 배치하지 않으며 큰 보드는 fit/zoom/maximize로 다룬다. |
| 상태 보존 | 기존 `same-studio-minesweeper-v1` schema·엔진은 변경하지 않았다. `same-studio-minesweeper-view-v1`에 난이도별 정규화된 중심 좌표와 배율만 별도 저장한다. resize/회전/locale/theme/font·최소화/복원 시 게임 상태를 재생성하지 않는다. |
| 다른 게임/사이트 | Drum·2048·Rhythm 엔진/UI·Dock 8개·아이콘·확대·Window Motion·인트로·홈·지원/정책·BGM 정책을 수정하지 않았다. 공통 state 파일 변경은 지뢰찾기 초기 크기 한 항목뿐이다. |

난이도는 쉬움 9×9/81칸/10지뢰, 중간 16×16/256/40, 어려움 30×16/480/99, 매우 어려움 36×24/864/180을 그대로 유지한다. 첫 클릭 3×3 안전·배치·수치·flood·flag·chord·승패·timer·기록 규칙은 기존 `minesEngine.ts`를 사용한다.

## 실제 가용 공간과 작은 화면

변경 전 content의 client→scroll 높이는 desktop 579→773px, 390×844에서 590→877px, 320×568에서 314→952px였다. 새 일반 화면은 선택한 표본의 client와 scroll 높이가 일치한다. 390×844에서는 fit 쉬움 셀 약 36px로 전체 보드를 사용한다.

기존 두 줄 Dock을 유지한 320×568은 게임 content 높이가 314px뿐이다. 필수 44px 조작을 보존하면 보드 viewport가 작아져 쉬움도 fit 셀이 약 7px, Expert는 약 3px의 전체 보기 수준이다. 이때 확대·pan으로 플레이하며, 전체 보드를 줄이거나 touch target을 몰래 작게 만들지 않는다. 844×390 같은 낮은 가로 화면도 전체 보기와 확대 탐색을 구분한다. 실제 기기에서 이 제한의 사용성을 추가 검토해야 한다.

가장 큰 글씨에서는 최소 보드 높이와 조작 크기를 유지하기 위해 필요한 내부 접근성 scroll을 허용한다. 최종 WebKit에서 320×568 XL의 중간/어려움/매우 어려움은 client278→scroll328px(50px), 844×390 XL은196→208px(12px), 390×844 XL은554→554px였다. 이를 일반 화면의 스크롤 제거 PASS와 구분한다. 도움말/기록 dialog 자체는 작은 창에서 자체 scroll을 가질 수 있다.

## 검증 증거

Windows NT 10.0.26300·Node 24.14.1/npm 11.11.0, Edge 158.0.4370.45 및 Windows Playwright WebKit 27.2. viewport·CDP touch는 에뮬레이션이며 물리 휴대폰 검증이 아니다. 원본 증거는 ignored `outputs/minesweeper-silver/`에 보존한다.

| 검사 | 결과·증거 |
| --- | --- |
| 엔진·geometry | 기존 게임9+신규 geometry4 = 13 PASS. 전체 unit317 PASS (`unit-first.log`). |
| 현지화 | 5 locale·11 catalogs, 테스트10 PASS·raw issues0 (`i18n-final.log`). 새 11개 키를 번역하고 이전 guidance는 새 도움말에 chord 안내를 합친 뒤 제거했다. |
| 타입·린트·HTML·build | typecheck·영향 lint·SSR HTML28·production build PASS (`*-final.log`). 기존 vinext deprecation/route classification 안내는 빌드 실패가 아니다. |
| Edge 최종 | 502/502·113 layout·37 screenshots PASS·page/HTTP 오류0 (`edge-final/report.json`). |
| 키보드 추가 확인 | Edge/WebKit 각 arrows·F toggle·Enter·Space·단일 roving tab stop PASS (`keyboard-probe.json`, 실제 키 입력). |
| 브라우저 실제 pointer 경로 | Edge CDP 두 contact pinch, hold 1회 flag/no reveal, 깃발 모드 해제 tap, 확대된 좌표의 첫 공개→180지뢰, drag pan/no action, touchCancel PASS. synthetic 함수 호출만으로 touch PASS를 만들지 않았다. |
| WebKit 최종 | 496/496·113 layout·37 screenshots PASS·page/HTTP 오류0 (`webkit-final/report.json`). 정상 Genie19 keyframes·실제 Game bounds 차이0.856px. CDP touch는 Edge 전용이며 WebKit은 mouse/keyboard·geometry·save 경로를 검사했다. |
| 숫자 색 대비 | 브라우저 computed palette의 8개 숫자 대비: Light 최소5.196:1·Dark 최소7.207:1, 모든 숫자4.5:1 이상. 정식 접근성 인증이나 실제 screen reader 검증은 아니다. 별도 초기 Dark WebKit snapshot의 game 배경은 rgb(32,35,41), 버튼 글자는 rgb(242,244,247)로 확인했다(`gunmetal-stable.png`, `gunmetal-colors.json`). |
| 기존 게임 회귀 | 2048 이동 애니메이션·키보드·minimize/restore·reload, Rhythm 실제 AudioContext·pause/resume·결과/기록, 지뢰 v1 저장 복원 포함21/21 PASS (`games-regression/report.json`). |
| 저장·승패 | 격리된 QA 컨텍스트에 실제 엔진이 만든 유효한 기존 v1 저장 fixture를 넣고 마지막 safe/mine 타일을 실제로 눌러 승/패·smiley·기록 단일 증가·오류 깃발을 확인했다. 기존 사용자 브라우저 저장소에는 접근하지 않았다. |
| Genie | Edge 정상 속도19 keyframes·실제 Game 목적지 최대 bounds 차이1.083px PASS. 동작 감소는 별도 경로로 확인한다. 기존 Window Motion controller를 바꾸지 않았다. |

레이아웃 표본은 5 locale×4 font×3 theme=60개 설정, 10 viewport×4 난이도=40개, 기본 desktop 1개를 포함한다. 추가 큰 글씨 모바일 3×4=12개도 검사한다. 대표 viewport는 320×568·390×844·430×932·844×390·720×900·768×1024·1024×768·1280×720·1920×1080·3440×1440이다. 정사각형·전체 fit·가로 overflow·실제 control bounds·outer scroll을 기록한다.

WebKit의 viewport 변경은 측정 probe에서 약 100–200ms 동안 두 차례 resize 반영을 거쳤고 이후 10개 연속 표본에서 정사각형으로 안정됐다 (`shape-probe.json`). 검사기는 선언·grid·셀을 같은 프레임에 측정하고 실제 크기가 일치하는 snapshot을 사용한다. 즉시 서로 다른 프레임을 읽었던 최초 실패를 제품의 지속적인 직사각형 셀로 잘못 보고하지 않는다. 초기 발견한 footer 전역 CSS 유입과 모바일 버튼 specificity 문제는 제품 코드에서 수정했다.

## 파일·정리·운영 경계

`Minesweeper.tsx`는 compact shell과 panel, `MineGrid.tsx`는 pointer/keyboard arbitration·memoized cell, `MineSymbols.tsx`는 일관된 SVG, `mineViewport.ts`는 pure fit/pan/zoom, `useMineBoardView.ts`는 측정·paint·별도 저장을 담당한다. 기존 녹색 stylesheet와 이전 inline grid를 교체했다. 더 이상 참조되지 않는 `mines.guidance` key를 제거했으며 tracked 파일 삭제는 없다. 새 이미지·음원·외부 라이브러리·API·저장 마이그레이션을 추가하지 않았다. 최종 lazy Minesweeper raw JS22,366 bytes·CSS11,455 bytes, 기존 minesEngine chunk3,702 bytes/hash는 동일하다. gzip 전송량·FPS·물리 입력 지연은 측정하지 않았다.

실제 macOS Safari/Chrome·iPhone/iPad·Android/태블릿/foldable·safe area·가상 키보드·실제 browser zoom·screen reader는 UNKNOWN이다. WebKit 엔진을 실제 Safari 검증으로 대체하지 않는다. 실제 기기의 좁은/낮은 높이에서 확대 탐색 사용성과 원어민 문맥 검토가 남아 `PARTIAL`을 유지한다. Push·배포는 0건이다.

## 실행 기록

복잡한 board/input 구현은 `sol-high`, 번역은 `luna-high` 역할에 위임했다. 설정 조합은 GPT-6.2 Sol High / GPT-6.0 Luna High이며 실제 제공자 세션 model ID·관리자 model/reasoning·Fast Mode 상태는 UNKNOWN이다. Fast Mode·프로젝트 사용자 설정을 변경하지 않았다.

Graft 추정 절감 합계 941,321 tokens(관리자468,865+구현472,456). 실제 제공자 청구·전체 세션 절감률이 아니다. 마지막 Graft 구조 freshness는 graph check OK(1,724 nodes·4,014 edges)이며 deep build는 실행하지 않았다. RTK 1.3.0의 수동 status 1회는 도구 기준83→12 tokens, 추정71 절감. 실제 비용·cache/reasoning tokens·자동 hook 적용은 UNKNOWN이다.

로컬 커밋 시작: `2d9047b`(현지화), `8a760dc`(독립 camera geometry/테스트), `bc0b455`(실버 UI·안전한 조작), `2e138a7`(재실행 QA). 인수인계 문서까지 총5개 로컬 커밋이며 최종 HEAD는 `git log 04146b6..HEAD`, `git rev-parse HEAD`로 확인한다. 상태 문서 작성 시점 이후의 SHA는 문서 자체에 순환 삽입하지 않는다.
