/**
 * URL 규칙 — 설계서 1장. 화면·RSS·사이트맵·MCP가 모두 이 함수로 주소를 만든다.
 *
 * 원칙
 *  - 한국어가 기본: 접두사 없음. 영어는 /en/ 접두사(hreflang 짝).
 *  - 독자판은 같은 주소 + ?v=<reader>. canonical은 항상 원문(NFR-13).
 *  - 카테고리는 /c/<slug>, 태그는 /t/<tag>. 필터는 쿼리(?cat=&type=&tag=).
 *  - 슬러그는 영문 소문자·하이픈. 한 번 공개한 주소는 바꾸지 않는다(바꾸면 301).
 */
import type { Category, ContentType } from "./taxonomy";
import { TYPES } from "./taxonomy";

type Lang = "ko" | "en";
type Reader = "original" | "beginner" | "seniors" | "kids";

const pre = (lang: Lang) => (lang === "en" ? "/en" : "");

export const routes = {
  home: (lang: Lang = "ko") => `${pre(lang)}/`,
  start: (lang: Lang = "ko") => `${pre(lang)}/start`,
  list: (
    lang: Lang = "ko",
    f: {
      cat?: Category[];
      type?: ContentType[];
      tag?: string[];
      page?: number;
    } = {}
  ) => {
    const q = new URLSearchParams();
    if (f.cat?.length) q.set("cat", f.cat.join(","));
    if (f.type?.length) q.set("type", f.type.join(","));
    if (f.tag?.length) q.set("tag", f.tag.join(","));
    if (f.page && f.page > 1) q.set("page", String(f.page));
    // 여러 값을 잇는 쉼표는 읽기 쉽게 그대로 둔다(?cat=ai,dev). 값 안의 쉼표는 태그 규칙상 없다.
    const s = q.toString().replace(/%2C/gi, ",");
    return `${pre(lang)}/all${s ? `?${s}` : ""}`;
  },
  category: (c: Category, lang: Lang = "ko", page = 1) =>
    `${pre(lang)}/c/${c}${page > 1 ? `/page/${page}` : ""}`,
  categoryRss: (c: Category, lang: Lang = "ko") =>
    `${pre(lang)}/c/${c}/rss.xml`,
  tag: (t: string, lang: Lang = "ko") =>
    `${pre(lang)}/t/${encodeURIComponent(t)}`,
  type: (t: ContentType, lang: Lang = "ko") => `${pre(lang)}/${TYPES[t].path}`,
  entry: (
    t: ContentType,
    slug: string,
    lang: Lang = "ko",
    reader: Reader = "original"
  ) =>
    `${pre(lang)}/${TYPES[t].path}/${slug}${reader !== "original" ? `?v=${reader}` : ""}`,
  /** AI·에이전트용 마크다운 원문 (FR-AGT-02) */
  entryMd: (t: ContentType, slug: string, lang: Lang = "ko") =>
    `${pre(lang)}/${TYPES[t].path}/${slug}.md`,
  history: (t: ContentType, slug: string) =>
    `/${TYPES[t].path}/${slug}/history`,
  path: (p: string, lang: Lang = "ko") => `${pre(lang)}/paths/${p}`,
  search: (q?: string, lang: Lang = "ko") =>
    `${pre(lang)}/search${q ? `?q=${encodeURIComponent(q)}` : ""}`,
  digestIssue: (n: number) => `/digest/${n}`,
  rss: (lang: Lang = "ko") => `${pre(lang)}/rss.xml`,
  newsletter: () => `/subscribe`,
  about: () => `/about`,
  glossary: () => `/glossary`,
  privacy: () => `/privacy`,
  licenses: () => `/licenses`,
  /** 댓글 원칙·삭제 요청(B-24) */
  community: () => `/community`,
  takedown: () => `/contact#takedown`,
  llms: () => `/llms.txt`,
  admin: () => `/keystatic`, // /admin 은 /keystatic 으로 301 (ADR-010)
  inbox: () => `/admin/inbox`,
  inboxApi: () => `/api/admin/inbox`,
  ingest: () => `/api/ingest`,
  /** 옛 AstroPaper 글 주소. 새 주소로 301만 한다(B-08). 새 링크에 쓰지 않는다 */
  legacyPost: (slug: string) => `/posts/${slug}`,
};

/** canonical: 독자판·쿼리는 떼고 원문 주소. 번역본은 자기 언어 주소가 canonical(hreflang으로 짝). */
export function canonical(t: ContentType, slug: string, lang: Lang) {
  return routes.entry(t, slug, lang, "original");
}
