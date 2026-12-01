# Dual Store 통합 보고서

2026-12-01 KST · `WEBSITE_DUAL_STORE_PARTIAL`

## 결과와 저장소 상태

기존 6개 데스크톱 창 시스템을 유지하고 앱 상세용 공통 Store Window를 추가했다. Dock 앱과 Apps 목록에서 앱 상세를 열고 한 창 안에서 App Store와 Google Play를 전환한다. OS 종류에 따라 스토어 탭을 숨기지 않는다. 두 스토어 모두 실제 공개 등록 자료 또는 확인 상태를 표시하고, 검증된 출시에만 공식 다운로드 링크를 노출한다. 미확인 데이터는 추정하지 않는다. ZESTOC은 두 플랫폼 모두 출시 예정이며 다운로드 링크가 없다. 기존 디자인과 앱 목록은 유지했다.

저장소 시작 상태는 `main`, 시작 HEAD `a642a871b358601d4df2ea4bcf13d46381b9e55d`, origin fetch 기준 ahead 8 / behind 0이었다. 기존 lockfile 미커밋 변경 때문에 pull은 생략하고 자동 stash/reset 없이 안전한 로컬 작업을 진행했다. `package-lock.json`에 있던 사용자 변경 25 deletions, SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190`을 보존했다. Push와 배포는 하지 않았다. 소스·정리 커밋은 `bba2eb2266340bade950e0880aa525ee805ebabf`, `b57249b44cceb51b56835ccb66505d8437359a47`, `d6a21e496afa46f818c23d68aee23a9d278692b2`이다. 기록 시점 HEAD는 마지막 정리 커밋이며 이 보고서의 인수인계 커밋은 별도로 남긴다. 이후 `6d237d6c2eb5824822fd3e854b1e2c1561950191`에 인수인계를 남겼다. 최종 이미지 품질 보완은 `fix(store): refresh declared high-resolution Play screenshots`로 별도 기록하며 이 보완 기록 시점 HEAD는 `6d237d6c2eb5824822fd3e854b1e2c1561950191`이다. 최신 HEAD는 `git rev-parse HEAD`로 확인한다.

## 앱별 등록 상태

`published`는 공개 스토어 등록을 확인하고 검증한 URL이 있다는 뜻이다. `unverified`는 미출시 단정이 아니며 현재 확인 가능한 등록 자료가 없다는 뜻이다. `coming-soon`은 출시 예정으로 확인된 상태다.

| 앱 | App Store | Google Play |
| --- | --- | --- |
| Mapary | [6760998507](https://apps.apple.com/kr/app/mapary-%EC%A7%80%EB%8F%84-%EA%B8%B0%EB%B0%98-%EB%A9%94%EB%AA%A8%EC%95%B1/id6760998507?uo=4) · published | [com.samechan.Locary](https://play.google.com/store/apps/details?id=com.samechan.Locary&hl=ko&gl=KR) · published |
| Pulto (`runtronome` 내부 ID) | [6762429079](https://apps.apple.com/kr/app/pulto/id6762429079?uo=4) · published | [com.samestudio.Runtronome](https://play.google.com/store/apps/details?id=com.samestudio.Runtronome&hl=ko&gl=KR) · published |
| EVRUNE | [6766725193](https://apps.apple.com/kr/app/evrune/id6766725193?uo=4) · published | unverified |
| TOCOBI | [6782831874](https://apps.apple.com/kr/app/tocobi/id6782831874?uo=4) · published | unverified |
| SKKOO | [6791977588](https://apps.apple.com/kr/app/skkoo/id6791977588?uo=4) · published | unverified |
| Teru Bozu | [6789223358](https://apps.apple.com/kr/app/terubozu-%ED%95%98%EB%8A%98%EC%9D%98-%EC%95%84%EC%9D%B4/id6789223358?uo=4) · published | unverified |
| WAESSEUM | unverified | [com.samestudio.waesseum](https://play.google.com/store/apps/details?id=com.samestudio.waesseum&hl=ko&gl=KR) · published |
| ZESTOC | coming-soon | coming-soon |

등록 자료 출처는 [앱별 데이터와 동기화 설계](../store-data.md)다. 해당 문서는 Apple 6개 앱의 한국 App Store ID 및 Google Play의 세 패키지를 검증하고 Apple 30개, Google 15개, 총 45개 locale 스냅샷을 정리한다. Google의 공식 공개 페이지는 [Mapary](https://play.google.com/store/apps/details?id=com.samechan.Locary), [Pulto](https://play.google.com/store/apps/details?id=com.samestudio.Runtronome), [WAESSEUM](https://play.google.com/store/apps/details?id=com.samestudio.waesseum)이다. Apple의 공식 공개 페이지는 [Mapary](https://apps.apple.com/kr/app/mapary-%EC%A7%80%EB%8F%84-%EA%B8%B0%EB%B0%98-%EB%A9%94%EB%AA%A8%EC%95%B1/id6760998507), [Pulto](https://apps.apple.com/kr/app/pulto/id6762429079), 그리고 `store-data.md`에 기재한 나머지 네 ID다.

## 실제 데이터와 동기화 한계

- Apple은 공개 Lookup API로 확인한 실제 등록정보를 사용한다. 앱 이름, 개발자, 설명, 아이콘, 버전, 업데이트 정보, 제공되는 평점·평가 수, 국가별 스크린샷 URL을 저장한다. 등록 자료에 없는 필드는 생략한다.
- Google은 각 공식 공개 Play 페이지의 확인된 공개 JSON-LD와 지정된 description/screenshot 마크업을 읽는다. 실제 앱 제목·개발자·설명·아이콘, 페이지가 제공한 평점 정보, 스크린샷만 보관한다. 최종 품질 보완에서 Google 15개 스냅샷을 오류 없이 재확인하여 공개 srcset의 실제 2배 이미지로 갱신했다. 대부분 273×592, Pulto 마지막 이미지는 274×592이며 처음 296px 높이에서 개선됐다. 명시된 가장 큰 선언 크기만 선택하며 URL을 임의로 만들지 않는다. 세 앱 각각 실제 Android 스크린샷 4개를 확보했다.
- Google 데이터에는 이번 수집에서 평점, 평가 수, 버전, 업데이트 날짜와 업데이트 내용이 제공되지 않아 넣지 않았다. 다운로드 수도 내부에 생성하지 않는다. 공개 HTML 구조가 바뀌면 갱신을 실패 처리하고 이전 정상 스냅샷을 유지한다.
- Google Play Developer API는 개발자 계정에 연결된 인증 API다. 공개 사용자용 전체 스토어 목록 API라고 가정하지 않으며 키·서비스 계정·브라우저 인증자료를 사용하지 않는다. 리뷰 API도 공개 평점 합계 대체 수단으로 사용하지 않는다. Google 공개 페이지 파싱은 공식 API 계약이 아니므로 스키마 변경 가능성이 있다.
- 정상 페이지를 내부 iframe에 넣지 않는다. 확인한 Google Play 응답은 `X-Frame-Options: SAMEORIGIN`이었다. Apple 앱 URL 요청은 HTTP 429라 CSP/X-Frame-Options의 정상 응답을 확인하지 못했다. 차단을 우회하지 않고 정적 스냅샷을 내부 창에 렌더링한다.
- 최신 정보는 스냅샷 `fetchedAt`에 표시된 수집 시각으로 구분한다. 방문자마다 외부 스토어를 호출하지 않는다. 동기화 명령은 명시 실행하며 성공 locale만 원자적으로 저장하고 실패 locale의 마지막 정상 데이터를 보존한다.

## 에셋, 언어 및 동작

Apple 공식 스크린샷 원격 세트는 locale마다 Mapary 12장, Pulto 6장, EVRUNE 10장, TOCOBI 10장, SKKOO 14장, Teru Bozu 12장이다. WAESSEUM에는 확인된 Apple 등록이 없어서 기존 Apple 스크린샷 11장을 `local` 출처로 구분하며, 공식 등록 스크린샷으로 표시하지 않는다. Google은 앱별·locale별 실제 Android 스크린샷 4장이다. 로컬 `public/assets/screenshot`에는 Android 전용 디렉터리가 없으므로 Apple 스크린샷을 Android 데이터로 재사용하지 않는다. 스토어 스크린샷은 확대 가능한 내부 갤러리에서 제공한다.

불필요해진 `public/assets/desktop-previews/README.md`와 Mapary/Pulto의 10개 locale WebP 미리보기 파생본을 삭제했다. 삭제량은 11파일 / 337,644 B이며 원본 앱 아이콘, Apple 로컬 스크린샷, 제품 에셋은 보존했다. 삭제 대상은 Mapary와 runtronome 각각 `en`, `ja`, `ko`, `zh-CN`, `zh-TW` WebP 및 README다.

다섯 locale(한국어, 영어, 일본어, 중국어 간체·번체)의 스토어 UI 레이블을 제공한다. 사용자 locale에 스냅샷이 없을 때 문서화된 순서로 fallback한다. storefront locale은 요청 국가·언어이며 원본 앱 번역 언어를 보증하지 않는다. 탭 전환은 같은 창·같은 좌표와 크기를 유지하고 페이지를 새로고침하지 않는다. 링크는 외부 새 창을 강제하지 않고 현재 탐색 문맥에서 해당 공식 스토어로 이동한다.

## 검증 결과

| 구분 | 결과 |
| --- | --- |
| Unit suite | 최종 `outputs/dual-store-unit-final.log`: 206/206 PASS (기존 194 + 데이터 7 + UI 5) |
| Store 대상 suite | `outputs/dual-store-target-tests-quality.log`: 품질 보완 후 12/12 PASS. 두 탭 접근성, 공식 링크, 미확인/출시 예정 링크 부재, 5개 locale 및 reduced motion 검사 포함 |
| 정적 데이터 | Apple 6×5 + Google 3×5 = 45개 스냅샷, 식별자·공식 호스트·수집 시각·이미지 치수 검사 PASS (`docs/store-data.md`) |
| 실제 브라우저 | IAB에서 reload 후 모든 창 닫힘, Dock 6항목 확인. 세 Dock 앱과 Apps의 나머지 다섯 앱을 각각 실행해 두 탭 및 검증된 스토어 URL 확인. 외부 새 탭 없음. Escape/ArrowRight 갤러리 키 동작과 포커스 복귀 PASS. 1280px 창에서 탭 전환 뒤 위치·크기 보존 PASS. |
| Type/Lint/Production build | TypeScript·영향 파일 ESLint·최종 `outputs/dual-store-build-final.log` PASS. Vinext route 정적 분류 Unknown 안내는 남지만 빌드 종료 0 |
| Built HTML | 최종 빌드 후 `outputs/dual-store-ssr-final.log`: 20/20 PASS |
| API 장애 | 실제 저장된 45건을 모든 HTTP 503 응답으로 재검증: updated 0, failures 45, retained 45, JSON 값 동일. 타임아웃·원자적 쓰기·실행 시간 제한은 데이터 단위 테스트 PASS |
| Native/실기기 | Windows 호스트 IAB의 CSS viewport 검증이며 관측 DPR은 1이다. Browser engine/version 및 실제 기기의 DPR은 UNKNOWN이다. 실제 macOS Safari/Chrome, iOS/iPadOS/Android 및 별도 Windows 브라우저, 실제 touch·OS zoom·safe area·가상 키보드 검증은 미실행 |

실제 브라우저 측정에서 1280×800의 Mapary 창 bounds는 탭 전환 전후 `x=67.3684, y=127.9208, width=400, height=290.3594`로 같았다. 최소화→Dock 복원, 최대화→원래 bounds 복원, 닫기→재열기를 수행했다. 320×568 확대 dialog는 x=12.7969, y=28.4063, width=294.3906, height=511.1875로 화면 안에 있었고 이미지 decode 및 object-fit contain을 확인했다. Escape는 기존 데스크톱 키 처리와의 충돌을 고친 후 닫힘·원래 갤러리 버튼으로 포커스 복원을 재검증했다. 방향키로 다음 사진으로 이동했다.

반응형 표본은 320×568, 390×844, 767×900, 768×900, 768×1024, 1024×768, 1280×800, 1440×900, 1920×1080, 3440×1440이다. 실제 innerWidth/Height와 clientWidth가 요청과 일치했고 본문 overflow 없음, 두 탭과 창 컨트롤 containment를 확인했다. 1280px 최대화 Store 콘텐츠는 1100px 상한, 기본 347×893로 viewport override를 복원했다. 최종 Google 확대 이미지의 273×592 decode와 화면 안 dialog, Escape 복원을 다시 확인했다. 1280·320 화면을 실제 캡처로 확인했으나 3440 전체 시각과 실제 기기 검증은 별도다. coarse pointer의 새 버튼 44px 규칙은 CSS에 포함했으며 실제 touch로 확인했다고 주장하지 않는다.

Mapary의 두 스토어를 다섯 locale에서 전환해 실제 지역별 설명·제목·다운로드 레이블·활성 폰트 locale과 overflow 없음을 확인했다. Chinese sourceLocale 자동 판별은 간체/번체를 추정하지 않아 미확인 안내를 표시한다. 전체 앱×locale 모든 화면 조합의 시각 검증은 아니다.

다운로드를 실제 클릭해 같은 탭 ID가 Google Play 공식 Mapary URL로 이동했고 탭 수는 1개였다. 뒤로 이동해 기존 미리보기로 복귀했다. Console에는 작성 중 모듈 연결 과정의 14:02 UTC HMR 오류 3건 이력이 있고 최종 데이터 반영 후 검증에서 신규 오류·경고는 관찰하지 않았다. 초기 창 닫힘·인트로·6개 Dock, About/Contact/정책 내용과 파비콘·폰트 소스는 변경하지 않았다.

미리보기는 기존 `http://localhost:3001/?intro=full` 서버를 재사용한다. 별도 서버·외부 배포는 시작하지 않았다.

따라서 상태는 `WEBSITE_DUAL_STORE_PARTIAL`이다. 네이티브 OS·실제 모바일 적응형 검증이 남았고 Apple iframe 응답은 429로 확인 불가다. iframe 허용 여부는 구현 전제가 아니며 현재 구현은 iframe을 쓰지 않는다.

## 실행·모델 기록

- 실제 호출 조합은 역할 세션 메타데이터 기준 관리 `gpt-6.1-sol/high`, UI `gpt-6.1-terra/medium`, 단순 반복 `gpt-6-luna/high`, 정보 수집/문서 `gpt-6-luna/medium`, 복잡 분석 `gpt-6.1-sol/high`로 보고되었다. 검사 역할 `gpt-6-luna/max`도 실제 turn_context에서 확인했다. 프로젝트 관리 기본 설정은 `gpt-6.1-sol/medium`이지만 이미 열린 관리 세션 actual은 high이므로 medium 실행으로 보고하지 않는다. 설정 파일만으로 actual을 추정하지 않는다.
- Graft와 RTK의 절감치는 도구 추정치이며 실제 토큰 계량이 아니다. 역할별 Graft 추정치는 관리자 제공 집계(관리자 17,294, Luna Medium 272,975, Sol High 245,185, Luna High 6,857, Luna Max 65,168; Terra Medium `UNKNOWN`)를 그대로 표시한다. 수치는 이번 작업의 제공자 토큰 비용으로 해석하지 않는다.
- RTK 1.3.0은 새 PowerShell 세션의 PATH를 수동 설정한 뒤 21개 명령에서 프로젝트 누적 57.9% / 약 1.6K 토큰 추정치를 보고했다. 이 또한 현재 작업만의 절감이나 제공자 토큰 사용량이 아니다. 이 수치와 아래 실행 로그 토큰은 다른 측정이다.
- Graft 구조 check는 858 nodes / 1814 edges / 137 cards로 OK이며 deep meaning layer는 만들지 않았다. 제공된 역할별 Graft 추정 합계는 약 607,479 tokens다. 같은 소스를 여러 번 전체 읽는 가정이 중복되는 도구 추정치이며 과금 절감 실측이 아니다.
- Push·배포는 0건. `package-lock.json`만 사용자 변경으로 남으며 위 SHA-256이 같다.

### 실행 로그 토큰 스냅샷

2026-12-01 22:54:54.625 KST 사용자 요청 이후 세션별 `total_token_usage` 누적 차이이다. 관리자는 23:23:58.344 KST 시점, 하위 세션은 각각 마지막 완료 이벤트 시점이다. 이후 최종 정리 호출은 포함하지 않는 중간 스냅샷이며 유일 텍스트 길이나 청구액이 아니다. Cache input은 input의 부분집합, reasoning output은 output의 부분집합이다.

| 실행 세션 | 실제 모델/추론 | total_tokens 차이 |
| --- | --- | ---: |
| 관리 | gpt-6.1-sol/high | 18,228,303 |
| 정보·보고 | gpt-6-luna/medium | 1,679,994 |
| 번역 | gpt-6-luna/high | 529,607 |
| UI | gpt-6.1-terra/medium | 587,131 |
| 데이터·동기화 | gpt-6.1-sol/high | 2,553,303 |
| 테스트 | gpt-6-luna/max | 852,270 |
| 단순 합계 | 세션별 로그 합산 | 24,430,608 |

합산 input 24,306,419 (그중 cached input 23,641,728), output 124,189 (그중 reasoning 51,296), cache write 0. 세션별 카운터를 단순 합산한 측정이며 제공자 계정 집계와의 중복·청구 규칙·실제 비용은 UNKNOWN이다. 이후 호출까지 포함한 최종 청구 사용량을 뜻하지 않는다. 원본 세션 로그나 기기별 경로는 커밋하지 않았다.
