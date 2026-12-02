# 현재 디자인 기준선

새 디자인 제안이 아닌 2026-10-29 코드의 관찰 기록이다. 실제 원천은 `app/globals.css`와 각 컴포넌트다.

## 색상·테마

| 토큰 | Light | Dark |
| --- | --- | --- |
| `--theme-page` | `#f3eeff` | `#191522` |
| `--theme-text` / `--ink` | `#241442` | `#f1ebff` |
| `--theme-accent` / `--purple` | `#7045df` | `#b99cff` |
| `--active-accent` | `#ff5559` | `#ff7d89` |
| `--theme-page-flow` | `#f2ebff` | `#211b31` |

`globals.css:16-109`에 surface, border, shadow, star, glow, overlay, device-frame/input/disabled 토큰이 있다. 기본 CSS는 light지만 RootLayout 초기화는 저장값이 없으면 dark를 선택한다. 앱별 accent/RGB는 `app/lib/apps.ts`에서 가져온다. 별·성좌·궤도·성운·보라색 발광과 반투명 glass가 우주 테마를 이룬다.

## 글꼴·크기·간격

`TYPOGRAPHY_SYSTEM = ROUNDED`. 공통 라틴 문자와 숫자는 Nunito, 한국어는 NanumSquareRound, 일본어는 Zen Maru Gothic, 간체는 Resource Han Rounded CN, 번체는 Chiron GoRound TC를 사용한다. 본문은 400, 제목과 강조는 700이다. 자체 호스팅 WOFF2의 선언과 locale 스택은 `app/typography/`에 있다. 글자 크기 설정은 small / medium / large / extra-large 네 단계이며 브라우저 확대와 별개로 동작한다. [글꼴 출처와 관리](FONT_SOURCES.md).

간격·radius·shadow 전체를 관리하는 독립 token 객체는 없다. 전역 CSS의 각 section 규칙과 clamp/viewport 계산이 기준이다. 고정 헤더 높이 token은 기본 84px, 767px 이하 분기에서 104px다 (`:20`, `:3098`). 임의의 새 spacing 체계를 기존 규칙 위에 덧씌우지 않는다.

## 레이아웃·컴포넌트

현재 루트의 가상 데스크톱 홈(2026-12-03)은 `DesktopExperience`에 통합된 `DesktopHome`·`DesktopWallpaper`가 담당한다. 왼쪽 시계/현재 월 달력, 전체 작업 영역 중앙의 공식 브랜드, 라이트·다크 SVG 웨이브를 제공한다. 작은 화면은 시계→브랜드→달력 및 안전한 내부 스크롤을 사용하며 기존 메뉴/Dock/Window Manager는 유지한다. 날짜는 사용자 기기의 로컬 Date/Intl이며 새 프레임 타이머나 외부 API를 추가하지 않는다. [현재 구현·검증](DESKTOP_HOME_REPORT.md). 아래 HomeExperience 설명은 기존 구성의 관찰 기록이다.

메인은 전체 높이 앱 hero → ABOUT → DEVICES의 Phone/Pad/Watch → CONTACT → Footer 흐름이다. 카드 궤도와 3D depth는 DOM transform과 HomeExperience 수치 계산을 사용한다. JellyCanvas만 별도 WebGL shader다. 이미지 중심 카드는 앱별 accent, 선택 상태와 플랫폼 표시를 가진다. `VIEW DETAIL`은 pill 형태로 상세 overlay를 연다.

Header의 LANG, Aa, theme/audio utility와 hamburger, section navigation, Footer는 여러 화면에서 공유된다. 법적·지원 화면은 `PolicyPageLayout`, archive card/목차·장식과 `app/policy-pages.css`를 사용하며 계정 삭제 화면은 전용 CSS도 사용한다.

반응형은 하나의 breakpoint 집합이 아니다. 주요 구간은 767px 이하, 768–1023px, 1024px 이상이며 359/400/420/600/680/700/900/1100/1280px 및 낮은 높이 보정도 있다. CSS 조건과 JS `getCarouselPositionAnchors` 계산을 함께 확인한다. narrow desktop browser에서 보이는 화면만으로 실제 iOS/Android 검증을 주장하지 않는다.

## Drum · Game (2026-12-03)

Dock은 Mapary → PULTO → ZESTOC → Drum → Game → Apps → About → Contact의 8개다. 439px 이하에서는 4×2로 전환하며 실제 Dock 높이를 작업 영역에 반영한다. 기존 9개 창에 Drum·Minesweeper·2048·Rhythm의 독립 창 4개를 추가했다. Game은 창이 아니라 아이콘 위의 3개 선택 메뉴다. 세 게임의 Genie 목적지는 모두 Game의 실제 아이콘이며 기존 공통 모션 컨트롤러를 사용한다.

Drum은 코랄/크림의 독립 SVG 드럼 세트, 지뢰찾기는 실버/건메탈, 2048은 크림/피치/캐러멜과 따뜻한 브라운, Rhythm은 라벤더를 사용한다. 새 창은 기존 Rounded font·5개 locale·4개 글씨 크기·Light/Dark/System을 상속한다. 지뢰찾기는 고정 조작/상태 영역과 fit·zoom·pan 보드 viewport를 분리한다. 큰 보드의 칸 수는 유지하며 모바일 모드·pinch·hold를 제공하고, 기록/도움말은 별도 dialog로 연다. 일반 화면의 outer scroll은 제거하되 극단적인 글씨/높이에서 최소 접근성 scroll을 허용한다. [Classic Silver 검증](MINESWEEPER_CLASSIC_SILVER_REPORT.md). 새 게임 코드와 드럼 음원은 창을 열 때 지연 로드하며, 소리는 명시적 연주·메트로놈·재생 또는 Rhythm 시작 이후에만 생성한다. [최초 구현](DRUM_ARCADE_REPORT.md), [음원 출처](DRUM_AUDIO.md).

## 모션·터치·접근성

2048(2026-12-03)은 cream/peach/caramel과 따뜻한 brown을 사용한다. 기본 화면은 compact 제목·score/best·square board·기록/도움말이며, 낮고 넓으면 좌우 배치로 바뀐다. 실제 논리 상태와 시각적 이동을 분리해 안정적인 ID가 목적지에 도착한 뒤 전체 tile face의 merge/spawn을 실행한다. 대기열은 active1+pending2이며 자연 입력과 포화 제한을 구분한다. [2048 구현·측정](2048_FLUID_PUZZLE_REPORT.md).

캐러셀에는 관성·자동 재생·타이핑·이름 강조·플랫폼/상세 노출 순서가 있다. `appCarouselTiming.ts`와 `typeRevealTiming.ts`를 타이밍 기준으로 사용한다. 페이지·archive 전환은 `navigation/` 및 `ArchivePortalTransition`이 맡는다. 시야 밖·탭 비활성·blur에서 정지하는 정책과 cleanup을 유지한다.

hover/fine pointer와 coarse/touch를 분리하고 pan-y, pinch-zoom, manipulation 등 기존 touch-action을 보존한다. 메뉴·overlay가 열린 동안의 pointer/autoplay 정책도 확인한다. ARIA·focus·Escape/방향키·reduced motion이 구현되어 있지만 정식 접근성 인증은 없다. 큰 글자, 5개 로케일, 두 테마, 키보드와 reduced motion에서 변경 부분을 검증한다.
