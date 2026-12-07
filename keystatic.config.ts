/**
 * Keystatic 관리 화면 설정(B-20). 주소는 /keystatic (routes.admin()).
 *
 * - 필드는 src/content/schema.ts를 그대로 따른다. 스키마를 바꾸면 여기도 같이 바꾼다.
 *   저장한 글은 `npm run validate:content`가 같은 스키마로 다시 검사한다.
 * - 한 글 = 한 폴더(ADR-004): 원문은 <type>/<slug>/ko.md. 독자판·번역·에이전트 글은
 *   사람이 여기서 쓰지 않는다(규칙 8·9) — 관리 화면에 넣지 않는다.
 * - 저장소 모드는 환경으로 바꾼다(docs/keystatic.md):
 *   개발 서버 = local(파일에 바로 저장), 배포 = github(content/ 브랜치에 커밋 → PR로 발행).
 *   PUBLIC_KEYSTATIC_STORAGE=github|local 로 덮어쓸 수 있다.
 */
import { collection, config, fields } from "@keystatic/core";
import { CATEGORIES, CATEGORY_SLUGS, STAGES, TYPES } from "./src/data/taxonomy";
import { routes } from "./src/data/routes";
import { SITE } from "./site.config";
import {
  toWallClock,
  wallClockWithOffset,
  isDateOnlyText,
} from "./src/utils/siteTime";

/** 글을 저장하는 저장소. main은 보호되어 있어 content/ 브랜치에만 커밋한다. */
const REPO = "hongsabe-oss/experiment-notes" as const;
const BRANCH_PREFIX = "content/";

const storageKind =
  import.meta.env.PUBLIC_KEYSTATIC_STORAGE ??
  (import.meta.env.PROD ? "github" : "local");

const storage =
  storageKind === "github"
    ? ({ kind: "github", repo: REPO, branchPrefix: BRANCH_PREFIX } as const)
    : ({ kind: "local" } as const);

/**
 * 발행 시각(B-22 예약 발행). 화면에는 사이트 시간대(한국) 시각으로 보이고,
 * 파일에는 시간대를 붙여 `"2026-12-05T09:00:00+09:00"`으로 저장한다.
 * Keystatic 기본 datetime은 시간대 없이 UTC로 저장해 9시간이 어긋나므로 parse·serialize를 바꾼다.
 * 미래 시각이면 예약 글: 그 시각 뒤 첫 빌드부터 공개된다(docs/scheduling.md).
 */
function siteDatetime(opts: { label: string; description?: string }) {
  const base = fields.datetime({
    ...opts,
    defaultValue: { kind: "now" },
    validation: { isRequired: true },
  });
  return {
    ...base,
    parse(value: unknown) {
      if (value instanceof Date) {
        // YAML 날짜(`2026-12-04`)는 UTC 0시 Date로 온다 → 그날 0시로 보여 준다
        const iso = value.toISOString();
        if (iso.endsWith("T00:00:00.000Z")) return `${iso.slice(0, 10)}T00:00`;
        return toWallClock(SITE.timezone, value);
      }
      if (typeof value === "string") {
        // 날짜만 적은 글은 그날 0시로 보여 준다
        if (isDateOnlyText(value)) return `${value.trim()}T00:00`;
        const d = new Date(value);
        if (!Number.isNaN(d.getTime())) return toWallClock(SITE.timezone, d);
      }
      return base.parse(value as never);
    },
    serialize(value: string | null) {
      if (value === null) return { value: undefined };
      return { value: wallClockWithOffset(SITE.timezone, value) ?? value };
    },
  } as typeof base;
}

// ── 공통 필드 (schema.ts의 base) ──────────────────────────────

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TAG_RE = /^([a-z0-9]+(-[a-z0-9]+)*|[가-힣0-9]+)$/;

const title = fields.slug({
  name: {
    label: "제목",
    validation: { isRequired: true, length: { min: 2, max: 120 } },
  },
  slug: {
    label: "주소 이름(슬러그)",
    description:
      "영문 소문자·숫자·하이픈. 주소가 됩니다. 한 번 공개한 뒤에는 바꾸지 마세요.",
    validation: {
      pattern: { regex: SLUG_RE, message: "영문 소문자·숫자·하이픈만" },
    },
  },
});

const categoryOptions = CATEGORY_SLUGS.map(slug => ({
  label: CATEGORIES[slug].ko,
  value: slug,
}));

const stageOptions = (Object.keys(STAGES) as (keyof typeof STAGES)[]).map(
  value => ({ label: `${STAGES[value].ko} — ${STAGES[value].hint}`, value })
);

/** 유형 표시용. 컬렉션마다 값이 하나뿐이다(schema.ts의 type literal). */
const typeField = (type: keyof typeof TYPES) =>
  fields.select({
    label: "유형",
    options: [{ label: TYPES[type].ko, value: type }],
    defaultValue: type,
  });

const baseFields = {
  title,
  summary: fields.text({
    label: "요약",
    description: "목록·검색·공유 미리보기에 나옵니다(10~400자).",
    multiline: true,
    validation: { isRequired: true, length: { min: 10, max: 400 } },
  }),
  category: fields.select({
    label: "카테고리",
    options: categoryOptions,
    defaultValue: "ai",
  }),
  tags: fields.array(
    fields.text({
      label: "태그",
      validation: {
        length: { min: 2, max: 24 },
        pattern: { regex: TAG_RE, message: "소문자 영문(하이픈) 또는 한글" },
      },
    }),
    {
      label: "태그",
      description: "5개까지",
      itemLabel: props => props.value,
      validation: { length: { max: 5 } },
    }
  ),
  publishedAt: siteDatetime({
    label: "발행 시각(한국 시각)",
    description:
      "미래 시각을 고르면 예약 글이 됩니다. 그 시각 뒤 첫 빌드(정기 재빌드)부터 공개됩니다.",
  }),
  updatedAt: fields.date({ label: "크게 고친 날(선택)" }),
  draft: fields.checkbox({
    label: "초안",
    description:
      "켜 두면 사이트에 나오지 않습니다. 이미 있는 글을 열 때 값이 없으면 꺼진 상태(공개)로 읽습니다.",
    defaultValue: false,
  }),
  ai: fields.select({
    label: "AI 도움",
    options: [
      { label: "없음", value: "none" },
      { label: "AI 보완 · 작성자 검토", value: "assisted" },
      { label: "AI 생성", value: "generated" },
    ],
    defaultValue: "none",
  }),
  featured: fields.checkbox({
    label: "오늘의 노트",
    description: "홈 화면 맨 위에 보입니다.",
    defaultValue: false,
  }),
};

/** 노트·실험 공통: 성장 단계와 판 번호 */
const growthFields = {
  stage: fields.select({
    label: "성장 단계",
    options: stageOptions,
    defaultValue: "seedling",
  }),
  version: fields.integer({
    label: "판 번호",
    description:
      "내용을 크게 고치면 1 올립니다. 독자판·번역이 '원문이 더 최신' 안내를 띄우는 기준입니다.",
    defaultValue: 1,
    validation: { isRequired: true, min: 1 },
  }),
};

const content = fields.markdoc({
  label: "본문",
  extension: "md",
  // 본문 이미지는 src/assets/content/<slug>/에 저장한다. 본문에는 ko.md 기준 상대 경로
  // (../../../assets/content/<slug>/x.png)로 적혀 Astro가 빌드 때 WebP로 줄인다(B-22).
  options: {
    image: {
      directory: "src/assets/content",
      publicPath: "../../../assets/content/",
      transformFilename: name =>
        name
          .toLowerCase()
          .replace(/[^a-z0-9.]+/g, "-")
          .replace(/^-+|-+$/g, ""),
    },
  },
});

/** 한 글 = 한 폴더: src/content/<dir>/<slug>/ko.md */
const entryPath = (dir: string) => `src/content/${dir}/*/ko` as const;

/** 미리보기: 개발 서버에서는 실제 화면 주소로 연다(초안·예약 글도 보인다). */
const preview = (type: keyof typeof TYPES) => routes.entry(type, "{slug}");

export default config({
  storage,
  locale: "ko-KR",
  ui: {
    brand: { name: "4wave 관리" },
    navigation: {
      글: ["notes", "lab", "scrap", "digest"],
    },
  },
  collections: {
    notes: collection({
      label: "노트",
      slugField: "title",
      path: entryPath("notes"),
      format: { contentField: "content" },
      entryLayout: "content",
      previewUrl: preview("note"),
      columns: ["title", "publishedAt"],
      schema: {
        type: typeField("note"),
        ...baseFields,
        ...growthFields,
        readersEnabled: fields.checkbox({
          label: "독자판 만들기",
          description:
            "개념·학습 경로 글만 켭니다. 켜면 AI가 쉬운 판 초안을 만들고, 사람이 승인해야 공개됩니다.",
          defaultValue: false,
        }),
        revisions: fields.array(
          fields.object({
            at: fields.date({
              label: "날짜",
              validation: { isRequired: true },
            }),
            note: fields.text({
              label: "무엇을 고쳤나",
              validation: { isRequired: true, length: { max: 140 } },
            }),
          }),
          {
            label: "수정 기록",
            description: "크게 고친 내용만 적습니다(빨간 펜 표시).",
            itemLabel: props =>
              `${props.fields.at.value ?? ""} ${props.fields.note.value}`,
          }
        ),
        /** 학습 경로 [경로, 순서]는 관리 화면에서 고치지 않고 값만 지킨다 */
        path: fields.ignored(),
        content,
      },
    }),

    lab: collection({
      label: "실험",
      slugField: "title",
      path: entryPath("lab"),
      format: { contentField: "content" },
      entryLayout: "content",
      previewUrl: preview("lab"),
      columns: ["title", "publishedAt"],
      schema: {
        type: typeField("lab"),
        ...baseFields,
        ...growthFields,
        expId: fields.text({
          label: "실험 번호",
          description: "EXP-001 형식",
          validation: {
            isRequired: true,
            pattern: { regex: /^EXP-\d{3}$/, message: "EXP-숫자3자리" },
          },
        }),
        status: fields.select({
          label: "진행 상태",
          options: [
            { label: "계획", value: "planned" },
            { label: "진행 중", value: "running" },
            { label: "끝남", value: "done" },
            { label: "실패", value: "failed" },
            { label: "중단", value: "stopped" },
          ],
          defaultValue: "planned",
        }),
        progress: fields.integer({
          label: "진행률(%)",
          validation: { min: 0, max: 100 },
        }),
        hypothesis: fields.text({
          label: "가설",
          multiline: true,
          validation: { isRequired: true, length: { max: 300 } },
        }),
        env: fields.array(fields.text({ label: "환경" }), {
          label: "환경",
          itemLabel: props => props.value,
        }),
        repo: fields.url({ label: "저장소 주소(선택)" }),
        content,
      },
    }),

    scrap: collection({
      label: "스크랩",
      slugField: "title",
      path: entryPath("scrap"),
      format: { contentField: "content" },
      entryLayout: "content",
      previewUrl: preview("scrap"),
      columns: ["title", "publishedAt"],
      schema: {
        type: typeField("scrap"),
        ...baseFields,
        source: fields.object(
          {
            title: fields.text({
              label: "원문 제목",
              validation: { isRequired: true, length: { min: 2 } },
            }),
            url: fields.url({
              label: "원문 주소",
              validation: { isRequired: true },
            }),
            publisher: fields.text({
              label: "출처(매체)",
              validation: { isRequired: true },
            }),
            publishedAt: fields.date({
              label: "원문 날짜",
              validation: { isRequired: true },
            }),
          },
          { label: "원문" }
        ),
        comment: fields.text({
          label: "내 한마디",
          description: "꼭 씁니다(280자까지).",
          multiline: true,
          validation: { isRequired: true, length: { min: 1, max: 280 } },
        }),
        issue: fields.integer({ label: "실린 다이제스트 호(선택)" }),
        content,
      },
    }),

    digest: collection({
      label: "다이제스트",
      slugField: "title",
      path: entryPath("digest"),
      format: { contentField: "content" },
      entryLayout: "content",
      previewUrl: preview("digest"),
      columns: ["title", "publishedAt"],
      schema: {
        type: typeField("digest"),
        ...baseFields,
        issue: fields.integer({
          label: "호",
          validation: { isRequired: true, min: 1 },
        }),
        items: fields.array(
          fields.relationship({ label: "스크랩", collection: "scrap" }),
          {
            label: "실을 스크랩(순서대로)",
            itemLabel: props => props.value ?? "",
            validation: { length: { min: 1 } },
          }
        ),
        content,
      },
    }),
  },
});
