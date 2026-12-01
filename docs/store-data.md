# 스토어 데이터와 갱신

2026-12-01 KST에 공식 공개 응답을 읽어 만든 정적 스냅샷이다. 홈페이지 방문 중에는 외부 스토어 API를 호출하지 않는다. 표시 시각은 각 등록정보의 `fetchedAt`이며 실시간 데이터라는 표현을 사용하지 않는다.

## 등록과 상태

`app/lib/storeCatalog.ts`는 기존 `apps.ts`의 앱 이름·아이콘·색상을 재사용한다. `storeSources.json`은 확인 대상 Apple ID와 Android 패키지만 관리한다. `storeSnapshots.json`은 플랫폼과 조회 locale별 실제 등록정보를 보관한다. 향후 앱은 기존 앱 목록과 확인할 스토어 식별자를 등록하면 같은 resolver와 Store Window를 사용한다.

| 앱 | App Store | Google Play |
| --- | --- | --- |
| Mapary | `6760998507` · 공개 등록 확인 | `com.samechan.Locary` · 공개 등록 확인 |
| Pulto | `6762429079` · 공개 등록 확인 | `com.samestudio.Runtronome` · 공개 등록 확인 |
| EVRUNE | `6766725193` · 공개 등록 확인 | 미확인 |
| TOCOBI | `6782831874` · 공개 등록 확인 | 미확인 |
| SKKOO | `6791977588` · 공개 등록 확인 | 미확인 |
| Teru Bozu | `6789223358` · 공개 등록 확인 | 미확인 |
| WAESSEUM | 미확인 | `com.samestudio.waesseum` · 공개 등록 확인 |
| ZESTOC | 출시 예정 | 출시 예정 |

미확인은 미출시나 스토어 삭제 판정이 아니다. 검증된 스냅샷이 없는 플랫폼은 `unverified`, 사용자에게 미출시로 확인된 ZESTOC은 `coming-soon`이다. `published` 상태에만 검증된 다운로드 URL을 제공한다. 기존 코드에 링크가 있었다는 이유만으로 출시 상태를 확정하지 않는다. `pulto`는 기존 내부 ID `runtronome`의 alias이다.

## 수집한 실제 데이터

Apple은 공식 [Lookup API](https://itunes.apple.com/lookup?id=6760998507&country=kr&lang=ko_kr)를 사용한다. 6개 ID × KR/US/JP/CN/TW = 30개 스냅샷을 확보했다. 제목, 개발자, 설명, 아이콘, 공식 스크린샷 URL과 실제 이미지 헤더의 가로·세로 크기, 버전, 업데이트 내용, 최초 출시일·업데이트일, 평점·평가 수를 저장한다. 개발자 홈페이지인 `sellerUrl`을 지원 페이지로 간주하지 않는다. 실제 응답이 제공하지 않는 항목은 만들지 않는다.

Google은 [Mapary](https://play.google.com/store/apps/details?id=com.samechan.Locary), [Pulto](https://play.google.com/store/apps/details?id=com.samestudio.Runtronome), [WAESSEUM](https://play.google.com/store/apps/details?id=com.samestudio.waesseum)의 공식 공개 페이지를 사용한다. 세 앱 × 다섯 조회 locale = 15개 스냅샷을 확보했다. 공개 `SoftwareApplication` JSON-LD에서 정확한 패키지·개발자를 확인하고 제목, 아이콘, 짧은 설명, 제공된 숫자 평점·평가 수만 읽는다. 전체 설명은 공개 `data-g-id="description"` 요소, 스크린샷은 명시적인 `data-screenshot-index` 이미지 요소에서 가져온다. 페이지의 임의 이미지나 다른 앱 추천 이미지를 사용하지 않는다. 각 앱의 실제 Android 스크린샷 4개와 이미지 헤더의 실제 크기를 확보했다. 최종 품질 보완에서 3개 앱 × 5 locale 15건을 다시 확인하여 공개 srcset의 2배 이미지로 갱신했다. 실제 크기는 대부분 273×592, Pulto 마지막 이미지 274×592이며 원래 296px 높이보다 선명하다. 임의 CDN URL을 만들지 않았고 실제 선언된 URL만 사용했다.

Google JSON-LD에는 이번 수집에서 평점·평가 수·버전·업데이트 날짜·업데이트 내용이 없었으므로 스냅샷에 해당 값을 추가하지 않았다. 공개 페이지의 일부 표시 정보는 고정된 API 필드가 아니므로 추측하지 않는다. 인증된 Publishing API, 서비스 계정, 브라우저 쿠키, 비밀 키는 사용하지 않는다. 이 공개 페이지 추출기는 공식 API 계약이 아니며 마크업이 바뀌면 마지막 정상 스냅샷을 유지하고 실패를 보고한다.

지원·개인정보처리방침 기본 링크 `/support/`, `/privacy/`는 기존 SAME STUDIO 운영 페이지이다. 스토어 API가 제공했다고 주장하는 데이터가 아니며 resolver가 명시적으로 제공하는 로컬 기본값이다.

## 스크린샷과 언어의 출처

- Apple의 locale별 공식 원격 스크린샷 수: Mapary 12, Pulto 6, EVRUNE 10, TOCOBI 10, SKKOO 14, Teru Bozu 12. Apple 응답의 phone/iPad 배열을 구분한다.
- Google은 각 앱·조회 locale별 4개이며 Apple 로컬 자산을 Android 화면으로 대체하지 않는다. 현재 저장소에는 `android` 하위 스크린샷 자산이 없다.
- 공식 스크린샷이 없는 경우에만 기존 `appScreenshots.ts`의 같은 플랫폼 자산을 재사용하며 `screenshotSource="local"`로 구분한다. 서로 다른 플랫폼으로 fallback하지 않는다.
- 각 스냅샷의 `storefrontLocale`은 요청한 지역·언어 조합이다. 해당 조합이 응답의 번역 언어를 보장하지 않는다. 요청한 locale의 스냅샷을 우선하고 없으면 en → ko → ja → zh-CN → zh-TW 순서로 다른 스냅샷을 사용한다.
- `sourceLocale`은 응답 설명의 한글·가나·라틴 문자로 확인할 수 있는 범위만 기록한다. 한자만 있는 응답은 간체/번체를 추정하지 않고 `null`로 남긴다. 동일 스크린샷 URL이 여러 locale에 나타나더라도 실제 번역된 이미지라는 의미는 아니다. `screenshotLocale`도 이 한계를 그대로 유지한다.

## 갱신과 장애 복구

```text
npm run stores:sync
node scripts/store-sync.mjs --check
node --experimental-strip-types --test tests/store-data.test.mjs
```

갱신은 명시적으로 실행하는 개발·빌드 준비 작업이다. 일반 `build`는 네트워크를 요구하지 않고 커밋된 스냅샷을 사용한다. 라이브 갱신 결과는 별도 검토하고 로컬 커밋한다.

요청·이미지 probe는 15초 제한, 전체 실행은 5분 제한이다. Apple Lookup 요청은 최소 3.1초 간격을 둔다. 이미지 probe는 Range 요청과 64KiB 읽기 상한을 사용하며 치수를 확인하면 스트림을 닫는다. 동일 이미지 URL의 치수를 실행 내 캐시한다. 리디렉션·로그인·접근 제한을 우회하지 않는다. 네트워크 접근은 공개 Apple/Google 데이터에 한정한다.

각 locale의 ID·공식 호스트·개발자·응답 구조·실제 이미지 치수를 검증한 뒤 파일을 임시 파일과 rename으로 원자적으로 교체한다. 성공한 locale은 중간에도 저장하며 HTTP 오류·타임아웃·스키마 변경·이미지 오류·시간 예산 초과 시 그 플랫폼/locale의 기존 데이터를 지우거나 덮어쓰지 않는다. 성공·실패·기존 데이터 유지 여부를 로그에 출력하고 하나라도 실패하면 종료 코드 1이다. 성공한 다른 locale 갱신은 보존한다. 실패한 플랫폼을 다른 플랫폼의 데이터로 채우지 않는다.

첫 수집은 Apple 29건 성공, Teru Bozu 일본 1건 타임아웃, Google 15건에서 JSON-LD URL의 slug 경로를 처리하지 못해 실패했다. 파서를 실제 공개 경로에 맞춰 수정한 뒤 실패한 16건만 재시도하여 모두 성공했다. 최종 정적 검사에서 45건을 확인했으며 실제 장애 복구·타임아웃 보존·원자적 교체는 네트워크 없는 단위 테스트로 별도 검증했다.

## iframe 정책 확인

공식 Google Play GET 응답은 HTTP 200과 `X-Frame-Options: SAMEORIGIN`을 반환했다. 외부 사이트에서 전체 Play 페이지를 iframe으로 표시하지 않는다. Apple의 검증된 실제 앱 URL에 대한 GET은 HTTP 429를 반환했고 CSP/X-Frame-Options 헤더가 없어 실제 정상 응답의 iframe 허용 여부는 미확인이다. 이를 iframe 허용으로 해석하지 않는다. 내부 Window는 정적 스토어 데이터로 렌더링하며 iframe이나 정책 우회를 사용하지 않는다.

## 검증 범위

데이터 테스트는 두 플랫폼 상태, ZESTOC, URL allowlist와 ID·개발자 검증, 언어 provenance, 실제 이미지 치수, Google 공개 요소 구분, HTTP 503·타임아웃·실행 예산 초과에서 마지막 데이터 보존, 원자적 파일 교체를 검사한다. `--check`는 네트워크 없이 45개 스냅샷의 식별자·공식 URL·시각·스크린샷 치수를 검사한다. UI·다운로드 동작·실제 OS 및 브라우저 검증은 별도 통합 기록을 따른다.
