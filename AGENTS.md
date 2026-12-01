# SAME STUDIO 개발 지침

[공식 사이트](https://samestudio.kr/)는 앱 포트폴리오와 지원·정책 페이지를 제공한다. 구현의 근거는 현재 코드와 설정이다.

## 모든 작업에 적용

- [WORKFLOW](docs/agent/WORKFLOW.md), [GIT_POLICY](docs/agent/GIT_POLICY.md), [SECURITY](docs/agent/SECURITY.md), [MODEL_ROUTING](docs/agent/MODEL_ROUTING.md)의 공통 규칙을 확인한다. 상세 지침과 Skill은 작업에 필요한 것만 읽는다.
- 디자인, 앱 목록, 스토어 링크, 기존 기능과 사용자 변경을 보존한다. 작업 범위 안에서 수정하고, 되돌릴 수 있는 로컬 작업은 자율 진행한다.
- 현재 코드 탐색에는 [이 저장소의 Graft](docs/agent/GRAFT.md)를 우선한다. [검증](docs/agent/TESTING.md)은 영향 범위와 위험도에 맞춰 실제 결과를 기록한다.
- 변경은 독립적인 로컬 커밋으로 남긴다. **명시적인 요청 없이 push, 원격 브랜치·태그 생성, 배포를 하지 않는다.**
- 데이터 손실·비밀 노출·권한 변경·예상 밖 대량 삭제·운영 변경이 필요하면 해당 작업을 멈추고 영향을 설명한다. `.env` 값과 인증 토큰은 출력하거나 커밋하지 않는다.
- Windows PowerShell과 macOS zsh에서 같은 npm 명령을 유지한다. 저장소에는 기기별 절대경로와 사용자 이름을 넣지 않는다.

## 작업별 상세 지침

| 작업 | 세부 지침 |
| --- | --- |
| 구조·디자인 | [PROJECT_STRUCTURE](docs/agent/PROJECT_STRUCTURE.md), [DESIGN_SYSTEM](docs/agent/DESIGN_SYSTEM.md) |
| 실행·호환성 | [CROSS_PLATFORM](docs/agent/CROSS_PLATFORM.md), [TROUBLESHOOTING](docs/agent/TROUBLESHOOTING.md) |
| 성능 | [PERFORMANCE](docs/agent/PERFORMANCE.md) |

현재 작업의 지시와 상위 실행 환경의 지침이 우선한다. 문서 전체나 소스 전체를 매번 읽지 않는다.
