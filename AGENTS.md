# AGENTS.md — 실험노트(임시 이름) 개인 지식 사이트

에이전트(Claude Code, Codex 등)가 이 저장소에서 일할 때 먼저 읽는 파일이다. 사람용 설명은 README.md.

## 무엇을 만드나
AI·IT 지식, 실험 기록, 고른 소식을 기록하고 공유하는 개인 사이트. 수익화하지 않는다(ADR-008).
한 글을 여러 독자판(기본·차근차근 쉽게·글자 크게·쉽게·어린이용)과 영어로 보여 준다.

## 설계 문서 (원본은 claude.ai, 여기엔 요약만)
- 설계서: https://claude.ai/artifact/Dj7ZDiheG4U9VuzMKu1YF3
- 요구사항·유스케이스: https://claude.ai/artifact/AhXnqBAe34s9k3qmLMZDY8
- 개발 백로그(P1, B-01~B-30): https://claude.ai/artifact/MbHBA4v9YWamjxnnAtdfXB
- 디자인 시스템 "실험노트 C5": https://claude.ai/artifact/GuP7STR6nfK8LZakdki3o6
- 화면 설계(캔버스 "P1 화면 설계" 페이지): https://claude.ai/artifact/71AkNhw3k99P6xZoUsZFDe
- 호스팅·설치 구성 계획: https://claude.ai/artifact/MXmVTs7FitktgoCtFAvFqv
- 결정 기록: `docs/adr.md` (ADR-001~012)

링크가 열리지 않으면 이 파일과 `docs/`만으로 일한다. 추측으로 설계를 바꾸지 않는다.

## 스택
Astro(AstroPaper 포크) · 콘텐츠 컬렉션 + zod(`src/content/schema.ts`) · Keystatic(`/keystatic`, GitHub 모드)
· Cloudflare Workers 정적 파일 모드 + `@astrojs/cloudflare`(ADR-010) · Pagefind · Giscus · grammY(P2)
· Hermes는 사이트 밖(Hostinger)에서 돌고 `/api/ingest`로만 들어온다(ADR-011).

## 명령
패키지 관리자는 npm만 쓴다(`package-lock.json`).
- `npm run dev` — 개발 서버
- `npm run validate` — 콘텐츠 스키마·파생판 버전 검사(`validate:content`) + `build` (모든 PR에서 통과해야 함)
- `npm run validate:content` — 콘텐츠 스키마 검사만
- `npm run build` — `astro check`(타입·컬렉션 스키마) + 정적 빌드 + Pagefind 색인
- `npm run lint` · `npm run format:check` — ESLint · Prettier
- `npm run lint:api` — OpenAPI 명세 검사

## 설정 파일
- 사이트 이름·도메인·작성자·언어·시간대: `site.config.ts` 한 곳. `astro-paper.config.ts`는 이 값을 AstroPaper 설정으로 옮길 뿐이다.
- 키트 컬렉션을 AstroPaper 화면에 잇는 임시 연결부: `src/utils/posts.ts` (B-08·B-09에서 routes.ts 기반 화면으로 바뀐다)
- 아직 켜지 않은 AI 워크플로: `docs/workflows-pending/`

## 지켜야 할 규칙
1. **주소는 `src/data/routes.ts`로만 만든다.** 문자열로 주소를 직접 쓰지 않는다.
2. **카테고리·유형·성장 단계는 `src/data/taxonomy.ts`가 유일한 출처.** 카테고리 슬러그를 바꾸면 `CATEGORY_REDIRECTS`에 301을 추가한다.
3. **색·글꼴·간격은 `src/styles/tokens.css`(디자인 시스템 토큰)만 쓴다.** 하드코딩한 색 값 금지. 카드 배지는 2개까지.
4. **"글자 크게·쉽게"(`data-reading="easy"`)에서는 모눈·손글씨·그림자를 끈다.**
5. **공개 페이지는 모두 prerender.** 서버 코드는 `/keystatic`, `/api/*`에만.
6. **접근성:** 키보드로 모든 기능, 초점 고리, 대비 4.5:1 이상(파스텔 위 빨간 펜은 `--red-pen-deep`), 44px 터치 영역.
7. **비밀값은 저장소에 쓰지 않는다.** Worker 비밀값·GitHub Actions secrets만. 예시는 `.dev.vars.example`.
8. **AI가 만든 글은 표시한다.** 파생판은 `derivedFrom.version`을 기록하고 사람 승인(`reviewedAt`) 전에는 노출하지 않는다.
9. **에이전트 글은 `/scrap/agent/`에만**, 작성자 한마디로 승격되기 전엔 noindex.
10. **문서·UI 문구는 한국어, 짧고 쉬운 문장.** `docs/writing-guide.md`를 따른다.
11. 설계를 바꿔야 하면 코드보다 먼저 `docs/adr.md`에 새 ADR을 추가하고 PR 설명에 적는다.

## 완료 기준 (모든 작업 공통)
- `npm run validate` · `npm run build` 통과, 새 경고 없음
- 백로그 해당 항목의 "완료 기준" 칸 충족 (PR 제목에 `B-xx` 번호)
- 화면 작업은 390px·1280px에서 확인한 스크린샷을 PR에 첨부
- 한 PR = 한 백로그 항목. main에 직접 푸시하지 않는다.
