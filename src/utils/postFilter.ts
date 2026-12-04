import type { Post } from "@/utils/posts";
import config from "@/config";
import { resolveTimezone } from "./resolveTimezone";
import { isDateOnlyText, publishInstant } from "./siteTime";

/**
 * 원문 frontmatter. 발행일이 날짜만인지(`2026-12-04`) 시각까지인지
 * (`2026-12-05T09:00:00+09:00`)는 읽은 뒤의 Date로는 구분되지 않아 원문 줄을 본다.
 */
const rawOriginals = import.meta.glob<string>(
  "/src/content/{notes,lab,scrap,digest}/*/ko.md",
  { query: "?raw", import: "default", eager: true }
);

function publishedAtIsDateOnly(filePath: string | undefined): boolean {
  if (!filePath) return true;
  const raw =
    rawOriginals[`/${filePath.replace(/\\/g, "/").replace(/^\//, "")}`];
  const line = raw?.match(/^publishedAt:[ \t]*(.+?)[ \t]*$/m)?.[1];
  return line ? isDateOnlyText(line) : true;
}

/**
 * 글을 목록·상세에 낼지 정한다(B-22 예약 발행).
 *
 * - 초안(`draft: true`)은 배포 빌드에서 빼고, 개발 서버에서는 보여 준다(관리 화면 미리보기).
 * - 예약: 발행 시각이 빌드 시각보다 뒤면 뺀다. 개발 서버에서는 보여 준다.
 *   - 시각까지 적은 글(`2026-12-05T09:00:00+09:00`)은 그 시각부터.
 *   - 날짜만 적은 글(`2026-12-05`)은 그날 사이트 시간대 0시부터.
 * - 정적 사이트라 "정해진 시각"에 다시 빌드해야 실제로 열린다(docs/scheduling.md).
 *
 * `.filter(postFilter)`로 쓰므로 인자는 글 하나만 받는다. 시각을 정해 보려면 isPublishedAt.
 */
export function postFilter(post: Post): boolean {
  if (import.meta.env.DEV) return true;
  return isPublishedAt(post, new Date());
}

/** 글이 시각 now에 공개 상태인가(초안 아님 + 발행 시각 지남) */
export function isPublishedAt({ data, filePath }: Post, now: Date): boolean {
  if (data.draft) return false;

  const tz = resolveTimezone(data.timezone ?? config.site.timezone);
  const opensAt = publishInstant(
    tz,
    data.pubDatetime,
    publishedAtIsDateOnly(filePath)
  );
  return opensAt.getTime() <= now.getTime();
}
