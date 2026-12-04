import { getRelativeLocaleUrl } from "astro:i18n";
import config from "@/config";

// B-02: 키트 컬렉션의 글 id는 이미 슬러그다(src/utils/posts.ts).
// 하위 폴더를 주소에 넣던 AstroPaper 규칙은 쓰지 않는다. 주소 체계는 B-08에서 routes.ts로 옮긴다.
function getPostSlugPath(id: string, _filePath: string | undefined): string {
  return id;
}

/**
 * Returns the slug-only path for use as a route param in `getStaticPaths`.
 * No base prefix, no locale — Astro handles those at a higher level.
 * e.g. `/examples/my-post`
 */
export function getPostSlug(id: string, filePath: string | undefined): string {
  return `/${getPostSlugPath(id, filePath)}`;
}

/**
 * Returns a fully navigable URL for use in `<a href>` and RSS links.
 * Applies both locale routing and the configured Astro base via
 * `getRelativeLocaleUrl`.
 * e.g. `/posts/my-post` or `/en/posts/my-post`
 */
export function getPostUrl(
  id: string,
  filePath: string | undefined,
  locale: string | undefined = config.site.lang
): string {
  return getRelativeLocaleUrl(locale, `posts/${getPostSlugPath(id, filePath)}`);
}
