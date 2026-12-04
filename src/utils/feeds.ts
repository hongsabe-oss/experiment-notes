/**
 * 기계가 읽는 출력(B-19): 글의 마크다운 원문(.md), llms.txt, RSS 공통 값.
 * 주소는 routes.ts로만 만들고(규칙 1), 절대 주소는 site.config의 사이트 주소에 붙인다.
 */
import { routes } from "@/data/routes";
import { CATEGORIES, STAGES, TYPES, type Category } from "@/data/taxonomy";
import { fullDate } from "@/utils/entry";
import type { Post } from "@/utils/posts";
import { SITE } from "@/site.config";
import config from "@/config";

export const abs = (path: string) => new URL(path, config.site.url).href;

/** RSS 공통: atom self 링크(W3C 검증기 권장)와 언어 */
export function rssExtras(selfPath: string) {
  return {
    xmlns: { atom: "http://www.w3.org/2005/Atom" },
    customData: [
      `<language>ko</language>`,
      `<atom:link href="${abs(selfPath)}" rel="self" type="application/rss+xml"/>`,
    ].join(""),
  };
}

/** YAML 한 줄 값. JSON 문자열은 YAML에서도 그대로 읽힌다 */
const y = (v: string) => JSON.stringify(v);

/**
 * 글 하나의 마크다운 원문(FR-AGT-02). 사람이 쓴 본문은 손대지 않고,
 * 앞머리에 AI·도구가 쓰기 좋은 최소 정보(원문 주소·라이선스·분류)를 붙인다.
 */
export function entryMarkdown(post: Post): string {
  const src = post.source.data;
  const d = post.data;
  const category = d.category as Category;
  const lines = [
    "---",
    `title: ${y(d.title)}`,
    `summary: ${y(d.description)}`,
    `type: ${d.type}`,
    `category: ${category}`,
    d.tags.length ? `tags: [${d.tags.map(y).join(", ")}]` : null,
    src.type === "note" || src.type === "lab" ? `stage: ${src.stage}` : null,
    src.type === "lab" ? `status: ${src.status}` : null,
    `publishedAt: ${fullDate(d.pubDatetime)}`,
    d.modDatetime ? `updatedAt: ${fullDate(d.modDatetime)}` : null,
    `ai: ${src.ai}`,
    `canonical: ${abs(routes.entry(d.type, post.id))}`,
    `license: ${SITE.contentLicense}`,
    src.type === "scrap"
      ? `source: { title: ${y(src.source.title)}, url: ${y(src.source.url)}, publisher: ${y(src.source.publisher)} }`
      : null,
    "---",
    "",
    `# ${d.title}`,
    "",
    `> ${d.description}`,
    "",
    [
      `${TYPES[d.type].ko} · ${CATEGORIES[category].ko}`,
      src.type === "note" || src.type === "lab" ? STAGES[src.stage].ko : null,
      `${SITE.contentLicense} · ${SITE.name}`,
    ]
      .filter(Boolean)
      .join(" · "),
    "",
    src.type === "scrap" ? `내 한마디: ${src.comment}\n` : null,
    (post.source.body ?? "").trim(),
    "",
  ];
  return lines.filter(l => l !== null).join("\n");
}
