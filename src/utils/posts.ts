/**
 * 설계 키트 컬렉션(notes·lab·scrap·digest)을 AstroPaper 화면이 쓰던 "글" 모양으로 바꾼다.
 *
 * B-02 임시 연결부다. AstroPaper의 목록·상세·태그·RSS 화면은 그대로 두고,
 * 데이터만 키트 스키마에서 읽는다. 주소 체계(routes.ts)와 화면 교체는
 * B-08(주소)·B-09(글 상세) 이후에 한다.
 *
 * - 원문(ko.md)만 글로 다룬다. 독자판·번역(파생본)은 아직 목록에 넣지 않는다.
 * - 에이전트 글(agent)은 규칙 9에 따라 /scrap/agent/에만 나와야 하므로 여기서 뺀다.
 */
import { getCollection, type CollectionEntry } from "astro:content";
import { SITE } from "@/site.config";
import type { ContentType } from "@/data/taxonomy";

export type SourceEntry =
  | CollectionEntry<"notes">
  | CollectionEntry<"lab">
  | CollectionEntry<"scrap">
  | CollectionEntry<"digest">;

export type PostData = {
  title: string;
  description: string;
  pubDatetime: Date;
  modDatetime?: Date | null;
  featured?: boolean;
  draft?: boolean;
  tags: string[];
  author: string;
  ogImage?: string | { src: string };
  canonicalURL?: string;
  hideEditPost?: boolean;
  hideToc?: boolean;
  timezone?: string;
  type: ContentType;
  category: string;
};

export type Post = {
  /** 글 슬러그. 원문은 폴더 이름(notes/<slug>/ko.md), 그 밖에는 파일 이름 */
  id: string;
  filePath: string | undefined;
  data: PostData;
  /** render()에 넘길 원래 컬렉션 항목 */
  source: SourceEntry;
};

function slugOf(entry: SourceEntry): string {
  const parts = entry.id.split("/");
  const last = parts[parts.length - 1];
  return last === "ko" && parts.length > 1 ? parts[parts.length - 2] : last;
}

function toPost(entry: SourceEntry): Post {
  const d = entry.data;
  return {
    id: slugOf(entry),
    filePath: entry.filePath,
    source: entry,
    data: {
      title: d.title,
      description: d.summary,
      pubDatetime: d.publishedAt,
      modDatetime: d.updatedAt ?? null,
      featured: d.featured,
      draft: d.draft,
      tags: d.tags,
      author: SITE.author,
      type: d.type,
      category: d.category,
    },
  };
}

// 글이 하나도 없는 컬렉션을 getCollection으로 읽으면 Astro가 페이지마다 경고를 낸다.
// 파일이 있는 컬렉션만 읽는다(글이 생기면 자동으로 포함된다).
const hasFiles = {
  notes: Object.keys(import.meta.glob("/src/content/notes/*/ko.md")).length > 0,
  lab: Object.keys(import.meta.glob("/src/content/lab/*/ko.md")).length > 0,
  scrap: Object.keys(import.meta.glob("/src/content/scrap/*.md")).length > 0,
  digest: Object.keys(import.meta.glob("/src/content/digest/*.md")).length > 0,
};

/** 공개 대상 글 전체(초안 포함 — 초안 거르기는 postFilter가 한다) */
export async function getPosts(): Promise<Post[]> {
  const [notes, lab, scrap, digest] = await Promise.all([
    hasFiles.notes ? getCollection("notes") : [],
    hasFiles.lab ? getCollection("lab") : [],
    hasFiles.scrap ? getCollection("scrap") : [],
    hasFiles.digest ? getCollection("digest") : [],
  ]);
  return [...notes, ...lab, ...scrap, ...digest].map(toPost);
}
