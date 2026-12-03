# 현재 웹 글꼴 출처와 관리

SAME STUDIO 웹사이트의 기본은 **Rounded Typography**다. 본문과 폼에 400, 제목과 강조에 700을 쓴다. 영문, 숫자, 영문 앱 이름은 Nunito를 공유하며, 지역 문자와 전각 문장부호에는 해당 언어의 글꼴을 쓴다. 브라우저에는 자체 호스팅 WOFF2만 전달한다.

| 사이트 locale | 글꼴과 버전 | 배포 파일의 공식 출처 | 처리 |
| --- | --- | --- | --- |
| `en` 및 공통 라틴 | Nunito 3.602 | [Google Fonts CSS v32](https://fonts.googleapis.com/css2?family=Nunito:wght@400;700&display=swap), [프로젝트](https://github.com/googlefonts/nunito) | 공식 WOFF2 5개 원본. 두 굵기가 다운로드를 공유한다. |
| `ko` | NanumSquareRound 1.000 | [네이버 웹폰트 CSS](https://hangeul.pstatic.net/hangeul_static/css/nanum-square-round.css), [나눔스퀘어 시리즈](https://campaign.naver.com/nanumsquare_neo/#series) | 네이버의 Regular/Bold WOFF2 2개 원본. CSS 범위에서 Nunito가 제공하는 문자를 제외한다. |
| `ja` | Zen Maru Gothic 1.002 Regular / 1.001 Bold | [Google Fonts의 고정 리비전](https://github.com/google/fonts/tree/92503f07b74eab956c1abf4956fbf46170716caa/ofl/zenmarugothic), [프로젝트](https://github.com/googlefonts/zen-marugothic) | 400/700 TTF를 각각 WOFF2로 변환해 요청 범위를 나눈다. 온라인 배포의 다수 소형 범위 대신 첫 화면과 사이트 본문에 맞춘 범위를 사용한다. |
| `zh-CN` | Resource Han Rounded CN 0.990 | [v0.990 공식 안정판](https://github.com/CyanoHao/Resource-Han-Rounded/releases/tag/v0.990), [CN 배포본](https://github.com/CyanoHao/Resource-Han-Rounded/releases/download/v0.990/RHR-CN-0.990.7z) | 공식 400/700 TTF를 WOFF2로 변환한다. 배포자가 간체 사용자에게 권장하는 CN 변형으로, SC 전체 변형과 달리 한글을 제외한다. |
| `zh-TW` | Chiron GoRound TC 1.002 | [Google Fonts의 고정 리비전](https://github.com/google/fonts/tree/c57a8e82945a6b983ee21e35c1c5360fa71c7fd7/ofl/chirongoroundtc), [프로젝트](https://github.com/chiron-fonts/chiron-go-round-tc) | 지정된 TC 글꼴의 가변 TTF에서 400/700을 추출하고 지역 WOFF2 범위로 나눈다. 이 프로젝트는 Source Han Sans의 HK 변형에서 파생된 Chiron Hei 기반이며, 사이트에는 지정된 Chiron GoRound TC를 `zh-TW`로 연결한다. |

공식 파일의 URL, 고정 리비전, ZIP/7z 내부 경로, SHA-256은 [입력 목록](../../assets/typography/rounded-font-inputs.json)에 있다. [배포 manifest](../../assets/typography/font-manifest.json)는 사용한 에셋의 실제 파일 해시, 크기, 내부 이름, cmap 및 굵기 정보를 기록한다. Nunito WOFF2의 가변 축 기본값은 200이라 브라우저 도구에서 `Nunito ExtraLight`라는 내부 이름이 표시될 수 있다. CSS는 가변 축을 400–700에 연결하며 실제 스타일은 400과 700을 사용한다.

## 라이선스

다섯 글꼴은 각각 배포본에 적용되는 **SIL Open Font License 1.1**을 확인했다. 이 라이선스는 상업용 웹사이트 사용, 복사, 임베딩, 자체 호스팅, 형식 변환, 부분화 및 수정본 배포를 허용한다. 폰트 자체만 판매할 수 없으며, 배포본에 저작권 고지와 전문을 보존하고 수정본에도 OFL을 유지해야 한다. 수정본의 이름은 원본의 Reserved Font Name을 사용하지 않아야 한다. [SIL OFL FAQ](https://openfontlicense.org/ofl-faq/).

- [Nunito](../../public/fonts/rounded/nunito/OFL.txt), [Zen Maru Gothic](../../public/fonts/rounded/zen-maru-gothic/OFL.txt), [Resource Han Rounded CN](../../public/fonts/rounded/resource-han-rounded-cn/OFL.txt), [Chiron GoRound TC](../../public/fonts/rounded/chiron-goround-tc/OFL.txt)의 전문을 해당 공식 리비전에서 받아 바이트 단위로 보존했다. Nunito, Zen Maru Gothic, Chiron GoRound TC의 사용한 배포 라이선스에 지정된 RFN은 없다. Resource Han Rounded의 RFN은 Adobe의 `Source`이며, WOFF2 파생본의 기본 이름은 `Resource Han Rounded CN`이다.
- 네이버 캠페인의 나눔스퀘어라운드 ZIP은 OTF/TTF로 구성되며 별도 라이선스 파일이 없다. [동일 제품의 네이버 공식 라이선스](https://help.naver.com/service/30016/contents/18088)에서 영어 전문과 RFN 목록을 가져와, 글꼴의 2017 저작권 고지와 함께 [배포 사본](../../public/fonts/rounded/nanum-square-round/OFL.txt)에 넣었다. `NanumSquareRound`는 RFN이므로 네이버 공식 WOFF2 바이트와 내부 이름을 그대로 호스팅한다.

## 로딩과 재생성

- SSR과 언어 전환은 기존 `lang` 및 `data-font-locale`을 유지한다. 실제 콘텐츠의 별도 `lang`은 그 문단의 언어를 사용한다. 스토어 데이터의 출처 언어는 현재 UI나 스토어 국가로 추정하지 않는다. 언어 목록의 비활성 항목에는 시스템 글꼴을 사용한다.
- 공통 Latin 에셋만 1회 preload한다. 나머지는 브라우저가 화면에 실제로 쓰는 문자와 굵기에 따라 요청한다. 외부 글꼴 CSS는 운영에서 요청하지 않는다. 파일명의 SHA-256 접두어가 자산 버전을 구분한다. `font-display: swap`과 시스템 후보가 폰트 실패 시 읽기를 유지한다.
- 지역 파일은 첫 화면에 쓰이는 데스크톱 문구·달력 날짜와 요일·지역 문장부호, 나머지 기존 사이트 문자, 추가 입력을 위한 최대 2,200자 범위로 나눈다. `Intl`이 생성하는 CJK 날짜 글자는 정적 번역 파일에서 읽을 수 없어 첫 파일에 명시적으로 포함한다. 현재 번역에 없는 문자도 배포한다. 공통 Nunito가 제공하는 코드는 CSS 지역 범위에서 제거하고, 생성한 CJK WOFF2에서는 실제 중복 글리프도 제거한다. 일본어·간체·번체의 지역 글리프 및 원본이 제공한 변이 선택자 매핑을 유지한다.
- 원본 파일들과 라이선스를 입력 목록의 파일명과 해시에 맞춰 ignored 디렉터리에 준비한다. 나눔 라이선스는 배포 사본을 `nanum-square-round-OFL.txt`로 복사한다. Resource Han Rounded는 공식 7z에서 목록에 지정된 두 파일만 꺼낸다. 변환 환경은 Python 3, FontTools 4.69.1, Brotli 1.2.1이다.

```text
python scripts/build-rounded-fonts.py outputs/rounded-font-input outputs/rounded-font-build
npm run test:font-assets
```

생성기는 빈 staging 디렉터리에 `public/fonts/rounded/`, `app/typography/font-faces.css`, `assets/typography/font-manifest.json`을 만든다. 입력과 재생성한 산출물의 변경을 검토해 셋을 함께 갱신한다. Nunito Latin 파일명이 바뀌면 `RootLayout`의 preload도 같은 URL로 바꾼다. 기존 미사용 shard는 제거한다. 단위 검사와 실제 브라우저의 응답·문자별 렌더링을 확인한다.

이전 라인시드/Noto의 기록은 [당시 글꼴 출처](https://github.com/StuidoSame/samechanstudio/blob/602bb259203565dbaafb2b72bb3f54531ef087c5/docs/agent/FONT_SOURCES.md)와 [당시 manifest](https://github.com/StuidoSame/samechanstudio/blob/602bb259203565dbaafb2b72bb3f54531ef087c5/assets/typography/font-manifest.json)에 보존되어 있다.
