// 글꼴 조각 만들기(ADR-019). 손으로 한 번 돌리고 결과(public/fonts/·src/styles/fonts/)를 커밋한다.
// 빌드·CI에서는 돌지 않는다. 외부 패키지 없음.
//
// 입력: unicode-range로 나뉜 @font-face CSS(Pretendard 동적 서브셋, Google Fonts CSS 등)와 그 woff2 파일.
// 하는 일:
//  1. 쓰는 굵기의 woff2 조각을 public/fonts/<이름>/<굵기>-<번호>.woff2로 복사한다.
//  2. CSS를 다시 쓴다. 한글 조각 가운데 "자주 쓰는 글자"가 아닌 조각(코드 포인트가 거의 이어진 조각)은
//     unicode-range를 처음~끝 한 구간으로 줄이고 먼저 선언한다. 나중에 선언한 @font-face가 겹치는 글자를
//     먼저 가져가므로(CSS Fonts 4), 자주 쓰는 글자는 뒤에 선언한 원래 조각에서 받는다. CSS가 약 1/5로 준다.
//
// 사용 예(경로는 받은 패키지 위치):
//   node scripts/build-fonts.mjs --name pretendard --family Pretendard \
//     --in 400=<pretendard>/dist/web/static/Pretendard-Regular.css \
//     --in 700=<pretendard>/dist/web/static/Pretendard-Bold.css \
//     --in 800=<pretendard>/dist/web/static/Pretendard-ExtraBold.css
//   node scripts/build-fonts.mjs --name nanum-pen --family "Nanum Pen Script" --in 400=<google>/nanum-pen.css
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : d;
};
const name = opt("name");
const family = opt("family");
const inputs = args
  .map((a, i) => (a === "--in" ? args[i + 1] : null))
  .filter(Boolean)
  .map(s => {
    const [weight, file] = s.split(/=(.*)/s);
    return { weight: Number(weight), file };
  });
if (!name || !family || inputs.length === 0) {
  console.error("사용법은 파일 맨 위 주석을 보세요.");
  process.exit(1);
}

const OUT_DIR = path.join("public", "fonts", name);
const CSS_FILE = path.join("src", "styles", "fonts", `${name}.css`);
const URL_BASE = `/fonts/${name}`;
const HANGUL = [0xac00, 0xd7a3];

const parseRange = r => {
  const set = new Set();
  for (const part of r.split(",")) {
    const [a, b] = part.trim().replace(/^U\+/i, "").split("-");
    const from = parseInt(a, 16);
    const to = b ? parseInt(b, 16) : from;
    for (let c = from; c <= to; c++) set.add(c);
  }
  return set;
};
const hex = c => c.toString(16);
const formatRange = cps => {
  const s = [...cps].sort((x, y) => x - y);
  const out = [];
  for (let i = 0; i < s.length; ) {
    let j = i;
    while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
    out.push(`U+${hex(s[i])}${j > i ? `-${hex(s[j])}` : ""}`);
    i = j + 1;
  }
  return out.join(",");
};

/** @font-face 블록 → { url, cps } (나온 순서 유지) */
function readFaces(file) {
  const css = readFileSync(file, "utf8");
  const dir = path.dirname(file);
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => {
    const src = body.match(/url\(\s*["']?([^"')]+\.woff2)["']?\s*\)/);
    const range = body.match(/unicode-range\s*:\s*([^;}]+)/);
    if (!src || !range) throw new Error(`woff2·unicode-range가 없는 블록: ${file}`);
    return { url: path.resolve(dir, src[1]), cps: parseRange(range[1]) };
  });
}

// 예전 조각만 지운다(라이선스 파일은 남긴다)
mkdirSync(OUT_DIR, { recursive: true });
for (const f of readdirSync(OUT_DIR)) {
  if (f.endsWith(".woff2")) rmSync(path.join(OUT_DIR, f));
}
mkdirSync(path.dirname(CSS_FILE), { recursive: true });

// 굵기가 달라도 같은 번호 조각은 unicode-range가 같다. 같은 번호끼리 붙여 써야 gzip이 잘 줄인다.
// 선언 순서는 같은 굵기 안에서만 의미가 있다.
const early = [];
const late = new Map();
const notes = [];
for (const { weight, file } of inputs) {
  const faces = readFaces(file).map((f, i) => ({ ...f, i }));
  const isHangulOnly = f =>
    [...f.cps].every(c => c >= HANGUL[0] && c <= HANGUL[1]);
  const span = f => [Math.min(...f.cps), Math.max(...f.cps)];
  // 이어진 조각: 한글만 있고, 구간 길이가 글자 수의 3배 안쪽
  const dense = faces.filter(f => {
    if (!isHangulOnly(f)) return false;
    const [a, b] = span(f);
    return b - a + 1 <= f.cps.size * 3;
  });
  // 이어진 조각끼리 구간이 겹치면 줄이지 않는다(겹친 쪽은 원래 목록 그대로)
  const sorted = [...dense].sort((x, y) => span(x)[0] - span(y)[0]);
  const collapsed = new Set();
  sorted.forEach((f, k) => {
    const prev = sorted[k - 1];
    const next = sorted[k + 1];
    if (prev && span(prev)[1] >= span(f)[0]) return;
    if (next && span(next)[0] <= span(f)[1]) return;
    collapsed.add(f);
  });

  const face = (f, range) => {
    const out = `${weight}-${f.i}.woff2`;
    copyFileSync(f.url, path.join(OUT_DIR, out));
    return `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};font-display:swap;src:url(${URL_BASE}/${out}) format("woff2");unicode-range:${range}}`;
  };
  // 1) 드문 글자 조각(구간 하나) 먼저, 2) 나머지(자주 쓰는 글자·기호)는 원래 목록·순서대로
  for (const f of faces.filter(f => collapsed.has(f))) {
    const [a, b] = span(f);
    early.push(face(f, `U+${hex(a)}-${hex(b)}`));
  }
  for (const f of faces.filter(f => !collapsed.has(f))) {
    const k = formatRange(f.cps);
    late.set(k, [...(late.get(k) ?? []), face(f, k)]);
  }
  const core = faces.find(f => f.cps.has(0x61));
  notes.push(
    `${weight}: 조각 ${faces.length}개(구간으로 줄임 ${collapsed.size}), 라틴 포함 조각 ${weight}-${core?.i}.woff2`
  );
}

writeFileSync(
  CSS_FILE,
  `/* 자동 생성: scripts/build-fonts.mjs (ADR-019). 손으로 고치지 않는다. */\n${[...early, ...[...late.values()].flat()].join("\n")}\n`
);
console.log(notes.join("\n"));
console.log(`→ ${CSS_FILE}, ${OUT_DIR}/`);
