/**
 * 글 상세(B-09)에서 쓰는 계산: 읽는 시간, 날짜 표기, 관련 글, 독자판 목록.
 * 화면 코드는 이 파일의 결과만 그린다.
 */
import { getCollection, type CollectionEntry } from "astro:content";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { SITE, type Reader } from "@/site.config";
import type { Post } from "@/utils/posts";
import { resolveTimezone } from "@/utils/resolveTimezone";

dayjs.extend(utc);
dayjs.extend(timezone);

const tz = resolveTimezone(SITE.timezone);

/** 한국어 본문 기준 1분에 500자. 코드·기호도 한 글자로 센다. 최소 1분. */
export function readingMinutes(body: string | undefined): number {
  const text = (body ?? "")
    .replace(/^---[\s\S]*?---/, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\s+/g, "");
  return Math.max(1, Math.round(text.length / 500));
}

/** 2026-11-02 */
export const fullDate = (d: Date) => dayjs(d).tz(tz).format("YYYY-MM-DD");
/** 같은 해면 11-27, 다르면 2026-11-27 */
export function shortDate(d: Date, base: Date) {
  const day = dayjs(d).tz(tz);
  return day.year() === dayjs(base).tz(tz).year()
    ? day.format("MM-DD")
    : day.format("YYYY-MM-DD");
}

/**
 * 관련 글: 같은 태그 하나에 2점, 같은 카테고리 1점, 같은 학습 경로 2점.
 * 점수가 0인 글은 넣지 않는다. 동점이면 최근에 고친 글이 먼저.
 */
export function getRelated(post: Post, all: Post[], limit = 3): Post[] {
  const tags = new Set(post.data.tags);
  const pathOf = (p: Post) =>
    p.source.data.type === "note" ? p.source.data.path?.[0] : undefined;
  const myPath = pathOf(post);
  const time = (p: Post) =>
    (p.data.modDatetime ?? p.data.pubDatetime).getTime();

  return all
    .filter(p => !(p.id === post.id && p.data.type === post.data.type))
    .map(p => {
      let score = 0;
      for (const t of p.data.tags) if (tags.has(t)) score += 2;
      if (p.data.category === post.data.category) score += 1;
      if (myPath && pathOf(p) === myPath) score += 2;
      return { p, score };
    })
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score || time(b.p) - time(a.p))
    .slice(0, limit)
    .map(x => x.p);
}

export type Variant = {
  reader: Exclude<Reader, "original">;
  entry: CollectionEntry<"derived">;
  /** 원문 version보다 오래된 판인가(FR-AI-06) */
  stale: boolean;
};

const hasDerived =
  Object.keys(
    import.meta.glob([
      "/src/content/{notes,lab}/*/ko.*.md",
      "/src/content/{notes,lab}/*/en.md",
    ])
  ).length > 0;

/**
 * 이 글의 한국어 독자판 중 사람이 승인한 것만(규칙 8). 영어판은 /en/ 화면이 생길 때 따로 다룬다.
 * 순서는 site.config.ts의 readers 순서.
 */
export async function getVariants(post: Post): Promise<Variant[]> {
  if (!hasDerived) return [];
  const src = post.source.data;
  if (src.type !== "note" && src.type !== "lab") return [];
  const dir = src.type === "note" ? "notes" : "lab";
  const version = src.version;
  const derived = await getCollection(
    "derived",
    d =>
      (d.filePath ?? "")
        .split("\\")
        .join("/")
        .includes(`src/content/${dir}/${post.id}/ko.`) &&
      d.data.lang === "ko" &&
      d.data.status === "approved" &&
      d.data.reader !== "original"
  );
  const order = Object.keys(SITE.readers);
  return derived
    .map(entry => ({
      reader: entry.data.reader as Variant["reader"],
      entry,
      stale: entry.data.derivedFrom.version < version,
    }))
    .sort((a, b) => order.indexOf(a.reader) - order.indexOf(b.reader));
}
