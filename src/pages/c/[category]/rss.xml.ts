/**
 * 카테고리 RSS(B-16, FR-CAT-02). /c/<slug>/rss.xml
 * 직접 쓴 글만 넣는다. 에이전트 요약은 승격 전까지 알림에 나오지 않는다(R1).
 */
import rss from "@astrojs/rss";
import type { APIRoute } from "astro";
import { getPosts } from "@/utils/posts";
import { getSortedPosts } from "@/utils/getSortedPosts";
import { getPostUrl } from "@/utils/getPostPaths";
import { CATEGORIES, CATEGORY_SLUGS, type Category } from "@/data/taxonomy";
import { rssExtras } from "@/utils/feeds";
import { routes } from "@/data/routes";
import config from "@/config";

export function getStaticPaths() {
  return CATEGORY_SLUGS.map(category => ({ params: { category } }));
}

export const GET: APIRoute = async ({ params }) => {
  const category = params.category as Category;
  const cat = CATEGORIES[category];
  const posts = getSortedPosts(await getPosts()).filter(
    p => p.data.category === category
  );

  return rss({
    title: `${config.site.title} · ${cat.ko}`,
    description: cat.intro,
    site: config.site.url,
    // 글 주소는 끝 슬래시 없이(ADR-016)
    trailingSlash: false,
    items: posts.map(post => ({
      link: getPostUrl(post, config.site.lang),
      title: post.data.title,
      description: post.data.description,
      pubDate: new Date(post.data.modDatetime ?? post.data.pubDatetime),
      categories: [cat.ko, ...post.data.tags],
    })),
    ...rssExtras(routes.categoryRss(category)),
  });
};
