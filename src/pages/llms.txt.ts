/**
 * llms.txt(B-19, FR-AGT-01) — https://llmstxt.org 형식.
 * 사이트 소개 + 카테고리 + 유형별 글 목록(마크다운 원문 .md 주소). 빌드할 때마다 다시 만든다.
 * 에이전트 요약은 작성자 검토 전 자료라 넣지 않는다(R1).
 */
import type { APIRoute } from "astro";
import { getPosts } from "@/utils/posts";
import { getSortedPosts } from "@/utils/getSortedPosts";
import { abs } from "@/utils/feeds";
import { routes } from "@/data/routes";
import { CATEGORIES, CATEGORY_SLUGS, TYPES } from "@/data/taxonomy";
import { SITE } from "@/site.config";

const SECTIONS = ["note", "lab", "scrap", "digest"] as const;

export const GET: APIRoute = async () => {
  const posts = getSortedPosts(await getPosts());
  const example = posts[0];

  const out: string[] = [
    `# ${SITE.name}`,
    "",
    `> ${SITE.description}. 글은 계속 고쳐 쓰며 자란다(묘목 → 성장 중 → 성숙).`,
    `> 글: ${SITE.contentLicense}, 코드 조각: ${SITE.codeLicense}. 인용·출처 자료는 원저작자에게 권리가 있다.`,
    "",
    "모든 글은 주소 끝에 .md를 붙이면 마크다운 원문을 받을 수 있다." +
      (example
        ? ` 예: ${abs(routes.entryMd(example.data.type, example.id))}`
        : ""),
    "독자판(쉽게·크게·어린이)은 ?v=beginner|seniors|kids 로 볼 수 있지만, 원문이 기준이다.",
    `에이전트가 자동 수집한 요약(/${TYPES.agent.path}/)은 작성자 검토 전 자료이므로 인용할 때 원 출처를 확인한다.`,
    "",
    "## 시작하기",
    `- [처음 오셨나요?](${abs(routes.start())}): 사이트 소개와 추천 읽기 순서`,
    `- [전체 글](${abs(routes.list())}): 카테고리·유형·태그로 거르는 목록`,
    "",
    "## 카테고리",
    ...CATEGORY_SLUGS.map(
      c =>
        `- [${CATEGORIES[c].ko}](${abs(routes.category(c))}): ${CATEGORIES[c].desc}`
    ),
  ];

  for (const type of SECTIONS) {
    const list = posts.filter(p => p.data.type === type);
    if (!list.length) continue;
    out.push("", `## ${TYPES[type].list}`);
    for (const p of list)
      out.push(
        `- [${p.data.title}](${abs(routes.entryMd(type, p.id))}): ${p.data.description}`
      );
  }

  out.push(
    "",
    "## Optional",
    `- [RSS](${abs(routes.rss())})`,
    `- [사이트맵](${abs("/sitemap-index.xml")})`,
    `- [라이선스](${abs(routes.licenses())})`,
    ""
  );

  return new Response(out.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
