# Contact Form 구현·검증 보고서

2026-12-02 KST · `WEBSITE_CONTACT_FORM_PARTIAL`

## 변경 범위

- 데스크톱 Contact 양식에서 이름 입력과 상태를 제거하고 문의 대상, 제목, 이메일, 문의 내용 순으로 구성했다. App Registry를 기준으로 10개 선택지를 만들고 마지막에 Etc.를 둔다. PULTO는 정식 앱 ID `runtronome`을 사용하며 같은 앱을 중복 등록하지 않는다. 초기 앱 선택은 비어 있고 안내 옵션은 비활성화했다. Contact로 전달된 Support 앱은 자동 선택되고 Studio 컨텍스트는 Etc.로 연결된다.
- 모든 입력에 5개 언어의 Label·placeholder·오류 안내를 연결했다. 앱별 제목과 회신 이메일을 포함한 고정 수신자 mailto 초안을 생성한다. 제목의 CR/LF를 제거하고 URL 인코딩으로 줄바꿈·Unicode·특수문자를 보존한다. 입력은 브라우저 내 상태에만 있으며 초안을 영구 저장하지 않는다.
- mailto 호출 전에 필수 입력과 이메일을 검사한다. 기본 메일 앱 열기는 요청만 표시하며 발송 완료로 표시하지 않는다. 제목·이메일·본문·앱 선택은 초안 호출 후에도 유지된다. 메일 앱 열기 대체 경로로 문의 주소와 초안 복사를 제공한다.
- 실제 수정은 Contact UI·연결·번역·메일 helper 및 관련 테스트와 Contact 전용 레이아웃에 한정했다. 기존 앱 레지스트리, 운영 주소, Home Contact 소개, 메뉴, Dock, 앱·정책 콘텐츠와 자산은 보존했다. 별도 전체 파일 삭제는 없다.

## 검증 결과

| 항목 | 결과 |
|---|---|
| Contact 폼·목록 | PASS — 이름 필드/상태 제거, 실제 앱 10개와 마지막 Etc., 비어 있는 초기 선택, 모든 입력 필수 |
| 입력·검증 | PASS — 제목·이메일·내용 필수, 잘못된 이메일 안내 및 문제 필드 focus, 입력 중 placeholder 숨김 및 빈 값 blur 후 복원 |
| 메일 초안·보존 | PASS — 고정 수신자, 앱 태그 1개, 제목, 회신 이메일, 본문 줄바꿈·Unicode/특수문자 인코딩; 2,100자 문의 복사 가능; 호출 후 내용 유지 |
| Support 연결 | PASS — Pulto→runtronome, PINI→pini, Studio→Etc.; 기존 3개 Contact 입력 컨텍스트 유지 |
| 다국어 | PASS — ko/en/ja/zh-CN/zh-TW의 Label·placeholder·글꼴 언어 변경 시 입력값과 선택 보존 |
| IAB 적응형 | PASS — Windows 호스트 IAB의 21개 CSS viewport 표본(19개 지정 표본과 767×900, 768×900); 입력 폭·컨테이너·문서 overflow 없음. 320px에서 문의 주소 복사 확인. 창 최소화·닫기/재열기·최대화/복원과 회전/resize에 해당하는 레이아웃 재계산 시 선택·초안 유지 |
| 클립보드 | PASS — IAB에서 초안 및 공식 주소 복사와 실제 클립보드 내용을 확인. 권한 거부/미지원 시 수동 읽기 전용 대체 안내는 코드 검토했으나 런타임 강제 주입 검증은 미실행 |
| 자동화 | PASS — Contact helper 7/7, 영향 테스트 43/43, 전체 unit 232/232, 최종 문구 후 locale/helper 9/9, 최신 빌드 HTML 24/24, TypeScript·관련 ESLint·production build. `outputs/contact-unit-final.log`, `outputs/contact-locale-final.log`, `outputs/contact-html-final.log`, `outputs/contact-build-final.log` |
| 운영 경로 회귀 | PASS — 메인·Support·Privacy·Terms·Delete Account 200, 기존 세 `.html` 별칭 301; 8/8 관측. `outputs/contact-route-audit.json` |
| 독립 보안 검토 | PASS — 112개 앱/악성 문자열 조합과 긴 Unicode 초안 검증; 수신자·header/query·고립 surrogate·줄바꿈·길이 무손실 |
| 콘솔 | PASS — 최종 관찰 오류 0, 경고 0 |
| 메일 앱 호출 | BLOCKED — IAB 브라우저 보안 정책이 mailto 탐색을 차단해 실제 작성 화면과 필드 전달은 검증하지 못함. 사용자 거부가 아니며 우회하지 않았다. 브라우저는 localhost에 남았고 양식 내용은 유지됨 |
| 실제 발송·수신 | NOT_RUN / UNKNOWN — 메일을 보내지 않았으며 수신도 확인하지 않음. 사용자 메일 앱에서 테스트 필요 |
| 네이티브 적응형 | UNKNOWN — 실제 macOS·Windows 기본 메일 처리기, iOS/Android 터치·안전 영역·키보드, 실제 브라우저 확대 검증 미실행. IAB DPR=1, 브라우저 엔진 버전 UNKNOWN |

브라우저에서 메일 앱 호출이 가능한지 검증되지 않았으므로 최종 상태는 `WEBSITE_CONTACT_FORM_PARTIAL`이다. 사용자는 실제 기기에서 메일 작성 화면이 열리고 주소·제목·본문이 전달되는지 확인해야 한다. 실제 발송 및 수신 확인은 별도다.

## 저장소·실행 기록

- 시작 HEAD `64185816d05d5f28365a3216e191587d36eae60b`, `main`; fetch 성공 후 ahead 7 / behind 0. 사용자 `package-lock.json` SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190`, 25 deletions 보존. dirty tree 때문에 pull 생략.
- 로컬 미리보기는 기존 실행본을 유지했다. 브라우저는 IAB 1280×720, DPR 1. 소스 커밋은 `138cfd4`(양식·번역·초안·테스트), `604d052`(Support 앱 컨텍스트), `26c3105`(Contact 기본 공간)이며 소스 checkpoint HEAD는 `26c3105`다. 이 인수인계는 별도 네 번째 로컬 커밋이며 최종 SHA는 Git에서 확인한다. 작업 트리는 기존 사용자 lockfile만 남기는 상태로 검증한다.
- Git push와 배포는 0건. 제출하지 않은 사용자 입력 및 합성 시험 텍스트는 이 보고서에 기록하지 않았다.

## 목록·구현 및 확인 범위

실제 문의 대상은 Mapary / PULTO / EVRUNE / TOCOBI / SKKOO / Teru Bozu / WAESSEUM / ZESTOC / PINI / PEPESNAP이며 마지막에 `Etc. (기타)`가 있다. `DOCUMENT_APPS`에서 Studio를 제외해 자동 구성하고 Studio 문의는 Etc.로 전달한다. 확인된 앱을 중복 하드코딩하지 않았다. 12개 option 중 첫 안내는 비활성 빈 값, 나머지 11개 실제 선택 동작을 확인했다.

메일 전송 API나 서버를 추가하지 않았다. 입력한 이메일은 본문의 회신 주소이며 실제 발신 계정을 바꾸지 않는다. 수신자는 `contact@samestudio.kr`로 고정하고 subject/body 두 query만 URL 인코딩한다. 같은 앱 이름을 제목 앞에 이미 쓴 경우 태그를 한 번으로 정리하며, 본문 중간의 의미 있는 앱 이름은 지우지 않는다. 1,800자 encoded URL은 길이 주의 표시용 기준이며 메일 앱의 보장된 제한값이 아니다. 초안을 잘라내지 않고 항상 전체 복사를 제공한다.

이름 state/input/autocomplete, desktop contact.name 5개 locale 키와 타입, 이름을 넣던 helper 본문 및 기존 테스트를 교체했다. Contact 전용 구 CSS를 새 컴포넌트 스타일로 옮겼다. 공통 레지스트리·지원/정책 원문·스토어·에셋·라이선스·Home Contact 코드는 보존했고 전체 파일 삭제는 0개다. Contact의 기본 크기만 기준 좌표계에서 520×680으로 늘리고 기존 workspace clamp/resize를 유지했다. 최대화한 양식은 640px 읽기 폭을 유지한다.

21개 표본은 320×568, 360×800, 375×812, 390×844, 430×932, 844×390, 360×840, 720×900, 600×960, 768×1024, 1024×1366, 1024×768, 1280×720, 1366×768, 1440×900, 1920×1080, 2560×1440, 3440×1440, 3840×2160, 767×900, 768×900이다. 실제 CSS viewport·입력 폭·창 containment·내용 보존을 측정했다. Native select의 옵션 선택은 확인했으나 OS 팝업 자체의 시각은 IAB 캡처로 확정하지 못했다. 실제 터치·가상 키보드·물리 회전/fold·OS/browser zoom을 대신하는 검사는 아니다. 입력은 16px 이상이다. 시험용 초안은 마지막에 지웠고, 한국어·기본 글자·1280×720으로 복원해 빈 Contact 창을 남겼다.

실제 메일 앱 검증에는 computer-use Skill의 `@oai/sky` 목록 조회를 사용했고 호스트의 기존 mailto handler 등록도 읽기 전용으로 확인했다. 등록은 작성 화면 실행 증거가 아니다. IAB가 mailto 탐색을 차단한 뒤 다른 앱·브라우저·실행 명령으로 우회하지 않았다. 메일 발송 0건이며 실제 작성 화면/자동 입력 전달은 BLOCKED, 발송·수신 시험은 PENDING_USER_TEST이다. 현재의 보안 경계는 사용자 동의만으로 자동화 우회하지 않는다.

## 실제 모델·도구·측정

프로젝트 기본 설정은 `gpt-6.1-sol/medium`, 실제 기존 관리 세션 `turn_context`는 `gpt-6.1-sol/high`다. 사용자에게 수동 전환을 요구하지 않았고, 호출 결과를 통합했다. Sol Max 및 승인되지 않은 fallback은 사용하지 않았다. 설정을 실제 실행으로 보고하지 않는다.

요청 시작 2026-12-02 00:35:32.437 KST 이후의 세션별 `total_token_usage` 누적 차이다. 관리 스냅샷은 00:50:13.748 KST이며 하위 세션은 각 마지막 완료 토큰 이벤트다. 이후 마무리 호출은 제외한다.

| 실행 역할 | 실제 모델 / 추론 | total_tokens 차이 |
|---|---|---:|
| 관리·통합 | gpt-6.1-sol / high | 15,318,565 |
| 조사·보고 | gpt-6-luna / medium | 1,115,376 |
| 번역 | gpt-6-luna / high | 393,593 |
| 초안·검사 | gpt-6-luna / max | 4,218,451 |
| 양식 UI | gpt-6.1-terra / medium | 1,131,819 |
| 독립 보안 검토 | gpt-6.1-sol / xhigh | 1,547,953 |
| 세션 카운터 단순 합계 | 최종 청구량 아님 | 23,725,757 |

Input 23,640,568(그중 cached input 23,234,048), output 85,189(그중 reasoning 41,750), cache write 0이다. 캐시·추론은 각각 입력·출력의 부분집합이다. 실제 계정 집계·중복 청구 규칙·비용은 UNKNOWN이다. 원본 대화나 기기별 경로는 커밋하지 않고 metadata-only 측정은 ignored `outputs/contact-usage.json`에 둔다.

Graft로 실제 SAME STUDIO 심볼·참조를 탐색했으며 최종 구조 freshness는 OK(921 nodes / 1,999 edges / 145 cards)다. 선택적 deep 의미 manifest는 생성하지 않았다. 제공된 추정 절감치는 관리 5,956 / 조사 463,084 / 초안·검사 32,072 / 독립 검토 22,777, 합계 약 523,889 tokens이며 UI/후속 호출의 미집계 범위가 있다. 반복 전체 파일 읽기 가정이 포함된 도구 추정치로 실제 과금 절감이 아니다.

새 PowerShell에서 프로젝트 RTK 1.3.0의 PATH/DB 경로를 수동 설정해 실행했다. Git 원본 1,091자 → RTK 576자, 변경 경로 14/14 보존을 확인했다. 프로젝트 누적 25 commands / 약 2.0K tokens / 55.4%는 이전 작업까지 포함한 RTK 추정치다. 자동 PATH hook이나 이번 작업만의 제공자 토큰 절감으로 보고하지 않는다.

미리보기: `http://localhost:3001/?intro=full`. 기존 IPv6 loopback 서버를 재사용했고 새 서버·메일 서비스·운영 설정 변경은 없다. Push·배포 0건.
