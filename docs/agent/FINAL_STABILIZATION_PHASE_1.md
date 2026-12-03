# SAME STUDIO 최종 안정화 Phase 1

2026-12-03 KST · `WEBSITE_FINAL_STABILIZATION_PHASE_1_PASS`. 이전 우주 홈페이지 전용 구현과 검사를 정리하고 실제 빌드 및 대표 실행 경로를 확인했다. Phase 2는 사용자 승인 대기다. [Phase 0 기준선](FINAL_STABILIZATION_BASELINE.md).

## 정리 결과

| 분류 | 수량 | 삭제 전 크기 또는 변경 |
| --- | ---: | --- |
| 전용 소스·스타일·테스트 파일 | 26 | 265,671 B, 7,619 물리 줄 |
| 기본 템플릿 이미지 | 3 | 1,811 B |
| 추적 Finder 메타데이터 | 1 | 8,196 B |
| 음원·영상·폰트 | 0 | 0 B |
| 삭제 합계 | **30** | **275,678 B** |
| 번역 | 로케일당 93개 말단 키 | 5개 로케일 465개 값. 배열은 하나의 말단으로 집계 |
| 공통 CSS | 449개 선택자 분기, keyframes 13개 | 전용 CSS 파일 6개는 위 소스 집계에 포함. `globals.css`의 남은 선언과 순서는 AST 대조 일치 |
| 직접 의존성 | 3 | React Three Fiber, Three, `@types/three`. 잠금 파일 항목 20개 감소, 남은 버전 변경 0 |

`HomeExperience`의 전용 캐러셀·상세 오버레이·기기 체험·섹션 이동·타이핑 효과 및 폐기된 우주 비행 인트로를 함께 제거했다. 현재 `HomeEntry` 및 `DesktopExperience`, 정책 페이지의 `SectionCosmos`·`CosmicInteractionLayer`, 공통 페이지 전환의 `introLifecycle`·`introTiming`은 계속 사용한다. 기존 Watch 효과음 계약은 테스트와 `WatchGroup`·`WatchFrame`으로 보존했다. 전용 번역 7개 블록을 타입과 5개 언어에서 함께 제거했다. 지원 FAQ 검사, 앱 카탈로그, SEO, 문서 번역과 저장 키를 유지했다.

`deletion-manifest.json`에 실제 30개 경로, 분류, 바이트, 삭제 후 참조 검사, 복구 기준 `fc3299b`와 삭제 커밋 SHA를 기록했다. 실제 파일 삭제 범위는 커밋으로 복구할 수 있다. `file.svg`, `globe.svg`, `window.svg`는 초기 템플릿에 추가된 후 현재 소스·SSR·메타데이터·매니페스트에서 참조가 없었다. Finder 파일은 기존 ignore 및 스크린샷 매니페스트 제외 규칙에 해당한다. [Next 공식 기본 템플릿](https://github.com/vercel/next.js/tree/canary/packages/create-next-app/templates).

## 후보별 처리와 보호 경계

| Phase 0 후보 | 처리 | 근거 |
| --- | --- | --- |
| `HomeExperience.tsx` | 삭제 | `app/page.tsx` 루트 및 현재 앱 등록 경로에서 분리 |
| `app-detail/AppDetailOverlay.tsx` | 삭제 | 기존 홈 전용 상세 창. 현재 StoreWindow와 등록 데이터 경로는 별도 |
| `device-showcase/DeviceShowcase.tsx` | 삭제 | 기존 홈 전용 기기 체험 |
| `device-showcase/DeviceSection.tsx` | 삭제 | 이전 Showcase만 사용. 공유 `SectionCosmos`는 사용 중 |
| `PageSectionNavigation.tsx` | 삭제 | 이전 홈 스크롤 전용 |
| `cosmic-story.css` | 삭제 | 이전 홈 About 장면 전용 |
| `cosmic-ending.css` | 삭제 | 이전 홈 마감 장면 전용 |
| `app-carousel/cosmic-showcase.css` | 삭제 | 구 캐러셀 전용. 혼합 테스트에서 해당 사례만 제거 |
| `assets/archive/archive.js` | 보류 | 공개 URL HTTP 200, 과거 경로의 외부 소비 여부 미확인. `archive.css`는 정책 페이지가 사용 |
| `assets/showcase-planets/{evrune,mapary,runtronome,skkoo,terubozu,tocklist,waesseum}.svg` | 7개 보류 | 원격 이력의 CSS가 실제 사용했고 현재 대표 URL도 HTTP 200. 외부 소비 여부 미확인 |
| `assets/showcase-planets/README.md` | 보류 | 보존한 그래픽의 출처·생성 정보 |

Phase 0 우선 후보는 7/7 삭제했다. 추가 후보는 10개 중 1개 삭제, 9개·31,431 B 보류다. 세 외부 사용 미확인 행성 표면 `atmosphere.svg`, `distant.svg`, `rocky.svg`도 보류했다. `gas.svg`, `moon.svg`, `ice.svg`는 정책 CSS가 사용한다. 동일 해시의 favicon ICO 2개는 각각 버전 경로와 기본 경로에 제공된다. 기존 보호 목록 548개, 공식 로고·iMac 원본, 스토어 스크린샷 405개, 폰트 93개와 OFL, Watch·Drum 음원 21개, Rhythm 합성 음악 및 차트, 사용자 원본·기준선 증거를 보존했다.

## 측정

Phase 1 시작과 검증 소스는 기존 Rhythm Pop 작업 트리를 포함한다. 시작 HEAD `fc3299be839d7860ba5cc1890837437becfcf12f`, `origin/main` `04146b6c8a5e51756bb9138091cfef47397ab0c8`. Fetch 후 `main`이 20개 앞섬·0개 뒤처짐이었으며 미커밋 작업을 보존했다. 시작 앱 소스·주요 설정의 해시는 Phase 0 측정과 일치했다.

| 프로젝트 계측 | Phase 0 초기 | Phase 1 정리 전 | Phase 1 정리 직후 |
| --- | ---: | ---: | ---: |
| 로컬 전체 파일 | 52,284 | 52,518 | 83,720 |
| 로컬 전체 B | 9,210,836,897 | 9,297,181,525 | 11,943,340,470 |
| Git 관리 파일 | 925 | 928 | 898 |
| Git 관리 파일 B | 958,327,470 | 958,390,108 | 957,979,255 |
| 프로젝트 코드 확장자 파일 | 260 | 261 | 235 |
| 프로젝트 코드 물리 줄 | 59,547 | 60,023 | 48,234 |
| Git 관리 이미지 B | 918,900,076 | 918,900,076 | 918,898,265 |
| Git 관리 오디오 B | 845,431 | 845,431 | 845,431 |
| Git 관리 영상 B | 0 | 0 | 0 |
| Git 관리 폰트 B | 33,908,772 | 33,908,772 | 33,908,772 |
| 직접 runtime·dev 의존성 | 6+18 | 6+18 | 4+17 |
| lockfile 패키지 경로 | 732 | 732 | 712 |

정리 직후는 인수인계 문서 커밋 전의 실측이다. Git 관리 파일의 순감소는 **410,853 B**다. `outputs/stabilization-phase1/`의 검증 자료·설치·미리보기로 31,217개·2,647,471,473 B가 생겨, 해당 측정 시점 전체 논리 용량은 시작보다 2,646,158,945 B 증가했다. 기존 `dist`, 사용자 출력, 캐시, 실행 중인 미리보기를 보존했다. 제거한 개발 출력은 추적 Finder 메타데이터 8,196 B다.

| 빌드 구성 | Phase 0 B | Phase 1 B |
| --- | ---: | ---: |
| 전체 | 957,860,784 | 957,662,831 |
| Client JavaScript | 1,113,177 | 1,071,784 |
| Server 및 Worker JavaScript | 2,542,096 | 2,492,733 |
| CSS | 1,407,392 | 1,301,914 |
| 이미지 | 917,987,185 | 917,985,374 |
| 폰트 | 33,908,772 | 33,908,772 |
| 오디오 | 845,431 | 845,431 |
| 영상·Source Map | 0 | 0 |
| 기타 | 56,731 | 56,823 |
| `dist/client` 정적 자산 디렉터리 전체 | 954,660,321 | 954,564,378 |

빌드 695→692파일, 총 **197,953 B 감소**. 최대 파일은 `assets/screenshot/skkoo/ko/ipad/5.png` 6,447,849 B로 동일하다. `dist/client`는 Wrangler의 정적 자산 입력 범위이며 실제 운영 업로드 전송량은 `UNKNOWN`이다. 3002의 원래 빌드를 보존하기 위해 동일한 추적 소스·Rhythm 작업을 격리 폴더에 복사하고 새 잠금 파일로 오프라인 설치했다. Node 24.14.1/npm 11.11.0에서 최종 `npm run build`는 9.462초였다. 로컬 1440×900 Edge 대표 콜드 스모크의 초기 관측 전송량은 Phase 0 5,085,361 B에서 4,991,196 B였다. 정리 전후 각각 한 표본이며, 운영 성능은 Phase 0 값으로 유지한다. 각 앱 실행의 추가 요청은 Edge 보고서 `lazy`에 있다.

## 검증과 초기 보안 조사

| 검사 | 결과 |
| --- | --- |
| 제거 경로·자산 무결성 | 삭제 경로 잔여 리터럴 참조 0. 공개 파일 참조 138쌍 및 CSS 28개 확인. CSS URL·SVG fragment 누락 0 |
| TypeScript / ESLint | PASS / PASS. 기존 DesktopHome 이미지 경고 1개 |
| 단위 및 정책 | 320/320 PASS. 기존 333개에서 폐기 기능 전용 13개 감소. 현행 폰트 및 웹사이트 BGM 정책 검사 포함 |
| 현지화 | 10/10 PASS, 원본 카탈로그 문제 0 |
| SSR HTML | 28/28 PASS. 기존 문서와 별칭 및 canonical 확인 |
| Edge 158.0.4370.45 | 1440×900, 정상 모션, 13/13 PASS. 인트로와 데스크톱, Dock·위젯·창·Genie, 앱, Drum·게임, 테마·언어·직접 문서 확인. 관측한 초기·지연 요청 76개 오류 및 제거 자산 접근 0 |
| Windows WebKit 27.2 | 7개 대표 viewport, 감소 모션, 142/142 PASS. 모바일 폭·태블릿과 언어·테마 확인 |
| 직접 URL | 3011 홈·문서 5개 HTTP 200. 기존 `.html` 별칭 3개가 query를 유지해 301→200. 삭제한 템플릿 아이콘은 정규화 이후 HTTP 404 |

첫 검증 사본에는 `middleware.ts`가 누락되어 HTML 검사에서 별칭 한 사례가 실패했다. 파일을 복사하고 다시 빌드한 뒤 28/28과 실제 별칭 응답을 확인했다. 기존 미리보기는 [3002](http://127.0.0.1:3002/)에서 계속 HTTP 200이다. 이번 빌드는 [3011](http://127.0.0.1:3011/)에서 제공한다. 실제 macOS Safari/Chrome, 물리 iOS·Android·폴더블, 전체 플랫폼 QA는 `NOT_TESTED`다. 격리 프로필로만 저장 경로를 검사했고 실제 사용자 저장소를 변경하지 않았다. 기존 Rhythm 관련 파일 10개 해시, `package.json` 스크립트 4개 값과 Rhythm 단위 테스트 등록을 대조했다.

설치 및 잠금 파일의 Next는 `16.2.6`이다. Phase 0의 운영 의존성 `critical` 패키지 1행에는 제조사 권고 5개가 포함된다. Windows 파일시스템·native AVIF 수정 버전은 16.3.3, Node `ImageResponse`는 16.3.6, native SVG·Cache Components는 16.4.1이다. 전체 감사가 제시한 업그레이드 후보는 16.5.0이며 현 구성과 호환성은 `UNKNOWN`이다. [Windows 권고](https://github.com/vercel/next.js/security/advisories/GHSA-p293-qw3h-jr36), [AVIF 권고](https://github.com/vercel/next.js/security/advisories/GHSA-2xp9-vwfh-vxw4), [ImageResponse 권고](https://github.com/vercel/next.js/security/advisories/GHSA-vcvr-r3jv-pc5j), [SVG 권고](https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw), [Cache Components 권고](https://github.com/vercel/next.js/security/advisories/GHSA-673q-mjm6-r5xr), [Next 16.5.0](https://github.com/vercel/next.js/releases/tag/v16.5.0).

현재 Worker의 이미지 경로는 `/_vinext/image`와 Cloudflare Images 바인딩을 사용한다. 로컬 Worker 빌드에서 네이티브 Next 이미지 처리 및 Sharp 호출을 확인하지 못했다. 앱에 Node `next/og` 이미지 경로나 Cache Components 적용이 없으며, Next는 타입·구성에 계속 필요하다. 공개 운영의 배포 revision과 경로 도달성은 `UNKNOWN`, 보안 항목 상태는 `NEEDS_REVIEW`다. 운영 영향이 확인되면 대응 순서를 재평가한다. 분석에는 로컬 코드·빌드 및 정상 공개 탐색만 사용했다. [Vinext 구성](https://github.com/cloudflare/vinext/blob/v0.0.50/README.md#faq), [Cloudflare Images 바인딩](https://developers.cloudflare.com/images/optimization/binding/).

## Phase 2 후보

| 파일·현재 책임 | 확인된 개선 후보 | 우선순위·위험 | 필요한 회귀 증거 |
| --- | --- | --- | --- |
| `app/components/desktop/DesktopExperience.tsx`, `desktopState.ts` · 창 상태·히스토리·라우팅 | 조율 컴포넌트 550줄, reducer 조건 중첩 깊이 9. 현재 동작 단위로 창 표시와 탐색 의존 분리 검토 | 높음·높음 | 다중 창, 히스토리, 이동/resize, restore, compact active state |
| `app/navigation/PageTransitionProvider.tsx` · 페이지 전환 준비 판정 | 홈 도착에서 이전 `.site-shell` 표식을 찾는 사전 존재 조건. 현재 `HomeEntry`의 준비 이벤트와 단계 근거 확인 | 높음·높음 | 지원→홈, 직접 링크, popstate, reduced motion, 장시간 대기·취소 |
| `app/components/desktop/DesktopDock.tsx`, `useDockMagnification.ts`, `useDesktopWidgetDrag.ts` · Dock 입력과 위젯 저장 | Dock hover와 위젯 드래그가 각각 입력·수명주기를 관리. 위젯 입력 코드 488줄. 공유 가능 범위 검토 | 중간·높음 | mouse/touch/keyboard, cancel, 장치 방향 및 저장 복원 |
| `app/components/desktop/windowMotion.ts`, `app/components/play/games/useTileMotion.ts`, `mineViewport.ts` · 창·게임 입력 및 모션 | 창 취소·복원과 게임 입력 중단 경계를 검토. 보드의 입력 방향·큐와 Window Motion의 타이밍 계약은 각각 증거 확보 | 중간·높음 | 창 전환 중 undo/restore, 포화 입력, 최소화, 핀치 및 reduced motion |
| `app/components/play/drum/DrumStudio.tsx`, `app/components/play/games/rhythmAudio.ts`, `gameStorage.ts` · Drum, Rhythm clock, 게임 기록 | Rhythm 분기 중첩 10, Drum 조율 425줄. 오디오 정지·재개와 저장의 공통 구현 범위 조사 | 중간·높음 | 실제 샘플·미리 듣기, 숨김·최소화, timing, 기존 저장 v1과 점수 기록 |
| `app/globals.css` · 전역 레이아웃·공통 색상 | 동등 조건·selector·property·값 묶음 21개. 리터럴 상대·별칭 그래프 순환 0. 중복 후보는 cascade 순서 확인 필요 | 중간·중간 | Light/Dark, 5개 언어, 문서·desktop CSS 및 창 크기 회귀 |

## Git, 도구 및 재현

- `2fbdf2f` 이전 홈페이지 전용 코드·전용 검사 정리, `6f50591` 번역, `b034bb9` 템플릿 이미지·Finder 파일, `035e123` 의존성. 기록 시점 제품 변경 HEAD `035e123`. 최신 HEAD와 문서 커밋은 `git rev-parse HEAD`와 `git log`에서 확인한다. Push·배포 0회다.
- 관리 호스트 모델 표시는 GPT-6.2 Sol이다. Sol Extra High 보안, Sol High 레거시 참조, Luna Max 정리·검증, Luna Medium 나머지 인벤토리 역할을 호출했다. 제공자 추론 기록, Fast Mode와 청구량은 `UNKNOWN`이며 설정을 수정하지 않았다.
- Graft 구조 207개 파일·1,853개 노드·4,483개 엣지와 MCP 6개 검증 PASS. 확인된 도구의 문맥 읽기 절감 추정 합계 약 603,448 토큰. RTK 1.3.0 수동 `git status` 1회 후 프로젝트 로컬 추적 누적 37회. 제공자 비용·실제 청구 토큰과 구분한다.
- `outputs/stabilization-phase1/`에 삭제 manifest, 전후 인벤토리, CSS·번역 원시 검사, 빌드 분류, Edge·WebKit 브라우저 보고서, SSR 및 기타 로그를 보존했다. [다음 작업](NEXT_ACTION.md).
