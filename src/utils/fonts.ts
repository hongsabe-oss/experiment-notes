/**
 * 모든 화면이 쓰는 Pretendard 조각(라틴·문장 부호·가장 자주 쓰는 한글, ADR-019).
 * 본문(400)과 제목(800)만 미리 받는다. 번호는 scripts/build-fonts.mjs가 알려 주는 "라틴 포함 조각".
 */
export const FONT_PRELOADS = [
  "fonts/pretendard/400-91.woff2",
  "fonts/pretendard/800-91.woff2",
] as const;
