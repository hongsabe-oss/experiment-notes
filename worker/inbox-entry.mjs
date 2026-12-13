import { z } from "zod";
import { stringify } from "yaml";
import { routes } from "../src/data/routes.ts";
import { scrapSchema } from "../src/content/schema.ts";
import { glossaryPayload, makeGlossaryEntry } from "./glossary-entry.mjs";
import { newsPayload } from "./news-entry.mjs";

const encoder = new TextEncoder();

export async function digest(value) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", encoder.encode(value))
    ),
    byte => byte.toString(16).padStart(2, "0")
  ).join("");
}

function sourceUrl(value, stripFragment = true) {
  const url = new URL(value);
  if (url.username || url.password) {
    throw new RangeError("출처 주소에서 인증 정보를 빼 주세요.");
  }
  if (stripFragment) url.hash = "";
  return url.href;
}

export async function inboxCandidates(input, isGlossary) {
  if (isGlossary) {
    const { slug, title, definition, source_url } =
      glossaryPayload.parse(input);
    return [
      {
        id: await digest("glossary/" + slug),
        kind: "glossary",
        slug,
        title,
        summary: definition,
        sourceUrl: sourceUrl(source_url, false),
      },
    ];
  }
  const batch = newsPayload.parse(input);
  return Promise.all(
    batch.sources.map(async source => {
      const url = sourceUrl(source.url);
      return {
        id: await digest("article/" + url),
        kind: "article",
        title: source.title.slice(0, 120),
        summary: source.summary ?? "",
        sourceTitle: source.title,
        sourceUrl: url,
        publisher: source.publisher,
        sourceDate: source.published_at,
        category: batch.category,
        tags: batch.tags,
      };
    })
  );
}

const articleEdit = z.object({
  title: z.string().trim().min(2).max(120),
  summary: z.string().trim().min(10).max(400),
  category: scrapSchema.shape.category,
  comment: z.string().trim().min(1).max(280),
});

export async function approvedEntry(candidate, values, approvedAt) {
  if (candidate.kind === "glossary") {
    const entry = makeGlossaryEntry(
      {
        kind: "glossary",
        slug: candidate.slug,
        title: values.title,
        definition: values.summary,
        source_url: values.sourceUrl,
      },
      "approved"
    );
    return {
      ...entry,
      slug:
        "inbox-glossary-" +
        candidate.slug +
        "-" +
        (await digest(entry.markdown)),
      url: routes.glossary() + "#term-" + candidate.slug,
    };
  }

  const input = articleEdit.parse(values);
  const slug = "hermes-" + candidate.id;
  const source = {
    title: candidate.sourceTitle,
    url: candidate.sourceUrl,
    publisher: candidate.publisher,
    publishedAt: candidate.sourceDate,
  };
  const publishedAt = new Date(approvedAt).toISOString();
  const frontmatter = {
    type: "scrap",
    ...input,
    source,
    tags: candidate.tags,
    publishedAt,
    ai: "assisted",
  };
  scrapSchema.parse(frontmatter);
  const markdown = "---\n" + stringify(frontmatter) + "---\n";
  return {
    slug: "inbox-scrap-" + slug + "-" + (await digest(markdown)),
    path: "src/content/scrap/" + slug + "/ko.md",
    url: routes.entry("scrap", slug),
    title: input.title,
    markdown,
  };
}
