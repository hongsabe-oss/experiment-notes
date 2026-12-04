---
name: site-review
description: 실험노트 PR이나 브랜치 변경을 병합 전에 검토한다(정확성·설계 불변식·접근성·보안·성능). 내가 쓴 코드, 다른 에이전트·사람이 쓴 코드 모두. "리뷰해 줘", "PR 점검", "병합 전 확인" 요청에 사용.
---

# 코드 검토 (실험노트)

승인 기준: 코드 상태를 확실히 낫게 하면 승인한다. 취향 차이로 막지 않는다.

## 순서
1. 범위 파악: `gh pr view <번호> --repo hongsabe-oss/experiment-notes`, `git diff origin/main...HEAD --stat`. PR 제목의 B-xx와 완료 기준을 확인한다. **한 PR = 한 항목**인지, 범위 밖 변경이 섞였는지 본다.
2. 자동 검사를 실제로 돌린다(결과를 근거로 붙인다):
   ```sh
   npm run lint && npm run format:check && npm run validate
   node .claude/hooks/check-invariants.mjs
   gh pr checks <번호> --repo hongsabe-oss/experiment-notes
   ```
3. 여섯 축으로 읽는다.
   - **정확성**: 빈 목록·draft 글·없는 독자판·영어판 없음·시간대(Asia/Seoul)·페이지 경계. 빌드 타임 코드가 런타임 전용 API를 부르지 않는가.
   - **설계 불변식**: 주소는 `routes.ts`, 분류는 `taxonomy.ts`(카테고리 슬러그 변경 시 `CATEGORY_REDIRECTS`), 색은 `tokens.css`, 공개 페이지 prerender(서버 코드는 `/keystatic`·`/api/*`만), 설정은 `site.config.ts` 한 곳.
   - **콘텐츠·AI 표시**: 스키마 변경이 기존 글을 깨지 않는가, 파생판이 `reviewedAt` 전에 노출되지 않는가, 에이전트 글이 `/scrap/agent/`·noindex를 지키는가, canonical이 원문인가.
   - **접근성**: 키보드, 초점 고리, 대비, 44px, `data-reading="easy"` 장식 끄기, 이미지 alt, 언어 속성(`lang`).
   - **보안**: 비밀값·토큰이 코드·로그·클라이언트 번들에 없는가, `/api/ingest` HMAC 검증·재전송 방지(idempotencyKey), 외부 입력 마크다운 sanitize.
   - **성능**: 클라이언트 JS(섬)를 꼭 필요한 곳에만, 이미지 최적화, 글꼴 로딩. Lighthouse 예산(`lighthouserc.json`).
4. 지적마다 `파일:줄 · 실패 시나리오 · 심각도(치명/높음/중간/낮음)`. 확신이 없으면 '추정'.
5. 결론: 병합 가능 / 고친 뒤 가능 / 막음. 고칠 것 목록은 심각도 순.

## 하지 않을 것
- 범위 밖 리팩터링 요구, 취향을 '치명'으로 올리기.
- 같은 세션 자기검토를 독립 리뷰로 치기. 독립 리뷰가 필요하면 다른 에이전트(Orca 워커)에게 diff만 주고 맡긴다.
- PR 병합. 병합은 주인이 한다.
