/**
 * 테마(밝게·어둡게). 헤더의 테마 버튼과 읽기 설정 창(B-12)의 '테마'가 같은 값을 쓴다.
 * - 저장: localStorage "theme" = "light" | "dark". 값이 없으면 기기 설정(prefers-color-scheme)을 따른다.
 * - 그리기 전에 같은 규칙으로 data-theme을 다는 인라인 스크립트가 Layout.astro <head>에 있다.
 * - 바뀌면 document에 'theme-change' 이벤트(detail: { pref, value })를 보낸다.
 */
const THEME_KEY = "theme";
const LIGHT = "light";
const DARK = "dark";

export type ThemePref = "system" | "light" | "dark";
type Theme = typeof LIGHT | typeof DARK;

const media = window.matchMedia("(prefers-color-scheme: dark)");

export function getThemePref(): ThemePref {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === LIGHT || stored === DARK) return stored;
  } catch {
    // 저장이 막힌 브라우저는 기기 설정을 따른다
  }
  return "system";
}

const resolve = (pref: ThemePref): Theme =>
  pref === "system" ? (media.matches ? DARK : LIGHT) : pref;

// 인라인 스크립트가 이미 단 값이 있으면 그대로 쓴다(깜빡임 방지)
let themeValue: Theme =
  ((window as unknown as { __theme?: { value: string } }).__theme?.value as
    Theme | undefined) ?? resolve(getThemePref());

function reflect(): void {
  const root = document.firstElementChild;
  root?.setAttribute("data-theme", themeValue);
  root?.classList.toggle("dark", themeValue === DARK);
  // 버튼 이름은 "어두운 화면"으로 고정하고, 켜졌는지는 aria-pressed로 알린다.
  document
    .querySelector("#theme-btn")
    ?.setAttribute("aria-pressed", String(themeValue === DARK));

  // Android 브라우저 위쪽 띠 색을 바탕색과 맞춘다
  const bg = window.getComputedStyle(document.body).backgroundColor;
  document
    .querySelector("meta[name='theme-color']")
    ?.setAttribute("content", bg);
}

/** 테마를 고른다. system이면 저장값을 지워 기기 설정을 따른다 */
export function setThemePref(pref: ThemePref): void {
  try {
    if (pref === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, pref);
  } catch {
    // 저장이 막혀도 이번 화면에는 적용한다
  }
  themeValue = resolve(pref);
  reflect();
  document.dispatchEvent(
    new CustomEvent("theme-change", { detail: { pref, value: themeValue } })
  );
}

function setup(): void {
  reflect();
  document.querySelector("#theme-btn")?.addEventListener("click", () => {
    setThemePref(themeValue === LIGHT ? DARK : LIGHT);
  });
}

setup();

// 화면 전환(View Transitions) 뒤 다시 단다
document.addEventListener("astro:after-swap", setup);

// 화면 전환 중 Android 아래 띠가 깜빡이지 않게 theme-color를 넘긴다
document.addEventListener("astro:before-swap", event => {
  const color = document
    .querySelector("meta[name='theme-color']")
    ?.getAttribute("content");
  if (color) {
    (event as { newDocument: Document }).newDocument
      .querySelector("meta[name='theme-color']")
      ?.setAttribute("content", color);
  }
});

// 기기 설정이 바뀌면, 직접 고른 테마가 없을 때만 따라간다
media.addEventListener("change", () => {
  if (getThemePref() === "system") setThemePref("system");
});
