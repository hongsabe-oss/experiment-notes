/**
 * 토큰 밖 색 값 검사 (B-05, AGENTS.md 규칙 3).
 * 색 값은 src/styles/tokens.css 한 곳에만 둔다. 나머지 코드는 var(--토큰)이나
 * Tailwind 토큰 색 이름(bg-paper, text-ink, bg-tile-mint …)만 쓴다.
 *
 * 실행: npm run lint:colors   (npm run validate 안에서도 돈다)
 * 잡는 것: #hex, rgb()/hsl()/oklch() 등 색 함수, Tailwind 기본 팔레트 클래스(bg-red-500, text-white …),
 *          CSS 색 속성에 쓴 이름 색(color: red …), 이미지 안 SVG 색(fill="#000" …)
 * 예외: 그 줄에 `token-ok: 이유` 주석을 단 줄(.claude/hooks/check-invariants.mjs와 같은 표시).
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const TOKENS = join("src", "styles", "tokens.css");
const SCAN_DIRS = ["src"];
const SCAN_FILES = ["astro.config.ts", "astro-paper.config.ts", "site.config.ts"];
const EXT = /\.(css|astro|ts|tsx|js|mjs|jsx|svg|mdx)$/;

const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const NAMED = "white|black|red|green|blue|gray|grey|yellow|orange|purple|pink|brown|navy|silver|maroon|olive|teal|aqua|lime|fuchsia";

const RULES = [
  { name: "#hex 색", re: /(?<![&\w])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g },
  { name: "색 함수", re: /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/g },
  {
    name: "Tailwind 기본 팔레트",
    re: new RegExp(
      String.raw`(?<![\w-])(?:[\w-]+:)*(?:bg|text|border(?:-[xytrblse])?|fill|stroke|from|via|to|outline|ring|ring-offset|decoration|shadow|divide|placeholder|caret|accent)-(?:white|black|(?:${PALETTE})-\d{2,3})\b`,
      "g"
    ),
  },
  {
    name: "이름 색",
    re: new RegExp(
      String.raw`(?:^|[\s;{"'])(?:color|background(?:-color)?|fill|stroke|border(?:-[a-z]+)?-color|outline-color)\s*[:=]\s*["']?(?:[^;"'\n]*\s)?(?:${NAMED})\b(?![\w-])`,
      "gi"
    ),
  },
];

function walk(dir) {
  return readdirSync(dir).flatMap(f => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return walk(p);
    return EXT.test(p) ? [p] : [];
  });
}

const files = [
  ...SCAN_DIRS.flatMap(d => walk(join(ROOT, d))),
  ...SCAN_FILES.map(f => join(ROOT, f)),
].filter(f => relative(ROOT, f) !== TOKENS);

let found = 0;
for (const file of files) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((line, i) => {
    if (line.includes("token-ok")) return;
    for (const { name, re } of RULES) {
      for (const m of line.matchAll(re)) {
        found++;
        const where = relative(ROOT, file).split(sep).join("/");
        console.error(`${where}:${i + 1}  ${name}: ${m[0].trim()}`);
      }
    }
  });
}

if (found > 0) {
  console.error(
    `\n토큰 밖 색 값 ${found}개. src/styles/tokens.css의 토큰(var(--ink), bg-paper 등)으로 바꾸세요.`
  );
  process.exit(1);
}
console.log(`토큰 밖 색 값 0개 (${files.length}개 파일 검사, 기준: ${TOKENS.split(sep).join("/")})`);
