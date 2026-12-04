# 에이전트 하네스

에이전트(Claude Code·Codex·Orca 워커)가 이 저장소에서 같은 규칙으로 일하게 하는 장치들이다. 규칙의 원본은 `AGENTS.md`. 여기서는 그 규칙을 **어디서 어떻게 강제하는지**만 적는다.

## 구성

| 파일                     | 역할                                                                                                  |
| ------------------------ | ----------------------------------------------------------------------------------------------------- |
| `AGENTS.md`              | 모든 에이전트가 먼저 읽는 규칙. 설계 불변식·브랜치·금지 사항·완료 기준                                |
| `CLAUDE.md`              | `@AGENTS.md`를 불러오고 Claude Code 전용 메모만 둔다                                                  |
| `.claude/settings.json`  | 위험 명령 deny, 비밀값 파일 열람 금지, 훅 연결. 저장소에 커밋해 모든 worktree가 같이 쓴다             |
| `.claude/hooks/*.mjs`    | node만으로 도는 훅(Windows·Linux 공통, 외부 패키지 없음)                                              |
| `.claude/skills/*/`      | 이 프로젝트 전용 스킬                                                                                 |
| `.gitattributes`         | 텍스트 파일 줄 끝을 LF로 고정                                                                         |
| `docs/handoff/`          | 세션·에이전트 사이 작업 인계 문서                                                                     |
| `.claude/state/`         | 훅이 세션별로 바뀐 파일을 적는 곳. git에 올리지 않는다(`.gitignore`)                                  |
| `.claude/settings.local.json` | 개인 설정(권한 허용 등). git에 올리지 않는다                                                     |

## 훅

| 시점                              | 파일                   | 하는 일                                                                                                                                                         |
| --------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 명령 실행 전 (`Bash`·`PowerShell`) | `guard-commands.mjs`   | 강제 push, upstream push, main push, 브랜치 없는 `gh pr create`, `gh pr merge`, `git reset --hard`, `git clean -f`, `git stash`/`pop`, `--no-verify`, 산출물 밖 `rm -rf`, `.dev.vars`·`.env` 접근, `wrangler deploy/secret`, pnpm·yarn·bun을 막는다 |
| 파일 수정 뒤 (`Edit`·`Write`)      | `track-edits.mjs`      | 이 세션이 고친 파일 경로만 `.claude/state/<세션>.txt`에 적는다. 같은 폴더의 다른 에이전트 변경이 섞이지 않게 git diff를 쓰지 않는다                                 |
| 마무리할 때 (`Stop`)               | `verify-changed.mjs`   | 적어 둔 파일만 빠르게 검사: 콘텐츠·스키마가 바뀌면 `validate-content`, 코드면 ESLint, Prettier `--check`, 설계 불변식. 실패하면 Claude에게 되돌려 고치게 한다(한 번만) |
| 직접 실행                          | `check-invariants.mjs` | 색 토큰·문자열 주소·에이전트 글 위치 검사. 이번 브랜치에서 **추가된 줄만** 본다(AstroPaper 기존 코드는 B-05·B-06·B-08에서 정리). `--all`은 전체 부채 목록       |

- 훅은 **빌드를 돌리지 않는다**(`astro check`·`astro build`는 1분 넘게 걸린다). PR 전에 `npm run validate`를 직접 돌린다.
- `node_modules`가 없으면 검사를 건너뛰고 "미실행"이라고 알린다. `npm ci` 후 다시.
- 차단 훅은 명령 문자열을 본다. 커밋 메시지·PR 본문에 `.dev.vars` 같은 이름이 들어가면 막히므로 `git commit -F 파일`, `gh pr create --body-file 파일`을 쓴다.
- 차단이 잘못이면 훅을 고치는 PR을 낸다. 그 자리에서 우회하지 않는다.

### 훅 스스로 검사하기

```sh
echo '{"tool_input":{"command":"git push --force origin x"}}' | node .claude/hooks/guard-commands.mjs; echo $?   # 2 = 막음
node .claude/hooks/check-invariants.mjs           # 이번 브랜치 변경
node .claude/hooks/check-invariants.mjs --all     # 전체(참고용)
```

## 권한 deny

`.claude/settings.json`의 `permissions.deny`. 훅과 겹치지만 접두사가 정확히 맞는 흔한 형태는 여기서 먼저 막는다.

- git·gh·wrangler·npm publish 위험 명령 (Bash·PowerShell 둘 다)
- `.dev.vars`·`.env`(및 `.local`·`.production`) 읽기·고치기·쓰기. `.dev.vars.example`은 허용
- 범용 디자인 스킬(taste·soft·minimalist·brutalist·redesign·stitch·image-to-code·imagegen·brandkit): 디자인은 C5 하나다(ADR-002). 쓰려면 주인이 `settings.local.json`에서 푼다

## 프로젝트 스킬

| 스킬                       | 언제                                                      |
| -------------------------- | --------------------------------------------------------- |
| `backlog-item`             | B-xx·A-xx 하나를 브랜치 → 완료 기준 확인 → PR → CI 초록까지 |
| `new-entry`                | 새 글·독자판·영어판 만들기(폴더·스키마·AI 표시)            |
| `screen-check`             | preview 띄워 주요 페이지 200, pa11y, 390·1280 스크린샷      |
| `token-audit`              | 디자인 토큰·배지 수·easy 모드·대비 점검                    |
| `site-review`              | PR 병합 전 검토(정확성·불변식·접근성·보안·성능)            |
| `multi-perspective-review` | 설계안·큰 변경을 5가지 관점으로 자기 점검                  |
| `handoff`                  | `docs/handoff/` 인계 문서 쓰기·이어받기                    |

`site-review`는 Claude Code 내장 `/code-review`(버그 찾기)와 겹치지 않게 이 사이트의 규칙 확인에 집중한다. 둘 다 써도 된다.

## 줄 끝(LF)

`.gitattributes`의 `* text=auto eol=lf`로 Windows(`core.autocrlf=true`)에서도 작업 트리가 LF로 풀린다. 그래서 `npm run format:check`가 로컬에서도 CI와 같게 나온다. 저장소 안의 파일은 원래 LF였으므로 renormalize로 바뀐 파일은 없다.

이미 받아 둔 worktree가 CRLF로 남아 있으면, 커밋하지 않은 변경이 없는 상태에서 한 번만:

```sh
git ls-files -z | xargs -0 rm -f && git checkout -- .
```

## 다른 에이전트(Codex 등)

`.claude/`는 Claude Code 전용이다. Codex 등은 `AGENTS.md`를 읽고 같은 금지 사항을 스스로 지킨다. 마무리 전 검사는 아래를 직접 돌린다.

```sh
npm run lint && npm run format:check && npm run validate
node .claude/hooks/check-invariants.mjs
```
