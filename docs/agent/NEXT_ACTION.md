# 다음 작업

ZESTOC은 제공 아이콘을 Dock과 Apps 목록에 적용했다. 출시 정보·다운로드 링크·소개 본문은 추가 요청 전까지 기존 빈 상태로 유지한다.

1. Actual browser zoom, cold-load CLS/FPS, native OS glyph fallback/지역 한자 형태, 와이드 전체 시각과 macOS·실제 모바일/태블릿/데스크톱 브라우저 검증은 남아 있다. 미실행 항목 때문에 `WEBSITE_LINE_SEED_TYPOGRAPHY_PARTIAL`을 유지한다.
2. 로컬 구현과 보고서의 검사는 완료했다. 후속 타이포그래피 검증은 [Typography report](LINE_SEED_TYPOGRAPHY_REPORT.md)와 [FONT_SOURCES.md](FONT_SOURCES.md)에 이어 기록한다. user lockfile 보존, push/deploy 금지.

### Previous Official Favicon

1. 실제 Chrome/Edge/Firefox/Safari 탭 UI의 light/dark 표시와 Windows/macOS/mobile/iPad/Android 기기 표시를 확인하기 전까지 `WEBSITE_FAVICON_PARTIAL`을 유지한다. 404 favicon fallback과 production cache/SW 영향도 실제 브라우저에서 확인한다.
2. 기존 Intro Zoom, Desktop UI, Adaptive First 상태는 해당 보고서를 따른다. Push·배포는 별도 요청 전 하지 않는다.

### Previous Intro Zoom Screen-Fit

1. macOS·실제 mobile/tablet 및 DPR 환경에서 sharpness·safe rectangle·handoff를 확인하기 전까지 `WEBSITE_INTRO_ZOOM_SCREEN_FIT_PARTIAL`을 유지한다. IAB viewport QA는 완료됐지만 1280px 이상 screenshot은 backend crop 때문에 전체 시각 검증이 남아 있다.
2. 기존 데스크톱/Adaptive First 잔여 확인은 각 보고서 상태를 따른다. Push·배포는 별도 요청 전 하지 않으며 서버는 `localhost:3001` IPv6 loopback으로 유지한다.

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
