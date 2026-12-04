# 보류 중인 워크플로

설계 키트의 AI 자동 작업 워크플로다. 비밀값(`CLAUDE_CODE_OAUTH_TOKEN`)이 필요하고
main에 push될 때 저절로 돌기 때문에, 아직 `.github/workflows/`에 넣지 않았다.

| 파일 | 하는 일 | 켜는 시점 |
| --- | --- | --- |
| `ai-derive.yml` | 원문이 병합되면 독자판·영어본 초안 PR을 연다 | AI 파생판 마일스톤 |
| `ai-enhance.yml` | 글 보완 초안을 만든다 | AI 보완 마일스톤 |
| `content-automerge.yml` | 관리 화면에서 쓴 `content/` 글 PR을 CI 통과 뒤 자동 병합 | 관리 화면 배포(B-30) 뒤, 저장소 auto-merge 허용 후(`docs/keystatic.md`) |
| `scheduled-rebuild.yml` | 예약 시각이 된 글이 있을 때만 매시간 Workers Builds 빌드 요청 | B-03 뒤, Cloudflare API 토큰 secrets 후(`docs/scheduling.md`) |

켤 때: GitHub Actions secrets에 비밀값을 넣고, 파일을 `.github/workflows/`로 옮긴다.
