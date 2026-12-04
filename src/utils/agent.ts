/**
 * 에이전트 글(src/content/agent/YYYY/MM/<slug>.md) 주소·표시 도우미(규칙 9, ADR-006).
 * 에이전트 글은 /scrap/agent/<slug>에만 있다. 작성자 한마디로 승격되기 전에는 noindex·검색 제외.
 */
import type { CollectionEntry } from "astro:content";
import { routes } from "@/data/routes";

export type AgentEntry = CollectionEntry<"agent">;

/** 슬러그 = 파일 이름(연·월 폴더는 주소에 넣지 않는다) */
export const agentSlug = (e: AgentEntry) => e.id.split("/").pop() ?? e.id;

export const agentUrl = (e: AgentEntry) => routes.entry("agent", agentSlug(e));

/** 승격: 작성자 한마디가 있고 promoted. 이때만 검색엔진·사이트 검색에 나온다(R1) */
export const isPromoted = (e: AgentEntry) =>
  e.data.promoted && !!e.data.authorComment;

/** 출처 표시용 도메인(본문 링크는 출처만, 설계 메모 P1-6) */
export function sourceDomain(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
