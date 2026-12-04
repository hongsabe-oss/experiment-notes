/**
 * Astro content collections 연결부(B-07). 스키마 본문은 ./content/schema.ts.
 * 원문·파생본을 한 폴더에 두고 파일 이름(ko.md, ko.kids.md, en.md)으로 구분한다.
 * 빌드 밖 검사(scripts/validate-content.ts)도 같은 스키마를 쓴다.
 */
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import {
  noteSchema,
  labSchema,
  scrapSchema,
  digestSchema,
  agentSchema,
  derivedSchema,
  pageSchema,
} from "./content/schema";

// 한 글 = 한 폴더(ADR-004): <type>/<slug>/ko.md 가 원문, 같은 폴더의 ko.<reader>.md·en.md 가 파생본.
const originals = (dir: string) =>
  glob({ base: `./src/content/${dir}`, pattern: "*/ko.md" });

export const collections = {
  notes: defineCollection({ loader: originals("notes"), schema: noteSchema }),
  lab: defineCollection({ loader: originals("lab"), schema: labSchema }),
  scrap: defineCollection({ loader: originals("scrap"), schema: scrapSchema }),
  digest: defineCollection({
    loader: originals("digest"),
    schema: digestSchema,
  }),
  /**
   * 파생본(독자판·번역). 독자판은 노트·실험에만 만든다(Q5).
   * 한 컬렉션으로 모아 두면 아직 파생본이 없는 유형 때문에 빈 컬렉션 경고가 나지 않는다.
   * id 예: notes/agent-division/ko.kids
   */
  derived: defineCollection({
    loader: glob({
      base: "./src/content",
      pattern: [
        "{notes,lab}/*/ko.*.md",
        "{notes,lab}/*/en.md",
        "{notes,lab}/*/en.*.md",
      ],
    }),
    schema: derivedSchema,
  }),
  /** 에이전트 글: agent/YYYY/MM/<slug>.md 한 파일(규칙 9) */
  agent: defineCollection({
    loader: glob({ base: "./src/content/agent", pattern: "**/*.md" }),
    schema: agentSchema,
  }),
  /** 고정 페이지(소개·처음 오셨나요·라이선스 등). 키트 밖에서 AstroPaper가 쓰던 컬렉션 */
  pages: defineCollection({
    loader: glob({ base: "./src/content/pages", pattern: "**/[^_]*.md" }),
    schema: pageSchema,
  }),
};
