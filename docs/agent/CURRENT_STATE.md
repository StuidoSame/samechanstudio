# 현재 작업 상태

2026-12-01 KST · `WEBSITE_DESKTOP_UI_REVISION_PARTIAL`

- Desktop UI Revision으로 root 인트로 상시 재생과 all-closed 기본 데스크톱, 6항목 통합 Dock/App SVG magnification, 공통 Top Menu 및 5 locale 메시지를 구현했다. 정책 URL·지원 콘텐츠·앱 데이터·원본 인트로 아트를 보존했다. [상세 결과 및 증거](DESKTOP_UI_REVISION_REPORT.md)
- IAB에서 320×568, 360×800, 390×844, 768×1024, 1024×768, 1280×800, 1440×900, 1920×1080, 3440×1440의 실제 viewport, body overflow 및 Dock containment를 확인했다. 320/1440 창 조작, locale 선택·복구, 직접 route, resize cycle, Contact 초안 복구와 fresh console 0/0을 검증했다. 캡처 backend가 1024px보다 넓은 이미지를 잘라 wide 전체화면 시각검증은 `PARTIAL`.
- Typecheck·target lint·production build 통과. 최종 unit 152/152, rendered HTML 17/17 PASS. Fresh IAB console 0 errors/0 warnings. macOS·iOS·Android·Samsung Internet·실제 touch 및 zoom/keyboard/DPR 검증이 없어 `WEBSITE_DESKTOP_UI_REVISION_PARTIAL` 유지.
- 이번 작업 시작 HEAD `2890ceea6b98a63b6a77f1821119745d3a34dd3a`, `main`, origin fetch 후 ahead 0 / behind 0. 소스 커밋 4개: `cf404ae`, `777ebe8`, `9199074`, `16743a7`; source HEAD `16743a7f05facce2b202543fd6066256d506960d` (origin 대비 4 ahead). 이 보고서 handoff는 별도 문서 커밋 예정. 사용자 `package-lock.json` 25 deletions, SHA-256 `B3F493BAEA65FA829EE7447F6DB783EB799499F2ABF5F9E74EEDB2D73466E190` 유지·제외. Push/deploy 0.
- Graft 구조 refresh/check는 source 완료 시 740 nodes로 통과했으며 Dock 심볼 탐색을 확인했다. RTK·모델·20:31 KST token snapshot 범위는 [보고서](DESKTOP_UI_REVISION_REPORT.md)에 기록.
- 서버 `localhost:3001` IPv6 loopback 유지. IAB override는 reset했고 실제 1440×900 root home 인트로는 완료된 상태.

### 이전 Adaptive First 상태

2026-12-01 KST · `WEBSITE_CROSS_PLATFORM_ADAPTIVE_PARTIAL`

- 기존 [CROSS_PLATFORM](CROSS_PLATFORM.md)에 `CROSS_PLATFORM_ADAPTIVE_FIRST = REQUIRED`를 추가하고 AGENTS·TESTING에 필수 연결했다. 인트로·브랜드·공식 앱 데이터·정책 문구와 ZESTOC 빈 상태를 보존했다.
- 휴대폰·세로 태블릿의 단일 활성 창, 좁은 콘텐츠의 한 열 배치, 여섯 Dock 항목, 실제 workspace 측정과 사용자 preferred bounds 복원을 구현했다. VisualViewport 키보드·pinch 구분, safe area, 입력 취소·실패 fallback과 글자 배율을 보완했다. 수정 후 실제 브라우저 QA는 아직 완료하지 못했다.
- 타입·영향 파일 lint·단위 147개·빌드 HTML 17개·최종 빌드·diff 검사를 통과했다. 요청한 19개 viewport는 Node 상태/기하 회귀로 확인했으며 실제 화면 검사와 다르다. 다섯 로컬 경로 HTTP 200과 중복 없는 viewport-fit=cover 태그를 확인했다. Vinext가 viewportFit 설정만으로 태그를 출력하지 않아 명시적 출력과 회귀 검사를 추가했다. [상세 결과·차단·모델·사용량](CROSS_PLATFORM_ADAPTIVE_REPORT.md)
- 변경 전 IAB 320px Dock 잘림·768px About 잘림을 실측했고 수정 후 9개 IAB viewport를 재검증했다. Windows Firefox 창 선택은 CUA URL 정책 지원 제한으로 중단됐으나 이후 IAB에서 QA를 완료했다. 이전 IAB의 320×568 override는 이후 reset 완료. 실제 macOS/모바일·touch·zoom·DPR·가상 키보드·물리 회전·FPS는 미검증이다.
- [전체 미리보기](http://localhost:3001/?intro=full)와 [데스크톱](http://localhost:3001/?intro=skip)의 기존 서버는 IPv6 loopback `::1:3001`로 유지한다. 실제 관리 모델은 목표 Medium과 다른 Sol High이며 상태 Sol High·UI Terra Medium·검사 Luna Max·문서 Luna Medium을 통합했다. Graft 구조 동기화와 RTK 실행을 확인했으며 deep 의미 그래프는 미생성이다.
- 기록 시점 HEAD는 `23e72039770dbd486cec8358e63cb0085b785e6b`다. 이번 커밋은 `d132891`, `3fbd25b`, `6f8c7ef`, `4430e1c`, `23e7203`이며 인수인계는 별도 문서 커밋이다. 기존 사용자 `package-lock.json`의 내용·해시를 보존·제외했다. fetch 후 pull은 미커밋 변경 때문에 생략했다. Push·배포는 0건이며 최신 HEAD는 `git rev-parse HEAD`로 확인한다.
