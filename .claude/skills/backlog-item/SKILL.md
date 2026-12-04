---
name: backlog-item
description: 백로그 항목 하나(B-xx 또는 A-xx)를 브랜치 생성부터 완료 기준 확인, PR 열기, CI 통과까지 진행한다. "B-05 해 줘", "백로그 항목 진행", "PR까지 올려 줘" 요청에 사용.
---

# 백로그 항목 진행 (한 PR = 한 항목)

## 0. 시작 전
1. `AGENTS.md`, `docs/adr.md`, `docs/kickoff.md`를 읽는다. 지금 단계와 **동시에 해도 되는 항목**인지 확인한다(같은 파일을 고치는 항목과 겹치면 멈추고 묻는다).
2. 백로그 원본(AGENTS.md의 링크)에서 항목의 **작업 내용**과 **완료 기준** 칸을 그대로 옮겨 적는다. 링크가 안 열리면 지시문의 완료 기준을 쓴다. 둘 다 없으면 묻는다.
3. `docs/handoff/`에 이 항목의 인계 문서가 있으면 먼저 읽는다.

## 1. 브랜치
```sh
git fetch origin
git checkout -b b-05-tokens origin/main   # <id 소문자>-<짧은 영문 이름>
```
- A-xx(에이전트·자동화 항목)도 같은 형식: `a-03-ingest-hmac`.
- 하네스·문서처럼 백로그 밖 작업은 `chore/<이름>`, `docs/<이름>`.

## 2. 작업
- 완료 기준 한 줄마다 "어떻게 확인할지(명령·화면·파일)"를 먼저 정한다.
- 설계를 바꿔야 하면 코드보다 먼저 `docs/adr.md`에 새 ADR(규칙 11).
- 범위 밖에서 발견한 문제는 고치지 말고 보고서의 '남은 문제'에 적는다.

## 3. 완료 확인 (모두 실제로 돌린 결과로)
```sh
npm run lint
npm run format:check
npm run validate          # 콘텐츠 스키마 + astro check + 빌드 + Pagefind
node .claude/hooks/check-invariants.mjs   # 색 토큰·주소·에이전트 글 위치
```
- 화면 작업이면 `screen-check` 스킬로 390px·1280px 스크린샷.
- 완료 기준 표를 채운다: `| 기준 | 확인 방법 | 결과 |`. 확인 못 한 줄은 '미확인'과 이유.

## 4. 커밋·PR
- 커밋 메시지는 한국어, 형식 `<종류>: B-xx <요약>` (종류: feat·fix·docs·chore·ci·style·refactor). 마지막 줄 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- 메시지·PR 본문은 파일로 넘긴다(`git commit -F msg.txt`, `gh pr create --body-file body.md`). 본문에 비밀값 파일 이름이 들어가면 명령 차단 훅에 걸린다.
```sh
git push -u origin b-05-tokens
gh pr create --repo hongsabe-oss/experiment-notes --base main --title "B-05 디자인 토큰·글꼴" --body-file body.md
```
- PR 본문: 바꾼 것 · 완료 기준 표 · 검사 결과 · 스크린샷(화면) · 새 ADR(있으면) · 남은 문제. 끝에 `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.

## 5. 병합 준비까지
- `gh pr checks <번호> --repo hongsabe-oss/experiment-notes --watch`로 `코드 규칙·콘텐츠 스키마·빌드`가 통과할 때까지 본다. 실패하면 로그(`gh run view --log-failed`)를 읽고 고쳐 새 커밋으로 push.
- main이 앞서 나가면 `git merge origin/main`(rebase·강제 push 금지).
- **병합은 하지 않는다.** 주인이 한다.
