/**
 * 사이트 시간대(site.config.ts의 timezone) 벽시계 시각 ↔ 실제 시각 변환(B-22).
 * 예약 발행 시각을 "한국 시각 2026-12-05 09:00"처럼 쓰고, 파일에는 시간대를 붙여
 * `2026-12-05T09:00:00+09:00`으로 저장한다. 외부 패키지 없이 Intl만 쓴다
 * (관리 화면 브라우저 코드·빌드·검증 스크립트가 함께 쓴다).
 */

const pad = (n: number) => String(n).padStart(2, "0");

/** 실제 시각 d를 시간대 tz의 벽시계 구성 요소로 */
function partsIn(tz: string, d: Date) {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const get = (type: string) =>
    Number(f.formatToParts(d).find(p => p.type === type)?.value);
  return {
    y: get("year"),
    mo: get("month"),
    d: get("day"),
    h: get("hour"),
    mi: get("minute"),
    s: get("second"),
  };
}

/** 시간대 tz의 d 시점 UTC 오프셋(분). 서울은 540 */
export function offsetMinutes(tz: string, d: Date): number {
  const p = partsIn(tz, d);
  const asUtc = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s);
  return Math.round((asUtc - Math.floor(d.getTime() / 1000) * 1000) / 60000);
}

/** 실제 시각 → tz 벽시계 "YYYY-MM-DDTHH:mm" (datetime-local 입력 형식) */
export function toWallClock(tz: string, d: Date): string {
  const p = partsIn(tz, d);
  return `${p.y}-${pad(p.mo)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}`;
}

const WALL_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/;

/** tz 벽시계 "YYYY-MM-DD[THH:mm[:ss]]" → 실제 시각. 형식이 아니면 null */
export function fromWallClock(tz: string, wall: string): Date | null {
  const m = wall.trim().match(WALL_RE);
  if (!m) return null;
  const [y, mo, d, h = "0", mi = "0", s = "0"] = m.slice(1);
  const guess = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
  // 오프셋은 그 시각 기준(서머타임 대비): 한 번 더 맞춘다
  let t = guess - offsetMinutes(tz, new Date(guess)) * 60000;
  t = guess - offsetMinutes(tz, new Date(t)) * 60000;
  return new Date(t);
}

/** tz 벽시계 → 시간대를 붙인 ISO 문자열 "YYYY-MM-DDTHH:mm:00+09:00" */
export function wallClockWithOffset(tz: string, wall: string): string | null {
  const date = fromWallClock(tz, wall);
  if (!date) return null;
  const off = offsetMinutes(tz, date);
  const sign = off >= 0 ? "+" : "-";
  const abs = Math.abs(off);
  return `${toWallClock(tz, date)}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** frontmatter 값이 날짜만 적은 것인가("2026-12-04"). 시각이 있으면 false */
export function isDateOnlyText(raw: string): boolean {
  return /^['"]?\d{4}-\d{2}-\d{2}['"]?$/.test(raw.trim());
}

/**
 * 공개 시각. 날짜만 적은 글은 그날 사이트 시간대 0시부터 공개한다
 * (YAML은 `2026-12-04`를 UTC 0시로 읽으므로 그 날짜를 사이트 시간대 0시로 옮긴다).
 * 시각을 적은 글은 적힌 시각 그대로.
 */
export function publishInstant(tz: string, d: Date, dateOnly: boolean): Date {
  if (!dateOnly) return d;
  const day = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  return fromWallClock(tz, day) ?? d;
}
