---
name: token-audit
description: 디자인 시스템 "실험노트 C5" 준수를 점검한다. 하드코딩한 색, 토큰 밖 간격·글꼴·모서리, 카드 배지 3개 이상, '쉽게 읽기' 모드 장식, 문자열 주소를 찾는다. 스타일·컴포넌트 변경 뒤나 "토큰 점검", "디자인 시스템 지켰나" 요청에 사용.
---

# 디자인 토큰 준수 검사

기준: `src/styles/tokens.css`(유일한 색·글꼴·간격 출처), AGENTS.md 규칙 1·3·4·6, 디자인 시스템 원본 링크(AGENTS.md).

## 1. 자동 검사
```sh
node .claude/hooks/check-invariants.mjs            # 이번 브랜치에서 추가된 줄만 (위반이면 exit 1)
node .claude/hooks/check-invariants.mjs --all      # src 전체. AstroPaper에서 온 기존 부채 목록(참고용)
```
잡는 것: `#hex`·`rgb()`·`hsl()`·`oklch()` 색, `color: white` 같은 이름 색, Tailwind `bg-[#…]`, `href="/…"` 문자열 주소, `src/content/agent/` 밖의 `type: agent` 글.
예외가 정말 필요하면 그 줄에 `/* token-ok: 이유 */` 또는 `{/* route-ok: 이유 */}`. 이유 없는 예외는 리뷰에서 되돌린다.

## 2. 눈으로 보는 것 (자동 검사가 못 잡음)
- 간격·모서리·그림자가 `--space-*`, `--radius-*`, `--shadow-hard`를 쓰는가. `padding: 13px` 같은 임의 값은 가장 가까운 토큰으로.
- 글꼴은 `--font-sans`·`--font-pen`만. 손글씨(`--font-pen`)는 장식에만, 본문엔 쓰지 않는다.
- 카드 배지 2개까지(규칙 3).
- `:root[data-reading="easy"]`에서 모눈·손글씨·그림자가 꺼지는가(규칙 4). 새 장식을 넣었으면 easy 모드 끄기 규칙도 같이 넣었는가.
- 다크 모드: 새 토큰을 썼다면 `:root[data-theme="dark"]` 값이 있는가.
- 대비 4.5:1. 파스텔 타일(`--tile-*`) 위 빨간 글자는 `--red-pen-deep`.

## 3. 새 토큰이 필요할 때
- 컴포넌트에 색을 만들지 말고, 디자인 시스템 원본에 있는 값인지 먼저 확인한다.
- 원본에 없으면 `tokens.css`에 라이트·다크 둘 다 추가하고 PR 설명에 이유를 적는다. 디자인 결정이 바뀌는 수준이면 ADR.

## 4. 보고
`파일:줄 · 위반 · 바꿀 토큰` 표. 기존 부채(--all에서만 나온 것)는 따로 묶어 "B-05·B-06에서 정리" 같이 담당 항목을 적는다.
