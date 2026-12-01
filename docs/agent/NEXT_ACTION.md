# 다음 작업

1. [인트로 로컬 미리보기](http://localhost:3001/?intro=full)의 구도·타이핑·확대·도착 상태에 대한 사용자 디자인 승인을 기다린다. [Phase 1 검증 기록](CINEMATIC_INTRO_PHASE1.md)을 참고한다. 승인 전 다음 메인 화면을 구현하지 않는다.
2. Safari·Firefox·모바일 실기기 및 FPS·장시간 메모리 계측은 실행 환경이 있을 때 확인한다. 기존 `package-lock.json` 미커밋 변경은 사용자 변경으로 보존한다.

## 환경 유지

1. 자동 위임은 [AGENTS.md](../../AGENTS.md)와 `.codex/agents/`의 역할 설정을 사용한다. 새 CLI 세션에서 기본 Sol Medium과 자동 위임을 검증했다. 새 데스크톱 채팅은 첫 실행 시 실제 `turn_context`를 확인한다. 역할·모델 호출 실패 시 근거를 기록하고 승인되지 않은 fallback을 사용하지 않는다. CLI의 `registered Core process has no package identity` shell 오류와 상속된 외부 MCP 경고는 해당 기능을 사용할 때 실행 환경 문제로 조사한다.
2. Graft는 `node scripts/graft.mjs check`로 구조 freshness를 확인한다. 로컬 설치를 재구성할 때는 [공식 패키지 배포 경로](GRAFT.md)의 0.18.0을 사용한다. Windows에서 `tree-sitter-kotlin`의 사전 빌드가 없으면 기존 VS C++ Build Tools와 현재 Node 버전의 공식 헤더로 해당 모듈을 빌드한 뒤 `node scripts/verify-graft.mjs`를 실행한다. [업스트림 Windows 이슈](https://github.com/trailhq/Trail-Code/issues/323)
3. 프로젝트 로컬 RTK를 쓰는 새 PowerShell에서는 저장소 루트에서 아래 경로를 설정한다. 중요한 검증 증거는 원본 명령 출력도 확인한다. 로컬 설치를 새로 구성할 경우 공식 Windows 설치 명령은 `winget install --id rtk-ai.rtk --exact`다. [RTK 설치 안내](https://github.com/rtk-ai/rtk#install--forget)

   ```powershell
   $rtkDir = (Resolve-Path -LiteralPath 'outputs/tools/rtk').Path
   $env:Path = "$rtkDir;$env:Path"
   $env:RTK_DB_PATH = Join-Path $rtkDir 'tracking.db'
   $env:RTK_RECALL_DB = Join-Path $rtkDir 'recall.db'
   rtk --version
   rtk git status
   rtk gain --project
   ```
