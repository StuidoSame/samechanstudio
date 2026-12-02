# 7단계 모델 라우팅

| 모델 | 추론 수준 | 담당 작업 |
| --- | --- | --- |
| GPT-6.0 Luna (`gpt-6-luna`) | Medium (`medium`) | 지침·기존 상태·로그·Git 확인, 파일 검색, 정보 수집, 보고 요약 |
| GPT-6.0 Luna (`gpt-6-luna`) | High (`high`) | 오탈자·문구·번역, 반복 수정, 규칙이 명확한 문서·설정 변경 |
| GPT-6.0 Luna (`gpt-6-luna`) | Max (`max`) | 확정된 설계에 따른 저위험 기능·컴포넌트 구현, 테스트 작성·확장, 리팩터링 |
| GPT-6.1 Terra (`gpt-6.1-terra`) | Medium (`medium`) | 일반 UI·기능, CSS, 반응형 레이아웃, 인터랙션·애니메이션 |
| GPT-6.2 Sol (`gpt-6.2-sol`) | Medium (`medium`) | 기본 관리 모델. 요구사항·설계·우선순위·영향 분석, 작업 분배, 결과 통합, 검증 범위와 최종 판정 |
| GPT-6.2 Sol (`gpt-6.2-sol`) | High (`high`) | 여러 파일에 걸친 복잡한 구현, 원인 분석·버그 해결, 상태·성능·비동기·프런트엔드/백엔드 연동 |
| GPT-6.2 Sol (`gpt-6.2-sol`) | Extra High (`xhigh`) | 결제·데이터 무결성·Native 연동·인증·권한·개인정보·보안·마이그레이션·고위험 배포·비밀 관리의 판단과 독립 검토 |

## 선택과 검증

- 작업의 위험도와 복잡도를 충족하는 조합을 표에서 선택한다. Luna Max의 판단 범위는 설계가 확정된 저위험 작업이다. 고위험 변경의 품질 기준과 필요한 별도 운영 승인은 [SECURITY](SECURITY.md)와 [TESTING](TESTING.md)을 따른다.
- **GPT-6.0 Luna Max는 허용한다. GPT-6.2 Sol Max와 GPT-6.1 Sol의 신규 호출 및 fallback은 금지한다.** 표에 없는 조합도 선택 대상에서 제외한다.
- 반복 작업은 결정론적 도구를 먼저 활용한다. 위임할 때 추가 비용과 컨텍스트 인계 비용을 고려한다. 실질 작업을 담당 역할에 한 번 위임하고 짧은 명령·조회마다 추가 에이전트를 생성하지 않는다.
- 세션 또는 도구에서 모델 ID와 추론 수준의 지원 범위를 확인한다. 지정 조합을 사용할 수 없으면 필요한 위험도와 검토 요건을 충족하는 승인 조합을 확인한다. 안전한 승인 조합이 없으면 해당 작업을 `BLOCKED`로 기록하고 독립적으로 진행 가능한 작업은 이어간다. 위험도나 품질 요건을 낮추는 fallback은 금지한다.
- 현재 Codex 모델 카탈로그는 `gpt-6.2-sol`에 `medium`, `high`, `xhigh`를 표시한다. 카탈로그 노출은 호출 가능성이나 특정 계정의 entitlement를 보장하지 않으므로 실제 호출을 별도로 검증한다. 신뢰된 저장소의 프로젝트 설정은 새 세션에 기본 조합을 제공하지만 이미 열린 채팅은 자동 전환하지 않는다. 카탈로그, 프로젝트 설정, 실제 활성 세션을 구분해 기록하고 실제 선택을 확인할 수 없으면 `UNKNOWN`으로 둔다. Fast Mode 설정은 사용자 선택을 보존하고 Standard Mode로 강제 전환하지 않는다. [Codex 설정 우선순위](https://learn.chatgpt.com/docs/config-file/config-basic)

## 자동 실행

[AGENTS.md](../../AGENTS.md)의 자동 위임 표와 [.codex/agents](../../.codex/agents/)의 7개 역할 파일을 사용한다. 각 TOML은 `name`, `description`, `developer_instructions`, `model`, `model_reasoning_effort`를 명시한다. 관리자는 역할 이름으로 호출하고 완료 결과를 통합한다. 동시 하위 작업 한도는 2개다. [Codex Custom Subagents 공식 규격](https://learn.chatgpt.com/docs/agent-configuration/subagents#custom-agents)

모델 사용 제한은 지침과 고정된 역할 설정으로 적용한다. 역할 없는 임의 호출을 차단하는 OS 수준의 allowlist는 구성하지 않았다. 실제 호출 기록에서 승인 조합을 대조하고 위반이나 호출 실패는 성공으로 처리하지 않는다.
