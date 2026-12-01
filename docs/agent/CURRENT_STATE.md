# 현재 작업 상태

2026-12-01 KST · `WEBSITE_CINEMATIC_INTRO_LOCAL_READY`

- Phase 1은 제공 라벤더 데스크셋업을 보존한 iMac 장면, 실제 문자 타이핑, 화면 중심 확대, 라벤더 도착 상태까지 구현했다. 다음 메인 화면 연결은 사용자 디자인 승인 후 진행한다.
- [일반 재생 미리보기](http://localhost:3001/?intro=full)와 [OS 모션 설정을 따르는 재생](http://localhost:3001/?intro=replay)을 유지한다. Escape 또는 키보드 Skip introduction으로 기존 홈페이지에 접근할 수 있다.
- 실제 인앱 Chromium의 9개 뷰포트, 모션 감소, 확대 중 resize, 에셋 실패, 입력 복구, 운영 페이지 직접 접근 및 내부 왕복을 확인했다. 일반 재생 약 4.19초, 모션 감소 0.36초였다. Safari·Firefox·실기기와 FPS는 미검증이다.
- 타입·영향 파일 lint·단위 87개·운영 HTML 16개·최종 빌드·diff 검사를 통과했다. 에셋 합계는 65,018바이트다. [상세 검증·모델·사용량·캡처 기록](CINEMATIC_INTRO_PHASE1.md)
- 기존 자동 라우팅을 재사용했다. 관리 채팅은 Sol High, geometry 위임은 Sol High, UI 위임은 Terra Medium이었다. 최종 검토의 새 CLI에서는 실제 Sol Medium이 native sol-high 역할을 호출하고 반환 결과를 통합했다.
- 시작 HEAD `558a43a5dc1ba10de6d5499a34ddef190f783a9e`를 보존했다. 구현 커밋은 `7bd72c1`, `9c8e47b`, `ac00a83`이다. 시작부터 있던 `package-lock.json` 변경은 보존하고 커밋에서 제외했다. 미커밋 변경 때문에 fetch 후 pull을 생략했다. Push·운영 배포는 0건이다. 최신 HEAD는 `git rev-parse HEAD`로 확인한다.
