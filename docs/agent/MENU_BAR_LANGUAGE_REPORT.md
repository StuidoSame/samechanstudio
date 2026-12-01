# Menu Bar & Language UI

2026-12-02 KST · `WEBSITE_MENU_BAR_LANGUAGE_PARTIAL`. 로컬 구현·검증은 PASS이며 실기기 Adaptive 검증은 남아 있다. 상단 브랜드·언어 메뉴만 변경했고 운영 Push·배포는 하지 않았다.

## 구현

- 기존 `public/assets/favicon/orbit-v1/favicon-512x512.png`를 24 CSS px, 텍스트 간격 7px로 재사용한다. 원본은 `assets/branding/same-studio-orbit-master.png`이며 이미지 복사·재생성·형태/색상 변경은 없다. 재사용 파일은 512×512 RGBA / 181,237 bytes / alpha 0–255 / SHA-256 `d6371f79ab162628a2a2fd0f862eab7065faf1a13896e6d338334ab977901b92`다.
- 브랜드 전체의 기존 `href="/"`를 유지했다. Language는 decorative Globe 16px / Chevron 12px SVG, 현재 선택은 Check SVG와 `aria-checked`로 표시한다. 기존 5개 locale·표기·번역 구조를 재사용한다.
- 팝오버는 190px 기준 가변 너비, radius 14px, 밝은 라벤더·반투명 blur와 불투명 fallback을 사용한다. 열기 180ms / 닫기 140ms, opacity·translateY(-4px)·scale(.97), Chevron 회전과 reduced-motion 대응을 추가했다.
- 닫히는 동안 DOM을 유지하고 `inert`·`aria-hidden`·pointer-events로 상호작용을 막는다. 닫기 animation end와 취소 가능한 200ms fallback으로 제거하며, 재열기 시 타이머를 취소한다. 창 크기 변경으로 탐색이 숨겨지면 햄버거 버튼으로 포커스를 돌려준다. Observer·이벤트·타이머 cleanup을 포함한다.
- WebKit의 첫 4개 viewport/97개 검사는 통과했으나 트리거 재클릭 닫기 후 포커스가 사라져 다음 Escape가 전달되지 않는 실패를 확인했다. 해당 assertion을 유지하고, 트리거·햄버거로 명시적 포커스를 복구하는 최소 수정을 추가했다. 외부 클릭의 포커스는 강제로 변경하지 않는다.
- 후속 touch 검사에서는 탭 전에 포커스가 해제돼 조건부 복구가 누락되는 2건도 확인했다. 햄버거 자체 클릭은 항상 해당 버튼에 포커스하도록 보완했으며, 실패 보고서와 두 focus assertion을 보존했다.
- 기존 햄버거 구조와 내부 스크롤을 사용한다. 낮은 가로 화면에서는 메뉴 전체가 스크롤되어 모든 언어에 접근한다. Dock·인트로·배경·창 시스템·앱·Contact·정책·폰트·운영 URL 소스는 변경하지 않았다.
- 기존 문자 Chevron/Check와 즉시 제거 렌더링을 대체했다. 삭제한 파일·에셋, 신규 라이브러리는 없다.

## 검증

Windows / Node 24.14.1 / npm 11.11.0에서 수행했다. 자동 브라우저·CSS viewport 표본과 실제 기기를 구분한다.

| 검사 | 결과·범위 |
| --- | --- |
| Typecheck / 전체 ESLint | PASS, 오류·경고 없음 |
| 기존 unit | 232/232 PASS |
| 최신 빌드 HTML | 24/24 PASS, 브랜드 이미지·메뉴 순서·decorative SVG·접근성 선언 포함 |
| Production build | 최종 touch 포커스 수정 후 PASS, `outputs/menu-build-touch-final.log`. 빌드 3회는 초기 구현과 실제 mouse/touch 실패 수정 뒤 수행 |
| IAB | Desktop 1280×720 / Mobile 390×844 / Landscape 844×390, DPR 1. 로고 decode·24px·header38px·정렬·5개 언어·선택 표시·영어 전환·Escape 포커스·내부 스크롤 End 접근 PASS. 브랜드 실제 클릭 후 intro 재진입 PASS, 한국어·기본 viewport 복원, console error/warn 0/0. 엔진 버전 UNKNOWN |
| 기존 Dock WebKit 회귀 | 최신 빌드 4/4 viewport PASS, 여섯 항목·확대·bounds. `outputs/menu-dock-regression/result.json` |
| 메뉴 WebKit 자동 검사 | 최종 WebKit 27.2 / Playwright 1.65.1 / DPR 1, 19/19 viewport·435/435 검사 PASS. `outputs/menu-browser-final-r3/result.json` |
| 실제 macOS / iOS / iPadOS / Android | UNKNOWN. 실제 touch·OS/browser zoom·safe area·가상 키보드·fold/기기 회전 미실행. Adaptive 전체 상태는 PARTIAL |

WebKit은 브랜드 decode·접근성 이름·38px 헤더, SVG 크기·중앙 정렬, 180/140ms animation과 닫기 DOM/inert/removal, 5개 선택 상태, Arrow/Home/End/Escape/Tab·외부 클릭·재클릭, resize 포커스, 20회 빠른 열기/닫기, reduced motion, 낮은 화면 내부 스크롤·44px target을 확인했다. Coarse pointer 에뮬레이션의 실제 tap으로 햄버거·언어 메뉴 열기/닫기·영어 선택·포커스 복구를 확인했다. 5개 locale에서 열린 Contact의 앱·제목·이메일·본문을 보존했고 intro 시작 횟수가 증가하지 않았다. 브랜드 전체 클릭의 실제 문서 재진입과 intro 재생도 PASS다.

최종 WebKit console error 0 / page error 0 / failed request·response 0. 경고 8건은 기존 EN bold font와 Mapary/PULTO/ZESTOC 아이콘의 delayed preload-not-used 4종이 문서 재진입에서 반복된 것이다. 최초 전체 실행의 Contact `aria-hidden` 생략과 scale(.97) 도중 치수 측정에 대한 테스트 가정을 수정했으며, `final-first`, `final-r2` 실패 증거를 보존했다. 검사를 제거하거나 UI 실패를 성공 처리하지 않았다. 관리자 실행 기준 unit 2회·각232, HTML 4회·각24, build 3회이며 추가 반복은 실제 실패에 대한 수정 검증이었다.

기존 `middleware.ts` deprecation, vinext route classification 안내와 Vite plugin timing 안내가 빌드에 출력됐다. 이 작업에서 프레임워크·운영 설정은 변경하지 않았다. `vinext start`의 기존 Windows static cache 경로 문제 때문에 로컬 빌드는 Vite preview를 사용한다.

최신 빌드 미리보기는 `http://localhost:3002/`다. 기존 개발 서버 3001은 초반 IAB 확인 후 WebKit 자동 검사에서 `504 Outdated Optimize Dep`(react-dom/react-server-dom 클라이언트)로 hydration을 완료하지 못했다. 실패 증거를 보존하고 최신 빌드 3002 검증과 분리한다. 기존 개발 서버를 종료하거나 node_modules·캐시를 수동 수정·삭제하지 않았다. 서버는 IPv6 loopback에 유지한다. 실제 발송·mailto·운영 API를 검사에 사용하지 않았다.

## 모델·도구·측정

- 기존 7계층 지침과 역할 파일을 재사용했다. 설정 기본 관리자는 `gpt-6.1-sol/medium`, 실제 관리 세션은 `gpt-6.1-sol/high`다. 설정이 현재 열린 채팅의 모델을 바꾸었다고 보고하지 않는다.
- 실제 세션 메타데이터: 조사 `gpt-6-luna/medium`, UI `gpt-6.1-terra/medium`, 확정 설계 테스트 `gpt-6-luna/max`. 결과를 관리자가 검토·통합했다. 승인되지 않은 모델/fallback·Sol Max 호출은 없다. 최대 동시 하위 작업 2개, 재위임 없음.
- 사용자 Fast Mode와 Codex 설정은 수정하지 않았다. 실제 service tier는 UNKNOWN이며 설정 보존과 실제 실행 tier를 구분한다.
- 기존에 읽은 Sites의 저장소 구현·local preview 절차와 브라우저 지침을 재사용했다. 호스팅 생성·원격 게시 작업은 하지 않았다.
- Graft는 본 저장소 기존 MCP·구조 그래프로 탐색했다. 작업 중 STALE을 확인한 뒤 구조 캐시를 갱신했다. 최종 953 nodes / 2,069 edges / 147 cards, `graph check: OK`. 선택적인 deep semantic 요약은 미실행이며 구조 freshness와 구분한다. `outputs/menu-graft-final.log`, `outputs/menu-graft-check-final.log`. 이번 조회의 도구 절감 추정치는 조사 102,822 + 관리자 7,236으로, 청구 토큰 절감량이 아니다.
- RTK 1.3.0을 새 PowerShell에서 프로젝트 도구 PATH·DB 경로를 수동 지정해 실행했다. 자동 PATH/hook 적용을 주장하지 않는다. 동일 시점 원본 `git status` 536자 / RTK 107자, 양쪽 exit 0이며 lockfile·새 runner 경로가 남았다. 원본 diff·오류·빌드 로그를 별도로 확인했다. RTK 누적 집계는 이전 작업을 포함하므로 이번 작업만의 실측 절감률로 사용하지 않는다.
- 실제 토큰 카운터는 요청 시작 2026-12-02 01:37:06부터 마지막 root 스냅샷 02:04:52 KST까지의 차이다. 입력 35,140,856(그중 캐시 34,716,416), 출력 132,506(그중 추론 80,294), 합계 35,273,362. 입력에 캐시가 포함되고 추론은 출력의 부분집합이다. 아래는 역할별 카운터 합계이며 문서 마무리 이후 사용량·최종 청구·비용·사용 한도는 UNKNOWN이다. 근거는 ignored `outputs/menu-usage.json`이다.

| 역할 | 실제 모델 / 추론 | 카운터 합계 |
| --- | --- | ---: |
| 관리·통합 | gpt-6.1-sol / high | 21,051,441 |
| 조사 | gpt-6-luna / medium | 332,805 |
| UI | gpt-6.1-terra / medium | 1,427,713 |
| 테스트 | gpt-6-luna / max | 12,461,403 |

## Git·인수인계

- 시작 `main` / HEAD `318477da6d7e9b1a03fbee684b52d226ce42653f`. status → fetch 성공, origin/main `b6d88e6d2f6076c51ddd8650f0fdf019f7ef1a00`, ahead 2 / behind 0. 사용자 dirty lockfile 때문에 pull을 생략했다. 자동 stash/reset/clean·기존 커밋 수정은 없다.
- 브랜드 `32db672`, 언어 UI `4789512`, WebKit pointer focus `b890d4e`, touch focus `785e52c`, 브라우저 회귀 runner `04b10bb`. 인수인계 기록 시점 HEAD `04b10bb90c5b0702de6d7bfae28446ce0d753ef3`, 인수인계는 별도 로컬 커밋이다. 최종 HEAD는 `git rev-parse HEAD`로 확인한다.
- 사용자 `package-lock.json` 25 deletions, SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190`를 그대로 보존·제외한다. 로그·브라우저 도구·구조 캐시는 ignored `outputs/`, `graft/`에 유지한다.
- 남은 확인: 실제 기기·브라우저의 대표 화면과 터치·확대·안전 영역. 별도 요청 전 Push·배포하지 않는다. 이번 로컬 변경을 운영 적용 완료로 취급하지 않는다.
