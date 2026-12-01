# 위험도에 따른 검증

| 변경 | 필요한 검증 |
| --- | --- |
| MD 지침서 | Markdown 문법, 상대 참조, 규칙 충돌, `git diff --check` |
| 단순 텍스트 | 표시 문구, 오탈자, 관련 번역 |
| UI | `npm run typecheck`, 관련 파일 lint, 변경 화면·반응형·접근성, 관련 기존 테스트 |
| 스타일 | 관련 화면·브라우저 표시·반응형 확인 |
| 기능 | 관련 기능·단위 테스트, 빌드, 영향 범위의 화면·동작 |
| 상태 관리 | 상태 복구와 관련 회귀 |
| SEO | 메타데이터, 링크, 검색 설정 |
| 개인정보·보안 | 관련 안전성·회귀·영향 분석과 [MODEL_ROUTING](MODEL_ROUTING.md) 검토 |
| 배포 | 프로덕션 빌드, 통합 QA, 배포 전 검증 |

홈페이지 UI는 변경 영향에 맞춰 Desktop·Tablet·Mobile, Safari·Chrome·Firefox·Edge와 접근성을 선택한다. 공통 레이아웃·전역 CSS·공통 컴포넌트·라우팅·주요 의존성·보안·인증 변경과 프로덕션 출시 직전에는 통합 검증을 수행한다. 필수 안전 검증을 유지한다.

| 상태 | 기록 기준 |
| --- | --- |
| `PASS` | 실행한 검사가 기준을 충족 |
| `FAIL` | 실행한 검사에서 요구사항 위반이나 실패 확인 |
| `PARTIAL` | 확인한 범위와 남은 범위가 함께 있음 |
| `SKIP` | 영향 범위 밖이거나 근거를 기록하고 생략 |
| `BLOCKED` | 필요한 선행 조건이 없어 진행 불가 |
| `UNKNOWN` | 확인 가능한 증거가 없음 |

## 실제 명령

```text
npm run typecheck
npm run lint
npm run test:unit
npm run build
node --test tests/rendered-html.test.mjs
node scripts/verify-graft.mjs
```

`test:unit`은 app-data·carousel-timing·cosmic-intro·support-inquiries·space-flight·cosmic-navigation 6개 파일을 실행한다. 공간 비행 검사는 카메라 연속성·투영·near clipping·개별 통과·별 재배치·resize 시 세계 좌표 보존·rAF 정리를 포함한다. 페이지 전환 검사는 즉시 이동 요청·최신 탐색 우선·지연/오류/취소·타이머 정리·인트로 연결·history 좌표 보존을 포함한다. `npm test`는 **빌드를 다시 수행한 후 rendered-html만** 실행한다. 이미 최신 빌드가 있으면 `node --test tests/rendered-html.test.mjs`로 불필요한 재빌드를 피한다. HTML 검사는 브라우저 hydration·WebGL·모바일 장치를 대신하지 않는다. 인트로의 개발 전용 재생과 시각 검증은 [COSMIC_INTRO](COSMIC_INTRO.md)를 따른다.

현재 린트는 ESLint flat config이며 build 소스는 기존 ignore 정책으로 제외되어 있다. 새 스크립트는 Node `--check`도 적용한다. 새 테스트는 동작의 의미 있는 실패를 잡을 때만 추가하고 사소한 문구 변경에 구현을 복제하는 테스트를 만들지 않는다.

## 서버 검증

기존 서버·포트 확인 → `npm run dev`의 준비 로그 → 프로세스와 listener → 실제 URL HTTP → 주요 route·자산 → 브라우저 콘솔과 상호작용 순서로 확인한다. 메인과 `/support/`, `/terms/`, `/privacy/`, `/delete-account/` 및 대표 icon/font를 검사한다. mailto·계정 삭제 요청의 실제 발송은 하지 않는다.

Windows/macOS 실행 여부를 각각 기록하고, 경고는 종료 코드 및 검사 결과와 함께 남긴다. 이전 실행 증거는 [BOOTSTRAP_REPORT](BOOTSTRAP_REPORT.md)에 있다.
