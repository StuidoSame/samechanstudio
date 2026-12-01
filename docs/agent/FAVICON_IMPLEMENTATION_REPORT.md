# Official Favicon — 검증 및 인수인계

2026-12-01 KST · **`WEBSITE_FAVICON_PARTIAL`**

공식 라벤더 오비트 이미지를 favicon 세트와 SSR metadata에 연결했다. 소스·빌드·서버 응답은 검증했지만, 브라우저 탭 픽셀과 실제 Chrome/Edge/Firefox/Safari·모바일 표시를 확인할 수 없어 전체 플랫폼 상태는 `PARTIAL`이다.

## 자산과 구현

- 제공 원본 `빛나는 라벤더 오비트 로고.png`는 1284×1225 RGBA sRGB, 912,891 bytes, SHA-256 `21ACD935890ACA18A193D99327EF262AA177932F1B66B970D1F54920E6978157`. `assets/branding/same-studio-orbit-master.png`는 원본과 byte-identical이며 public 자동 로드 경로 밖에 둔다.
- 원본 alpha 투명 픽셀 867,557개, alpha>0 705,343개. alpha≥16 본체·별 두 component는 각각 620,890 / 20,643px. 파생본에서는 max alpha≤2이고 alpha≥3에서 8px 초과 떨어진 노이즈만 제거했다: 2,359 components/43,488px, 실제 최대 alpha 2·최소 거리 9. 잘라낸 canvas는 (46,160,1143,959), alpha≥3 artwork bounds (54,168,1127,943)로 8px 여백을 유지했다. Crop 바깥 원본 저알파 픽셀 7,332개(max alpha 1, 최소 거리 11)는 앞의 노이즈 집계와 겹치므로 합산하지 않는다.
- 기존 그라데이션·오브젝트·흰 궤도·별의 foreground RGBA 픽셀을 보존하고 정사각형 canvas에 비율을 유지해 contain했다. 사각형 배경·테두리·문자·별도 디자인을 추가하지 않았다.
- 생성 파일(bytes): PNG 16 647, 32 1,897, 48 3,305, 96 10,174, 192 31,015, 512 181,237; transparent Apple 180 27,852; ICO 16/32/48 PNG frames 5,903. `public/favicon.ico`는 이 ICO와 byte-identical. 기존 `public/assets/favicon/favicon.ico`는 다른 소비자를 위해 유지.
- 최적화 preview `outputs/favicon-review/orbit-v1/orbit-v1-light-dark-16-32-48.png`는 실제 아이콘 크기 미리보기이며 브라우저 탭 캡처가 아니다. 32/48px 식별성 PASS, 16px 전체 심볼은 알아볼 수 있으나 별이 특히 밝은 바탕에서 매우 작아 세부 판독은 PARTIAL.
- 생성 파일은 `public/assets/favicon/orbit-v1/` 아래 versioned 경로에 둔다. 읽기 전용 `FAVICON_LINKS` 7개(ICO, PNG 16/32/48/96, Apple 180, `/site.webmanifest?v=orbit-v1`)를 서버 공통 head에 SSR로 출력한다. Root metadata의 중복 icons/manifest 설정만 제거했고 canonical/OG와 manifest의 나머지 필드는 보존했다. Manifest에는 192/512 아이콘을 연결.
- 기존 Vinext의 absolute production metadata URL 문제가 있어 공식 file-based metadata 방식으로 잘못된 URL을 고치지 못했다. 공통 SSR head 선언으로 처리했다. 기존 ICO는 JSON-LD logo/iPhoneFrame 등 favicon 아닌 사용처가 있어 삭제하지 않았다. 새 dependency·PWA·Service Worker·전역 cache 정책 변경은 0건.
- [Apple Web Clip 문서](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html)의 PNG 아이콘 규격을 확인했다. Android는 [maskable 아이콘 안내](https://web.dev/articles/maskable-icon)에 따라 투명 아이콘을 `purpose: any`로 선언했으며 maskable로 표시하지 않았다. 일반 파비콘과 플랫폼 PNG 모두 투명하게 보존했고 OS가 합성하는 배경색과 홈 화면 표시 결과는 실기기 미검증이다.

## 최종 검증

- 사용자 원본→master byte/hash 일치. Production `dist/client`에 공개 아이콘 9개가 포함되고 source와 SHA-256이 모두 일치했으며 master PNG는 public 산출물에 노출되지 않았다.
- 자산 생성/검사는 Sharp 0.34.5, libvips 8.17.3(기존 Next/miniflare transitive dependency)을 사용했다. 신규 dependency와 lockfile 변경은 없다. Asset tests 6/6, 전체 unit 183/183, SSR 19/19, production build PASS; root TypeScript와 target lint PASS.
- SSR은 root, Support, Privacy, Terms, Delete Account와 5개 Accept-Language 요청에서 동일한 root-relative favicon 링크 7개를 확인했다. canonical/OG를 보존했다. 별도로 IAB에서 실제 다섯 언어를 선택한 뒤에도 동일 링크 집합을 유지했다.
- 실제 IAB에서 다섯 공개 경로의 `outputs/favicon-verification/browser-head.json` DOM 링크와 intro 전후·hydrated locale 안정성을 확인했고 fresh 탭 console error/warning은 없었다. 현재 IAB 미리보기는 실제 앱 화면을 보여준다.
- 로컬 dev HTTP 10개 endpoint는 200, 올바른 content type, 원본 byte 일치를 반환했다. Dev `Cache-Control: no-cache`, ETag와 `If-None-Match` 304를 확인했다. 이는 production cache 정책 확인이 아니다.
- 브라우저 탭 UI와 `/favicon.ico` 자동 탐색 결과는 이 IAB 도구에서 관측할 수 없었다. IAB의 ICO 직접 문서 이동은 경로 정규화 문제로 이미지 decode 증거가 되지 못했다. 별도 native 브라우저 검증은 미실행이며 파일 응답·DOM 선언 PASS를 탭 표시 PASS로 간주하지 않는다.
- 기본 404는 현재 `text/plain` `Not Found`로 HTML head가 없다. root fallback ICO는 배포 산출물에 있으나 404 탭에서의 자동 표시를 직접 검증하지 않았다. 프로젝트에서 Service Worker 등록 소스 참조 검색은 0건이었고 브라우저의 기존 등록 상태는 UNKNOWN.
- 로컬 미리보기 서버는 `localhost:3001` IPv6 loopback에서 유지된다. IAB 현재 탭은 `?intro=full`, 한국어, 창 0개이며 사용자가 확인할 수 있다.

## FAVICON-01–21 검증표

| ID | 결과 | 실제 증거 / 한계 |
| --- | --- | --- |
| 01 제공 PNG 사용 | PASS | master byte/hash가 사용자 원본과 일치 |
| 02 디자인 보존 | PASS | alpha≥3 artwork RGBA 보존, 별·궤도·비율 유지 |
| 03 일반 favicon 투명 | PASS | 파생 PNG/ICO alpha 채널 유지 |
| 04 여백·잔여점 | PASS | 안전 crop·8px guard, 허용 기준 내 detached alpha 노이즈 정리 |
| 05 16px | PARTIAL | 전체 심볼 인식 가능; 별의 세부 식별은 약함 |
| 06 32px | PASS | 정적 light/dark 크기 미리보기에서 마크 식별 |
| 07 48px | PASS | 정적 light/dark 크기 미리보기에서 마크 식별 |
| 08 ICO 다중크기 | PASS | 16/32/48 PNG frame decode·byte 동일 fallback |
| 09 Apple Touch Icon | PASS | 투명 180×180 파일 생성; 실제 iOS 홈 화면은 미검증 |
| 10 Android 웹 아이콘 | PASS | manifest 192/512 파일·연결 확인; 기기 설치 미검증 |
| 11 HTML/metadata 연결 | PASS | 공통 SSR에서 versioned root-relative 7개 출력 |
| 12 중복 선언 | PASS | SSR head에는 선언 7개만; 다른 기존 ICO 사용처는 보존 |
| 13 공개 페이지 전체 | PARTIAL | 지정 5개 route와 locale 5개 검증; head 없는 text/plain 404는 자동 fallback 표시 미검증 |
| 14 밝은 테마 | PARTIAL | 정적 preview만 확인, 실제 browser tab theme 미관측 |
| 15 어두운 테마 | PARTIAL | 정적 preview만 확인, 실제 browser tab theme 미관측 |
| 16 Windows 브라우저 | UNKNOWN | Chrome/Edge/Firefox 실제 tab 표시 미검증 |
| 17 macOS 브라우저 | UNKNOWN | Safari/Chrome/Firefox/Edge 미실행 |
| 18 모바일 브라우저 | UNKNOWN | iOS/iPadOS/Android/Samsung Internet 미실행 |
| 19 캐시 갱신 | PARTIAL | versioned URLs 및 dev ETag/304 확인; production·기존 SW cache 미확인 |
| 20 Production build | PASS | build 성공, dist 공개 아이콘 9개 source hash 일치 |
| 21 기존 디자인/기능 보호 | PASS | 범위는 자산·favicon head·manifest icons; 페이지 본문/제품 UI 변경 없음 |

## Git 및 실행 기록

- 작업 시작 HEAD `f1c50971a12039f3b41711b77714a6823eee8aa1`, `main`, fetch 0/0. 사용자 lockfile 25 deletions는 pull을 생략하고 SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190` 그대로 보존·제외.
- 실제 root 모델은 GPT-6.1 Sol High(`gpt-6.1-sol/high`, 프로젝트 설정 목표 `medium`과 다름). 하위 작업의 실제 모델은 설정 변경 Luna High(`gpt-6-luna/high`), 자산/tests Luna Max(`gpt-6-luna/max`), URL 문제 분석 Sol High(`gpt-6.1-sol/high`), 보고서 Luna Medium(`gpt-6-luna/medium`)으로 각 세션 기록을 확인했다. Token snapshot 2026-12-01 21:47:26 KST는 이어진 root 세션 누적: input 156,678,658 (cached 154,868,224), output 383,674 (reasoning 202,757), total 157,062,332. 이번 작업 사용량이나 청구액이 아니며 비용 UNKNOWN.
- Graft refresh/check: 771 nodes, 1,599 edges, 127 files. `generateFaviconAssets` 실제 심볼 탐색. Deep graph 미생성. Graft turn estimate 7,998 tokens는 도구 추정이지 실제 사용·청구 절감량이 아니다.
- RTK 1.3.0은 새 PowerShell에서 저장소 로컬 PATH를 명시해 실행했다(영구 PATH 변경 없음). 프로젝트 누적 추정 17 commands, input 2.1K/output 917/saved 1.2K, 57.2%; 청구액/절감액 아님.
- Source commits: `5a4db612916e2ec9810f65ebba6ccb02b9690a82` (approved master artwork), `2a27582c4979cec8444ba393bdf75390ed0e106f` (transparent icons/metadata). 기록 시점 HEAD는 두 번째 SHA, `main`, origin 0 behind/2 ahead. 현재 dirty tree는 사용자 `package-lock.json`만이며 hash가 유지된다. Push 0, deploy 0. 문서 handoff는 별도 커밋.

## 남은 검증

1. Chrome/Edge/Firefox/Safari 실제 탭 UI의 light/dark theme 및 이미지 렌더링, Windows/macOS 실기기 검증.
2. iPhone/iPad/Android/Samsung Internet의 탭·홈 화면 아이콘 표시 및 실제 device scale 검증.
3. 404 기본 화면의 implicit `/favicon.ico` 탐색, production cache headers와 기존 browser Service Worker cache 영향 확인.
4. 실제 브라우저 탭 이미지를 관측할 수 있는 도구가 확보되기 전에는 파일 decode·SSR 링크만으로 탭 표시를 완료 처리하지 않는다.
