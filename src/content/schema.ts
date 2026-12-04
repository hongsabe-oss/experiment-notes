/**
 * 콘텐츠 모델 — 설계서 2장. Astro content collections가 이 스키마를 그대로 쓴다
 * (src/content.config.ts). 표준 zod만 써서 빌드 밖(검증 스크립트·수신 Worker)에서도 재사용한다.
 *
 * 파일 규칙(한 글 = 한 폴더):
 *   src/content/<type>/<slug>/ko.md          ← 원문(확정본, 모든 파생의 기준)
 *   src/content/<type>/<slug>/ko.<reader>.md ← 독자판(kids|seniors|beginner)
 *   src/content/<type>/<slug>/en.md          ← 번역본
 *   src/content/<type>/<slug>/en.<reader>.md ← 번역 독자판(선택)
 * 에이전트 글은 src/content/agent/YYYY/MM/<slug>.md 한 파일.
 */
import { z } from "zod";
import { CATEGORY_SLUGS } from "../data/taxonomy";

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "소문자·숫자·하이픈만");
const tag = z
  .string()
  .min(2)
  .max(24)
  .regex(
    /^([a-z0-9]+(-[a-z0-9]+)*|[가-힣0-9]+)$/,
    "소문자 영문(하이픈) 또는 한글"
  );
const isoDate = z.coerce.date();

export const aiAssist = z
  .enum(["none", "assisted", "generated"])
  .default("none");
/** none: AI 표시 없음 · assisted: "AI 보완 · 작성자 검토" · generated: "AI 생성 · 검토일" (FR-VIEW-08) */

const base = z.object({
  title: z.string().min(2).max(120),
  summary: z.string().min(10).max(400),
  category: z.enum(CATEGORY_SLUGS),
  tags: z.array(tag).max(5).default([]),
  publishedAt: isoDate,
  updatedAt: isoDate.optional(),
  draft: z.boolean().default(false),
  ai: aiAssist,
  /** 홈 '오늘의 노트' 지정(FR-VIEW-01) */
  featured: z.boolean().default(false),
});

/** 원문(ko.md) */
export const noteSchema = base.extend({
  type: z.literal("note"),
  stage: z.enum(["seedling", "growing", "evergreen"]),
  version: z.number().int().min(1).default(1),
  /** 독자판을 만들 대상인가(Q5: 개념·학습 경로 글만) */
  readersEnabled: z.boolean().default(false),
  /** 학습 경로 소속 [경로 슬러그, 순서] */
  path: z.tuple([slug, z.number().int().min(1)]).optional(),
  /** 크게 고친 수정 기록(빨간 펜 표시용) */
  revisions: z
    .array(z.object({ at: isoDate, note: z.string().max(140) }))
    .default([]),
});

export const labSchema = base.extend({
  type: z.literal("lab"),
  stage: z.enum(["seedling", "growing", "evergreen"]),
  version: z.number().int().min(1).default(1),
  expId: z.string().regex(/^EXP-\d{3}$/),
  /** stopped: 도중에 멈춘 실험(결과 없이 끝남, ADR-020). 실패와 달리 결과를 판단하지 않았다 */
  status: z.enum(["planned", "running", "done", "failed", "stopped"]),
  progress: z.number().min(0).max(100).optional(),
  hypothesis: z.string().max(300),
  env: z.array(z.string()).default([]),
  repo: z.url().optional(),
});

export const sourceSchema = z.object({
  title: z.string().min(2),
  url: z.url(),
  publisher: z.string().min(1),
  publishedAt: isoDate,
});

/** 스크랩 1건(작성자가 직접 고른 소식) */
export const scrapSchema = base.extend({
  type: z.literal("scrap"),
  source: sourceSchema,
  comment: z.string().min(1).max(280), // 내 한마디 필수(FR-CUR-04)
  issue: z.number().int().optional(), // 실린 다이제스트 호
});

export const digestSchema = base.extend({
  type: z.literal("digest"),
  issue: z.number().int().min(1),
  items: z.array(z.string()).min(1), // scrap 슬러그 목록, 순서 = 게재 순서
});

/** 헤르메스 등 외부 에이전트 글(FR-INGEST-02·03·07) */
export const agentSchema = base
  .extend({
    type: z.literal("agent"),
    kind: z.enum(["post", "digest"]),
    sources: z.array(sourceSchema).min(1),
    source: z.literal("agent"),
    agentId: slug,
    runId: z.string().min(3),
    idempotencyKey: z.string().min(16),
    collectedAt: isoDate,
    /** 작성자 코멘트가 달리면 승격(R1): 홈·검색·알림에 나오고 noindex 해제 */
    authorComment: z.string().max(400).optional(),
    promoted: z.boolean().default(false),
    needsCategoryCheck: z.boolean().default(false),
  })
  .refine(d => !d.promoted || !!d.authorComment, {
    message: "승격하려면 authorComment 필요",
    path: ["promoted"],
  });

/** 파생본(독자판·번역) 공통 frontmatter */
export const derivedSchema = z
  .object({
    title: z.string().min(2).max(120),
    summary: z.string().min(10).max(400),
    derivedFrom: z.object({ slug, version: z.number().int().min(1) }),
    lang: z.enum(["ko", "en"]),
    reader: z.enum(["original", "beginner", "seniors", "kids"]),
    ai: z.literal("generated"),
    status: z.enum(["draft", "approved"]),
    reviewedAt: isoDate.optional(),
    model: z.string().optional(),
    promptVersion: z.string().optional(),
  })
  .refine(d => d.status !== "approved" || !!d.reviewedAt, {
    message: "승인본은 reviewedAt 필수",
    path: ["reviewedAt"],
  })
  .refine(d => !(d.lang === "ko" && d.reader === "original"), {
    message: "ko 원문은 derivedSchema가 아니라 원문 스키마",
    path: ["reader"],
  });

/** 고정 페이지(src/content/pages/*.md). 글 스키마와 달리 분류·날짜가 필수가 아니다. */
export const pageSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  updatedAt: isoDate.optional(),
  status: z.enum(["draft", "approved"]).optional(),
  ogImage: z.string().optional(),
  canonicalURL: z.string().optional(),
});

export type Note = z.infer<typeof noteSchema>;
export type Lab = z.infer<typeof labSchema>;
export type Scrap = z.infer<typeof scrapSchema>;
export type Digest = z.infer<typeof digestSchema>;
export type AgentPost = z.infer<typeof agentSchema>;
export type Derived = z.infer<typeof derivedSchema>;

/** 파일 경로에서 언어·독자판을 읽는다. 'ko.md' → {lang:'ko', reader:'original'} */
export function parseVariant(fileName: string): {
  lang: "ko" | "en";
  reader: "original" | "beginner" | "seniors" | "kids";
} | null {
  const m = fileName.match(/^(ko|en)(?:\.(beginner|seniors|kids))?\.mdx?$/);
  if (!m) return null;
  return {
    lang: m[1] as "ko" | "en",
    reader: (m[2] ?? "original") as
      "original" | "beginner" | "seniors" | "kids",
  };
}

/** 파생본이 원문보다 오래됐는가(원문 수정 → '원문이 더 최신' 안내, FR-AI-06) */
export function isStale(
  original: { version: number },
  d: { derivedFrom: { version: number } }
) {
  return d.derivedFrom.version < original.version;
}
