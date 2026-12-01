# Git 정책

## 시작 상태와 동기화

1. `git status`로 시작 브랜치·HEAD·사용자 변경을 확인한다.
2. `origin`이 있으면 `git fetch origin`을 실행한다.
3. fetch 후 작업 트리와 upstream의 앞섬·뒤처짐을 확인한다. 작업 트리가 깨끗하고 이력이 동일하거나 fast-forward가 가능하면 `git pull --no-rebase --ff-only`를 실행한다.

미커밋 변경, 분기된 이력 또는 fetch 실패로 안전하게 동기화할 수 없으면 상태를 기록하고 안전한 로컬 작업을 이어간다. 사용자 변경을 자동 stash/reset/clean 또는 강제 checkout으로 처리하지 않는다.

새 브랜치가 필요하면 로컬 `codex/<purpose>`를 기본으로 사용한다. 환경 구축처럼 기존 브랜치에서 안전하게 수행 가능한 요청은 불필요한 브랜치를 만들지 않는다. 원격 브랜치 생성은 별도 명시적 요청이 필요하다.

## 초미세 로컬 커밋

커밋 하나에 독립적인 변경 목적 하나만 담는다. 그 목적이 성립하려면 함께 바꿔야 하는 파일과 검증은 같은 커밋에 포함할 수 있다. 각 커밋은 독립적으로 이해하고 검토하며 되돌릴 수 있어야 한다.

메시지는 `type(scope): description` 형식을 사용한다. 유형은 기능 `feat`, 수정 `fix`, 내부 구조 `refactor`, 성능 `perf`, 스타일·포맷 `style`, 문서 `docs`, 테스트 `test`, 개발 관리 `chore`, 빌드 `build`, CI/CD `ci`, 보안 `security`, 번역 `i18n`이다. 예시는 `docs(workflow): define seven-layer architecture`와 `fix(header): correct mobile navigation overflow`다.

1. 변경을 완료하고 `git status`로 변경 파일을 확인한다.
2. 목적에 해당하는 diff를 읽고 필요한 검증을 실행한다.
3. 명시적 경로 또는 hunk를 stage한다. 전체를 한꺼번에 올리는 `git add .`와 `git add -A` 대신 `git add -- <path>` 또는 `git add -p`를 사용한다.
4. `git diff --cached`와 검증 결과를 확인한 뒤 로컬 커밋을 만든다.
5. `git status`로 결과를 확인하고 다음 변경으로 이동한다.

의존성을 바꿨다면 lockfile diff를 따로 검토하고 무관한 버전 갱신을 제외한다. 작업 중 사용자 변경과 겹친 파일은 해당 작업의 hunk만 stage한다.

## 금지

- 독립 목적의 일괄 커밋, 의미 없는 분할·빈 커밋, 의도적으로 동작하지 않는 중간 커밋을 금지한다.
- 사용자 변경, 비밀 정보, 개발 캐시, 불필요한 빌드 결과물을 커밋에서 제외한다.
- 기존 커밋의 무단 수정·amend·rebase, force push, Git 훅 우회, Git 사용자·서명 설정 임의 변경을 금지한다.
- push, 원격 브랜치·태그 생성, 운영 배포는 명시적 요청이 있을 때만 수행한다. push는 승인된 범위에서 1회 수행한다.
- Git 쓰기 제한은 승인된 명령 실행 경계에서 처리한다. 파일 권한 변경이나 대량 삭제로 회피하지 않는다.
