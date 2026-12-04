/**
 * 콘텐츠 검증 — CI와 수신 Worker가 같은 규칙을 쓰는지 확인한다.
 * 실행: npx tsx scripts/validate-content.ts
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, basename, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { noteSchema, labSchema, scrapSchema, digestSchema, agentSchema, derivedSchema, parseVariant, isStale } from '../src/content/schema';
import { routes, canonical } from '../src/data/routes';
import { normalizeTag } from '../src/data/taxonomy';

// fileURLToPath: Windows에서도 올바른 경로(C:\...)가 나오게 한다.
const ROOT = fileURLToPath(new URL('../src/content/', import.meta.url));
const schemaByType: Record<string, any> = { note: noteSchema, lab: labSchema, scrap: scrapSchema, digest: digestSchema, agent: agentSchema };

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === 'pages' ? [] : walk(p); // 고정 페이지는 별도 스키마
    return p.endsWith('.md') ? [p] : [];
  });
}
function frontmatter(path: string) {
  const m = readFileSync(path, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) throw new Error(`frontmatter 없음: ${path}`);
  return parseYaml(m[1]);
}

let fail = 0;
const originals = new Map<string, any>();
const scraps = new Set<string>();
const digests: { rel: string; items: string[] }[] = [];
const files = walk(ROOT);
for (const f of files) {
  const fm = frontmatter(f);
  const v = parseVariant(basename(f));
  const isDerived = v && !(v.lang === 'ko' && v.reader === 'original');
  const schema = isDerived ? derivedSchema : schemaByType[fm.type];
  const r = schema?.safeParse(fm) ?? { success: false, error: { issues: [{ path: ['type'], message: 'type 없음' }] } };
  const rel = relative(ROOT, f).split(sep).join('/');
  if (!r.success) { fail++; console.log(`✗ ${rel}`); r.error.issues.forEach((i: any) => console.log(`   ${i.path.join('.')}: ${i.message}`)); continue; }
  console.log(`✓ ${rel}`);
  if (!isDerived && (fm.type === 'note' || fm.type === 'lab')) originals.set(basename(dirname(f)), r.data);
  if (!isDerived && fm.type === 'scrap') scraps.add(basename(dirname(f)));
  if (!isDerived && fm.type === 'digest') digests.push({ rel, items: r.data.items });
}
// 다이제스트가 싣는 스크랩이 실제로 있는지(B-07)
for (const d of digests) {
  const missing = d.items.filter((s: string) => !scraps.has(s));
  if (missing.length) { fail++; console.log(`✗ ${d.rel}: items에 없는 스크랩 ${missing.join(', ')}`); }
}
// 파생본 최신 여부
for (const f of files) {
  const v = parseVariant(basename(f));
  if (!v || (v.lang === 'ko' && v.reader === 'original')) continue;
  const d = derivedSchema.parse(frontmatter(f));
  const o = originals.get(d.derivedFrom.slug);
  if (o && isStale(o, d)) console.log(`! ${relative(ROOT, f).split(sep).join('/')}: 원문 v${o.version}보다 오래됨(v${d.derivedFrom.version}) → '원문이 더 최신' 안내`);
}
// 발행 시각·본문 이미지(B-22)
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const now = Date.now();
for (const f of files) {
  const rel = relative(ROOT, f).split(sep).join('/');
  const text = readFileSync(f, 'utf8');
  const fm = frontmatter(f);
  // 시각을 적었으면 시간대도 적어야 한다(빌드 서버는 UTC라 9시간 어긋난다)
  const pub = typeof fm.publishedAt === 'string' ? fm.publishedAt.trim() : null;
  if (pub && /\d{2}:\d{2}/.test(pub) && !/(Z|[+-]\d{2}:?\d{2})$/.test(pub)) {
    fail++; console.log(`✗ ${rel}: publishedAt에 시간대가 없음(${pub}) → 예: ${pub.slice(0, 16)}:00+09:00`);
  }
  if (pub && !fm.draft && /\d{2}:\d{2}/.test(pub) && new Date(pub).getTime() > now) {
    console.log(`⏰ ${rel}: 예약 글 — ${pub}부터 공개(그 뒤 첫 빌드)`);
  }
  // 본문 이미지: 대체 텍스트 필수, 파일이 있어야 함, 5MB 넘으면 경고(FR-ADM-04)
  const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---/, '');
  for (const m of body.matchAll(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?[^)]*\)/g)) {
    const [, alt, src] = m;
    if (!alt.trim()) { fail++; console.log(`✗ ${rel}: 이미지 대체 텍스트 없음(${src})`); }
    if (/^(https?:)?\/\//.test(src) || src.startsWith('/')) continue;
    const imgPath = join(dirname(f), decodeURI(src));
    let size: number;
    try { size = statSync(imgPath).size; } catch { fail++; console.log(`✗ ${rel}: 이미지 파일 없음(${src})`); continue; }
    if (size > MAX_IMAGE_BYTES) console.log(`! ${rel}: 이미지가 5MB를 넘음(${src}, ${(size / 1024 / 1024).toFixed(1)}MB) → 줄여서 올리기 권장`);
  }
}

// 일부러 틀린 예: 스키마가 막아야 한다
const bad = agentSchema.safeParse({ type: 'agent', kind: 'post', title: 'x', summary: '짧음', category: 'gaming', sources: [], source: 'agent', agentId: 'Hermes', runId: 'r', idempotencyKey: 'k', collectedAt: 'x', publishedAt: '2026-01-01', promoted: true });
console.log(bad.success ? '✗ 잘못된 에이전트 글이 통과함' : `✓ 잘못된 에이전트 글 거부(${bad.error.issues.length}건)`);
if (bad.success) fail++;

// URL 규칙 예시
const ex = {
  home: routes.home(), en: routes.home('en'), cat: routes.category('security'), cat2: routes.category('ai', 'ko', 2),
  entry: routes.entry('note', 'agent-division'), kids: routes.entry('note', 'agent-division', 'ko', 'kids'),
  enEntry: routes.entry('note', 'agent-division', 'en'), md: routes.entryMd('note', 'agent-division'),
  agent: routes.entry('agent', 'hermes-webhook-trigger'), filter: routes.list('ko', { cat: ['security'], type: ['scrap'] }),
  canonicalKids: canonical('note', 'agent-division', 'ko'), tag: normalizeTag('대형언어모델'),
};
console.log(JSON.stringify(ex, null, 2));
process.exit(fail ? 1 : 0);
