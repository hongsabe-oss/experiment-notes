// Stop: 이 세션이 바꾼 파일만 빠르게 검사한다. 무거운 build·astro check는 하지 않는다(PR 전에 직접 npm run validate).
// 실패하면 exit 2 + stderr로 Claude에게 돌려보내 고치게 한다. 통과하면 기록을 지운다.
import { readFileSync, existsSync, rmSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";
import { checkInvariants } from "./check-invariants.mjs";

const input = JSON.parse(readFileSync(0, "utf8"));
if (input.stop_hook_active) process.exit(0); // 한 번 되돌린 뒤면 통과(무한 반복 방지)
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const state = path.join(root, `.claude/state/${input.session_id}.txt`);
if (!input.session_id || !existsSync(state)) process.exit(0);
const files = [...new Set(readFileSync(state, "utf8").split(/\r?\n/).filter(Boolean))].filter(f =>
  existsSync(path.join(root, f)) && !f.includes("\"")
);

const errs = [];
// npx 대신 node_modules/.bin을 직접 부른다(빠름). Windows는 .cmd라 셸로 한 줄 명령을 넘긴다.
// 인자는 모두 큰따옴표로 감싼다(sh·cmd 공통). 파일 경로에 큰따옴표가 있으면 건너뛴다.
const q = s => `"${s}"`;
const run = (bin, args) => {
  const exe = path.join(root, "node_modules/.bin", process.platform === "win32" ? `${bin}.cmd` : bin);
  try {
    execSync([exe, ...args].map(q).join(" "), { cwd: root, stdio: "pipe", timeout: 120_000 });
  } catch (e) {
    errs.push(`$ ${bin} ${args.join(" ")}\n${String(e.stdout ?? "") + String(e.stderr ?? "")}`.slice(-4000));
  }
};

if (!existsSync(path.join(root, "node_modules/.bin"))) {
  process.stderr.write("검사 미실행: node_modules가 없다(npm ci 필요). 보고에 '훅 검사 미실행'이라고 적는다.\n");
  process.exit(0);
}

// 1) 콘텐츠 스키마: 글·스키마·분류가 바뀌면 validate-content(빠름, 빌드 없음)
if (files.some(f => /^src\/content\/.*\.mdx?$/.test(f) || /^src\/(content\/schema|data\/(taxonomy|routes))\.ts$/.test(f)))
  run("tsx", ["scripts/validate-content.ts"]);

// 2) ESLint: 바뀐 코드 파일만
const code = files.filter(f => /\.(astro|ts|tsx|js|mjs|cjs)$/.test(f));
if (code.length) run("eslint", code);

// 3) Prettier: CI의 format:check와 같은 범위(.prettierignore 밖 파일은 건너뛴다)
run("prettier", ["--check", "--ignore-unknown", ...files]);

// 4) 설계 불변식: 색 토큰·주소·에이전트 글 위치 (추가된 줄만)
const inv = checkInvariants(files);
if (inv.length) errs.push("설계 불변식 위반(AGENTS.md 규칙 1·3·9). 예외면 그 줄에 `token-ok: 이유`/`route-ok: 이유`:\n" + inv.join("\n"));

if (errs.length) {
  process.stderr.write("마무리 전 검사 실패. 고친 뒤 다시 마무리한다:\n\n" + errs.join("\n\n") + "\n");
  process.exit(2);
}
rmSync(state, { force: true });
