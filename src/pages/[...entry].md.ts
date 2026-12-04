/**
 * 글의 마크다운 원문(B-19, FR-AGT-02): /notes/<slug>.md, /lab/<slug>.md …
 * 주소는 routes.entryMd. 공개된 원문(ko.md)만 낸다(초안·예약·파생판·에이전트 글 제외).
 */
import type { APIRoute } from "astro";
import { getPosts, type Post } from "@/utils/posts";
import { getSortedPosts } from "@/utils/getSortedPosts";
import { entryMarkdown } from "@/utils/feeds";
import { routes } from "@/data/routes";

export async function getStaticPaths() {
  const posts = getSortedPosts(await getPosts());
  return posts.map(post => ({
    // routes.entryMd = "/<유형>/<slug>.md" → 매개변수는 앞 슬래시와 .md를 뺀 부분
    params: {
      entry: routes
        .entryMd(post.data.type, post.id)
        .replace(/^\//, "")
        .replace(/\.md$/, ""),
    },
    props: { post },
  }));
}

export const GET: APIRoute = ({ props }) =>
  new Response(entryMarkdown((props as { post: Post }).post), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
