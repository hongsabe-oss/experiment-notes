import { routes, canonical } from "@/data/routes";
import type { Post } from "@/utils/posts";
import config from "@/config";

/**
 * 글 주소(B-08). 모든 주소는 src/data/routes.ts에서 만든다(규칙 1).
 *  - 상세: routes.entry(type, slug) → /notes/<slug>, /lab/<slug>, /scrap/<slug>, /digest/<n>
 *  - canonical: 독자판(?v=)·쿼리를 뗀 원문 주소(NFR-13)
 *  - 옛 AstroPaper 주소 /posts/<slug>는 새 주소로 301(src/pages/posts/[slug].astro, _redirects)
 */
type PostRef = Pick<Post, "id"> & { data: Pick<Post["data"], "type"> };

type Lang = "ko" | "en";
const toLang = (locale: string | undefined): Lang =>
  locale === "en" ? "en" : "ko";

/** 화면 링크·RSS용 주소 */
export function getPostUrl(
  post: PostRef,
  locale: string | undefined = config.site.lang
): string {
  return routes.entry(post.data.type, post.id, toLang(locale));
}

/** [...entry] 동적 경로의 매개변수(앞 슬래시 없이) */
export function getEntryParam(post: PostRef): string {
  return routes.entry(post.data.type, post.id).replace(/^\//, "");
}

/** canonical 절대 주소. 독자판·쿼리와 상관없이 원문 */
export function getCanonicalUrl(
  post: PostRef,
  site: URL | undefined,
  locale: string | undefined = config.site.lang
): string {
  return new URL(
    canonical(post.data.type, post.id, toLang(locale)),
    site ?? config.site.url
  ).href;
}
