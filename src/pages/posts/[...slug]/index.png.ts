import type { APIRoute } from "astro";
import { getPosts, type Post } from "@/utils/posts";
import { getPostSlug } from "@/utils/getPostPaths";
import { postFilter } from "@/utils/postFilter";
import { renderOgImage } from "@/utils/og/renderOgImage";
import { CATEGORIES, type Category } from "@/data/taxonomy";
import config from "@/config";

export async function getStaticPaths() {
  if (!config.features.dynamicOgImage) {
    return [];
  }

  const posts = await getPosts().then(p =>
    p.filter(post => postFilter(post) && !post.data.ogImage)
  );

  return posts.map(post => ({
    params: { slug: getPostSlug(post.id, post.filePath) },
    props: post,
  }));
}

export const GET: APIRoute = async ({ props }) => {
  if (!config.features.dynamicOgImage) {
    return new Response(null, { status: 404, statusText: "Not found" });
  }

  const post = props as Post;
  const category = CATEGORIES[post.data.category as Category];

  const png = await renderOgImage({
    title: post.data.title,
    footerStart: category
      ? `${category.ko} · ${post.data.author}`
      : post.data.author,
    footerEnd: config.site.title,
    tile: category?.tile,
  });

  return new Response(png, { headers: { "Content-Type": "image/png" } });
};
