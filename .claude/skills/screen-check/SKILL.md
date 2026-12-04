---
name: screen-check
description: 화면 작업 뒤 실험노트를 실제로 띄워 주요 페이지가 200으로 열리는지, 390px·1280px에서 깨지지 않는지, 접근성 빠른 검사(pa11y)가 통과하는지 확인한다. "화면 확인", "스크린샷", "접근성 점검", 화면 PR 전에 사용.
---

# 화면 검증

## 1. 띄우기 (빌드 결과로 본다)
```sh
npm run build
npx astro preview --port 4321      # 백그라운드로 실행
```
- 빠르게 보기만 할 땐 `npm run dev`(포트 4321)도 된다. 단 Pagefind 검색은 빌드 결과에서만 동작한다.

## 2. 주요 페이지 200
`.pa11yci.json`의 `urls`가 검사 대상 목록이다. 새 화면을 만들면 그 주소를 여기에 추가한다(주소는 `routes.ts` 규칙대로).
```sh
for u in / /about/ /posts/ /posts/agent-division/ /search/; do
  curl -s -o /dev/null -w "%{http_code} $u\n" "http://localhost:4321$u"
done
```
- 200이 아니면 멈추고 고친다. 404 페이지는 `/없는-주소/`로 따로 404인지 본다.

## 3. 접근성 빠른 검사 (TC-C)
```sh
npx pa11y-ci@5.0.0 --config .pa11yci.json
```
- 지금은 CI에서 막지 않지만(B-25 전), **새로 생긴 오류**는 PR에서 고친다.
- 눈으로도 확인: Tab만으로 모든 기능, 초점 고리가 보임, 터치 영역 44px, 대비 4.5:1(파스텔 위 빨간 펜은 `--red-pen-deep`).
- `data-reading="easy"`(글자 크게·쉽게)에서 모눈·손글씨·그림자가 꺼지는지 본다(규칙 4).
- 다크 모드(`data-theme="dark"`)도 한 번 본다.

## 4. 스크린샷 390px · 1280px
- Orca 안이면 `orca-cli` 스킬의 내장 브라우저로 연다. 아니면 Playwright:
```sh
npx playwright@1 screenshot --viewport-size=390,844 --full-page http://localhost:4321/ shot-390.png
npx playwright@1 screenshot --viewport-size=1280,800 --full-page http://localhost:4321/ shot-1280.png
```
- 스크린샷은 저장소에 커밋하지 않는다. PR 본문에 붙인다.
- 화면 설계(AGENTS.md의 캔버스 링크)와 다른 점을 적는다.

## 5. 보고
| 페이지 | 상태 코드 | pa11y 오류 | 390px | 1280px | 메모 |
|---|---|---|---|---|---|

끝나면 preview 서버를 끈다.
