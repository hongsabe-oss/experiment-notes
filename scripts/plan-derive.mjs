// ai-derive 워크플로가 만들 파생본 목록을 정한다. 출력: GitHub Actions output 형식 "todo=<slug>:<target>,..."
// 규칙: readersEnabled: true 인 원문만, 이미 approved이고 원문 version과 같은 파생본은 건너뛴다.
import { readFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

const [slugArg = '', targetsArg = ''] = process.argv.slice(2);
const DEFAULT_TARGETS = ['beginner', 'seniors', 'kids', 'en'];
const fm = (p) => Object.fromEntries((readFileSync(p, 'utf8').match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '')
  .split('\n').map((l) => l.match(/^(\w+):\s*(.*)$/)).filter(Boolean).map((m) => [m[1], m[2]]));

const changed = slugArg
  ? [`src/content/notes/${slugArg}/ko.md`]
  : execSync('git diff --name-only HEAD~1 HEAD -- "src/content/*/*/ko.md"').toString().trim().split('\n').filter(Boolean);

const todo = [];
for (const file of changed) {
  if (!existsSync(file)) continue;
  const o = fm(file);
  if (o.readersEnabled !== 'true' && !slugArg) continue;
  const dir = file.replace(/\/ko\.md$/, '');
  const slug = dir.split('/').pop();
  const targets = targetsArg ? targetsArg.split(',') : DEFAULT_TARGETS;
  for (const t of targets) {
    const f = t === 'en' ? `${dir}/en.md` : `${dir}/ko.${t}.md`;
    if (existsSync(f)) {
      const d = readFileSync(f, 'utf8');
      const ver = d.match(/version:\s*(\d+)/)?.[1];
      if (/status:\s*approved/.test(d) && ver === o.version) continue;
    }
    todo.push(`${slug}:${t}`);
  }
}
console.log(`todo=${todo.join(',')}`);
