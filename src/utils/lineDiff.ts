/**
 * 줄 단위 비교(수정 이력에서 두 버전 임의 비교, B-14 후속). 브라우저에서 돈다. 외부 패키지 없음.
 * 가장 긴 공통 부분(LCS)으로 같은 줄·추가·삭제를 나누고, 바뀐 곳 둘레 몇 줄만 남겨 덩어리로 묶는다.
 */
export type LineOp = { kind: "ctx" | "add" | "del"; text: string };
export type Hunk = {
  /** 기준 버전·비교 버전에서 이 덩어리가 시작하는 줄(1부터) */
  fromLine: number;
  toLine: number;
  lines: LineOp[];
};

/** 이보다 크면(줄 수 곱) 계산하지 않는다. 글 한 편은 보통 수백 줄이다 */
export const MAX_CELLS = 4_000_000;

export function diffLines(a: string[], b: string[]): LineOp[] | null {
  // 앞뒤의 같은 줄은 먼저 떼어 표를 줄인다
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const n = endA - start;
  const m = endB - start;
  if ((n + 1) * (m + 1) > MAX_CELLS) return null;

  // dp[i][j] = a[start+i..], b[start+j..]의 LCS 길이(한 줄 배열로)
  const w = m + 1;
  const dp = new Uint32Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * w + j] =
        a[start + i] === b[start + j]
          ? dp[(i + 1) * w + j + 1] + 1
          : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1]);
    }
  }

  const ops: LineOp[] = a.slice(0, start).map(text => ({ kind: "ctx", text }));
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[start + i] === b[start + j]) {
      ops.push({ kind: "ctx", text: a[start + i] });
      i++;
      j++;
    } else if (j < m && (i === n || dp[i * w + j + 1] > dp[(i + 1) * w + j])) {
      // 점수가 같으면 삭제를 먼저 적는다(git diff와 같은 순서)
      ops.push({ kind: "add", text: b[start + j] });
      j++;
    } else {
      ops.push({ kind: "del", text: a[start + i] });
      i++;
    }
  }
  for (const text of a.slice(endA)) ops.push({ kind: "ctx", text });
  return ops;
}

/** 바뀐 줄 둘레 context줄만 남겨 덩어리로 묶는다(git diff와 같은 방식) */
export function toHunks(ops: LineOp[], context = 2): Hunk[] {
  const hunks: Hunk[] = [];
  let fromLine = 1;
  let toLine = 1;
  let current: Hunk | null = null;
  let lastChange = -Infinity;

  ops.forEach((op, k) => {
    const isChange = op.kind !== "ctx";
    // 다음 바뀐 줄이 context 안에 있는가
    let nearNext = false;
    if (!isChange) {
      for (let d = 1; d <= context && k + d < ops.length; d++) {
        if (ops[k + d].kind !== "ctx") nearNext = true;
      }
    }
    const keep = isChange || nearNext || k - lastChange <= context;
    if (keep) {
      if (!current) {
        current = { fromLine, toLine, lines: [] };
        hunks.push(current);
      }
      current.lines.push(op);
    } else {
      current = null;
    }
    if (isChange) lastChange = k;
    if (op.kind !== "add") fromLine++;
    if (op.kind !== "del") toLine++;
  });
  return hunks;
}

export function countChanges(ops: LineOp[]) {
  let added = 0;
  let removed = 0;
  for (const op of ops) {
    if (op.kind === "add") added++;
    if (op.kind === "del") removed++;
  }
  return { added, removed };
}
