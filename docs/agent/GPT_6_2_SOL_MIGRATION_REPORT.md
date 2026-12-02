# GPT-6.2 Sol 모델 마이그레이션

2026-12-02 KST · `WEBSITE_GPT_6_2_SOL_MIGRATION_PARTIAL`

프로젝트 기본값·세 Sol 역할·현행 라우팅 정책은 GPT-6.2 Sol로 전환했고 실제 호출을 확인했다. 현재 열려 있는 관리 채팅의 실행 모델은 계속 `gpt-6.1-sol/high`로 기록된다. 설정 변경으로 실행 중인 턴까지 전환했다고 보고하지 않는다. 새 CLI 세션은 기본값 그대로 `gpt-6.2-sol/medium`으로 응답했다.

## 설정·호출 검증

| 항목 | 결과 |
| --- | --- |
| 기존 / 변경 Sol | GPT-6.1 Sol → GPT-6.2 Sol |
| 정확한 실제 모델 ID | `gpt-6.2-sol`; 계정 카탈로그와 실제 세션 양쪽 확인 |
| 프로젝트 기본 관리 / 하위 기본 | 모두 `gpt-6.2-sol/medium` |
| 현재 메인 채팅 | 실제 `gpt-6.1-sol/high`, 자동 전환 안 됨 |
| 신규 CLI 세션 기본값 | `gpt-6.2-sol/medium`, 실제 응답 완료 PASS |
| `sol-medium` | 실제 `gpt-6.2-sol/medium`, 역할 인식·결과 반환 PASS |
| `sol-high` | 실제 `gpt-6.2-sol/high`, 역할 인식·결과 반환 PASS |
| `sol-extra-high` | 실제 `gpt-6.2-sol/xhigh`, 역할 인식·결과 반환 PASS |
| Luna / Terra | `gpt-6-luna`의 medium/high/max 및 `gpt-6.1-terra/medium` 보존; 기존 4파일 diff 0 |
| 자동 라우팅 | 7개 역할 이름·책임·기본값·동시 하위 한도2 보존, 실제 Sol 3개 역할 호출 확인 |
| 현행 GPT-6.1 Sol 실행 설정 | 0건; 기존 값5곳을 새 ID로 교체 |
| 과거 실행 기록 | 기존 보고서16파일/검색 일치48건 원문 보존; 현행 지시로 재분류하지 않음 |
| 금지 정책 | GPT-6.1 Sol 신규 호출/fallback, Sol Max 및 미승인 조합 금지 유지 |
| Fast Mode | 사용자 전역 `priority` 보존, 새 CLI에서도 `priority` 해석 확인; 현재 root/자식의 실제 제공 tier는 UNKNOWN |
| 7계층·Graft·RTK·Skills | 기존 운영 구조와 도구 보존 |
| 검증 코드 | `npm run test:models`: 6/6 PASS + 실제 저장소 7역할 정적 검증 PASS |
| TOML / Codex 규격 | 표준 `tomllib` 8파일 PASS, 설치 CLI의 `--strict-config` 새 세션 성공 |
| 코드·참조 검사 | 검증기/테스트 ESLint PASS, 수정 지침·보고서의 로컬 참조51개 PASS, diff-check PASS |
| 정리 | 구형 실행 값5곳 교체; 중복 역할·불필요한 실행 설정 파일 없음, 삭제0개/0bytes |
| 홈페이지 소스 | app/public 변경0, 의존성 변경0; package는 모델 검사 명령1개만 추가 |
| 홈페이지 Build / 브라우저 QA | SKIP: 이번 변경 범위는 모델 설정·개발 지침·검증기뿐 |
| Git Push / 배포 | 각각0 |
| 남은 항목 | 현재 관리 채팅의 모델 전환 및 자식 제공 tier 확인 한계 |

현재 카탈로그는 `gpt-6.2-sol`에 low/medium/high/xhigh/max/ultra를 노출하지만 프로젝트 승인 수준은 medium/high/xhigh뿐이다. Luna는 medium/high/max, Terra는 medium만 승인한다. 카탈로그 지원과 프로젝트 허용 정책을 구분한다.

세 역할은 `agent_type` 이름으로 각각 한 번 순차 호출했고 모델 override를 주지 않았다. 응답의 모델 자기보고는 요구하지 않았다. 실제 세션의 `session_meta.agent_role`, `turn_context.model`, `turn_context.effort`, 완료 이벤트를 대조했다. 세 실행 모두 목표 ID/effort와 일치했고 다른 모델로의 fallback은 관찰되지 않았다. 검증용 하위 작업은 단순 marker 응답이며 파일·운영 데이터·결제·권한을 변경하지 않았다.

새 세션은 설치된 `codex-cli 0.171.0-alpha.13.2`의 공식 stdio app-server에서 `config/read` → `thread/start` → `turn/start` 순서로 검사했다. 프로젝트 cwd만 지정하고 model/effort/serviceTier를 재정의하지 않았다. `allowProviderModelFallback=false`, 읽기 전용 sandbox, ephemeral 세션으로 실제 marker 응답 완료를 확인했다. 사용자 전역 config의 전후 hash가 같았다. 검증용 세션은 종료했으며 사용자 소유 새 사이드바 채팅을 만들지 않았다.

현재 root의 마지막 실제 `turn_context`는 `gpt-6.1-sol/high`다. 기존 채팅의 실행 선택이 프로젝트 기본값 변경 후에도 유지되는 것을 관찰했다. 그 선택이 과거 사용자 수동 선택이었는지, 특정 Desktop UI override의 우선순위인지는 별도로 확인하지 않았으므로 UNKNOWN이다. 공식 `turn/start`는 새 턴의 모델 override를 지원하지만 이번 도구 집합에는 실행 중인 현재 턴을 안전하게 교체하는 기능이 없다. 후속 작업은 GPT-6.2 Sol Medium을 선택한 채팅 또는 검증된 새 CLI 기본 세션에서 수행한다.

## 변경 경계·증거

- 실행 설정: `.codex/config.toml`, `.codex/agents/sol-medium.toml`, `sol-high.toml`, `sol-extra-high.toml`. 기존 effort·역할 설명·지침·한도는 유지했다.
- 현행 지침: `AGENTS.md`, `MODEL_ROUTING.md`, 이 보고서와 `CURRENT_STATE.md`/`NEXT_ACTION.md`의 새 인수인계 부분. 기존 보안·Cross-Platform·Adaptive First·언어 및 7계층 지침은 변경하지 않았다.
- 검증기: `scripts/verify-model-policy.mjs`, `tests/model-policy.test.mjs`, package의 `test:models`. 실제 API 호출을 자동 실행하지 않는 정적 검사이며, 저장소의 제한된 TOML 문법을 명시적으로 검사한다. 중복/누락·금지 모델/effort·Luna/Terra 변경을 실패 처리한다. Codex의 전역 실행 allowlist를 새로 구성한 것은 아니다.
- 기존 GPT-6.1 Sol 문자열 중 정책2곳은 신규 사용 금지, 테스트2곳은 금지값 거부 fixture다. 과거 보고서의 문자열은 과거 사실, 이 보고서와 현재 상태의 문자열은 변경 이력/실제 실행 증거다. 현행 실행 설정 누락은 발견하지 못했다.
- 계정 카탈로그·전역 config는 읽기만 수행했다. 전체 세션 내용·토큰·인증 값은 출력/커밋하지 않았다. 과거 보고서와 토큰 기록은 수정하지 않았다.

실제 결과는 ignored [감사 JSON](../../outputs/model-migration/audit.json), [세 역할 런타임](../../outputs/model-migration/subagent-runtime.json), [새 CLI 런타임](../../outputs/model-migration/new-session-runtime.json)에 보존한다. 모델명·effort·완료 결과 등 필요한 필드만 추출했다. 첫 두 파일의 session service tier 누락을 Standard로 해석하지 않는다.

공식 근거: [설정 우선순위](https://learn.chatgpt.com/docs/config-file/config-basic), [Custom Subagent 규격](https://learn.chatgpt.com/docs/agent-configuration/subagents), [service_tier 설정](https://learn.chatgpt.com/docs/config-file/config-reference). 실제 설치의 생성 JSON schema도 대조했다. 설정/문서만으로 실제 호출 성공을 주장하지 않는다.

## 운영·Git 기록

시작 `main`, HEAD `f90987b6e15c6625325e490e42fcd33064026155`, clean/ahead9/behind0. fetch 및 ff-only pull 성공, 기존9개 로컬 커밋을 보존했다. 설정 `938fe06`, 정책 `7418a46`, 검증 `6b5a09d` 및 별도 인수인계 커밋으로 신규 총4개다. 문서 기록 시점 HEAD `6b5a09dca9475f8f6f64667f08d377aa2d3cdc38`; 최종 HEAD/clean 상태는 문서 커밋 후 Git으로 확인한다. Push/원격 브랜치 생성/배포0.

Graft 실제 구조 탐색, 모델 설정의 비색인 범위는 제한한 rg 검색, 최종 구조 rebuild 및 stdio MCP 6도구 검증 PASS(1,227 nodes/2,725 edges/162 cards). 선택적 deep 의미 계층은 만들지 않았다. RTK1.3.0의 실제 version/gain/Git 읽기 사용을 확인했다. 프로젝트 누적32commands·input약4.5K/output약1.8K·추정 절감약2.6K(59.2%)는 과거 작업을 포함하고 실제 청구/이번 작업 절감량이 아니다. 자동 RTK hook은 UNKNOWN이다.

이번 작업에서 기록으로 확인한 실행은 기존 root Sol6.1 High, 정보 수집 Luna Medium, 정책 변경 Luna High, 검증기 Luna Max, Sol6.2 Medium/High/Extra High 각1회 및 새 CLI Sol6.2 Medium1회다. Fast 선택과 제공자의 실제 처리 tier를 구분한다. 이번 작업만의 전체 토큰/비용은 UNKNOWN이며 설정을 임의로 Standard/Ultrafast로 바꾸지 않았다.
