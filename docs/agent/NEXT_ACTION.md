# 다음 작업

1. 다음 허용된 브라우저 세션에서 기존 IAB의 320×568 viewport override부터 원복하고 [데스크톱](http://localhost:3001/?intro=skip)을 확인한다. Windows Firefox는 현재 CUA URL 정책 지원 제한으로 창 선택에서 중단되므로 다른 자동화 도구로 우회하지 않는다. [Adaptive 검증 기록](CROSS_PLATFORM_ADAPTIVE_REPORT.md)의 미실행 범위를 재개한다.
2. 수정 후 320px Dock 여섯 항목·앱 한 열·768px About, 창 제어, Contact 초안/키보드, fold·회전·resize 후 사용자 배치, safe area·글꼴 확대·실제 zoom·console·이미지 비율을 확인한다. 요청한 19개 viewport와 경계 값은 Node 회귀를 통과했으며 실제 브라우저 결과로 대신하지 않는다.
3. macOS Safari/Chrome 및 실제 iOS/iPadOS/Android/Samsung Internet·태블릿·폴더블 환경의 중요 검증 전까지 `WEBSITE_CROSS_PLATFORM_ADAPTIVE_PARTIAL`을 유지한다. 인트로 일반·모션 감소, 실제 hidden 탭, FPS·장시간 메모리도 필요 범위에서 확인한다. 기존 사용자 `package-lock.json` 변경과 ZESTOC 빈 상태를 보존한다. Push·배포는 별도 요청 전 수행하지 않는다. 로컬 서버는 `localhost:3001`의 IPv6 loopback이며 LAN·방화벽 설정은 변경하지 않았다.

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
