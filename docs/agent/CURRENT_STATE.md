# 현재 작업 상태

2026-12-01 KST · `WEBSITE_CROSS_PLATFORM_ADAPTIVE_PARTIAL`

- 기존 [CROSS_PLATFORM](CROSS_PLATFORM.md)에 `CROSS_PLATFORM_ADAPTIVE_FIRST = REQUIRED`를 추가하고 AGENTS·TESTING에 필수 연결했다. 인트로·브랜드·공식 앱 데이터·정책 문구와 ZESTOC 빈 상태를 보존했다.
- 휴대폰·세로 태블릿의 단일 활성 창, 좁은 콘텐츠의 한 열 배치, 여섯 Dock 항목, 실제 workspace 측정과 사용자 preferred bounds 복원을 구현했다. VisualViewport 키보드·pinch 구분, safe area, 입력 취소·실패 fallback과 글자 배율을 보완했다. 수정 후 실제 브라우저 QA는 아직 완료하지 못했다.
- 타입·영향 파일 lint·단위 147개·빌드 HTML 17개·최종 빌드·diff 검사를 통과했다. 요청한 19개 viewport는 Node 상태/기하 회귀로 확인했으며 실제 화면 검사와 다르다. 다섯 로컬 경로 HTTP 200과 중복 없는 viewport-fit=cover 태그를 확인했다. Vinext가 viewportFit 설정만으로 태그를 출력하지 않아 명시적 출력과 회귀 검사를 추가했다. [상세 결과·차단·모델·사용량](CROSS_PLATFORM_ADAPTIVE_REPORT.md)
- 변경 전 IAB 320px Dock 잘림·768px About 잘림을 실측했다. 이후 Windows Firefox 창 선택에서 CUA의 URL 정책 지원 제한으로 UI 조작이 중단됐다. 다른 도구로 우회하지 않았다. 수정 후 UI·실제 macOS/모바일·touch·zoom·DPR·가상 키보드·회전·console·FPS는 미검증이다. IAB의 320×568 override도 중단으로 원복하지 못했다.
- [전체 미리보기](http://localhost:3001/?intro=full)와 [데스크톱](http://localhost:3001/?intro=skip)의 기존 서버는 IPv6 loopback `::1:3001`로 유지한다. 실제 관리 모델은 목표 Medium과 다른 Sol High이며 상태 Sol High·UI Terra Medium·검사 Luna Max·문서 Luna Medium을 통합했다. Graft 구조 동기화와 RTK 실행을 확인했으며 deep 의미 그래프는 미생성이다.
- 기록 시점 HEAD는 `23e72039770dbd486cec8358e63cb0085b785e6b`다. 이번 커밋은 `d132891`, `3fbd25b`, `6f8c7ef`, `4430e1c`, `23e7203`이며 인수인계는 별도 문서 커밋이다. 기존 사용자 `package-lock.json`의 내용·해시를 보존·제외했다. fetch 후 pull은 미커밋 변경 때문에 생략했다. Push·배포는 0건이며 최신 HEAD는 `git rev-parse HEAD`로 확인한다.
