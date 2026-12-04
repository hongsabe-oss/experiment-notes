// 성능 예산 검사(B-26, NFR-01·02). 빌드 결과(dist/)를 읽는다. `npm run check:budget`
// - 글 상세 페이지가 처음 받는 JS(외부 <script src>, modulepreload, 그 파일이 정적으로 import하는 묶음,
//   인라인 <script>)를 압축 전 크기로 더해 50KB 이하인지 본다. 동적 import(검색 색인 등)는 넣지 않는다.
// - 압축 전 기준이라 실제 전송량(gzip)보다 엄격하다. LCP는 Lighthouse CI(lighthouserc.json)가 본다.
import { existsSync, readFileSync, globSync } from "node:fs";
import path from "node:path";

const DIST = "dist";
const LIMIT = 50 * 1024;
const TYPE_DIRS = ["notes", "lab", "scrap", "digest"];

const read = f => readFileSync(path.join(DIST, f), "utf8");

/** /_astro/x.js와 그 파일이 정적으로 import하는 파일들 */
function collect(file, seen) {
  if (seen.has(file) || !existsSync(path.join(DIST, file))) return;
  seen.add(file);
  const code = read(file);
  const dir = path.posix.dirname(file);
  for (const m of code.matchAll(
    /(?:^|[;\s}])(?:import|export)\s*(?:[\w*{}\s,$]+from\s*)?["']([^"']+\.js)["']/g
  )) {
    const spec = m[1];
    const next = spec.startsWith("/")
      ? spec.slice(1)
      : path.posix.normalize(path.posix.join(dir, spec));
    collect(next, seen);
  }
}

const pages = TYPE_DIRS.flatMap(d =>
  globSync(`${d}/*/index.html`, { cwd: DIST }).map(f => f.replace(/\\/g, "/"))
);
if (!pages.length) {
  console.error("✗ 글 상세 페이지를 찾지 못했어요. 먼저 npm run build");
  process.exit(1);
}

let worst = { page: "", bytes: 0 };
const fails = [];
for (const page of pages) {
  const html = read(page);
  const files = new Set();
  for (const m of html.matchAll(
    /<script[^>]*\ssrc="\/([^"]+\.js)"|<link[^>]*rel="modulepreload"[^>]*href="\/([^"]+\.js)"/g
  ))
    collect(m[1] ?? m[2], files);
  let bytes = [...files].reduce(
    (n, f) => n + Buffer.byteLength(read(f), "utf8"),
    0
  );
  for (const m of html.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/type="application\/(ld\+)?json"/.test(m[1])) continue;
    bytes += Buffer.byteLength(m[2], "utf8");
  }
  if (bytes > worst.bytes) worst = { page, bytes };
  if (bytes > LIMIT) fails.push(`${page}: JS ${(bytes / 1024).toFixed(1)}KB`);
}

const kb = n => `${(n / 1024).toFixed(1)}KB`;
if (fails.length) {
  console.error(fails.map(f => `✗ ${f}`).join("\n"));
  console.error(`\n글 상세 JS 예산 ${kb(LIMIT)}를 넘었어요(압축 전).`);
  process.exit(1);
}
console.log(
  `✓ 글 상세 ${pages.length}쪽 JS 예산 통과 · 가장 큰 쪽 ${worst.page} ${kb(worst.bytes)} / ${kb(LIMIT)}(압축 전)`
);
