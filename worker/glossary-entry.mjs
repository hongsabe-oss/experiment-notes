import { z } from "zod";

export const glossaryAgentId = "hermes-glossary";

export const glossaryPayload = z.object({
  kind: z.literal("glossary"),
  slug: z
    .string()
    .max(72)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[^\r\n]+$/),
  definition: z
    .string()
    .trim()
    .min(10)
    .max(400)
    .regex(/^[^\r\n]+$/),
  source_url: z.url({ protocol: /^https$/ }).max(1500),
});

export function makeGlossaryEntry(data, status = "draft") {
  const { slug, title, definition, source_url } = glossaryPayload.parse(data);
  const source = new URL(source_url);
  if (source.username || source.password) {
    throw new RangeError("출처 URL에서 인증 정보를 빼 주세요.");
  }
  const destination = source.href
    .replaceAll("<", "%3C")
    .replaceAll(">", "%3E")
    .replaceAll("\\", "%5C")
    .replaceAll("&", "&amp;");
  return {
    slug: `hermes-glossary-${slug}`,
    path: `src/content/pages/glossary/${slug}.md`,
    title,
    markdown: [
      "---",
      `title: ${JSON.stringify(title)}`,
      `description: ${JSON.stringify(definition)}`,
      `status: ${status}`,
      "---",
      "",
      `[출처](<${destination}>)`,
      "",
    ].join("\n"),
  };
}
