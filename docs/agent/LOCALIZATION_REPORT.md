# 5개 언어 현지화 감사

2026-12-02 KST · `WEBSITE_LOCALIZATION_5_LOCALE_PARTIAL`

기준 HEAD: `11b9e9c8afb7ac2cb2792a55f3136dc2e13cd2f0`. 시작 main clean/ahead13/behind0, origin fetch와 ff-only pull 성공. 기존 로컬 커밋을 보존했다. 아래 PASS는 실행한 로컬 범위이며 실제 기기·원어민·법적 검토 완료를 의미하지 않는다.

## 변경 결과

- Apps/About/Contact 창·Dock·내부 제목, 사업자 정보의 일반 라벨, 공유 Header/Footer·메뉴·언어 버튼, 인트로 건너뛰기·landmark 접근성 이름을 실제 locale 사전에 연결했다. 브랜드·앱 이름·공식 사업자명·대표자·이메일·URL은 보존했다. 승인된 Privacy/Terms 영문 표지는 `lang=en`으로 구분한다.
- 저장 cookie 또는 Accept-Language에 따라 SSR 본문·html lang·폰트 locale·SEO를 함께 선택한다. 브라우저는 기존 localStorage를 우선 복원하고 cookie에 반영한다. locale 변경으로 창을 재생성하거나 입력·스토어 탭·문서 읽기를 초기화하지 않는다. 중복 폰트 locale 판별/초기화 함수 2개를 제거했다.
- 쿠키가 없는 첫 요청은 이전 localStorage를 알 수 없다. 이 경우 서버는 요청 언어로 응답하고 hydration에서 기존 저장값을 복원한다. 모든 첫 요청에서 잘못된 언어 노출이 절대 없다고 보장하지 않는다. 실제 응답은 `no-store`였으며 서로 다른 언어 응답을 공유 캐시로 재사용하지 않았다.
- 중복·빈 app 쿼리를 Studio로 오인하지 않도록 직접 주소와 내부 라우팅을 일치시켰다. 계정 삭제는 확인된 EVRUNE 범위만 제시하며 EVRUNE 개인정보 링크를 사용한다. 요청 버튼은 메일 작성임을 표시하고 초안 생성 실패 시 완료 상태를 표시하지 않는다. 실제 이메일은 발송하지 않았다.
- 법적 본문은 수정하지 않고 번역 승인 UNKNOWN을 별도 UI로 표시했다. 본문과 일반 안내의 실제 언어를 `lang`으로 구분했다. 날짜의 원문도 보존했다.
- 스토어 ISO 날짜를 UTC 기준 달력 날짜로 표시해 사용자 시간대에 따라 하루가 바뀌지 않게 했다. 공식 원문과 UI의 언어를 분리하고, 언어가 확실한 원문에는 해당 locale 폰트를 적용한다. 불확실한 중국어 원문은 UNKNOWN으로 유지한다.
- 일본어 320px XL에서 긴 Dock 이름 때문에 아이콘 상단이 달라지는 문제를 single layout 정렬 규칙 하나로 수정했다. 여섯 대상과 전체 텍스트를 보존하며 자연스러운 줄바꿈을 허용한다.

## 언어별 검증 결과

| 언어 | 전체 UI 키 | 누락 전→후 | 기존 값 수정 | 신규 키 | 최종 상태 |
|---|---:|---:|---:|---:|---|
| 한국어 | 380 | 0→0 | 8 | 9 | PARTIAL |
| 영어 | 380 | 0→0 | 1 | 9 | PARTIAL |
| 일본어 | 380 | 0→0 | 3 | 9 | PARTIAL |
| 중국어 간체 | 380 | 0→0 | 7 | 9 | PARTIAL |
| 중국어 번체 | 380 | 0→0 | 4 | 9 | PARTIAL |

9개 UI catalog의 scalar schema 경로 수다. 공용 사전의 유지 중인 레거시 키도 포함한다. 배열 인덱스는 `[*]`로 합치며 실제 문자열 leaf는 언어당590개다. 키별 정확한 현재 실행 사용 수는 동적 접근 때문에 UNKNOWN이다. 기존8개 catalog 대비 신규7개와 새 메일 UI catalog2개를 합쳐 언어당9개를 추가했다. 수정은 값 변경 경로 수이며 동일 키를 여러 화면에 연결한 횟수는 더하지 않았다. 원어민 검수는 수행하지 않았다.

기존 값 수정23개는 일반 라벨·용어17개, 일본어 FAQ 접기1개, EVRUNE 메일 작성 범위 메타 설명5개다. 새 키 추가45개와 별도 집계한다. 간체/번체는 각각의 사전을 검토했으며 locale ID와 저장값 `zh-CN`/`zh-TW`를 유지했다.

## 전체 검증 결과

| 항목 | 결과와 실제 범위 |
|---|---|
| 번역 키 누락 | PASS · 기준/현재0; 한국어 fallback을 합치기 전 원본 검사 |
| 빈 값·자료형·placeholder·중복 | PASS · 현재 각각0; 기존 오류도 면제하지 않는 실패 fixture 포함 |
| 하드코딩 | 현재 source live 후보36개를 수동 분류. 실제 화면 일반 라벨 연결 수정; 브랜드·인물·승인 표지·기호·내부 page 식별자·현재 미진입 레거시는 보존. 전체 런타임 텍스트 완전성의 자동 증명은 아님 |
| 번역/용어 | 모델 문맥 검토 및 기존 값23개 수정; 원어민 검토 UNKNOWN |
| 간체/번체 | 별도 사전·메뉴·폰트·저장·직접 진입 PASS. 공식 Han-only 원문 script 식별 UNKNOWN |
| 상단 메뉴 | 5언어 선택·선택 표시·설정 조작·인트로 재시작 없음 PASS |
| Dock/Window | 9개 창과6개 Dock, 번역된 제목·접근성 이름, 최소화/최대화 상태 PASS |
| 글씨 크기/화면 모드 | 4단계×System/Light/Dark×5언어=60/60 PASS(Edge, 1280×720, reduced motion) |
| Mapary | 5언어 화면·공식 스토어 표시·Google Play 탭 보존 PASS |
| PULTO | 5언어 화면·공식 앱 ID 연결·최소화 상태 보존 PASS |
| ZESTOC | 5언어 준비 중 표시·누락 정책 상태 유지 PASS. 출시/스토어 정보 생성하지 않음 |
| Apps | 실제 앱 목록·이름·번역된 일반 UI PASS |
| About | 제목·소개·사업자 일반 라벨·정책 링크·최대화 보존 PASS |
| Contact | 다국어 합성 초안·앱 선택·유니코드 메일 인코딩·복사 stub·언어 전환 보존 PASS; 실제 메일 전송0 |
| Support | 개요·앱 선택·FAQ/reader·읽기 상태·직접 주소 PASS |
| Privacy | 승인된 영문 표지 유지; 일반 UI·reader·범위·원문 lang·직접 주소 PASS |
| Terms | 승인된 영문 표지 유지; 일반 UI·실제 목차·날짜·reader·직접 주소 PASS |
| 계정 삭제 | 두 엔진×5언어×320/1440=20/20; 모바일 XL·배치·메일 작성 라벨·언어 변경 후 입력 유지·검증 오류 PASS |
| 공식 스토어 번역 | 실제 Apple30+Google15=45/45 공식 항목 조회·개발자 식별 PASS. 비스크린샷 데이터 변경0. screenshot 치수 재취득 SKIP; 지역만으로 원문 언어를 확정하지 않음 |
| 법적 번역 | 기존 번역 제공; 검토·승인 UNKNOWN. UI 번역 검사와 별개 |
| 법적 원문/날짜/자산 | 보호 대상579파일 Git 변경0. 원래 계정 삭제 catalog5언어 객체도 기준과 동일 PASS. 새 메일 버튼 UI는 별도 catalog |
| 기존 URL | 최종 SSR27/27, 직접 URL20건, 기존 통합 라우팅50/50·27뷰·화면 비교6·fallback6·legacy .html 쿼리 보존 PASS |
| 언어별 폰트 | 5언어400/700 FontFace 로드·WOFF2 MIME/응답·asset hash PASS. Edge 실제 메뉴 글리프의 CDP custom font 확인. CSS 이름과 다른 KO/EN vendor 내부 이름은 로컬 name table과 대조 |
| 날짜/숫자 | 스토어 날짜의 UTC/Los Angeles/Tokyo 일자 동일 PASS. 법적 표기·버전·식별자·원본 숫자 보존; 불필요한 숫자 변환 없음 |
| 언어 저장/복원 | localStorage+cookie·새 context·차단 localStorage·무효 locale·Accept-Language q값·SSR/hydration 일치 PASS. legacy localStorage-only 첫 요청 제약은 위 설명 참조 |
| Desktop/Tablet/Mobile 크기 | Edge12 viewport 전체9창, WebKit7 대표 viewport PASS. 폼팩터의 CSS/엔진 표본이며 물리 기기 완료가 아님 |
| Windows | 실제 설치된 Edge158.0.4370.45 및 Playwright WebKit27.2 automation PASS |
| macOS/iOS/iPadOS/Android/foldable | 물리 환경·실제 touch/키보드/회전/safe area/OS 및 browser zoom UNKNOWN; Adaptive PARTIAL |
| 접근성 | 표시 이름·label·문서/원문 lang·메뉴·창 control 접근·좁은 화면 검사 PASS. 실제 screen reader 사용자 검증 UNKNOWN |
| 안전 정리 | 기존 번역 키 삭제0, 파일 삭제0/0bytes. 신규 미사용 backToTop 키1개(5언어 정의)는 커밋 전 제거. 구형 중복 폰트 함수2개/25줄 제거. 동적 키·BGM 참조·레거시 소스는 근거 없이 삭제하지 않음 |
| 자동 검사 | test:unit286/286, test:i18n10/10+raw audit PASS, HTML27/27, typecheck·전체lint·Node구문 검사 PASS |
| Production Build | PASS · 마지막 LANG 바인딩과 미사용 신규 키 정리 포함 |
| 실제 브라우저 | Edge 현지화436/436·80PNG·12뷰·직접20·60조합; WebKit 대표114/114·7뷰·일본어320XL 정렬; 별도 계정 삭제20/20 PASS |
| 기존 정상 모션 | Edge147/147·12뷰·93모션·영상·예상 밖 오류0 PASS. locale matrix의 reduced motion 결과와 구분 |
| 운영 사이트 | 읽기 전용5경로 HTTP200. 당시 영어 요청에도 KO SSR이어서 로컬 수정과 구분함. 운영 배포 SHA UNKNOWN; 수정 배포0 |
| 로컬 미리보기 | http://127.0.0.1:3002/ 유지 |
| Git Push/실제 배포 | 각각0 |

Edge12개 크기: 320×568, 360×800, 390×844, 430×932, 844×390, 720×900, 768×1024, 1024×768, 1280×720, 1440×900, 1920×1080, 3440×1440. WebKit 대표7개에는 일본어320×568 XL을 추가했다. 모든 OS×뷰×60조합의 곱을 실행했다고 주장하지 않는다.

## 검사 수정과 증거

초기 실패는 숨기지 않고 `outputs/i18n-audit/`에 보존했다. 기존 provider 호출자의 initialLocale 생략 회귀는 기본값ko로 수정했다. 브라우저 runner는 vendor 폰트 내부 이름, 촬영 후 복원된 PULTO 사전 조건, resize layout 전환 대기, 정상304 재검증, 불필요한 탐색 취소, 이미지/CSS Dock 아이콘 선택을 바로잡았다. 실제 글리프·상태·배치 판정은 유지했다. 기존 통합 runner의 no-JS 앵커 한 차례 timeout은 별도 Privacy/Terms 재현에서 정상 스크롤을 확인했고, 폰트 완료 후 native interaction을 검사하여 최종50/50을 통과했다.

마지막 두 변경은 미사용 신규 키 제거와 계정 삭제 Header의 LANG 연결이다. 최종 빌드에서 HTML·계정 삭제 두 엔진20사례·기존 통합 라우팅을 다시 확인했다. 앞선 Edge 전체/정상 모션 결과를 마지막 빌드 전체 재실행으로 표기하지 않는다. WebKit114검사는 키 정리 후, LANG 변경 전이며 해당 Header 변경은 별도20사례에서 확인했다.

주요 로컬 증거(생성물은 Git 제외):

- `outputs/i18n-audit/static-baseline.json`, `static.json`, `candidate-review.json`: 기준 대비 키·값·후보; 과거 baseline ref는 CLI 기본값이 아니며 명시한 비교 실행에만 사용.
- `edge-final-pass/report.json`, `webkit-verified/report.json`, `visual/`: 실제 UI/폰트/상태·스크린샷. visual의50화면은 최종 CSS 전 추가 탐색이며 Dock 최종 판정은 WebKit114검사의 실제 빌드.
- `delete-ui.json`, `routing-edge-verified/result.json`, `native-edge/report.json`: 최종 관련 회귀와 정상 모션 영상.
- `store-source-audit.json`, `protected-sources.json`, `deletion-source-integrity.json`, `font-internal-names.json`: 공식 원문 조회·원본 보존·폰트 파일 정보.
- `build-final.log`, `unit-final.log`, `i18n-final.log`, `html-final.log`, `typecheck-final.log`, `lint-final.log`, `graft-final.log`: 실제 명령 결과.

## 모델·도구·Git

실제 canonical 세션의 최신 turn_context를 `model-runtime.json`에 제한 추출했다. 기존 root는 `gpt-6.1-sol/high`이며 현재 프로젝트 기본값 변경과 구분한다. 담당은 `gpt-6.2-sol/high`, `gpt-6.2-sol/xhigh`, `gpt-6.1-terra/medium`, `gpt-6-luna/medium`, `/high`, `/max`로 확인했다. 자동 검토 guardian은 작업 담당 모델로 집계하지 않았다. 모든 담당 완료 상태를 확인했고 재위임하지 않았다. Fast 사용자 설정을 보존했으며 실제 제공 tier·전체 입력/출력/추론/캐시 토큰·비용은 UNKNOWN이다.

Graft를 현재 코드 구조·심볼·API·참조 탐색에 우선 사용하고 최종 구조 rebuild와6개 MCP 도구 freshness 검사를 통과했다. deep 의미 요약은 생성하지 않았다. Sites skill의 로컬 저장소 지침을 사용했고 원격 Site 생성·등록·게시하지 않았다. RTK1.3.0 수동 Git 읽기와 gain을 실행했다. 저장소 로컬 DB 누적34명령, 입력약5.2K/출력약2.3K, 자체 추정 절감약2.9K(55.5%)는 이전 작업을 포함한다. 이번 작업의 청구 절감량이 아니며 자동 hook은 UNKNOWN이다.

소스·검증 로컬 커밋:

1. `262f28c` UI 현지화·관련 표시 회귀
2. `0d32d85` 요청 언어·cookie·hydration·메타데이터
3. `16d53e5` 문서/삭제 범위·원문 언어·번역 검토 상태
4. `c94ca41` 스토어 날짜·원문 언어·시간대 검사
5. `3195334` 원본 catalog·후보·브라우저 자동 검사

본 보고서·개발 지침·인수인계는 별도 로컬 문서 커밋에 남긴다. 기록 시점 HEAD는 `3195334`; 최종 HEAD와 clean 상태는 `git rev-parse HEAD`, `git status --short`로 확인한다. 원격 변경은 없다.

## 남은 작업

원어민5언어 문맥 검수, 권한자의 법적 번역 승인, 불확실한 공식 중국어 원문 확인 및 실제 Mac/mobile/foldable·screen reader/zoom 검증이 남았다. 현재 UI 자동 검사 PASS와 이 미검증 항목을 구분하여 PARTIAL을 유지한다. 명시적 요청 전 Push·배포하지 않는다. 신규 UI는 [현지화 원칙](../../app/i18n/README.md)과 기존 `test:i18n`을 사용한다.
