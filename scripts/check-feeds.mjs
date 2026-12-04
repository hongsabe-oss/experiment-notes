// 기계가 읽는 출력 검사(B-19). 빌드 결과(dist/)를 읽는다. `npm run check:feeds`
// - RSS(/rss.xml, /c/<slug>/rss.xml): 필수 요소, atom self 링크, 항목 주소·날짜
// - 사이트맵: 절대 주소, 사이트 주소와 같은 곳, 끝 슬래시 없음(ADR-016), 실제 파일이 있음
// - llms.txt: 제목·요약 줄, 사이트 안 링크가 모두 실제 파일
// - 마크다운 원문: 글 상세가 가리키는 .md가 모두 있고 앞머리로 시작
// 외부 패키지 없이 정규식으로 본다(형식 검증기는 PR에서 W3C 검증기로 한 번 더 확인).
import { existsSync, readFileSync, globSync } from "node:fs";
import path from "node:path";

const DIST = "dist";
const errors = [];
const fail = (file, msg) => errors.push(`${file}: ${msg}`);
const read = f => readFileSync(path.join(DIST, f), "utf8");

const robots = read("robots.txt");
const site = new URL(robots.match(/Sitemap:\s*(\S+)/)[1]).origin;

/** 사이트 주소 → dist 파일이 있나 */
function exists(urlStr) {
  const u = new URL(urlStr, site);
  if (u.origin !== site) return true;
  const p = decodeURIComponent(u.pathname);
  const candidates = p.endsWith("/")
    ? [`${p}index.html`]
    : path.extname(p)
      ? [p]
      : [`${p}/index.html`, `${p}.html`];
  return candidates.some(c => existsSync(path.join(DIST, c)));
}

const noTrailing = u => {
  const p = new URL(u).pathname;
  return p === "/" || !p.endsWith("/");
};

// RSS
const feeds = ["rss.xml", ...globSync("c/*/rss.xml", { cwd: DIST })];
for (const f of feeds) {
  const x = read(f);
  if (!x.startsWith("<?xml")) fail(f, "XML 선언 없음");
  for (const tag of ["title", "link", "description", "language"])
    if (!new RegExp(`<channel>[\\s\\S]*<${tag}>[^<]+</${tag}>`).test(x))
      fail(f, `channel에 <${tag}> 없음`);
  const self = x.match(/<atom:link href="([^"]+)" rel="self"/);
  if (!self) fail(f, "atom:link rel=self 없음");
  else if (new URL(self[1]).pathname !== `/${f.replace(/\\/g, "/")}`)
    fail(f, `self 주소가 파일과 다름: ${self[1]}`);
  const items = x.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  for (const it of items) {
    const link = it.match(/<link>([^<]+)<\/link>/)?.[1];
    const date = it.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1];
    if (!it.includes("<title>")) fail(f, "항목에 제목 없음");
    if (!link) fail(f, "항목에 link 없음");
    else {
      if (!link.startsWith(site)) fail(f, `항목 주소가 사이트 밖: ${link}`);
      if (!noTrailing(link)) fail(f, `끝 슬래시: ${link}`);
      if (!exists(link)) fail(f, `없는 글: ${link}`);
    }
    if (!date || Number.isNaN(Date.parse(date)))
      fail(f, `pubDate 이상: ${date}`);
  }
}

// 사이트맵
const index = read("sitemap-index.xml");
const maps = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
if (!maps.length) fail("sitemap-index.xml", "사이트맵이 없음");
let locCount = 0;
for (const m of maps) {
  const f = new URL(m).pathname.replace(/^\//, "");
  if (!existsSync(path.join(DIST, f))) {
    fail("sitemap-index.xml", `없는 사이트맵: ${m}`);
    continue;
  }
  for (const [, loc] of read(f).matchAll(/<loc>([^<]+)<\/loc>/g)) {
    locCount++;
    if (!loc.startsWith(`${site}/`)) fail(f, `사이트 밖 주소: ${loc}`);
    if (!noTrailing(loc)) fail(f, `끝 슬래시: ${loc}`);
    if (!exists(loc)) fail(f, `없는 페이지: ${loc}`);
    if (/\/history$|\/posts\/[^/]+$/.test(new URL(loc).pathname))
      fail(f, `사이트맵에 넣지 않는 주소: ${loc}`);
  }
}

// llms.txt
const llms = read("llms.txt");
if (!/^# \S/.test(llms)) fail("llms.txt", "첫 줄이 '# 이름'이 아님");
if (!/^> \S/m.test(llms)) fail("llms.txt", "'> 요약' 줄 없음");
for (const [, url] of llms.matchAll(/\]\((https?:[^)]+)\)/g))
  if (url.startsWith(site) && !exists(url))
    fail("llms.txt", `없는 주소: ${url}`);

// 마크다운 원문
let mdCount = 0;
for (const html of globSync("**/index.html", { cwd: DIST })) {
  const alt = read(html).match(
    /<link rel="alternate" type="text\/markdown" href="([^"]+)"/
  );
  if (!alt) continue;
  mdCount++;
  const f = alt[1].replace(/^\//, "");
  if (!existsSync(path.join(DIST, f))) fail(html, `없는 .md: ${alt[1]}`);
  else if (!read(f).startsWith("---\n")) fail(f, "앞머리(---)로 시작하지 않음");
}
if (!mdCount) fail("dist", "마크다운 원문 링크가 있는 글이 없음");

if (errors.length) {
  console.error(errors.map(e => `✗ ${e}`).join("\n"));
  console.error(`\n기계가 읽는 출력 ${errors.length}건 문제`);
  process.exit(1);
}
console.log(
  `✓ RSS ${feeds.length}개 · 사이트맵 주소 ${locCount}개 · llms.txt · 마크다운 원문 ${mdCount}개`
);
