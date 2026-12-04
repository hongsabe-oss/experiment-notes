/**
 * 읽기 설정(B-12, FR-READ-01~03) — 눈높이(독자판)와 글자 크기를 이 기기(localStorage)에 저장한다.
 *
 * <html>에 다는 표시
 *  - data-reader="original|beginner|seniors|kids"
 *  - data-size="small|normal|large"
 *  - data-reading="easy": '글자 크게·쉽게'를 고르거나 글자를 크게 하면. 모눈·손글씨·그림자를 끈다(규칙 4, R4)
 *
 * 그리기 전에 같은 값을 다는 짧은 인라인 스크립트가 Layout.astro <head>에 있다(깜빡임 방지).
 * 저장 키·규칙을 바꾸면 그 스크립트도 같이 고친다.
 */
export const READING_KEY = "reading";
/** 첫 방문 하단 띠(B-13)를 닫았거나 골랐다는 표시 */
export const BAND_KEY = "reading-band";

export const READERS = ["original", "beginner", "seniors", "kids"] as const;
export const SIZES = ["small", "normal", "large"] as const;
export type ReaderPref = (typeof READERS)[number];
export type SizePref = (typeof SIZES)[number];
export type ReadingPref = { reader: ReaderPref; size: SizePref };

export const DEFAULT_PREF: ReadingPref = { reader: "original", size: "normal" };

/** 저장된 설정. 한 번도 고른 적 없으면 null(첫 방문 띠 B-13이 이걸 본다) */
export function loadPref(): ReadingPref | null {
  try {
    const raw = localStorage.getItem(READING_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<ReadingPref>;
    return {
      reader: READERS.includes(v.reader as ReaderPref)
        ? (v.reader as ReaderPref)
        : "original",
      size: SIZES.includes(v.size as SizePref)
        ? (v.size as SizePref)
        : "normal",
    };
  } catch {
    return null;
  }
}

export function getPref(): ReadingPref {
  return loadPref() ?? DEFAULT_PREF;
}

export function isEasy(p: ReadingPref) {
  return p.reader === "seniors" || p.size === "large";
}

/** <html>(또는 화면 전환으로 들어올 새 문서)에 표시를 단다 */
export function applyPref(
  p: ReadingPref,
  root: Element | null = document.documentElement
) {
  if (!root) return;
  root.setAttribute("data-reader", p.reader);
  root.setAttribute("data-size", p.size);
  if (isEasy(p)) root.setAttribute("data-reading", "easy");
  else root.removeAttribute("data-reading");
}

/** 저장하고 바로 적용. 화면의 다른 부분(글 상세의 독자판 등)은 'reading-change' 이벤트로 안다 */
export function savePref(p: ReadingPref) {
  try {
    localStorage.setItem(READING_KEY, JSON.stringify(p));
  } catch {
    // 저장이 막힌 브라우저(사생활 보호 모드 등)에서는 이번 화면에만 적용한다
  }
  applyPref(p);
  document.dispatchEvent(new CustomEvent("reading-change", { detail: p }));
}

/** 첫 방문 띠를 다시 보이지 않게 한다(고르거나 닫으면) */
export function markBandDone() {
  try {
    localStorage.setItem(BAND_KEY, "done");
  } catch {
    // 저장이 막혀도 이번 화면에서는 닫는다
  }
  document.documentElement.removeAttribute("data-first-visit");
}
