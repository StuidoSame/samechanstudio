# 현재 작업 상태

2026-12-01 KST · `WEBSITE_GOVERNANCE_7_LAYER_PARTIAL`

- 최근 완료 작업은 [7계층 개발 절차](WORKFLOW.md), [7단계 모델 정책](MODEL_ROUTING.md), [초미세 커밋 정책](GIT_POLICY.md)과 [저장소 전용 Codex 기본값](../../.codex/config.toml) 적용이다. 이전 운영 확인은 [PULTO 공개 기록](PULTO_PRIVACY_PRODUCTION_REPORT.md)에 있다.
- 검증 `PASS`는 Markdown 구조·상대 참조·규칙 충돌 검사, 문서 범위 diff, 승인 모델 7개 조합의 CLI 카탈로그 확인, 프로젝트 설정 우선 적용이다. 앱 빌드·브라우저·회귀 검사는 문서와 Codex 설정만 바꿔 `SKIP`했다.
- 모델 환경 `PARTIAL`은 신뢰된 프로젝트에서 Codex `config/read`가 GPT-6.1 Sol Medium을 확인했고, 이미 실행 중인 채팅은 GPT-6.2 Sol High로 기록된 상태다. 새 채팅에서 실제 모델 선택 확인이 남았다.
- Graft `BLOCKED`는 SAME STUDIO MCP 등록이 활성이나 실행 파일이 없어 버전·map·MCP 검증을 시작할 수 없는 상태다. RTK `BLOCKED`는 현재 실행 경로와 프로젝트 연동에서 실행 가능한 RTK를 찾지 못한 상태다. 저장소 전용 Skill은 발견되지 않았으며 실행 환경의 `openai-docs`를 모델 설정 조사에 사용했다.
- Codex 기록 13:31:50 KST 기준 누계는 입력 2,056,648, 출력 16,516, 캐시 입력 1,964,416, 추론 출력 2,525, 합계 2,073,164 토큰이다. 캐시와 추론은 각각 입력과 출력의 일부다. 작업 종료 시점의 토큰·비용과 비교 절감률은 이 기록에서 `UNKNOWN`이다.
- 기록 직전 `main` HEAD는 `519763bef6f5527d706360a2afd9f5d9d0b20fac`다. 인수인계 커밋을 포함한 HEAD는 `git rev-parse HEAD`로 확인한다. [다음 작업](NEXT_ACTION.md)
