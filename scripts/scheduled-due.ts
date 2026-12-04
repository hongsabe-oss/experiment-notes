/**
 * 예약 글 중 "지난 N분 사이에 공개 시각이 된 글"을 찾는다(B-22).
 * 정기 재빌드 워크플로가 이 결과가 있을 때만 빌드를 부른다(빌드 시간 아끼기).
 * 공개 규칙은 src/utils/postFilter.ts와 같다(날짜만 적은 글은 그날 사이트 시간대 0시).
 *
 * 실행: npx tsx scripts/scheduled-due.ts [--since 분(기본 65)] [--now ISO시각]
 * GitHub Actions에서는 GITHUB_OUTPUT에 due=true|false 를 쓴다.
 */
import { readFileSync, appendFileSync, globSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { SITE } from '../site.config';
import { isDateOnlyText, publishInstant } from '../src/utils/siteTime';

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const sinceMin = Number(arg('since') ?? 65);
const now = arg('now') ? new Date(arg('now')!) : new Date();
const from = new Date(now.getTime() - sinceMin * 60_000);

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const files = globSync('src/content/{notes,lab,scrap,digest}/*/ko.md', { cwd: ROOT }).map((f) => f.replace(/\\/g, '/'));

const due: string[] = [];
const upcoming: string[] = [];
for (const file of files) {
  const m = readFileSync(`${ROOT}/${file}`, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) continue;
  // yaml(1.2) 파서는 날짜를 문자열로 둔다 → 날짜만인지 시각까지인지 그대로 보인다
  const fm = parseYaml(m[1]);
  if (fm?.draft === true || fm?.publishedAt == null) continue;
  const raw = String(fm.publishedAt);
  const dateOnly = isDateOnlyText(raw);
  const opensAt = publishInstant(SITE.timezone, new Date(dateOnly ? `${raw.trim()}T00:00:00Z` : raw), dateOnly);
  if (Number.isNaN(opensAt.getTime())) continue;
  const line = `${file} → ${opensAt.toISOString()}`;
  if (opensAt > from && opensAt <= now) due.push(line);
  else if (opensAt > now) upcoming.push(line);
}

console.log(`기준 ${now.toISOString()}, 지난 ${sinceMin}분`);
console.log(due.length ? `공개할 예약 글 ${due.length}편:\n  ${due.join('\n  ')}` : '공개할 예약 글 없음');
if (upcoming.length) console.log(`남은 예약 글 ${upcoming.length}편:\n  ${upcoming.join('\n  ')}`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `due=${due.length > 0}\n`);
