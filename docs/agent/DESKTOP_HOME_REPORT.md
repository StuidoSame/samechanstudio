# Desktop home experience

2026-12-03 KST. 시작 HEAD `bfa10d0944c145b0f4f8574348604c357af52c2b`. 최종 상태 `WEBSITE_DESKTOP_HOME_PARTIAL`.

## 구현

| 항목 | 결과 |
| --- | --- |
| 시계 | 브라우저 로컬 시간대·24시간 HH:mm·현재 날짜/요일, 다음 분 경계에 갱신 |
| 달력 | 현재 연도/월·실제 일수·윤년·locale별 주 시작·오늘 날짜 강조 |
| 날짜 변경 | LA 시간대의 2028-02-29→03-01 자정과 시스템 시각 변경 후 복귀 이벤트 확인 |
| 중앙 브랜드 | 공식 원본에서 만든 720×687 WebP, Nunito700 SAME STUDIO와 기존 locale별 about.motto400 |
| OUR APPS | 추가하지 않음. 기존 Apps 창과 Dock 보존 |
| Light | 밝은 라벤더 그라데이션·아이보리/라벤더 SVG 웨이브·반투명 위젯 |
| Dark | 짙은 보라색 다층 웨이브·중앙의 은은한 빛·대비가 있는 위젯 |
| 배경/로고 움직임 | wave44초, logo6초·최대6px, transform 반복; 새 라이브러리 없음 |
| 인트로 통합 | 기존 인트로/이미지/타이핑/카메라 보존. intro marker 동안 홈 숨김, 이후 로고→문구→시계→달력 도착 |
| 계층 | 홈은 workspace z0, 기존 창은 그 위. Dock/메뉴·팝오버 유지, 배경은 pointer-events:none |
| 적응형 | desktop 왼쪽 위젯과 전체 workspace 중앙 브랜드; tablet 브랜드 위/위젯 옆; mobile 시계→브랜드→달력과 내부 스크롤; 짧은 가로 화면 세 열 |
| 설정 | 기존 5개 locale·4개 글씨 크기·light/dark/system, 열린 창과 Contact 초안 보존 |
| 접근성 | 날짜 time·달력 table/caption/요일 full label·aria-current=date·local 위젯 이름·키보드 스크롤·reduced motion |
| 성능 구조 | 분 타이머는 DesktopWidgets 안에 격리, calendar memo는 날짜/locale 변경 시 계산. 숨김 탭 타이머 중단·복귀 재동기화, 정리 시 타이머/리스너 해제 |
| 반복 모션 중단 | reduced motion, intro, 숨겨진 탭, single-window/최대화 창이 배경을 가린 상태 |
| 직접 경로 | /about /support /privacy /terms 공통 홈 뒤에 기존 창 표시, 인트로 재생 없음. HTML fallback 보존 |

고정 날짜·시간, 위치 권한, 외부 API/캘린더, 로그인, 앱 홍보 위젯, BGM을 추가하지 않았다. 로케일 ID와 지역별 Rounded 폰트·기존 스토어/정책/사업자 정보는 보존했다.

## 공식 로고·정리

원본 `assets/branding/same-studio-orbit-master.png`(1284×1225,912891 bytes)를 보존했다. 기존 sharp0.34.5로 width720,lossless WebP effort6을 적용해 `public/assets/branding/same-studio-orbit.webp`(720×687,168746 bytes)를 만들었다. SHA256 `9D382DDCF1FBC5851901B23EF9931635E055D1CA4C8E5B57A30765EB07F3376D`. 공식 로고의 형태·비율·색상을 재제작하지 않았으며 작은 파비콘을 확대하지 않는다.

이전 wallpaper 중복 선언은 `app/appearance.css`11줄과 `desktop.css`6줄, 총17줄 정리했다. 삭제 파일0개·삭제 에셋0 bytes, 의존성/lockfile 변경0개. 기존 인트로의 배경 에셋 참조와 폰트/라이선스는 보존한다.

## 검증 근거

| 검사 | 결과 |
| --- | --- |
| Git 시작 | clean main, fetch→pull --no-rebase --ff-only 완료, 시작 HEAD 동일 |
| Node/npm | Windows Node24.14.1/npm11.11.0 |
| TypeScript | 최종 PASS |
| 영향 ESLint/Node syntax | 오류0. 미리 최적화한 로컬 img에 next/no-img-element 경고1개 |
| Unit | 297/297 PASS. 날짜3·locale catalog2 포함. 최종 CJK 짧은 요일 보정 후 날짜3 재검증 PASS |
| 현지화 | 10/10·catalog audit PASS. luna-high가 신규 위젯 이름5locale 검토, JA/TW 자연스러운 문구 반영 |
| 폰트 | 기존 asset 검사5/5 PASS, 신규 폰트/외부 CSS 없음 |
| Production build | 최종 PASS. 기존 middleware deprecation·route classification 안내 유지 |
| Rendered HTML | 최종28/28 PASS |
| Edge home | 235/235 PASS,60 설정 조합 포함73 layout 표본,20 screenshots |
| WebKit home | 최종235/235 PASS,60 설정 조합 포함73 layout 표본,20 screenshots |
| 기존 언어/초안 회귀 | Edge114/114 PASS,위험 viewport7개 |
| 기존 창 모션 | Edge167/167 PASS,100 animations·12 viewport. 최종 compact 홈 CSS 보정 전 동일 Window Motion 코드 검사 |
| 정상 모션 영상 | intro 동안 홈 hidden,순차 도착4개,웨이브/로고 running,Mapary 열기·Genie 최소화·복원 PASS |
| 네트워크/런타임 | 성공한 홈/모션 검사에서 local HTTP 오류와 page error0 |
| macOS·실물 mobile/tablet | UNKNOWN. Windows의 엔진/viewport 검사를 실기기 PASS로 간주하지 않음 |

73 layout 표본은 desktop-dark1+5locale×4font×3theme60+대표 viewport12이다. viewport는 320×568,390×844,430×932,844×390,360×840,720×900,768×1024,1024×768,1280×600,1280×720,1920×1080,3440×1440. 1440×900 기본 화면도 별도 캡처했다. 모든 기본 desktop 영역이 겹치지 않고 전체 workspace에 중앙 정렬되는지 검사했다. 320×568 XL은 달력 전체를 위젯 scroller에서 키보드로 접근하며 Dock에 가리지 않는다. 실제 browser/OS zoom 대신 CSS viewport를 사용한 검사다.

시간 검사는 브라우저 timezone을 America/Los_Angeles로 지정한 테스트 context에서 Playwright clock으로 2028년 윤년·자정을 진행했다. 운영 코드는 현재 기기의 Date/Intl을 사용한다. visibilitychange/hidden 검사는 명시적으로 synthetic lifecycle이며 실제 OS의 탭 전환/절전/시간대 설정 변경까지 검증했다고 주장하지 않는다.

첫 WebKit 실행은 viewport 변경 직후 메뉴가 자동 닫히는 시점보다 검사가 먼저 진행해 타임아웃했다. 공통 isCompactDesktop의 실제 레이아웃 전환을 기다리도록 runner를 수정했다. 이후 fake clock의 큰 시각 변경 직후 React 화면 반영을 즉시 읽는 검사가 간헐적으로 실패해, 실제 이벤트 루프 재개와 날짜 갱신 대기를 추가했다. UI assertion을 제거하거나 제품 동작을 우회하지 않았다. 영상 첫 실행의 FFmpeg 경로와 이전 intro selector 오류는 기존 설치 경로/현행 marker로 수정했다.

## 실제 화면과 성능 관측

증거 루트는 ignored `outputs/desktop-home/`다. `before/`의 라이트·다크 화면과 `final-edge/`, `final-webkit/`의 desktop-light/dark, mobile-light/dark, tablet, multiple-windows,12viewport, compact-calendar-scrolled 이미지를 보존한다. 정상 속도 영상은 `normal-motion/page@df68679b6fd0178885014cf94e2c92cf.webm`, 도착 이벤트와 animation state는 같은 폴더 report.json. 기존 창 모션 영상과 JSON은 `motion-edge/`에 있다.

정상 영상의 도착 시작 시각은 로고7517.5ms,문구7612.7ms,시계7673.1ms,달력7764.8ms. 약247ms 간격 안에서 순차 도착을 시작하고 마지막430ms 애니메이션까지 추가 등장 구간은 약677ms다. 루트 진입부터의 전체 시간과 홈 등장 자체의 지연은 구분한다. 웨이브의44초 전체 반복을 영상으로 한 주기 검증하지 않았으며 CSS의0%/100%동일 transform과 실제 timeline 진행을 확인했다. 측정하지 않은60FPS나 GPU 비용 개선은 주장하지 않는다.

| Edge 첫 화면 관측 | 기존 | 신규 |
| --- | ---: | ---: |
| DOM 노드 | 557 | 663 |
| resource 요청 | 38 | 40 |
| encoded bytes | 4531427 | 4946159 |
| first-contentful-paint | 556ms | 592ms |
| CLS | 0 | 0 |
| 관측 long task | 51ms1개 | 63ms1개 |

동일1440×900·ko·새 context·reduced motion,초기 root 준비 시점의1회 로컬 관측값이다. 병렬 테스트·캐시/CPU/서버 상태를 통제하지 않았으므로 성능 개선율이나 확정적인 회귀 수치로 해석하지 않는다. 새 로고168746 bytes와 달력/시계·스타일·필요한 굵기의 로딩 비용이 추가된다. 최종 dist/client 전체 합953647800 bytes는 대형 공개 앱 이미지도 포함한 저장 용량이며 첫 접속 전송량과 다르다. 별도 매초 타이머·프레임별 React 상태·새 WebGL/영상 배경은 없다.

## 인수인계

미리보기 http://127.0.0.1:3002/ 는 최종 production build의 Vite/Cloudflare preview이며 사용자가 검토할 수 있도록 실행 상태로 유지한다. Push0건·배포0건·운영 samestudio.kr 신규 디자인 적용 확인 안 함. 실제 Mac Safari/Chrome·iPhone/iPad/Android·foldable·safe area·가상 키보드·OS zoom·screen reader와 사용자 디자인 승인이 남아 PARTIAL이다.

실제 위임 역할은 `sol-high`(구현·적응형·모션),`luna-high`(번역 검토)다. 역할의 고정 모델 설정은 GPT-6.2 Sol High/GPT-6 Luna High이며 관리자 세션의 실제 모델/추론·Fast Mode는 UNKNOWN,설정 변경 없음. 실제 비용·청구 토큰·캐시는 UNKNOWN이다. RTK1.3.0 실제 git status의25→12tokens/13절감은 해당1명령 범위다. Graft 관리자40076+구현408436=448512 tokens의 전체 파일 대비 도구 추정치이며 실제 청구 절감과 구분한다.

Graft 구조 재생성·freshness PASS(1421 nodes), semantic deep tier는 실행하지 않았다. 신규 로컬 커밋은 날짜 모델 `fb3efb2`,공식 웹 로고 `cba9332`,홈 통합 `b4bfdea`,이 보고서·상태 인수인계까지 총4개다. 기록 시점 HEAD `b4bfdeae5b9b9c3a702d28b1214264333942c2bb`,최종 HEAD는 `git rev-parse HEAD`로 확인한다.
