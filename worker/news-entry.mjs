import { z } from "zod";
import { stringify } from "yaml";
import { SITE } from "../site.config.ts";
import { agentSchema } from "../src/content/schema.ts";
import { routes } from "../src/data/routes.ts";

export const agentId = "hermes-news";
export const keyPattern = /^[a-zA-Z0-9_-]{16,100}$/;
export const day = 86_400_000;

const localDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: SITE.timezone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

export const newsPayload = z.object({
  kind: z.literal("digest"),
  lang: z.literal("ko"),
  agent_id: z.literal(agentId),
  run_id: z.string().min(3).max(100),
  idempotency_key: z.string().regex(keyPattern),
  collected_at: z.iso.datetime({ offset: true }),
  title: z.string().trim().min(2).max(120),
  summary: z.string().trim().min(10).max(400),
  body_md: z.string().trim().min(1).max(20_000),
  category: agentSchema.shape.category,
  tags: agentSchema.shape.tags,
  sources: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(300),
        url: z.url({ protocol: /^https?$/ }).max(1500),
        publisher: z.string().trim().min(1).max(120),
        published_at: z.iso.date(),
        summary: z.string().trim().min(10).max(400).optional(),
      })
    )
    .min(1)
    .max(15),
});

function sourceUrl(value) {
  const url = new URL(value);
  url.hash = "";
  return url.href;
}

export function makeEntry(data) {
  const input = newsPayload.parse(data);
  const collected = Date.parse(input.collected_at);
  const parts = Object.fromEntries(
    localDate.formatToParts(collected).map(({ type, value }) => [type, value])
  );
  const afternoon = Number(parts.hour) >= 12;
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const slug = `hermes-news-${date}-${afternoon ? "pm" : "am"}`;
  const publishedAt = `${date}T${SITE.agentBatchTimesKst[afternoon ? 1 : 0]}:00+09:00`;
  const sources = input.sources.map(source => ({
    title: source.title,
    url: sourceUrl(source.url),
    publisher: source.publisher,
    publishedAt: source.published_at,
  }));
  const urls = sources.map(source => source.url);
  if (
    new Set(urls).size !== urls.length ||
    urls.some(value => {
      const url = new URL(value);
      return url.username || url.password;
    })
  ) {
    throw new RangeError("출처에는 서로 다른 원문 주소를 넣어 주세요.");
  }
  const frontmatter = {
    type: "agent",
    kind: input.kind,
    title: input.title,
    summary: input.summary,
    category: input.category,
    tags: input.tags,
    publishedAt,
    ai: "generated",
    sources,
    source: "agent",
    agentId,
    runId: input.run_id,
    idempotencyKey: input.idempotency_key,
    collectedAt: input.collected_at,
    promoted: false,
  };
  agentSchema.parse(frontmatter);
  // 외부 본문은 일반 텍스트로 저장한다. 링크는 상세 화면의 출처 목록에서 표시한다.
  const body = input.body_md
    .split(/\r?\n/)
    .map(line =>
      line
        .trim()
        .replace(
          /[!-\/:-@\[-`{-~]/g,
          character => `&#${character.charCodeAt(0)};`
        )
    )
    .filter(Boolean)
    .join("\n\n");
  return {
    key: input.idempotency_key,
    slug,
    title: input.title,
    path: `src/content/agent/${parts.year}/${parts.month}/${slug}.md`,
    url: new URL(routes.entry("agent", slug), `https://${SITE.domain}`).href,
    due: Date.parse(publishedAt),
    collected,
    urls,
    markdown: `---\n${stringify(frontmatter)}---\n\n${body}\n`,
  };
}
