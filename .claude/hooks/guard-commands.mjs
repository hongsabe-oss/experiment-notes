// PreToolUse(Bash|PowerShell): 되돌리기 어려운 명령을 실행 전에 막는다.
// settings.json의 deny는 접두사만 본다. 여기서는 명령 안의 모든 조각을 본다.
// 막으면 exit 2 + stderr로 이유를 Claude에게 돌려준다. 주인이 직접 하는 일은 막지 않는다(훅은 에이전트 도구 호출에만 걸린다).
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";

const input = JSON.parse(readFileSync(0, "utf8"));
const raw = String(input.tool_input?.command ?? "");
if (!raw) process.exit(0);

// rtk 접두사와 줄바꿈을 정리하고, ; && || | 로 나눈 조각마다 본다.
const parts = raw
  .replace(/\r?\n/g, " ; ")
  .split(/;|&&|\|\||\|/)
  .map(s => s.trim().replace(/^rtk\s+/, ""))
  .filter(Boolean);

const SAFE_RM = /^(\.\/)?(dist|\.astro|node_modules|public\/pagefind|\.lighthouseci|\.claude\/state)\/?$/;
const reasons = [];
const block = msg => reasons.push(msg);

function currentBranch() {
  try {
    return execSync("git branch --show-current", {
      cwd: process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd(),
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
  } catch {
    return "";
  }
}

for (const p of parts) {
  const words = p.split(/\s+/);

  // 1) git push: 강제·upstream·main
  if (/^git\s+push\b/.test(p)) {
    if (/\s(--force\b|--force-with-lease\b|-f\b|--mirror\b|--delete\b|-d\b)/.test(p) || /\s\+\S+/.test(p))
      block("강제 push·브랜치 삭제 push는 금지다. 새 커밋을 쌓아 다시 push한다.");
    if (/\s(upstream|satnaing)\b|satnaing\/astro-paper/.test(p))
      block("upstream(satnaing/astro-paper)에는 push하지 않는다. origin만 쓴다.");
    if (/(\s|:)(refs\/heads\/)?main\b/.test(p.replace(/^git\s+push/, "")))
      block("main에 직접 push하지 않는다. 작업 브랜치를 push하고 PR을 연다.");
    const rest = words.slice(2).filter(w => !w.startsWith("-"));
    if (rest.length <= 1 && currentBranch() === "main")
      block("지금 브랜치가 main이다. 작업 브랜치를 만든 뒤 push한다.");
  }

  // 2) 되돌릴 수 없는 git 정리
  if (/^git\s+reset\s+.*--hard\b/.test(p)) block("git reset --hard는 금지다. 필요하면 주인에게 묻는다.");
  if (/^git\s+clean\b.*\s-\w*f/.test(p)) block("git clean -f는 금지다(추적 안 된 작업물이 지워진다).");
  if (/^git\s+stash(\s+pop\b|\s*$)/.test(p))
    block("stash 목록은 모든 worktree가 함께 쓴다. `git stash push -u -m <태그>` + `git stash apply <sha>`만 쓰거나 임시 커밋을 쓴다.");
  if (/^git\s+(commit|push)\b.*--no-verify\b/.test(p)) block("--no-verify로 검사를 건너뛰지 않는다.");
  if (/^git\s+remote\s+(add|set-url|remove|rm)\b/.test(p)) block("원격 저장소 설정은 바꾸지 않는다.");

  // 3) GitHub: PR은 origin 저장소로만, 병합은 주인이
  if (/^gh\s+pr\s+create\b/.test(p) && !/--repo[\s=]+hongsabe-oss\/experiment-notes\b/.test(p))
    block("PR은 `gh pr create --repo hongsabe-oss/experiment-notes --base main`으로만 연다(포크라 기본값이 upstream일 수 있다).");
  if (/^gh\s+pr\s+merge\b/.test(p)) block("PR 병합은 주인이 한다.");
  if (/^gh\s+(repo\s+(delete|edit)|secret\b|api\s+.*-X\s*(DELETE|PUT|PATCH))/.test(p))
    block("저장소 설정·비밀값·삭제 API는 사람이 한다.");

  // 4) 지우기
  if (/^rm\s/.test(p) && /\s-\w*r\w*f|\s-\w*f\w*r|\s--recursive\b/.test(p)) {
    const targets = words.slice(1).filter(w => !w.startsWith("-"));
    if (!targets.length || targets.some(t => !SAFE_RM.test(t.replace(/^["']|["']$/g, ""))))
      block("rm -rf는 빌드 산출물(dist, .astro, node_modules, public/pagefind, .lighthouseci)에만 쓴다.");
  }
  if (/^(Remove-Item|ri|del|rd|rmdir)\b/i.test(p) && /-Recurse\b|\s\/s\b/i.test(p)) {
    const targets = words.slice(1).filter(w => !w.startsWith("-") && !w.startsWith("/"));
    if (!targets.length || targets.some(t => !SAFE_RM.test(t.replace(/^["']|["']$/g, "").replaceAll("\\", "/"))))
      block("재귀 삭제는 빌드 산출물에만 쓴다.");
  }

  // 5) 비밀값 파일: 읽기·쓰기·복사 모두 금지(예시 파일만 허용)
  if (/(^|[\s"'=\/\\])\.dev\.vars(?!\.example)\b/.test(p) || /(^|[\s"'=\/\\])\.env(\.[\w-]+)?(?![\w.-]*example)(?=$|[\s"'])/.test(p))
    block(".dev.vars·.env는 열거나 만들지 않는다. 예시는 .dev.vars.example. 실제 값은 주인이 넣는다.");

  // 6) 배포·비밀값 명령: 배포는 Workers Builds가 한다(ADR-010)
  if (/^(npx\s+(-y\s+)?)?wrangler(@\S+)?\s+(deploy|publish|secret|delete|versions\s+deploy|rollback|kv|r2|d1)\b/.test(p))
    block("wrangler 배포·비밀값·저장소 명령은 사람이 한다. 로컬 확인은 `wrangler dev`까지.");

  // 7) 패키지 관리자는 npm만
  if (/^(pnpm|yarn|bun)\b/.test(p)) block("패키지 관리자는 npm만 쓴다(package-lock.json).");
  if (/^npm\s+publish\b/.test(p)) block("npm publish는 하지 않는다.");
}

if (reasons.length) {
  process.stderr.write(
    "실행 전 차단(.claude/hooks/guard-commands.mjs):\n- " +
      [...new Set(reasons)].join("\n- ") +
      "\n정말 필요하면 이유를 적어 주인(또는 코디네이터)에게 묻는다.\n"
  );
  process.exit(2);
}
