// 설계 불변식 빠른 검사 (AGENTS.md '지켜야 할 규칙' 1·3·9).
//   node .claude/hooks/check-invariants.mjs              → origin/main 이후 바뀐 파일의 '추가된 줄'만
//   node .claude/hooks/check-invariants.mjs a.astro b.css → 지정한 파일의 추가된 줄만
//   node .claude/hooks/check-invariants.mjs --all        → src 전체(기존 AstroPaper 부채 목록 보기용, 막지 않음)
// 예외는 그 줄에 `token-ok: 이유` 또는 `route-ok: 이유` 주석을 단다.
// verify-changed.mjs가 import해서 Stop 훅에서도 쓴다.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.env.CLAUDE_PROJECT_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const COLOR = /(^|[\s:(\[,=])#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(\s*[\d.]/;
const NAMED = /(?:color|background|border|fill|stroke|outline)[\w-]*\s*:\s*(?:white|black|red|blue|green|gray|grey|yellow|orange|purple|pink)\b/i;
const TW_ARBITRARY = /\b(?:bg|text|border|fill|stroke|ring|outline|from|to|via|shadow|decoration)-\[(?:#|rgb|hsl)/;
const ROUTE = /\bhref=["'`]\/(?!\/)|\bredirect\(\s*["'`]\/(?!\/)|\bnew URL\(\s*["'`]\/(?!\/)/;

const git = cmd => execSync(cmd, { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString();
function base() {
  for (const ref of ["origin/main", "main"]) {
    try { return git(`git merge-base HEAD ${ref}`).trim(); } catch { /* 다음 후보 */ }
  }
  return "HEAD";
}

/** 파일의 추가된 줄 [{n, text}] — 추적 안 된 파일은 전부 */
function addedLines(rel, b) {
  const abs = path.join(ROOT, rel);
  if (!existsSync(abs)) return [];
  let tracked = true;
  try { git(`git ls-files --error-unmatch -- "${rel}"`); } catch { tracked = false; }
  const all = readFileSync(abs, "utf8").split(/\r?\n/);
  if (!tracked) return all.map((text, i) => ({ n: i + 1, text }));
  const out = [];
  let n = 0;
  for (const line of git(`git diff -U0 ${b} -- "${rel}"`).split(/\r?\n/)) {
    const h = line.match(/^@@ -\S+ \+(\d+)/);
    if (h) { n = Number(h[1]); continue; }
    if (line.startsWith("+") && !line.startsWith("+++")) out.push({ n: n++, text: line.slice(1) });
  }
  return out;
}

export function changedFiles() {
  const b = base();
  const names = git(`git diff --name-only ${b}`) + git("git ls-files --others --exclude-standard");
  return [...new Set(names.split(/\r?\n/).filter(Boolean))];
}

/** 위반 목록(문자열 배열)을 돌려준다 */
export function checkInvariants(files, { all = false } = {}) {
  const b = all ? null : base();
  const errs = [];
  for (const rel of files) {
    const f = rel.split(path.sep).join("/");
    if (!existsSync(path.join(ROOT, f))) continue;
    const lines = all
      ? readFileSync(path.join(ROOT, f), "utf8").split(/\r?\n/).map((text, i) => ({ n: i + 1, text }))
      : addedLines(f, b);

    // 규칙 3: 색은 토큰만 (tokens.css 자신은 예외)
    if (/^src\/.*\.(astro|css|ts|tsx|jsx|mdx)$/.test(f) && f !== "src/styles/tokens.css") {
      for (const { n, text } of lines) {
        if (/token-ok/.test(text)) continue;
        if (COLOR.test(text) || NAMED.test(text) || TW_ARBITRARY.test(text))
          errs.push(`${f}:${n} 하드코딩한 색 → src/styles/tokens.css의 var(--…)를 쓴다: ${text.trim().slice(0, 100)}`);
      }
    }
    // 규칙 1: 주소는 routes.ts로만
    if (/^src\/.*\.(astro|ts|tsx|jsx|mdx)$/.test(f) && f !== "src/data/routes.ts") {
      for (const { n, text } of lines) {
        if (/route-ok/.test(text)) continue;
        if (ROUTE.test(text))
          errs.push(`${f}:${n} 주소를 문자열로 씀 → src/data/routes.ts의 routes.*()로 만든다: ${text.trim().slice(0, 100)}`);
      }
    }
    // 규칙 9: 에이전트 글은 src/content/agent/ 아래에만
    if (/^src\/content\/.*\.mdx?$/.test(f) && !f.startsWith("src/content/agent/")) {
      const fm = readFileSync(path.join(ROOT, f), "utf8").match(/^---\r?\n([\s\S]*?)\r?\n---/);
      if (fm && /^type:\s*agent\s*$/m.test(fm[1]))
        errs.push(`${f}: type: agent 글은 src/content/agent/YYYY/MM/<slug>.md에만 둔다.`);
    }
  }
  return errs;
}

function walk(dir) {
  return readdirSync(dir).flatMap(n => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [path.relative(ROOT, p).split(path.sep).join("/")];
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const all = args.includes("--all");
  const files = all ? walk(path.join(ROOT, "src")) : args.length ? args : changedFiles();
  const errs = checkInvariants(files, { all });
  if (errs.length) {
    process.stdout.write(errs.join("\n") + `\n\n${errs.length}건${all ? " (전체 검사: 기존 코드 포함, 참고용)" : ""}\n`);
    process.exit(all ? 0 : 1);
  }
  process.stdout.write("설계 불변식 검사 통과\n");
}
