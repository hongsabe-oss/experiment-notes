/**
 * 수정 이력(B-14, FR-VIEW-04). 빌드할 때 Git 기록에서 글 파일 한 개의 버전 목록과 변경점을 읽는다.
 * 서버 코드가 아니다: 정적 빌드 중에만 git을 부르고 결과는 HTML로 굳는다.
 *
 * - CI는 전체 기록이 필요하다(actions/checkout fetch-depth: 0).
 * - git이 없거나 얕은 복제(shallow)면 있는 만큼만 보여 주고 shallow=true로 알린다.
 */
import { execFileSync } from "node:child_process";
import path from "node:path";

export type DiffLine = { kind: "add" | "del" | "ctx" | "hunk"; text: string };

export type Version = {
  hash: string;
  short: string;
  date: Date;
  subject: string;
  added: number;
  removed: number;
  lines: DiffLine[];
  /** 너무 길어서 잘랐는가 */
  truncated: boolean;
  /** 이 버전에서 파일이 있던 경로(이름을 바꾼 글도 따라간다). 지운 버전이면 null */
  path: string | null;
};

export type History = { versions: Version[]; shallow: boolean };

const MAX_LINES = 400;
const SEP = "\u001f";
const MARK = "\u001eCOMMIT";

function git(args: string[]): string {
  return execFileSync("git", args, {
    cwd: process.cwd(),
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    stdio: ["ignore", "pipe", "ignore"],
  });
}

let shallowCache: boolean | undefined;
function isShallow(): boolean {
  if (shallowCache === undefined) {
    try {
      shallowCache =
        git(["rev-parse", "--is-shallow-repository"]).trim() === "true";
    } catch {
      shallowCache = true;
    }
  }
  return shallowCache;
}

const cache = new Map<string, History>();

/** 파일 하나의 이력. 최신이 먼저. 같은 빌드에서 여러 번 불러도 git은 한 번만 돈다. */
export function getHistory(filePath: string | undefined): History {
  if (!filePath) return { versions: [], shallow: isShallow() };
  const rel = path
    .relative(process.cwd(), path.resolve(filePath))
    .split(path.sep)
    .join("/");
  const hit = cache.get(rel);
  if (hit) return hit;

  let out = "";
  try {
    out = git([
      "-c",
      "core.quotepath=off",
      "log",
      "--follow",
      "--no-color",
      "--no-ext-diff",
      "--unified=2",
      `--format=${MARK}${SEP}%H${SEP}%h${SEP}%aI${SEP}%s`,
      "-p",
      "--",
      rel,
    ]);
  } catch {
    out = "";
  }

  const versions: Version[] = [];
  for (const chunk of out.split(MARK).slice(1)) {
    const [header, ...rest] = chunk.split("\n");
    const [, hash, short, iso, subject] = header.split(SEP);
    const v: Version = {
      hash,
      short,
      date: new Date(iso),
      subject: subject ?? "",
      added: 0,
      removed: 0,
      lines: [],
      truncated: false,
      path: null,
    };
    let inHunk = false;
    for (const line of rest) {
      if (line.startsWith("@@")) {
        inHunk = true;
        push(v, { kind: "hunk", text: line.replace(/^(@@[^@]*@@).*/, "$1") });
        continue;
      }
      if (!inHunk) {
        // diff --git·index·---·+++ 머리줄. +++ 줄에서 이 버전의 파일 경로를 얻는다
        if (line.startsWith("+++ ")) {
          const p = line.slice(4);
          v.path = p === "/dev/null" ? null : p.replace(/^b\//, "");
        }
        continue;
      }
      if (line.startsWith("diff --git")) {
        inHunk = false;
        continue;
      }
      if (line.startsWith("+")) {
        v.added++;
        push(v, { kind: "add", text: line.slice(1) });
      } else if (line.startsWith("-")) {
        v.removed++;
        push(v, { kind: "del", text: line.slice(1) });
      } else if (line.startsWith(" ")) {
        push(v, { kind: "ctx", text: line.slice(1) });
      }
    }
    versions.push(v);
  }

  const result = { versions, shallow: isShallow() };
  cache.set(rel, result);
  return result;
}

function push(v: Version, line: DiffLine) {
  if (v.lines.length >= MAX_LINES) {
    v.truncated = true;
    return;
  }
  v.lines.push(line);
}

/**
 * 버전마다 그때의 파일 전체 내용(두 버전 임의 비교용, B-14 후속). versions와 같은 순서.
 * 읽지 못한 버전(지운 버전 등)은 null.
 */
export function getVersionTexts(versions: Version[]): (string | null)[] {
  return versions.map(v => {
    if (!v.path) return null;
    try {
      return git(["show", `${v.hash}:${v.path}`]);
    } catch {
      return null;
    }
  });
}
