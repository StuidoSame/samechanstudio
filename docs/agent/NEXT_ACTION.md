# 다음 작업

1. [개선된 인트로 전체 재생](http://localhost:3001/?intro=full)에서 사용자 시각 확인을 진행한다. [모션 개선 기록](CINEMATIC_MOTION_REFINEMENT.md)의 개선 전후 샘플 클립·느린 프레임 재생 자료를 참고한다. OS 모션 감소는 `?intro=replay`로 확인한다. ZESTOC은 자료 제공 전까지 빈 상태를 유지한다.
2. 실제 hidden 탭에서 전체 전환의 정지·재개, Safari·Firefox·모바일 실기기·브라우저 확대·실제 표시 FPS·장시간 메모리는 환경이 있을 때 확인한다. visible-time 정지·정리 회귀 검사는 실제 effect 실행으로 통과했으며 브라우저 실측과 구분한다. 기존 `package-lock.json` 변경은 보존하고 Push·배포는 별도 요청 전 수행하지 않는다.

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
