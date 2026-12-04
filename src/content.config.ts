/**
 * Astro content collections 연결부. 스키마 본문은 ./content/schema.ts.
 * 원문·파생본을 한 폴더에 두고 파일 이름(ko.md, ko.kids.md, en.md)으로 구분한다.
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

const originals = (dir: string) =>
  glob({ base: `./src/content/${dir}`, pattern: "*/ko.md" });
const derived = (dir: string) =>
  glob({
    base: `./src/content/${dir}`,
    pattern: ["*/ko.*.md", "*/en.md", "*/en.*.md"],
  });

export const collections = {
  notes: defineCollection({ loader: originals("notes"), schema: noteSchema }),
  notesDerived: defineCollection({
    loader: derived("notes"),
    schema: derivedSchema,
  }),
  lab: defineCollection({ loader: originals("lab"), schema: labSchema }),
  labDerived: defineCollection({
    loader: derived("lab"),
    schema: derivedSchema,
  }),
  scrap: defineCollection({
    loader: glob({ base: "./src/content/scrap", pattern: "*.md" }),
    schema: scrapSchema,
  }),
  digest: defineCollection({
    loader: glob({ base: "./src/content/digest", pattern: "*.md" }),
    schema: digestSchema,
  }),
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
