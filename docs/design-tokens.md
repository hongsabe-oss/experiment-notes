# 디자인 토큰 (B-05)

디자인 시스템 "실험노트 C5"(https://claude.ai/artifact/GuP7STR6nfK8LZakdki3o6)의 값을 코드에 옮긴 규칙이다.

## 어디에 무엇이 있나
| 파일 | 하는 일 |
|---|---|
| `src/styles/tokens.css` | **색·글꼴·간격·모서리·그림자 값이 있는 유일한 파일.** 라이트(`:root`), 다크(`[data-theme="dark"]`), 글자 크게·쉽게(`[data-reading="easy"]`) |
| `src/styles/theme.css` | 토큰을 Tailwind 이름에 잇는다. AstroPaper가 쓰던 `bg-background`·`text-accent` 등도 여기서 토큰을 가리킨다 |
| `src/styles/global.css` | 초점 고리(ink 2px + 2px 간격), 모눈 바탕, 종이 한 장(`.page-sheet`), 본문 글자 크기 |
| `src/utils/designTokens.ts` | CSS 변수를 못 쓰는 곳(OG 이미지)에서 `tokens.css` 값을 읽는다 |
| `src/data/taxonomy.ts` | 카테고리마다 타일 토큰 이름(`tile: "tile-lavender"`)만 적는다 |

## 쓰는 법
- CSS: `var(--ink)`, `var(--radius-card)`, `var(--shadow-hard)`
- Tailwind 색: `bg-paper`, `bg-surface`, `text-ink`, `text-red-pen`, `text-red-pen-deep`, `bg-highlighter`, `bg-tile-mint` …
- Tailwind 그 밖: `rounded-(--radius-card)`, `shadow-(--shadow-hard)`, `font-(family-name:--font-pen)`
- 파스텔 타일 위 빨간 펜 글자는 `red-pen-deep`(대비 4.5:1 이상).

## 글꼴
- 본문: Pretendard 1.3.9 동적 서브셋(unicode-range 조각 92개 × 굵기 400·700·800, ADR-019). 파일은 `public/fonts/pretendard/`, OFL(`LICENSE.txt`).
  CSS는 `src/styles/fonts/pretendard.css`(자동 생성, 손으로 고치지 않음). 화면에 나온 글자가 든 조각만 받는다.
  500·600은 400·700으로, 900은 800으로 보인다. 모든 화면이 쓰는 조각(라틴·자주 쓰는 한글) 400·800만 미리 받는다(`src/utils/fonts.ts`).
- 손글씨: Nanum Pen Script(OFL, `public/fonts/nanum-pen/`). 메모 한 줄에만 쓴다. `--font-pen`을 쓰는 컴포넌트만
  `@/styles/fonts/nanum-pen.css`를 불러온다. 새 컴포넌트에서 `--font-pen`을 쓰면 이 줄도 같이 넣는다.
- 글꼴 조각을 다시 만들 때: `scripts/build-fonts.mjs` 맨 위 주석의 명령.
- 코드: Google Sans Code.
- OG 이미지: satori가 woff2를 못 읽어 `og/` 폴더의 woff 서브셋(400·800)을 쓴다.

## 모눈과 종이
모눈(`--grid`)은 `body` 바탕에만 깔고, 글은 `Layout.astro`의 `.page-sheet`(단색 `--paper`) 위에 놓는다.
모눈 위에 글자를 바로 두면 접근성 검사(axe·pa11y)가 대비를 계산하지 못해 오류로 잡는다. 종이 밖으로 나가는 요소(넓은 화면의 목차 등)에는 단색 바탕을 깐다.

## 토큰 밖 색 값 검사
```sh
npm run lint:colors     # npm run validate 안에서도 돈다(CI 필수 검사)
```
`scripts/check-colors.mjs`가 `src/`와 설정 파일(`astro.config.ts` 등)에서 다음을 찾는다. `tokens.css`만 빼고 하나라도 있으면 실패한다.
- `#fff` 같은 hex 색, `rgb()`·`hsl()`·`oklch()` 등 색 함수
- Tailwind 기본 팔레트 클래스(`bg-red-500`, `text-white` …)
- CSS 색 속성의 이름 색(`color: red` …)

꼭 필요한 줄은 그 줄에 `token-ok: 이유` 주석을 단다(하네스의 `.claude/hooks/check-invariants.mjs`와 같은 표시). 하네스 검사는 이번 브랜치에서 추가된 줄만, `lint:colors`는 전체 파일을 본다.

### 검사 밖에 있는 것 (알고 있는 예외)
- 코드 강조 색: Shiki 테마(`min-light`, `night-owl`) — 패키지 안의 값.
- 콜아웃 색: `rehype-callouts/theme/obsidian` — 패키지 안의 값.
- `public/favicon.svg` — AstroPaper 아이콘 그대로. 로고가 정해지면 바꾼다.
