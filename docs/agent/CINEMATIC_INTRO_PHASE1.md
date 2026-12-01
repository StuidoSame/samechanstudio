# Phase 1 Cinematic Intro 로컬 구현 기록

2026-12-01 KST · `WEBSITE_CINEMATIC_INTRO_LOCAL_READY`

## 구현과 미리보기

사용자 제공 라벤더 iMac·Magic Keyboard·Magic Mouse 원본 1672 × 941을 보존한 장면에 실제 HTML 타이핑을 겹쳤다. 최초 홈 방문에 재생하며 세션 내 재방문, history 및 운영 페이지 직접 접근은 생략한다. 완료 후 라벤더 배경과 브랜드를 유지한다. 다음 메인 화면은 사용자 디자인 승인 후 연결한다.

- 일반 애니메이션 재생은 [로컬 미리보기](http://localhost:3001/?intro=full)에서 확인한다. 개발 환경의 명시적 full 옵션은 모션 감소 설정에서도 전체 연출을 확인할 수 있다.
- [기본 재생](http://localhost:3001/?intro=replay)은 OS의 모션 감소 설정을 존중한다. 두 옵션은 개발 전용이다.
- Escape 또는 Tab으로 드러나는 Skip introduction을 사용하면 보존된 기존 홈페이지에 접근한다.
- `same-studio:intro-complete` 이벤트의 `detail`에 실측 `durationMs`와 `reducedMotion`을 반환한다. 도착 화면 자체는 유지한다.

## 에셋과 카메라

전체 WebP는 50,778바이트, 디스플레이 WebP는 14,240바이트다. 합계 65,018바이트이며 패키지 추가는 없다. 원본의 화면 내부 좌표는 상단 `(445,168)–(1225,168)`, 하단 `(428,570)–(1245,570)`, 중심 `(836.5,369)`를 사용했다. 이미지 가장자리의 배경만 부드럽게 연결하고 제품 구도를 보존했다.

장면 전체와 텍스트를 디스플레이 중심 기준으로 확대한다. 뷰포트에 따른 contain 크기와 cover 배율을 계산하며 베젤 노출 방지 여유는 2%다. 모바일 텍스트는 최소 12px로 유지하고 최종 폭은 뷰포트의 85% 이내로 제한한다. 확대 중 resize는 기존 카메라를 새 좌표에 rebase한 후 남은 시간에 도착한다.

## 실제 검증

Windows의 Chromium 기반 인앱 브라우저에서 수행했다. 실기기·Safari·Firefox·별도 Edge 실행은 `SKIP`이며 동일 결과로 추정하지 않는다. 일반 재생은 4,185.5ms와 4,189.4ms, 모션 감소 전환은 362.2ms로 측정했다. FPS·GPU 메모리·장시간 메모리 누수의 계측값은 `UNKNOWN`이다.

| ID | 결과 | 근거 |
| --- | --- | --- |
| INTRO-01 | PASS | 전체 뷰포트 장면, 페이지 밖 노출 없음 |
| INTRO-02 | PASS | 실제 사용자 이미지 사용, 초기 브라우저 캡처 |
| INTRO-03 | PASS | contain 배치와 중앙 정렬 |
| INTRO-04 | PASS | 원본 키보드·마우스 보존 |
| INTRO-05 | PASS | 원본 라벤더 및 도착 배경 crop |
| INTRO-06 | PASS | 기존 콘텐츠 display none 및 inert, 헤더 미노출 |
| INTRO-07 | PASS | scene-ready에서 빈 화면 확인 |
| INTRO-08 | PASS | typing 중 실제 부분 문자열 SA 확인 |
| INTRO-09 | PASS | 최종 문자열 폭 사전 확보, 화면 중심 고정 |
| INTRO-10 | PASS | SAME STUDIO 11문자 및 공백 유지 |
| INTRO-11 | PASS | brand-hold 캡처, 확대 전 정지 |
| INTRO-12 | PASS | 실제 확대 캡처와 좌표 회귀 검사 |
| INTRO-13 | PASS | 확대 시 키보드·마우스 화면 밖 이탈 |
| INTRO-14 | PASS | 베젤이 뷰포트 밖으로 이동 |
| INTRO-15 | PASS | 도착 배경 cover 및 최종 모서리 polygon 검사 |
| INTRO-16 | PASS | 초기·확대 중·도착 캡처에 검은 여백 없음 |
| INTRO-17 | PASS | 동일 장면 변환, 최종 타이포 폭에 자연스럽게 연결 |
| INTRO-18 | PASS | completed 상태와 완료 신호, 도착 화면 유지 |
| INTRO-19 | PASS | 1920×1080, 1440×900, 1280×720, 2560×1080 |
| INTRO-20 | PASS | 768×1024, 1024×768 |
| INTRO-21 | PASS | 390×844, 360×800, 844×390 |
| INTRO-22 | PASS | zooming 중 1440×900→390×844 변경 후 completed 도달, geometry 22개 검사 |
| INTRO-23 | PASS | 실제 OS reduce 상태에서 확대 생략, 362.2ms 완료 |
| INTRO-24 | PASS | 완료 후 overflow auto, Escape 후 기존 콘텐츠 접근·입력 복구 |
| INTRO-25 | PASS | 로컬 에셋을 일시적으로 비활성화하여 기존 콘텐츠 복구 확인 후 원상복원 |
| INTRO-26 | PASS | rAF·timer·animation·listener cleanup 코드 검토와 반복 재생·생략 확인 |
| INTRO-27 | PASS | Support, Terms, Privacy, Delete Account 직접 접근 및 화면 제목 확인 |
| INTRO-28 | PASS | 기존 단위 검사와 운영 HTML·SEO·앱 카탈로그 회귀 검사 |
| INTRO-29 | PASS | 최종 npm run build 종료 코드 0 |
| INTRO-30 | PARTIAL | 정상 재생의 브라우저 콘솔 오류 0건, FPS는 미계측 |

`npm run typecheck`, 영향 파일 ESLint, 단위 검사 87개, 빌드 HTML 검사 16개, `git diff --check`를 통과했다. Vinext의 기존 route 분류 안내와 개발 HMR 중 multiple-renderers 경고가 있었으며 프로덕션 빌드는 성공했다.

읽기 전용 Custom Subagent 검토에서 BFCache 복원과 동일 인스턴스의 경로 왕복 문제가 제기됐다. `pagehide`/영속 `pageshow`에서 release하고 최초 결정을 소비하도록 보완했다. Support→Home 왕복과 뒤로 가기에서 인트로와 차단 플래그가 남지 않는 것을 확인했다. 실제 BFCache 적중 여부는 별도로 계측하지 않았다.

에셋 실패 주입 시 개발 서버의 trailing-slash 리다이렉트가 브라우저에 캐시됐다. 원본 파일을 복구하고 에셋 URL에 버전을 적용한 뒤 정상 전체 재생을 다시 확인했다.

## 실행 환경과 증거

- 관리 채팅은 실제 GPT-6.1 Sol High였다. geometry는 Sol High, 장면은 Terra Medium으로 자동 위임했다. 해당 두 호출은 제공 도구의 명시적 모델·추론 인자로 실행했으며 역할 TOML의 지침을 재사용했다.
- 최종 수명주기 검토는 새 CLI의 실제 Sol Medium 관리자가 native `sol-high` Custom Subagent를 호출하고 결과를 통합했다. 각 세션의 모델·추론 수준과 완료를 `turn_context` 및 metadata로 대조했다. Luna Max는 이번 범위에 추가 호출하지 않았다.
- Graft map·심볼 검색·갱신된 인트로 탐색·구조 freshness를 사용했다. Graft 절감 추정치는 관리 작업 177,685와 geometry 작업 5,853토큰이며 청구 절감량과 다르다.
- RTK 1.3.0의 프로젝트 로컬 PATH·DB 설정으로 Git 상태 압축과 gain 조회를 사용했다.
- 18:19:59 KST의 관리 채팅 본 턴 사용량 차분은 입력 17,360,184, 출력 33,308, 합계 17,393,492토큰이다. 캐시 입력 17,090,688과 추론 출력 13,409는 각각 입력과 출력에 포함된다. 하위 세션과 이후 사용량·비용은 이 값에 합산하지 않았다.
- [반응형 결과](../../outputs/cinematic-intro/responsive.json), [운영 경로](../../outputs/cinematic-intro/routes.json), [재생 시간](../../outputs/cinematic-intro/duration.json), [모델 증거](../../outputs/cinematic-intro/models-usage.json), [수명주기 검토](../../outputs/cinematic-intro/lifecycle-review.txt)는 Git 제외 로컬 산출물이다.
- [데스크톱 초기](../../outputs/cinematic-intro/desktop-initial.jpg), [입력 중](../../outputs/cinematic-intro/desktop-typing.jpg), [입력 완료](../../outputs/cinematic-intro/desktop-hold.jpg), [확대 중](../../outputs/cinematic-intro/desktop-zoom.jpg), [도착](../../outputs/cinematic-intro/desktop-arrival.jpg), [모바일 초기](../../outputs/cinematic-intro/mobile-initial.jpg), [모바일 도착](../../outputs/cinematic-intro/mobile-arrival.jpg)을 저장했다.

시작 HEAD는 `558a43a5dc1ba10de6d5499a34ddef190f783a9e`다. 시작부터 있던 `package-lock.json` 변경은 보존하고 커밋에서 제외했다. 사용자 미커밋 변경 때문에 fetch 후 pull은 생략했다. Push·운영 배포는 0건이며 로컬 미리보기 서버를 유지한다. 최종 디자인 승인은 사용자 확인 후 결정한다.

로컬 구현 커밋은 `7bd72c1`(레퍼런스 에셋), `9c8e47b`(카메라 좌표·회귀 검사), `ac00a83`(작동하는 홈 인트로)다. 이 보고서와 인수인계는 별도 문서 커밋으로 기록한다.
