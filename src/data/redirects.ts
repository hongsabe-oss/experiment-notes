/**
 * 301 리다이렉트 표(B-08). 주소는 routes.ts에서만 만든다.
 *  - 옛 AstroPaper 글 주소 /posts/<slug> → routes.entry(type, slug)
 *  - 카테고리 슬러그 변경(CATEGORY_REDIRECTS) → /c/<new> (규칙 2)
 * 빌드 때 dist/_redirects(Cloudflare 정적 파일이 읽음)로 쓰고,
 * src/pages/posts/[slug].astro는 같은 표로 HTML 리다이렉트 페이지를 만든다(다른 호스트·미리보기용).
 */
import { routes } from "./routes";
import { CATEGORY_REDIRECTS, type ContentType } from "./taxonomy";

export type Redirect = { from: string; to: string };

export function legacyPostRedirects(
  posts: { type: ContentType; slug: string }[]
): Redirect[] {
  return posts.map(({ type, slug }) => ({
    from: routes.legacyPost(slug),
    to: routes.entry(type, slug),
  }));
}

export function categoryRedirects(): Redirect[] {
  return Object.entries(CATEGORY_REDIRECTS).map(([old, now]) => ({
    from: routes.category(old as never),
    to: routes.category(now),
  }));
}

/** Cloudflare `_redirects` 형식. 끝 슬래시가 붙은 주소와 하위 주소도 함께 넘긴다 */
export function toRedirectsFile(list: Redirect[]): string {
  const lines = list.flatMap(({ from, to }) => [
    `${from} ${to} 301`,
    `${from}/ ${to} 301`,
    `${from}/* ${to}/:splat 301`,
  ]);
  return `# 빌드가 만든 파일(src/data/redirects.ts). 고치지 말 것.\n${lines.join("\n")}\n`;
}
