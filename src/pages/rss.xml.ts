import rss from "@astrojs/rss";
import { getPosts } from "@/utils/posts";
import { getSortedPosts } from "@/utils/getSortedPosts";
import { getPostUrl } from "@/utils/getPostPaths";
import { rssExtras } from "@/utils/feeds";
import { routes } from "@/data/routes";
import config from "@/config";

export async function GET() {
  const posts = await getPosts();
  const sortedPosts = getSortedPosts(posts);

  return rss({
    title: config.site.title,
    description: config.site.description,
    site: config.site.url,
    // 글 주소는 끝 슬래시 없이(ADR-016)
    trailingSlash: false,
    items: sortedPosts.map(post => ({
      link: getPostUrl(post, config.site.lang),
      title: post.data.title,
      description: post.data.description,
      pubDate: new Date(post.data.modDatetime ?? post.data.pubDatetime),
      categories: post.data.tags,
    })),
    ...rssExtras(routes.rss()),
  });
}
