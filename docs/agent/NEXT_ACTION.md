# 다음 작업

1. 실제 BFCache 복귀로 홈 인트로가 다시 재생되고 여섯 창이 닫히는지 확인한다. 다음 작업 시작 시 `git rev-parse HEAD`와 `git status --short`로 상태를 확인하고 기존 사용자 `package-lock.json` 변경을 보존한다.
2. IAB viewport reset은 끝났고 현재 1440×900 root home의 인트로가 완료된 상태다. Wide screenshot은 capture backend가 crop하므로 wide 전체 화면 시각검증을 별도 수단이 지원될 때 보완하고, 현재 DOM bounds PASS를 전체 시각 PASS로 대체하지 않는다.
3. macOS Safari/Chrome, 실제 iOS/iPadOS/Android/Samsung Internet·태블릿·폴더블, touch·safe area·virtual keyboard·zoom·DPR·실물 회전/BFCache 검증 전까지 `WEBSITE_DESKTOP_UI_REVISION_PARTIAL` 및 `WEBSITE_CROSS_PLATFORM_ADAPTIVE_PARTIAL`을 유지한다. 실제 BFCache 재진입도 별도 미검증이다. Push·배포는 별도 요청 전 하지 않으며 로컬 서버는 `localhost:3001` IPv6 loopback, LAN·방화벽 설정은 그대로 둔다.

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
