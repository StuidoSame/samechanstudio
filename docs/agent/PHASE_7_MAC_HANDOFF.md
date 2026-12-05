# Phase 7 · macOS 및 물리 기기 인수인계

macOS Safari·Chrome·Firefox, 물리 iPhone·Android·태블릿·폴더블, VoiceOver·TalkBack은 `NOT_TESTED`다. Windows WebKit 27.2와 CSS 뷰포트·터치 에뮬레이션의 결과는 [Phase 7 보고서](FINAL_STABILIZATION_PHASE_7.md)에 있다.

2026-12-05 이후 실기기 확인은 [Phase 9A 후보 전달](#phase-9a-후보-전달)의 버전과 잠금 파일을 기준으로 한다. 아래 과거 Phase별 버전과 SHA는 비교용이다. [최신 후보·빌드 정체성](FINAL_STABILIZATION_PHASE_9A.md#배포-차단-후속--최신-기록) · [실기기 체크리스트](#phase-72-실기기-확인-대기).

## Phase 9A 후보 전달

후보 SHA `9c3eee3a5ed6caf9b335614119995efa9e9e4736`, 선행 SHA `0597d502f7fde99032f9dad809ea82e1905061f1`, 잠금 파일 SHA-256 `e617c784d631d70c9d670c66e49f7e4900c95290156efe6bb64baffdc52f14ca`. `same-studio-9c3eee3.bundle`은 로컬 검증용 증분 번들이다. 이 번들은 선행 SHA를 이미 보유한 저장소가 필요하다. 추적 소스와 문서의 증분을 담고 있으며, 로컬 인증 파일·`node_modules`·사용자 프로필·운영 데이터를 전송 대상에 넣지 않는다. 세 Watch MP3의 객체는 선행 커밋과 같아서 증분에는 없으며, 수신 저장소의 소스 원본은 그대로 둔다. 승인된 기기와 전달 경로를 사용할 때 번들만 복사한다. [Git bundle](https://git-scm.com/docs/git-bundle).

Mac에서 기존 저장소를 열고 `QA_BUNDLE`을 복사한 파일의 실제 경로로 설정한다. 선행 커밋이 없으면 공식 `origin`에서 기준 이력을 먼저 가져온다. 현재 작업과 분리된 새 작업 폴더를 쓴다.

번들 크기는 `218,641 B`, SHA-256은 `05ef81540c14f41cbe58da589b02d7a75c9ef29415f6d13de22ac56b226b0f39`다. 선행 SHA만 넣은 별도 수신 저장소에서 `git bundle verify`와 가져오기를 마쳤고, 복원한 커밋·트리·잠금 파일 해시가 후보와 일치했다. 증거는 `outputs/final-release-closure/bundle-evidence.json`에 있다.

```sh
QA_BUNDLE="$HOME/Downloads/same-studio-9c3eee3.bundle"
shasum -a 256 "$QA_BUNDLE"
git cat-file -e '0597d502f7fde99032f9dad809ea82e1905061f1^{commit}'
git bundle verify "$QA_BUNDLE"
git fetch --no-tags "$QA_BUNDLE" refs/heads/qa-candidate:refs/heads/codex/qa-9c3eee3
git worktree add --detach ../same-studio-device-qa 9c3eee3a5ed6caf9b335614119995efa9e9e4736
cd ../same-studio-device-qa
git rev-parse HEAD
shasum -a 256 package-lock.json
npm ci --ignore-scripts
node -p "require('./node_modules/vite/package.json').version"
node -p "require('./node_modules/next/package.json').version"
node -p "require('./node_modules/react-server-dom-webpack/package.json').version"
node -p "require('./node_modules/@vitejs/plugin-rsc/dist/vendor/react-server-dom/package.json').version"
npm run build
node scripts/with-wrangler.mjs vite preview --host 127.0.0.1 --port 3028 --strictPort
```

비교 기준은 Node `24.14.1`, npm `11.11.0`, Vite `8.1.7`, Next `16.5.0`, 직접 RSC `19.2.9`, 내장 RSC `19.3.1`이다. Safari·Chrome·Firefox, iPhone·Android, VoiceOver·TalkBack과 실제 Drum·Rhythm 소리를 [실기기 체크리스트](#phase-72-실기기-확인-대기)로 확인한다. Windows 자동화는 기존 결과를 참고한다. 휴대폰에서 Mac 미리보기가 필요할 경우에는 승인된 신뢰 네트워크와 HTTPS Origin을 별도로 정한다. 이 테스트는 합성 기록으로 진행하며 프로필이나 운영 기록을 복사하지 않는다.

## 동일 소스에서 시작

Windows에서 빌드한 제품 커밋은 `ccd2d3bc5cd419213608aaf2c8f63a3b208a3300`이다. 최종 QA 러너는 같은 제품 소스를 포함한 전달 커밋으로 실행한다. Windows의 `origin/main` 기준 SHA는 `4a6bf68b780d3277d6d7adf495fb11223b1d3ece`다. 테스트 SHA를 `git cat-file -t`와 `git rev-parse HEAD`로 확인한다. 원격 브랜치에 해당 객체가 없으면 승인된 방법으로 커밋을 전달받은 뒤 동일 소스로 검증한다. Git bundle을 사용하려면 소스 전달을 별도로 승인받는다. [Phase 7 기준 및 전달 기록](FINAL_STABILIZATION_PHASE_7.md).

기준 도구는 Node `24.14.1`, npm `11.11.0`, Vinext `0.0.50`, Vite `8.1.6`, Wrangler `4.92.0`이다. 작업 시작 시 시스템·브라우저 버전, lockfile SHA-256 `8a51fe9571d04d3f3a8074a9870b70d92a98d5aec9f0db1c5d4b4cad7ee846bd`, 에셋 파일 상태를 확인한다.

```sh
git status --short --branch
git rev-parse HEAD
shasum -a 256 package-lock.json
node --version
npm --version
npm ci
npm run build
node scripts/with-wrangler.mjs vite preview --host 127.0.0.1 --port 3018 --strictPort
```

설치 후 로컬 [미리보기](http://127.0.0.1:3019/)를 연다. 사내 인증 정보·환경 파일·브라우저 사용자 프로필은 전달 대상에서 제외한다. 브라우저마다 격리된 테스트 프로필을 쓴다. 문서의 실제 링크를 읽기 전용으로 확인하고 Contact 테스트는 발송 전 단계에서 끝낸다.

## 재사용할 자동 검사

아래 명령은 위 미리보기 실행 후 별도 터미널에서 수행한다. WebKit 자동화는 설치된 Playwright 러너를 이용하고 실제 Safari에서 같은 핵심 경로를 반복한다. `--module` 지원 여부는 각 러너의 인자를 확인한다. 저장소 기존 도구 위치 `outputs/tools/dock-playwright`도 사용할 수 있다. 브라우저 실행 환경과 수집한 증거 경로를 결과에 남긴다.

```sh
npm run typecheck -- --incremental false
npm run lint
npm run test:unit
node --test tests/rendered-html.test.mjs
npm run test:i18n
npm run test:font-assets
npm run test:audio
node scripts/verify-unified-desktop-browser.mjs --url http://127.0.0.1:3019/ --engine webkit --no-screenshots --output outputs/stabilization-phase7/mac-unified
node scripts/verify-native-window-browser.mjs --url http://127.0.0.1:3019/ --engine webkit --no-screenshots --no-video --output outputs/stabilization-phase7/mac-window
node scripts/verify-desktop-widgets-browser.mjs --url http://127.0.0.1:3019/ --engine webkit --output outputs/stabilization-phase7/mac-widgets
node scripts/verify-menu-browser.mjs --url http://127.0.0.1:3019/ --no-screenshots --output outputs/stabilization-phase7/mac-menu
node scripts/verify-documents-browser.mjs --url http://127.0.0.1:3019 --engine webkit --no-screenshots --output outputs/stabilization-phase7/mac-documents
node scripts/verify-localization-browser.mjs --url http://127.0.0.1:3019 --engine webkit --smoke --no-screenshots --output outputs/stabilization-phase7/mac-localization
node scripts/verify-drum-browser.mjs --url http://127.0.0.1:3019/ --engine webkit --output outputs/stabilization-phase7/mac-drum
node scripts/verify-games-browser.mjs --url http://127.0.0.1:3019 --engine webkit --output outputs/stabilization-phase7/mac-games
node scripts/verify-2048-browser.mjs --url http://127.0.0.1:3019 --engine webkit --no-video --output outputs/stabilization-phase7/mac-2048
node scripts/verify-rhythm-firefox.mjs --url http://127.0.0.1:3019 --output outputs/stabilization-phase7/mac-rhythm-firefox
node scripts/audit-stabilization-browser.mjs --url http://127.0.0.1:3019/ --mode performance --engine chrome --profile mobile --locale ko --runs 1 --output outputs/stabilization-phase7/mac-performance-ko-mobile
```

## 실제 macOS 비교와 예상 결과

| 재현 조건 | 예상 결과 |
| --- | --- |
| 1440×900, 브라우저 확대 100%, `ko`, 보통 글씨, 다크 및 라이트. 정상·감소 모션에서 홈 접속과 새로고침 | 정상에서 타이핑·확대·인수인계가 약 6.9초이며 확대 중 대상과 레터박스 경계가 이어진다. 감소 모션에서는 빠르게 Desktop에 진입한다. 문서 직접 경로는 인트로 없이 문서 제목과 본문을 제공한다. |
| 포인터로 Dock을 끝에서 끝까지 이동하고 아이콘을 열고 최소화·복원. 제목 막대를 옮기고 크기 조절 중 최소화 | 아이콘 확대가 포인터를 따라간다. Genie의 첫 프레임은 실제 보이는 창 경계에서 시작하며 해당 Dock/메뉴 대상으로 수렴한다. 복원 후 마지막으로 확정한 창 위치와 크기를 확인한다. |
| 위젯 롱프레스·드래그, 다섯 언어와 글씨 가장 크게, 세 외관과 System 외관, 브라우저 확대 | 시계·달력이 독립 이동하고 한 번 확정한 위치를 새로고침 뒤 복원한다. 메뉴·Dock·필수 컨트롤과 창 조작 영역을 사용할 수 있다. |
| 같은 Origin과 프로필에서 시계·달력 이동 또는 같은 2048 보드 갱신. 완료 후 브라우저 닫고 다시 실행 | 각각의 저장이 끝났을 때 독립 위치와 유효 게임 진행·최고 기록을 보존한다. 동일 프로필의 실제 창과 탭 결과를 각각 적는다. 별도 프로필에서는 독립 저장소를 확인한다. |
| Rhythm 실제 플레이, Drum 사용자 입력·메트로놈·녹음 재생·탭 전환 | 초기 배경음과 게임 메뉴 자동 재생이 없고 사용자가 실행한 소리를 들을 수 있다. Rhythm의 노트·판정선과 재생의 정렬, 누르는 동안 레인 강조, 일시정지 후 명시적 재개, Drum과 Rhythm 닫기 후 무음을 확인한다. 물리 스피커·디스플레이를 사용한 관찰인지 기록한다. |
| Safari와 Chrome에서 Mapary·PULTO·ZESTOC·Apps, Contact와 지원·개인정보·약관, 뒤로/앞으로 | 앱 이미지와 각 링크, 스크롤·창 상태·쿼리를 확인한다. Contact 필드 오류·IME·복사·메일 작성 화면을 확인하고 폼 개인정보가 브라우저 주소에 들어가지 않는지 확인한다. |

Windows 기준 화면은 `outputs/stabilization-phase7/` 아래의 창·위젯·문서·게임 스크린샷을 [증거 표](FINAL_STABILIZATION_PHASE_7.md#h-전달과-증거)에서 고른다. 같은 CSS 뷰포트, 로케일, 테마, 글씨 크기, 날짜·시각, 게임 상태를 맞추고 DPR을 각각 적는다. OS 글꼴 안티앨리어싱과 스크롤바의 차이는 별도로 기록한다. 애니메이션은 정상 속도 화면 녹화와 시작·중간·완료 프레임, 실제 재생 시간으로 비교한다. 시스템 설정을 확인하고 OS 설정 변경은 소유자에게 맡긴다.

## 물리 기기 및 보조 기술

- iPhone Safari, Android Chrome, iPad Safari, Android 태블릿과 접근 가능한 폴더블에서 기기·OS·브라우저 버전, CSS 뷰포트·DPR, 입력 방식과 회전을 기록한다. 주소 표시줄 확장·축소, Safe Area, 소프트 키보드, 단일 활성 창, Dock, 롱프레스와 스크롤을 실제로 조작한다. 폴더블은 접힘과 펼침을 각각 검증한다.
- 지뢰찾기 매우 어려움의 36×24 타일, 탭·Long Press·핀치·확대 후 같은 타일의 재입력을 확인한다. 2048 스와이프·빠른 역방향·회전 및 중간 새로고침을 검증한다. Drum과 Rhythm은 실제 멀티터치와 음성을 확인한다.
- macOS·iPhone VoiceOver, Android TalkBack에서 메뉴바·Dock·창 제목과 컨트롤·Contact 오류·문서 읽기·Dialogs·게임 설정·결과의 실제 발화와 다음 포커스 위치를 기록한다. Windows에 검증자가 있다면 같은 체크리스트를 Narrator에 적용한다. 브라우저 접근성 트리 검사와 실제 발화 결과를 각각 기록한다.
- 물리 모바일에 동일 빌드를 제공하려면 장치와 네트워크 접근 범위를 확인한다. 루프백 미리보기의 외부 공개와 방화벽 변경에는 별도 승인이 필요하다.

## Phase 7.1 저장 검증 추가

2026-12-05 KST. 최종 보고서가 들어간 HEAD에서 빌드한다. 검증한 제품 소스 커밋은 `6a6525a2a8e12fd3e5a3310e93e54d41a3f38729`이며 `package-lock.json` SHA-256은 `8a51fe9571d04d3f3a8074a9870b70d92a98d5aec9f0db1c5d4b4cad7ee846bd`다. Node `24.14.1`, npm `11.11.0`, Vinext `0.0.50`, Wrangler `4.92.0`에서 검증했다. `npm ci`와 `npm run build`를 실행한 뒤 포트 `3022`로 미리보기를 시작한다. [로컬 실행 절차](#동일-소스에서-시작).

Windows Edge `158.0.4370.45`·Firefox `161.0.1`·Windows WebKit `27.2`에서 실제 두 탭의 IndexedDB 쓰기와 브라우저 재실행을 검증했다. 아래 자동 검사는 설치된 WebKit 러너를 사용한다. 실제 Safari와 물리 iOS·Android에서는 표의 조작을 반복한다. 저장소를 차단한 환경은 화면의 저장 안내와 기존 확정 데이터 보존을 확인한다. 이전 `localStorage` 값은 최초 접근에 가져오며, 이후 구버전 탭 쓰기는 격리된다. 테스트에는 만든 데이터와 별도 프로필을 사용한다. [Phase 7.1 보고서](FINAL_STABILIZATION_PHASE_7_1.md).

```sh
node scripts/verify-transactional-game-storage-browser.mjs --engine webkit --game-models --rounds 100 --reopen-profile
node scripts/verify-concurrent-game-windows.mjs --engine webkit --url http://127.0.0.1:3022
```

| 실기기 조작 | 확인할 결과 |
| --- | --- |
| macOS Safari의 동일 프로필·Origin 두 탭 또는 두 창에서 2048 보드, 두 Minesweeper 라운드, 같은 결과 재시도, 서로 다른 Rhythm 곡, Drum 설정과 녹음 교체·삭제를 겹쳐 실행 | 한 개의 확정 보드, 유효한 최고 기록, 독립 완료 기록과 설정 필드가 남는다. 동일 실행은 한 번만 집계하고 녹음 충돌 안내가 나타난다. 두 탭 재로드와 Safari 재실행 후에도 확정 데이터가 보인다. |
| iOS Safari·Android Chrome에서 기존 버전 합성 저장을 사용해 첫 실행하고, 탭 전환·백그라운드·회전 뒤 복원 또는 브라우저 재실행 | 로케일의 안내, 기존 데이터 보존, 확정된 최신 보드·기록·녹음 복원을 확인한다. 이전 탭의 쓰기는 기존 키에 남으며 최신 게임 상태는 새 저장에서 복원된다. |
| VoiceOver·TalkBack·Narrator에서 저장 실패 안내와 재시도 조작 | 안내가 전달되고 게임 조작 포커스가 유지되는지 확인한다. 2048의 종료 대화상자에서도 저장 재시도 버튼으로 이동할 수 있다. |

실제 macOS Safari·Chrome·Firefox, 물리 모바일 브라우저와 실제 스크린 리더는 `NOT_TESTED`다.

## Phase 7.2 실기기 확인 대기

Phase 7.2의 검증 대상 HEAD `fa152dc687ebd4c7543c90ef893bc7f45d171a89`의 제품 파일과 잠금 파일로 각 환경에서 `npm ci`, `npm run build`, `node scripts/with-wrangler.mjs vite preview --host 127.0.0.1 --port 3022 --strictPort`를 실행한다. 이번에는 보고·인수인계만 바뀌었다. 이 소스는 Windows 로컬 `main`에 있다. Mac의 소스가 다르면 승인된 소스 전달 또는 승인받은 신뢰할 수 있는 로컬 네트워크를 사용한다. 별도 기기의 `127.0.0.1`은 그 기기 자체를 가리킨다. 실제 모바일 공유 시 사용할 HTTPS Origin, 동일 프로필 조건, 운영 HTTPS와 다른 제한을 기록한다. 로컬 인터넷 공개와 방화벽 변경은 별도 승인 사항이다.

| 확인 환경 | 실제 사용자 조작과 예상 결과 |
| --- | --- |
| Mac Safari·Chrome·Firefox | `ko`, 1440×900 CSS px, 100% 확대에서 DPR·모션·라이트/다크 상태를 기록한다. 대표 창과 정책, 실제 타이핑·Dock 확대·Genie를 정상 속도로 확인한다. Resize 중 최소화가 현재 화면 경계에서 시작하고 복원 뒤 크기·포커스를 유지해야 한다. 키보드·IME·화살표·Escape·닫기 복귀를 확인한다. |
| Mac 실제 오디오 | Drum의 첫 타격·동시 타격·Choke·BPM·녹음 재생, Rhythm의 미리 듣기·D/F/J/K·판정·멈춤·재개를 직접 듣고 맞춘다. 닫은 뒤 소리가 멈춰야 한다. 초기 배경음 요청은 없어야 한다. |
| iPhone·iPad Safari, Android 휴대폰·태블릿·폴더블 Chrome | 실제 터치와 세로·가로, 접힘·펼침, 주소창·Safe Area·소프트 키보드를 확인한다. 한 창을 열고 닫으며 필수 조작이 가려지지 않는지, 위젯의 좁은 배치가 넓은 배치를 덮어쓰지 않는지 확인한다. 지뢰찾기 36×24의 핀치·이동·깃발, 2048 연속 스와이프·병합, Rhythm 멀티터치·롱 노트, Drum 다중 타격과 저장을 실제로 조작한다. |
| 동일 Origin의 저장 | 이전 합성 데이터와 독립 완료·중복·저장 실패·재시도, 탭 종료 후 복원을 확인한다. 이전 앱이 IndexedDB를 읽기 전 버전이면 기존 진행만 표시된다. 같은 Origin과 프로필로 최신 버전에 돌아오면 IndexedDB의 확정 진행이 복원된다. 롤백 중 진행은 기존 저장소에 남으므로 서로 다른 두 보드를 따로 기록한다. |
| VoiceOver·TalkBack·남은 Narrator 발화 | 메뉴·Dock과 창 버튼, 문서·Contact·게임 설정과 결과·대화상자·저장 충돌을 순서대로 찾아 실제 발화와 조작, 다음 포커스 위치를 적는다. Windows Narrator는 이번에 메뉴 설정·문의 창과 오류·게임 선택의 발화 일부를 확인했다. |

Windows 기준은 `outputs/stabilization-phase7-2/chrome-stable-smoke/desktop-final.png`와 Phase 7의 정상 속도 모션 자료다. Safari·모바일·보조기기별 결과에는 기기·OS·브라우저 버전, 실제 CSS 뷰포트와 DPR 및 입력 방식을 기록한다. [Windows 재현 결과](FINAL_STABILIZATION_PHASE_7_2.md) · [기존 Phase 7 증거](FINAL_STABILIZATION_PHASE_7.md#h-전달과-증거).
