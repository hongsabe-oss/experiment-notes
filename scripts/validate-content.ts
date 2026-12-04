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
