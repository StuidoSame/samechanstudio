# SAME STUDIO 개발 지침

[공식 사이트](https://samestudio.kr/)는 앱 포트폴리오와 지원·정책 페이지를 제공한다. 구현의 근거는 현재 코드와 설정이다.

## 모든 작업에 적용

- [WORKFLOW](docs/agent/WORKFLOW.md), [GIT_POLICY](docs/agent/GIT_POLICY.md), [SECURITY](docs/agent/SECURITY.md), [MODEL_ROUTING](docs/agent/MODEL_ROUTING.md)의 공통 규칙을 확인한다. 상세 지침과 Skill은 작업에 필요한 것만 읽는다.
- 디자인, 앱 목록, 스토어 링크, 기존 기능과 사용자 변경을 보존한다. 작업 범위 안에서 수정하고, 되돌릴 수 있는 로컬 작업은 자율 진행한다.
- 모든 신규·수정 UI는 설계 시점부터 [CROSS_PLATFORM_ADAPTIVE_FIRST = REQUIRED](docs/agent/CROSS_PLATFORM.md)를 적용한다. 실제 뷰포트와 입력 기능에 맞춘 적응형 레이아웃, 접근성, 영향 범위 검증을 포함하며 미검증 환경을 완료 처리하지 않는다.
- 사용자에게 보이는 텍스트는 기존 영어 여부와 관계없이 [LOCALIZATION_FIRST = REQUIRED](app/i18n/README.md)를 적용한다. 브랜드 및 승인된 hero 문구 예외만 보존하고, 로케일 ID·fallback·요청/저장 우선순위는 현행 계약을 따른다.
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

## 웹사이트 BGM 정책

- `WEBSITE_BGM = DISABLED`: 웹사이트 BGM 재생 코드와 음원 에셋을 두지 않는다. 명시적인 사용자 승인 없이 BGM 재도입, 음소거 상태로만 남기는 구현, BGM 자동 재생·프리로드를 추가하지 않는다. 이 규칙은 Watch 드럼 패드 등 앱 기능에 필요한 효과음과 오디오를 금지하지 않는다.

## 자동 모델 위임

기본 관리자는 GPT-6.2 Sol Medium이다. 사용자 요청의 실질 작업이 아래 표에 해당하면 담당 Custom Subagent에 한 번 자동 위임하고 결과·검증 근거를 통합한다. 번역·수정·분석 결과를 관리자가 직접 작성하여 담당 역할 호출을 생략하지 않는다. 사용자에게 반복적인 모델 선택을 요구하지 않는다. `.codex/agents/`의 역할 이름으로 위임하며 모델과 추론 수준은 각 역할 파일을 따른다.

| 작업 | 역할 |
| --- | --- |
| 문서·로그·검색·정보 수집 | `luna-medium` |
| 단순 수정·번역·반복 작업 | `luna-high` |
| 확정된 설계 기반 저위험 구현·테스트 | `luna-max` |
| 일반 UI·기능·반응형·인터랙션 | `terra-medium` |
| 전체 관리·설계·영향 분석·결과 통합 | `sol-medium` |
| 복잡한 기능·버그·비동기·성능 원인 분석 | `sol-high` |
| 결제·데이터 무결성·Native·인증·권한·보안 | `sol-extra-high` |

- 상위 위험도가 있으면 해당 역할을 우선한다. 관리자 자체의 설계·통합은 직접 처리하고 같은 목적의 `sol-medium`을 중복 생성하지 않는다.
- 실질적인 작업 단위에 한 번 위임한다. 짧은 명령·조회마다 에이전트를 생성하지 않는다. 순차 실행을 기본으로 하며 독립적인 작업만 최대 2개까지 동시에 호출한다. 하위 에이전트는 재위임하지 않는다.
- 완료 결과를 기다리고 근거를 확인한 뒤 통합한다. 제공되는 종료 도구로 에이전트를 정리하고 전용 닫기 도구가 없으면 완료 상태를 확인한다. 실패 시 원인을 확인하고 같은 오류를 반복 호출하지 않는다.
- 승인 조합은 위 7개뿐이다. GPT-6.2 Sol은 Medium·High·Extra High만 사용한다. GPT-6.2 Sol Max와 GPT-6.1 Sol 신규 호출·fallback, 다른 모델·추론 수준 및 승인되지 않은 fallback을 사용하지 않는다. 역할을 인식하지 못하거나 지정 모델 호출이 실패하면 해당 작업을 `BLOCKED`로 반환하고 독립 작업을 계속한다. 역할 없는 기본 에이전트로 대체하지 않는다.
- Fast Mode는 사용자가 활성화한 설정을 보존한다. 모델 마이그레이션을 이유로 비활성화하거나 Standard Mode를 강제하지 않는다.
- 설정·카탈로그와 실제 실행을 구분한다. 호출 모델·추론 수준은 확인 가능한 세션 기록으로 검증하고 미확인은 `UNKNOWN`으로 기록한다. 프로젝트 기본값은 이미 열린 채팅의 모델을 바꾸지 않는다. 신규 세션의 실제 기본값도 별도로 확인한다.
