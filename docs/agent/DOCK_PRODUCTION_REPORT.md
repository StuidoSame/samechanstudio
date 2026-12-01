# Dock 운영 회귀 복구

2026-12-02 KST · `WEBSITE_DOCK_PRODUCTION_VERIFIED`

Mac Safari에서 Contact가 Dock 밖으로 나오는 증상을 사용자가 확인했고, Windows WebKit에서도 같은 배치를 재현했다. 버튼 너비를 명시하는 최소 수정 후 운영 사이트의 새 CSS·실제 WebKit 배치·사용자의 Mac Safari 정상 확인까지 완료했다. 전체 사이트나 모든 실기기의 무오류 인증을 뜻하지 않는다.

## 원인과 최소 수정

- 1280×720 / DPR 1 / 한국어의 Windows WebKit 27.2에서 개발 서버·수정 전 프로덕션 빌드·운영 사이트 모두 Dock 배경 474px를 계산했다. 내부 6개 버튼은 각각 80px이고 gap 12px, 좌우 padding 32px, border 2px이므로 필요한 외곽 너비는 606px다. About/Contact가 배경 밖으로 나왔다.
- 같은 뷰포트의 IAB에서는 606px였다. WebKit이 자동 너비 flex 컨테이너의 intrinsic 계산에서 `flex-basis:80px`만 선언된 항목의 실제 폭을 반영하지 않는 차이를 확인했다.
- `app/components/desktop/desktop.css`의 기존 `flex:0 0 80px` 옆에 `width:80px`와 원인 주석만 추가했다. 수정 후 WebKit 606px, 6개 버튼·아이콘·라벨 모두 Dock 안에 들어왔다. 컨테이너 디자인·간격·아이콘·배경·확대 수식은 바꾸지 않았다. Compact의 기존 분배 flex/44px target도 유지했다.
- Source fix: `b6d88e6d2f6076c51ddd8650f0fdf019f7ef1a00`. 테스트 도구: `05f486dfab6f23a072c84aacfcfac9d43680931b`. 인수인계는 별도 로컬 커밋이다.

## 개발·빌드·운영 비교

| 환경 | 수정 전 | 수정 후 / 근거 |
|---|---|---|
| 개발 서버 WebKit | 474px, About/Contact 이탈 | 606px, 모두 포함; `outputs/dock-webkit-interim.json` |
| 로컬 production build | Cloudflare/Vite preview에서도 474px | 현재 앱 빌드 19/19 viewport·48 hover PASS; `outputs/dock-browser-build-final/result.json` |
| 원격 기준 Dock 전용 검증 빌드 | 원격 초기 소스에 동일 원인 | 19/19 viewport·48 hover PASS; `outputs/dock-browser-hotfix-final/result.json` |
| 운영 사이트 WebKit | 474px 및 사용자 Mac Safari 증상과 같은 이탈 | 19/19 viewport·48 hover, geometry 실패 0·network 실패 0; `outputs/dock-browser-production-final/result.json` |
| Mac Safari | 사용자가 Contact 이탈 확인 | 새 운영 배포 후 사용자가 정상·Contact 포함 확인: USER_REPORTED_PASS. OS/Safari 버전·해당 viewport는 UNKNOWN |
| IAB | 1280×720에서 원래도 606px | 개발/빌드/운영 동일 조건 모두 606px; 빌드 5개 locale·폰트 로딩/아이콘 decode·320px·가로 모드·Contact Enter 실행/닫기 후 focus 복귀 확인 |

Playwright 1.65.1 / Windows WebKit 27.2 / Node 24.14.1 / DPR 1이다. Windows WebKit 자동화와 사용자의 실제 Mac Safari 확인을 구분한다. 19개 CSS viewport는 CROSS_PLATFORM 표본 320×568부터 3840×2160까지이며 touch 실기기나 OS 확대 검증으로 대체하지 않는다. 각 floating viewport에서 6개 아이콘 1.5배 확대·인접 거리 반응·버튼/배경 고정·가로 포함·겹침 없음·이탈 후 1배 복원을 검사했다. Compact에서는 모든 항목 포함과 최소 44px target을 확인했다.

추가 emulation은 reduced-motion 1440×900 및 coarse/touch 390×844에서 PASS다. Touch tap으로 Contact를 열었고 확대 없음·6개 포함을 확인했다. 실제 iOS/Android touch, safe area, 가상 키보드, 물리 회전, OS/browser zoom 전체는 UNKNOWN이다.

운영에서 기존 React hydration `#418` page error 1건은 남아 있다. 로컬 최종 빌드에서는 console/page/network 오류 0건이다. 이 오류를 Dock 너비 회귀와 연결할 근거는 없으며 관련 소스를 임의 변경하지 않았다. Dock geometry PASS가 사이트 전체 오류 0건을 뜻하지 않는다.

## Git과 실제 운영 반영

- 시작 Local HEAD `f99877355e1ab0667745f38d419b236181faffaf`, 최초 origin/main `57ce533287462a3d304903def6d08673b08aae47`: ahead 11 / behind 0. 사용자 dirty lockfile 때문에 pull을 생략했고 stash/reset/rebase/amend 없이 기존 이력을 보존했다.
- 작업 중 다시 fetch했을 때 origin/main이 `b6d88e6d2f6076c51ddd8650f0fdf019f7ef1a00`으로 갱신된 것을 확인했다. 에이전트가 push한 것이 아니다. 갱신 주체와 배포 실행 주체·자동 연동 메커니즘은 UNKNOWN이다.
- 01:21:38 KST 운영 HTML은 이전 Dock CSS를 가리켰다. 01:24:40부터 새 `/assets/DesktopExperience-BE6oS25X.css` 참조를 관찰했고 01:25:12에 HTTP 200·명시 너비·로컬 빌드와 SHA-256 일치를 확인했다. 이후 운영 WebKit 검사와 사용자 Mac 확인을 완료했다.
- 정확한 Cloudflare Deployment ID/배포 SHA는 UNKNOWN이다. Wrangler read-only 배포 목록 조회는 기존 인증 갱신 실패 및 비대화형 API 인증 부족으로 확인하지 못했다. 비밀 값은 읽거나 출력하지 않았다. 공개 자산 일치를 deployment commit의 증명으로 혼동하지 않는다.
- 초기에 이전 11개 미전송 커밋을 제외할 목적으로 원격 초기 HEAD 위에 Dock만 담은 로컬 `codex/dock-safari-hotfix` / `6aabc7a2c057651935b0f13fc89b01dca089e873`를 준비·검증했다. 원격이 원본 수정 커밋으로 갱신되어 이 후보는 반영 대상에서 제외했다. 임시 worktree와 공유 의존성 junction은 경로·깨끗한 상태를 확인한 후 정리했고 커밋은 로컬에 보존했다. **이전 기준 hotfix 브랜치를 원격 main에 덮어쓰지 않는다.**
- Source checkpoint Local HEAD는 `05f486dfab6f23a072c84aacfcfac9d43680931b`; 현재 HEAD는 Git에서 확인한다. 에이전트 Push 0 / 배포 0 / cache purge 0 / 원격 브랜치·태그 생성 0이다.
- 사용자 `package-lock.json` 25 deletions / SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190`를 그대로 보존·커밋 제외했다.

최종 인수인계 전 fetch의 GitHub origin/main: `b6d88e6d2f6076c51ddd8650f0fdf019f7ef1a00`. 최종 Local HEAD는 인수인계 커밋 후 Git으로 확인한다.

## 배포·캐시·자산 감사

설정상 Cloudflare Worker는 `same-studio-interactive-portfolio`, build는 `npm run build` → `vinext build`, 정적 출력은 `dist/client`, worker 출력은 `dist/server`다. 기존 Wrangler/Vite 설정과 운영 환경변수를 변경하지 않았다. 실제 Cloudflare 도메인/환경변수/빌드 연동의 내부 설정은 인증 범위 밖이라 UNKNOWN이다.

공개 HTML은 HTTP 200, Server cloudflare이며 Cache-Control/ETag/Age/CF-Cache-Status/Last-Modified는 없었다. 수정 전 Dock CSS `DesktopExperience-DBNn87Ti.css`는 HTTP 200·Cloudflare HIT·immutable이었다. 최신 CSS는 HTTP 200, `public, max-age=31536000, immutable`, 최초 관찰 MISS, ETag 제공이다. 새 자산은 아래 해시로 로컬 빌드와 바이트 단위 일치한다.

`02618cc892d7f73e4133f42e1e2c1f2a19e762fd0c45c02a61a5bed1ecba46b3`

HTML이 참조한 hashed CSS/JS에 응답 누락은 없었고, 선택한 LINE Seed EN/KO 폰트와 Mapary/PULTO/ZESTOC/Apps 아이콘은 HTTP 200·동일 경로 로컬 bytes와 일치했다. IAB 5개 locale에서 loaded/decode·606px 포함을 확인했다. Source에는 SW/Workbox 등록이 없고 새 browser context에서도 수정 전 오류가 재현됐다. 혼합 캐시가 원인이라는 증거는 없으며 캐시를 삭제하지 않았다. 세부는 `outputs/dock-production-audit.json`, 새 배포 지문은 `outputs/dock-production-after-remote-update.json`이다.

Windows의 `vinext start`는 별도 정적 파일 캐시 문제로 CSS/font 404를 냈다. 설치된 Vinext 0.0.50이 `path.relative()` 역슬래시를 URL cache key에 보존하는 것을 확인했다. Cloudflare 운영 원인이 아니므로 node_modules나 배포 설정을 수정하지 않고 Cloudflare/Vite preview를 사용했다. 이 차이를 무스타일 화면의 Dock 회귀로 잘못 분류하지 않았다.

## 검증과 재사용

| 검사 | 결과 |
|---|---|
| 현재 작업 소스 unit / built HTML | 232/232 / 24/24 PASS |
| TypeScript / 전체 ESLint / production build | PASS |
| 원격 초기 기준 Dock 전용 빌드 | build PASS, unit 205 PASS + FontTools corpus cache 미생성 1 SKIP / 총206, HTML20/20 PASS |
| WebKit 수정 후 빌드·분리 후보·새 운영 | 각각 19/19 viewport, 48 hover PASS |
| 최종 optional runner | Node syntax·scoped lint·quick4/4 PASS |
| 생성 출력 lint | 테스트 설치/임시 worktree가 전체 lint에 섞여 발생한 오류를 `outputs/**` global ignore로 제외. 실제 source/tool 검사는 유지하며 최종 전체 lint PASS |

선택형 `npm run test:dock:browser`는 URL을 명시해야 하고 이미 설치된 Playwright 또는 `--module`만 사용한다. 자동 설치/다운로드는 하지 않는다. 이번 검증 도구와 공식 WebKit 설치는 ignored `outputs/tools/dock-playwright`에 격리했고 프로젝트 dependencies/lockfile은 바꾸지 않았다. 실행 예:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path (Get-Location).Path 'outputs/tools/dock-playwright/browsers'
npm run test:dock:browser -- --url https://samestudio.kr/ --output outputs/dock-browser-production-final
```

Playwright/WebKit 설치·기기의 제약은 [공식 브라우저 문서](https://playwright.dev/docs/browsers#webkit)를 따른다. 운영 원본을 바꾸는 테스트는 없고, 양식/메일을 전송하지 않았다. Dock 원본 파일·공식 에셋·폰트·법적 문서 삭제는 0개다. 인트로·초기 모든 창 닫힘·상단 메뉴·스토어·Contact/지원 문서는 보존했다.

미리보기: 개발 `http://localhost:3001/?intro=full`, 현재 원격 앱 소스와 같은 빌드 `http://localhost:3002/` (loopback). 기존 개발 서버는 유지했고 분리 후보 preview는 종료·정리했다.

## 실제 모델과 측정

기본 프로젝트 설정은 `gpt-6.1-sol/medium`, 실제 기존 관리 세션은 `gpt-6.1-sol/high`다. 실제 역할 호출은 원인 분석 Sol High, 감사 Luna Medium, 확정 브라우저 검사 Luna Max이며 결과를 통합했다. Sol Max 또는 승인되지 않은 fallback은 사용하지 않았다.

요청 시작 2026-12-02 00:55:01.584 KST 이후 누적 차이이며 관리자는 01:26:42.038 KST 시점, 하위 세션은 마지막 완료 이벤트까지다. 이후 인수인계 호출은 제외한 스냅샷이다.

| 세션 | 실제 모델 / 추론 | total_tokens 차이 |
|---|---|---:|
| 관리·통합 | gpt-6.1-sol / high | 30,473,918 |
| 원인 분석 | gpt-6.1-sol / high | 2,951,084 |
| 배포·캐시 감사 | gpt-6-luna / medium | 1,990,689 |
| 회귀 도구 | gpt-6-luna / max | 5,173,916 |
| 세션 카운터 단순 합계 | 최종 청구량 아님 | 40,589,607 |

Input 40,456,480(그중 cached 40,068,608), output 133,127(그중 reasoning 79,418), cache write 0이다. 캐시·추론은 각각 입력·출력의 부분집합이다. 실제 계정 중복 집계·과금·비용은 UNKNOWN이며 원본 대화나 기기별 경로는 커밋하지 않았다. Metadata evidence는 ignored `outputs/dock-usage.json`이다.

Graft로 현재 저장소를 탐색하고 최종 구조 freshness OK(938 nodes / 2,036 edges / 146 cards)를 확인했다. 의미 deep layer는 의도적으로 만들지 않았다. 제공된 절감 추정 합계 약 362,985 tokens(관리749 / 분석307,063 / 감사8,921 / 검사46,252)는 반복 전체 파일 가정의 도구 추정치로 실제 청구 절감이 아니다. RTK1.3.0은 새 셸의 프로젝트 PATH/DB를 수동 설정해 실행했다. 프로젝트 누적 27 commands / 약2.2K tokens /57.0% 역시 이전 작업을 포함한 추정치다.

## 남은 범위

별도 React hydration #418, Cloudflare Deployment ID/배포 SHA의 인증된 확인, 모든 실제 모바일·OS zoom·safe-area/키보드 조합은 별도다. 현재 Dock 증상에 대한 운영 WebKit 검사와 사용자 Mac Safari 정상 확인은 완료했다. 추가 원격 변경은 새 명시적 요청 없이 수행하지 않는다.
