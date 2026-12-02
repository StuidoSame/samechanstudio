# 웹사이트 BGM 제거

2026-12-02 KST · `WEBSITE_BGM_REMOVAL_PARTIAL`

기준 HEAD `199fa4cf9c4847f402bf540ca040b2ad874ce533`, main clean/ahead19/behind0에서 시작했다. origin fetch·ff-only pull은 up to date였고 기존19개 로컬 커밋을 보존했다. 아래 결과는 로컬 빌드 대상이며 운영 배포·캐시 삭제는 하지 않았다.

## 제거 결과

| 항목 | 결과 |
|---|---|
| 전체 BGM | 앱/빌드의 재생 코드·Provider·음원·참조 제거. 음량0/음소거/자동 재생 차단으로 대체하지 않음 |
| 인트로·데스크톱 BGM | 정상 인트로부터 데스크톱·클릭 이후 Audio 생성·play·AudioContext·음원 요청 모두0 |
| 관련 코드 | `app/audio/BackgroundAudioProvider.tsx` 227줄 삭제, RootLayout 연결·공유 오디오·재생 재시도·이벤트·타이머·상태 제거. 빈 app/audio 폴더 정리 |
| 관련 UI | SiteHeader 음악 버튼·divider·tooltip·ARIA·전용 CSS 제거. 나머지3개 설정 버튼과2개 divider 유지, theme 버튼 끝 모서리 연결 |
| 삭제한 음원 | `public/assets/mp3/main.mp3` 1개 및 생성 사본 `dist/client/assets/mp3/main.mp3` 1개, 각각1,578,240bytes. 삭제 전 경로·해시 확인 |
| 중복·다른 음원 | 같은 SHA256의 BGM 사본2개를 제거. 남은 kick/snare/hihat3개는 실제 WatchGroup 드럼 효과음이며 원본/빌드6사본의 해시 보존 |
| 번역 키 | header.turnBackgroundMusicOn/Off: 논리 키2개, 5언어 값10개 및 타입 필드2개 제거. 다른 catalog 변경0·누락/빈값/중복0 |
| 의존성 | 제거0·추가0. BGM은 HTML Audio 기본 API를 사용했으며 전용 npm 패키지가 없었음. dependencies/devDependencies/lockfile 보존 |
| 설정·저장 | BGM 저장 키를 읽거나 쓰는 코드0. 이전 브라우저 값은 무효한 잔여 값으로 남을 수 있으며 일괄 초기화·새 migration은 하지 않음. 언어/글씨/테마·입력/창 상태 보호 |
| 프리로드·캐시 | Provider의 preload=auto 제거. 새 dist657파일에 BGM 자산·식별자 참조0. SW/precache/audio 전용 Cloudflare 설정 없음; 운영 캐시 purge0 |
| 확보 공간 | BGM 음원2사본의 논리 크기 합계3,156,480bytes 제거. Provider 체크아웃 파일6,475bytes 별도 제거. 아래 public/dist 총량 변화와 중복 합산하지 않음; NTFS free-space 증가량은 측정하지 않음. Git 이력과 과거 blob은 보존 |
| 음원 네트워크 | 같은 Edge1440×900 정상 인트로→Mapary 클릭 절차: BGM 요청1→0, encoded body1,578,240→0bytes, ResourceTiming transferSize1,578,540→0bytes |
| 인트로·타이핑·카메라 | 시각 소스·타이밍·이미지 변경0. 기존 Provider만 인트로 상태를 관찰했으며 인트로가 음악을 기다리는 의존성은 없었음 |
| 기존 애니메이션 | Edge 정상 모션147/147·12 viewport·93모션 PASS, 영상 보존 |
| 디자인·기능 | Dock·9개 창·앱/스토어·문서·Contact 등 동결 소스 변경0. 공유 Header만 음악 슬롯 제거. 두 엔진×5언어×320XL/1440 계정 삭제20/20 PASS, 표시·입력 보존 확인 |
| 5언어 | 정적 parity 및 실제 locale 전환/저장·직접 URL 확인. UI schema키380→378, 문자열 leaf590→588(언어당) |
| Desktop/Tablet/Mobile | 두 엔진 각각 desktop +4개 touch CSS 크기·방향 proxy 및 실제 자동화 touch 입력 확인. 물리 OS/기기 검증과 구분 |
| BGM 브라우저 검사 | Edge158.0.4370.45와 Playwright WebKit27.2 각각57개 assertion PASS·실패0·예상 밖 오류0·오디오 요청0. 각각 background visibility1항목 UNKNOWN으로 전체 PARTIAL(종료1) |
| 백그라운드 복귀 | 두 headless 탭과 별도 실제 Edge 창에서도 visible→hidden을 관측하지 못함. headed 재현도 Audio/play/Context/요청0이지만 숨김 상태 자체는 UNKNOWN. 가짜 visibility 이벤트로 통과시키지 않음 |
| 영구 정책 | AGENTS의 WEBSITE_BGM = DISABLED, 사용자 승인 없는 재도입 금지. 앱 기능 오디오·필요한 효과음은 예외 |
| 자동 검사 | 기존 unit286/286, 담당의 새 테스트 포함 전체288/288 PASS. public 전체로 guard 확대 후 관련2/2 재검증. i18n10/10+raw audit, SSR HTML27/27, typecheck·전체lint·Node구문 검사 PASS |
| Production Build | PASS. 음원 파일4→3은 필요한 드럼3개를 남긴 결과이며 BGM은1→0 |
| 실제 모델 | 기존 root gpt-6.1-sol/high; 담당 gpt-6.2-sol/high, gpt-6-luna/medium, gpt-6-luna/max. canonical 세션/turn_context 대조 |
| Fast Mode·토큰 | 사용자 설정 미변경. 실제 제공 tier와 이번 작업의 입력/출력/추론/캐시/청구 토큰·비용 UNKNOWN |
| Git·배포 | 아래 소스3개·검증 및 문서 커밋으로 분리. Push0·원격 브랜치/태그 생성0·실제 배포0 |
| 남은 문제 | 실제 hidden 상태 복귀와 macOS/iOS/iPadOS/Android/foldable 실제 기기 검증이 남아 PARTIAL. 현재 로컬 BGM의 코드/자산 잔존 문제는 확인되지 않음 |

## 용량 비교

동일 저장소의 기존 최종 빌드와 BGM 제거 후 빌드를 비교했다. 각각의 디렉터리 합계이며 압축 전 논리 파일 크기다. 소스 원본과 배포 사본이 중복되므로 이를 하나의 배포 절감량으로 더하지 않는다.

| 범위 | 전 | 후 | 감소 |
|---|---:|---:|---:|
| public 전체 | 573파일 / 936,398,306B | 572파일 / 934,820,066B | 1파일 / 1,578,240B |
| dist 전체 | 660파일 / 940,389,100B | 657파일 / 938,795,985B | 3파일 / 1,593,115B |
| 각 범위의 오디오 | 4파일 / 1,653,483B | 3파일 / 75,243B | BGM1파일 / 1,578,240B |

BGM SHA256: `F06CA9B90DC2BC642E7E6D8E96FFF0740BA48E090BBCF18A890FAD17161D7D3F`. 남은3효과음의 runtime 재생은 현재 Desktop entry에서 노출되지 않으므로 SKIP이며, 코드 참조·파일·합성 fallback과 해시 보존을 별도 확인했다. carousel autoplay는 음악이 아닌 앱 전환이므로 보존했다. 라이선스·폰트·정책 원문/날짜·공식 스토어 데이터도 보존했다.

## 검사 범위와 증거

새 오디오 runner는 Audio/AudioContext와 media.play/source.start를 원래 API에 그대로 위임하면서 계측하며 hook 설치도 확인한다. 정상 인트로,6 Dock 창, 최소화/복원/최대화/닫기, 키보드·5언어·글씨·테마·새로고침, 문서/삭제 직접20건과3 legacy alias, back/forward, touch 및4 viewport proxy를 확인했다. autoplay 정책으로 재생을 막은 결과가 아니다. 이전 BGM 키 접근·storage.clear도0이었다.

루트 재진입과 별도로 실제 `page.reload()`는 두 엔진의 보충 프로브에서 PASS했다. 이전 BGM 설정값false가 남아 있어도 Audio/play/AudioContext/요청0, 일본어·large 글씨·dark 설정을 복원했다. 재사용 runner도 실제 reload 메서드를 사용하도록 반영했다.

초기 runner 실패는 앱의 BGM 잔존이 아니라 시험 중 탐색으로 취소된 RSC 요청 분류와 resize 직후 raw 터치 좌표의 안정성 문제였다. 명시적 시험 탐색 당시 pending이거나 시간·경로·GET fetch 조건이 일치하는 route-data ERR_ABORTED만 별도 기록하고, 실제 레이아웃 전환을 기다린 뒤 locator.tap으로 다시 검사했다. 코드의 오디오 기준을 완화하지 않았다. UNKNOWN hidden 상태는 실패0과 별개로 PARTIAL에 남겼다. 재사용 runner는 필요하면 --headed를 지원하나 표시 가능한 환경에서도 hidden이 관측되지 않으면 UNKNOWN을 유지한다.

로컬 증거는 ignored `outputs/bgm-removal/`에 보존한다: inventory-baseline/after·removed-assets·baseline/after-browser·build-audit·freeze-audit·localization-audit·model-runtime JSON, edge-verified/report.json, webkit/report.json, visible-tab-probe.json, reload-probe.json, native-edge/report.json 및 영상, delete-ui.json/PNG, build/typecheck/lint/html/i18n/audio-policy 로그. 전체288 unit은 담당 세션의 실제 tool_call_output에서 tests288/pass288/fail0을 제한 추출한 unit-agent-receipt.json으로 확인했으며 unit.log에는 앞서 실행한286 결과가 있다. 생성물·기기별 절대경로는 커밋하지 않았다.

Graft를 우선 사용해 실제 BGM 참조와 독립 드럼·carousel을 구분했고 최종 구조 rebuild·6개 MCP 도구 freshness를 검사했다. deep LLM 요약은 생성하지 않았다. RTK1.3.0 수동 version/Git 읽기/gain을 사용했으며 누적 도구 추정치와 실제 청구 토큰은 구분한다. 과거 보고서의 BGM 언급과 부정 검증 문자열은 역사/검사 근거이며 배포 코드 참조로 집계하지 않는다.

소스·검증 커밋: `3c614af` Provider/제어 제거, `8b935cc` 5언어 키 정리, `9a3506d` 음원 삭제, `e87ddd4` 재발 방지 검사. 본 인수인계는 별도 문서 커밋에 남긴다. 기록 시점 HEADe87ddd4, 최종 SHA/clean 상태는 Git에서 확인한다. 미리보기 http://127.0.0.1:3002/ 유지. 사용자 승인 전 BGM 재도입·Push·배포하지 않는다.
