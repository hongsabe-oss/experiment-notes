/**
 * 홈 화면(B-10) 데이터. 직접 쓴 글과 에이전트 글을 나눈다(R1, ADR-006):
 * 에이전트 요약은 '이번 주 스크랩' 묶음에만 들어가고 다른 칸에는 절대 섞이지 않는다.
 */
import { getCollection, type CollectionEntry } from "astro:content";
import type { Post } from "@/utils/posts";

const WEEK = 7 * 24 * 60 * 60 * 1000;
const time = (p: Post) => (p.data.modDatetime ?? p.data.pubDatetime).getTime();

export type ScrapItem =
  | { kind: "scrap"; post: Post; date: Date }
  | { kind: "agent"; entry: CollectionEntry<"agent">; date: Date };

const hasAgent =
  Object.keys(import.meta.glob("/src/content/agent/**/*.md")).length > 0;

/** 공개된 에이전트 글(초안·예약 제외). 카테고리 페이지(B-16)도 쓴다 */
export async function getAgentPosts(now: Date) {
  if (!hasAgent) return [];
  return getCollection(
    "agent",
    e => !e.data.draft && e.data.publishedAt.getTime() <= now.getTime()
  );
}

export async function getHomeData(posts: Post[], now = new Date()) {
  const notes = posts.filter(p => p.data.type === "note");
  const byUpdated = (a: Post, b: Post) => time(b) - time(a);

  // 오늘의 노트: featured 지정 노트 중 최근에 고친 것, 없으면 가장 최근 노트
  const hero =
    [...notes].filter(p => p.data.featured).sort(byUpdated)[0] ??
    [...notes].sort(byUpdated)[0] ??
    [...posts].sort(byUpdated)[0];

  const lab = posts.filter(p => p.data.type === "lab").sort(byUpdated)[0];

  const recentNotes = notes
    .filter(p => p !== hero)
    .sort(byUpdated)
    .slice(0, 3);

  const digest = posts
    .filter(p => p.data.type === "digest")
    .sort(
      (a, b) => b.data.pubDatetime.getTime() - a.data.pubDatetime.getTime()
    )[0];

  // 이번 주 스크랩: 최근 7일 안의 스크랩 + 에이전트 요약. 비면 최근 스크랩 3개
  const since = now.getTime() - WEEK;
  const scraps = posts.filter(p => p.data.type === "scrap");
  const agents = await getAgentPosts(now);
  let week: ScrapItem[] = [
    ...scraps
      .filter(p => p.data.pubDatetime.getTime() >= since)
      .map(p => ({
        kind: "scrap" as const,
        post: p,
        date: p.data.pubDatetime,
      })),
    ...agents
      .filter(e => e.data.publishedAt.getTime() >= since)
      .map(e => ({
        kind: "agent" as const,
        entry: e,
        date: e.data.publishedAt,
      })),
  ];
  const isThisWeek = week.length > 0;
  if (!isThisWeek) {
    week = scraps
      .sort(
        (a, b) => b.data.pubDatetime.getTime() - a.data.pubDatetime.getTime()
      )
      .slice(0, 3)
      .map(p => ({
        kind: "scrap" as const,
        post: p,
        date: p.data.pubDatetime,
      }));
  }
  week.sort((a, b) => b.date.getTime() - a.date.getTime());

  return { hero, lab, recentNotes, digest, week: week.slice(0, 6), isThisWeek };
}
