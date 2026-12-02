# Rounded typography migration

2026-12-02 KST. 작업 기준 HEAD `602bb259203565dbaafb2b72bb3f54531ef087c5`.

## 범위와 상태

`WEBSITE_ROUNDED_TYPOGRAPHY_PARTIAL`. 지정된 다섯 글꼴의 자체 호스팅 WOFF2, 400/700, 공통 Nunito Latin과 지역별 CJK를 적용하는 작업이다. 기존 locale ID, 번역, 디자인, 창 상태, 글씨 크기 네 단계, 화면 모드 세 가지, 인트로 및 창 모션 계약을 보존한다. Push와 운영 배포는 승인되지 않았고 수행하지 않는다.

## 시작 기준

- 깨끗한 `main`에서 `git fetch origin`과 `git pull --no-rebase --ff-only` 완료, 원격과 동일.
- Node 24.14.1 / npm 11.11.0, Windows. RTK 1.3.0 실제 실행. RTK 추적 기준 데이터 없음. Graft 실제 repo map 성공; 추정 절감 396,005 tokens는 그래프 출력과 전체 파일 비교이며 제공자 청구 절감이 아니다.
- 기존 production build 통과. 기존 Edge smoke 114/114, 다섯 locale 및 위험 viewport 7개 통과. 증거 `outputs/rounded-typography/before/report.json`.
- 기존 배포 폰트 109개 WOFF2와 라이선스 4개, 총 16,825,730 bytes. 기존 `dist/client` 전체 파일 합 936,180,770 bytes(폰트 외 공개 이미지 포함).
- 기존 미리보기의 오래된 에셋 참조 500 및 `vinext start`의 에셋 trailing-slash 404를 확인했다. 현재 저장소의 기존 preview만 재시작하고 Cloudflare 플러그인을 사용하는 `node scripts/with-wrangler.mjs vite preview --host 127.0.0.1 --port 3002 --strictPort`로 정상화했다. 실패한 기준 측정은 성공 증거로 사용하지 않는다.

## 변경 전 네트워크 기준

동일한 Windows Edge, 1440×900, 새 context, locale cookie, 첫 탐색부터 인트로 종료 후 데스크톱 및 font readiness까지 측정했다. 다른 locale의 폰트를 강제로 load하지 않았다. CLS에는 기존 인트로→데스크톱 전환이 포함되며 폰트만의 CLS로 해석하지 않는다. 시간은 네트워크/CPU 통제가 없는 로컬 관측값이다.

| Locale | 폰트 요청 | 폰트 encoded bytes | 전체 resource 요청 | CLS |
| --- | ---: | ---: | ---: | ---: |
| ko | 3 | 551736 | 39 | 0.138749 |
| en | 2 | 27928 | 38 | 0.138758 |
| ja | 3 | 2132336 | 39 | 0.138716 |
| zh-CN | 7 | 293636 | 43 | 0.136003 |
| zh-TW | 3 | 3454848 | 39 | 0.138731 |

측정 원본과 다섯 화면: `outputs/rounded-typography/before/metrics.json`, `desktop-<locale>.png`. 측정 스크립트는 ignored `outputs/rounded-typography/metrics.mjs`.

## 실행 모델 및 남은 플랫폼

구현 담당은 `sol-high` Custom Subagent를 실제 호출했으며 역할 설정은 GPT-6.2 Sol High다. 관리 모델의 실제 ID/추론 수준 및 Fast Mode는 이 세션 도구 결과에서 확인되지 않아 `UNKNOWN`이다. Fast Mode 설정은 변경하지 않았다. 토큰/비용/캐시 계측은 `UNKNOWN`이다.

실제 macOS Safari/Chrome, iOS/iPadOS/Android, 실물 폴더블, OS zoom·가상 키보드·safe area 및 화면 읽기 도구는 현재 환경에서 확인하지 않았다. 브라우저 viewport 및 WebKit 자동화 결과가 있더라도 실기기 PASS로 올리지 않는다. 운영 사이트에는 이 작업의 변경이 배포되지 않았다.

## 언어별 최종 글꼴 검증

| 언어 | 적용 글꼴 | 400 | 700 | 실제 렌더링 | WOFF2 bytes |
| --- | --- | --- | --- | --- | ---: |
| ko | NanumSquareRound | PASS | PASS | Edge CDP PASS | 479300 |
| en | Nunito | PASS | PASS | Edge CDP PASS | 137516 |
| ja | Zen Maru Gothic | PASS | PASS | Edge CDP PASS | 3279332 |
| zh-CN | Resource Han Rounded CN | PASS | PASS | Edge CDP PASS | 11186400 |
| zh-TW | Chiron GoRound TC | PASS | PASS | Edge CDP PASS | 18826224 |

Nunito는 공식 가변 WOFF2를 공유한다. 지역 글꼴의 400/700 bytes는 각각 ko 247228/232072, ja 1611240/1668092, zh-CN 5543560/5642840, zh-TW 9288564/9537660이다. 신규 WOFF2 총 93개, 33,908,772 bytes와 라이선스 5개 22,587 bytes. 모든 지역에서 Latin 샘플은 Nunito로 확인했다. 내부 이름 `Nunito ExtraLight`는 가변 원본의 기본 축 이름이며 CSS 요청 굵기는 400/700이다. 정확한 버전·공식 URL·라이선스/RFN·재생성 방법은 [현행 출처 문서](FONT_SOURCES.md)와 입력·배포 manifest를 따른다.

실제 FontTools 4.69.1로 93개 바이너리를 다시 열어 해시와 cmap을 대조했다. 각 굵기에서 지역별 source union 대비 누락/추가 0개: en 864, ko 12067, ja 7509, zh-CN 30471, zh-TW 45401 코드. 원본의 간체 25개·번체 30개 variation sequence도 각 굵기에 보존했다. 공통 한자 `返 直 令 海 骨`의 지역별 outline digest는 서로 다르다. 자형의 실기기 시각 검증까지 의미하지 않는다. 증거: `outputs/rounded-typography/font-cmap-audit.json`.

정적 UI·정책·스토어·입력 샘플의 14개 그룹×5 locale×2 weight를 검사했다. 일반 UI/정책 문자의 누락 0개. 영어 정책 `→`는 시스템 fallback을 사용한다. 스토어 설명 안에 명시된 일본어·간체·번체 언어명과 About의 한국어 사업자명은 개별 `lang`을 적용한다. 원문 문구·번역·운영 날짜·사업자 정보를 바꾸지 않았다.

## 변경 후 네트워크와 빌드

변경 전과 같은 조건·측정 스크립트. 이 측정은 마지막 Privacy 750→700과 스토어 언어명 태그 보정 전 빌드이며, 해당 수정은 측정한 기본 데스크톱 경로에 영향을 주지 않는다. 최종 빌드는 별도 전체 브라우저 회귀로 검증했다.

| Locale | 폰트 요청 전→후 | encoded bytes 전→후 | 전체 resource 요청 전→후 | CLS 후 |
| --- | ---: | ---: | ---: | ---: |
| ko | 3→2 | 551736→286356 | 39→38 | 0.136856 |
| en | 2→1 | 27928→39128 | 38→37 | 0.140602 |
| ja | 3→2 | 2132336→93768 | 39→38 | 0.138750 |
| zh-CN | 7→3 | 293636→369116 | 43→39 | 0.140615 |
| zh-TW | 3→3 | 3454848→540624 | 39→39 | 0.139604 |

전체 WOFF2 저장 용량은 늘었지만 ko/ja/zh-TW 초기 다운로드는 줄었다. 영어는 400/700 공유 가변 Latin의 크기가 이전 정적 두 파일보다 크고, 간체는 요청 횟수를 줄인 더 큰 문자 조각 때문에 초기 bytes가 늘었다. 일반 콘텐츠와 향후 입력의 문자 지원은 잘라내지 않았다. 폰트 전체를 최초에 내려받지 않으며 다른 CJK 언어를 기본 화면에서 미리 요청하지 않는다. 첫 렌더 시간·폰트별 duration/transfer는 두 metrics.json에 원본으로 기록했으며 통제된 성능 실험이나 개선율로 주장하지 않는다.

새 `dist/client` 전체 파일 합 953,465,140 bytes(최종 빌드, 폰트 외 자산 포함). 신규 폰트는 해시 경로와 `font-display: swap`, 시스템 fallback, 공통 Latin 한 번 preload를 사용한다. 외부 Google Fonts CSS/CDN은 런타임에 요청하지 않는다. 이전 LINE Seed/Noto WOFF2 109개, 라이선스 4개, Noto CSS를 제거했다. 원본 사용자 ZIP은 삭제하지 않았다. 삭제 파일은 아래 부록 및 Git 커밋 diff에서 확인한다.

## 최종 검증

| 검사 | 실제 결과 |
| --- | --- |
| Production build | 최종 빌드 PASS, 기존 middleware deprecation/route classification 안내 유지 |
| TypeScript·영향 ESLint | PASS |
| Unit | 294/294 PASS (폰트 5·인트로 18·스토어 6 포함) |
| 현지화 | 10/10 및 catalog audit PASS |
| 최종 rendered HTML | 28/28 PASS, 모든 직접 route의 Latin preload 한 번 |
| Windows Edge 158.0.4370.45 | 최종 456/456 PASS, 80 screenshots, 12 viewport, 20 direct routes |
| 설정 조합 | Edge 5 locale×4 글씨 크기×3 theme =60/60 PASS,1280×720 reduced motion |
| Windows Playwright WebKit | 최종 114/114 PASS, 7 위험 viewport; macOS Safari로 간주하지 않음 |
| 창 모션 | Edge 167/167, 100 animations, 12 viewport PASS; 마지막 문서 제목/스토어 태그 보정 전 동일 모션 코드 |
| 글꼴 HTTP | 브라우저 검사에서 필요한 요청 200/304·font/woff2,404·런타임 오류·예상 밖 요청 실패 0 |
| CSP·SSR·hydration·직접 URL | 기존 보호 정책 유지, 최종 브라우저/HTML 회귀 PASS |
| 디자인·기능 | 라벤더 배경·아이콘·인트로 이미지·문서 테마·기존 창 모션 코드는 보존; 실제 렌더 스크린샷 검토 |
| macOS·실물 mobile/tablet | UNKNOWN, 대기 |
| Push·배포 | 0건, samestudio.kr 신규 글꼴 적용 확인 안 함 |

증거는 ignored `outputs/rounded-typography/`의 `final-edge/report.json`, `final-webkit/report.json`, `motion-edge/report.json`, `after/metrics.json`과 screenshots다. 최종 Edge에는 각 locale의 400/700 지역 문자와 Latin 샘플에 대해 CDP rendered font를 확인한 결과가 있다. `document.fonts.check()`만으로 PASS하지 않았다. 동일 1440×900 다섯 기본 화면은 `after/desktop-<locale>.png`, 창별 비교 화면은 `final-edge/screenshots/<locale>/`다. 로컬 미리보기: http://127.0.0.1:3002/ .

구현 하위 작업 Graft 추정 410,025 tokens와 관리자 map 396,005의 합은 806,030이며 전체 파일 대비 도구 추정치다. 구조 그래프 build/check PASS, semantic tier는 만들지 않았다. 실제 비용·토큰 절감률은 UNKNOWN이다.

## 로컬 커밋

기능·에셋·정책 8개와 이 보고서/상태 인수인계 1개, 총 9개 로컬 커밋이다. 기록 시점 HEAD는 `b1bf0b4690ff80ecaf80e58195e8d3a809350966`이며 인수인계 커밋 이후 최종 HEAD는 `git rev-parse HEAD`로 확인한다. Git push0건이다.

| SHA | 목적 |
| --- | --- |
| 04ea0fa | Nunito 원본 WOFF2·라이선스 |
| 2458c26 | NanumSquareRound 원본 WOFF2·라이선스 |
| 87e0d8e | Zen Maru Gothic 지역 WOFF2 |
| 32a97c5 | Resource Han Rounded CN 지역 WOFF2 |
| 82982bc | Chiron GoRound TC 지역 WOFF2 |
| 1488304 | 전역 locale·인트로·문서 글꼴 연결, 재생성·검사, 이전 배포 파일 제거 |
| 04eca9f | 사업자 정보의 한국어 언어 태그 |
| b1bf0b4 | 현재 글꼴 정책·공식 출처·재생성 지침 |

## 삭제한 배포 파일

아래 114개는 기존 배포 폰트·고지·CSS이며 사용자 원본은 포함하지 않는다.

- `app/typography/noto-sans-sc.css`
- `public/fonts/licenses/line-seed-OFL.txt`
- `public/fonts/licenses/line-seed-jp-OFL.txt`
- `public/fonts/licenses/line-seed-tw-license.txt`
- `public/fonts/licenses/noto-sans-sc-OFL.txt`
- `public/fonts/line-seed/en/LINESeedSans_W_Bd.woff2`
- `public/fonts/line-seed/en/LINESeedSans_W_Rg.woff2`
- `public/fonts/line-seed/ja/LINESeedJP_OTF_Bd.woff2`
- `public/fonts/line-seed/ja/LINESeedJP_OTF_Rg.woff2`
- `public/fonts/line-seed/ko/LINESeedKR-Bd.woff2`
- `public/fonts/line-seed/ko/LINESeedKR-Rg.woff2`
- `public/fonts/line-seed/zh-hant/LINESeedTW_OTF_Bd.woff2`
- `public/fonts/line-seed/zh-hant/LINESeedTW_OTF_Rg.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-001.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-002.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-003.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-004.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-005.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-006.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-007.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-008.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-009.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-010.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-011.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-012.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-013.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-014.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-015.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-016.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-017.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-018.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-019.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-020.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-021.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-022.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-023.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-024.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-025.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-026.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-027.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-028.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-029.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-030.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-031.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-032.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-033.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-034.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-035.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-036.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-037.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-038.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-039.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-040.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-041.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-042.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-043.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-044.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-045.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-046.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-047.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-048.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-049.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-050.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-051.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-052.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-053.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-054.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-055.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-056.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-057.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-058.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-059.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-060.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-061.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-062.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-063.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-064.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-065.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-066.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-067.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-068.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-069.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-070.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-071.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-072.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-073.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-074.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-075.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-076.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-077.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-078.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-079.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-080.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-081.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-082.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-083.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-084.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-085.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-086.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-087.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-088.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-089.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-090.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-091.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-092.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-093.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-094.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-095.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-096.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-097.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-098.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-099.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-100.woff2`
- `public/fonts/noto-sans-sc/noto-sans-sc-101.woff2`
