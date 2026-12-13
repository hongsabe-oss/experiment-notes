# 결정 기록(ADR)

형식: 상태 · 맥락 · 결정 · 결과. 결정을 뒤집을 때는 지우지 않고 새 번호로 "대체함"을 적는다.

## ADR-001 정적 사이트 + Git 저장소를 원본으로
- 상태: 확정 (2026-11-28)
- 맥락: 1인 운영, 비용 최소, 콘텐츠 이식성(NFR-18).
- 결정: Astro(AstroPaper 포크)로 정적 빌드, 글은 저장소의 마크다운. DB 없음.
- 결과: 호스팅을 바꿔도 글은 그대로. 동적 기능(수신 API·봇·MCP)은 Workers로 분리.

## ADR-002 디자인은 C5 '올인원 노트'
- 상태: 확정 (2026-11-28)
- 결정: v3 조합안 C5. 장식(손글씨·모눈·테이프)은 '쉽게 읽기'·큰 글씨에서 끈다(R4).

## ADR-003 독자판은 첫 방문 1회 질문 + 읽기 설정 칩
- 상태: 확정 (2026-11-28, R6로 보완)
- 결정: 하단 띠로 한 번 묻고, 이후엔 상단 칩. 화면 이름은 기능 이름(기본/차근차근 쉽게/글자 크게·쉽게/어린이용).
- 결과: 주소는 `?v=`, canonical은 원문.

## ADR-004 한 글 = 한 폴더, 파일 이름으로 언어·독자판 구분
- 상태: 확정 (2026-11-29)
- 결정: `<slug>/ko.md`(원문), `ko.<reader>.md`, `en.md`. 파생본은 `derivedFrom.version`으로 원문 버전을 기록.
- 결과: 원문이 바뀌면 파생본이 자동으로 '오래됨'으로 잡힌다(validate-content).

## ADR-005 분류는 유형 × 카테고리(7, 고정) × 태그(0~5)
- 상태: 확정 (2026-11-28)
- 결과: 카테고리 슬러그 변경은 301 리다이렉트 표(CATEGORY_REDIRECTS)로만.

## ADR-006 에이전트 글은 분리 노출·승격·묶음 커밋
- 상태: 확정 (2026-11-28, R1·R2)
- 결정: 스크랩 보드·카테고리에만, 작성자 코멘트로 승격, 하루 2번(08:30·18:30) 한 커밋.
- 결과: 무료 빌드 한도 안에서 운영, 직접 쓴 글이 묻히지 않음. (빌드 한도는 ADR-010 이후 Workers Builds 월 3,000분)

## ADR-007 AI 연결: 구독은 Claude Code 전용, 서비스는 API 키
- 상태: 확정 (2026-11-28, 법률·라이선스 검토 L-01)
- 결정: 작성자 편집(로컬·Actions)은 구독 OAuth. 봇·헤르메스는 API 키 + 월 예산 상한.

## ADR-008 수익화하지 않는다, 글은 CC BY 4.0
- 상태: 확정 (2026-11-29)
- 결정: 목적은 지식 기록·공유. 글 CC BY 4.0, 코드 MIT, 인용 자료 제외.

## ADR-009 사이트 이름·도메인
- 상태: 확정 (2026-12-07). 결정되면 site.config.ts 한 곳만 바꾼다.
- 결정: 이름은 **4wave**, 도메인은 **4wave.dev**(Cloudflare Registrar). 4wave는 제3의 물결 다음에 올 "제4의 물결"을 뜻한다.
- 결과: `site.config.ts`, Worker 이름(`wrangler.jsonc`), API 명세의 운영 주소를 바꿨다. 디자인 시스템 이름 "실험노트 C5"는 그대로 둔다.

## ADR-010 배포는 Cloudflare Workers(정적 파일 모드)
- 상태: 확정 (2026-11-29). 처음 계획한 Cloudflare Pages 배포를 대체함.
- 맥락: Cloudflare가 새 프로젝트에 Workers 정적 파일 모드를 권하고 새 기능도 그쪽에 넣는다. 정적 요청은 두 방식 모두 무료·무제한.
- 결정: `@astrojs/cloudflare` 어댑터(Astro 6이면 v13). 공개 페이지는 모두 prerender, `/keystatic`·`/api/*`만 서버 경로. 빌드는 Workers Builds(GitHub 연동). 관리 화면 주소는 `/keystatic`, `/admin`은 301로 넘긴다.
- 결과: 빌드 한도가 월 500회에서 월 3,000분으로 넓어짐. 코드 요청은 하루 10만 건 무료(관리 화면·API만 해당).

## ADR-011 Hermes는 기존 Hostinger 서버에서 실행
- 상태: 확정 (2026-11-29)
- 결정: 작성자가 이미 구독 중인 Hostinger 서버에서 Hermes를 돌리고, 사이트에는 HMAC 서명된 수신 API(`/api/ingest`)로만 글을 보낸다. 서명 키·Anthropic API 키는 그 서버 환경 변수에만 둔다.
- 결과: 새 서버 비용 없음. 서버 관리(SSH 키 로그인, 자동 보안 업데이트)는 작성자 몫.

## ADR-012 Keystatic이 Workers에서 안 돌면 관리 화면만 분리
- 상태: 조건부 (B-30 시험 결과로 확정)
- 결정: B-30 시험에서 GitHub 모드 저장→커밋이 실패하면, 공개 사이트는 Workers에 두고 관리 화면만 Hostinger(Node) 또는 Vercel Hobby로 분리한다. 최후 수단은 노트북 로컬 모드.

## ADR-013~015 관리 앱(Android)
- 상태: 관리 앱 설계서에 기록(https://claude.ai/artifact/Topn8oV64bVwQKko3yZDFY). 여기엔 요약만 둔다.
- ADR-013: 관리 앱은 네이티브 Kotlin 앱으로 만든다.
- ADR-014: 앱에서 쓴 글은 GitHub API로 저장소에 직접 커밋한다.
- ADR-015: 수집함 API는 Hostinger의 헤르메스 옆에 두고, 승인하면 `/api/ingest`로 게시한다.

## ADR-016 주소 끝에 슬래시를 붙이지 않는다
- 상태: 확정 (2026-12-04, B-08)
- 맥락: `routes.ts`는 `/notes/<slug>`처럼 끝 슬래시 없는 주소를 만든다. Astro 정적 빌드는 `/notes/<slug>/index.html`을 쓰고, Cloudflare 정적 파일의 기본값은 슬래시 없는 주소를 슬래시 붙은 주소로 넘긴다. 그러면 canonical이 리다이렉트되는 주소를 가리킨다.
- 결정: canonical·사이트맵·화면 링크는 끝 슬래시 없이(루트 `/`만 예외). `wrangler.jsonc`의 `assets.html_handling`을 `drop-trailing-slash`로 두어 `/notes/<slug>`가 바로 200으로 열리고 `/notes/<slug>/`는 슬래시 없는 주소로 넘어가게 한다. 빌드 형식(`build.format`)은 그대로 둔다.
- 결과: 옛 AstroPaper 주소 `/posts/<slug>`는 `dist/_redirects`(빌드가 생성)로 새 주소에 301. 미리보기(`astro preview`)는 슬래시가 붙은 주소로도 열린다.

## ADR-017 관리 화면 저장은 content/ 브랜치, 발행은 PR
- 상태: 확정 (2026-12-04, B-20)
- 맥락: main은 보호되어 있다(PR 필수, 필수 체크). Keystatic GitHub 모드는 고른 브랜치에 바로 커밋하므로 main에는 저장할 수 없다. 글도 코드와 같은 스키마·빌드 검사를 거쳐야 한다.
- 결정: Keystatic은 개발 서버에서 `local`, 배포에서 `github` 모드(`PUBLIC_KEYSTATIC_STORAGE`로 바꿈). GitHub 모드는 `branchPrefix: "content/"`로 글을 작업 브랜치에 커밋하고, PR로 발행한다. 글 폴더만 바뀐 `content/` PR은 CI 통과 뒤 자동 병합한다(`docs/workflows-pending/content-automerge.yml`, 저장소의 auto-merge 허용이 필요). 어댑터(B-03) 전에는 관리 화면을 개발 서버에서만 켠다.
- 결과: 폰에서 쓴 글도 CI를 통과해야 공개된다. 발행까지 CI 시간(몇 분)이 걸린다. 미리보기는 Workers Builds의 브랜치 미리보기 주소로 본다. 자세한 사용법은 `docs/keystatic.md`.

## ADR-018 예약 발행은 빌드 시점 필터 + 필요할 때만 재빌드
- 상태: 확정 (2026-12-04, B-22)
- 맥락: 사이트는 정적 빌드라 정해진 시각에 글을 여는 서버가 없다. AstroPaper 필터는 날짜 단위였고, Keystatic 기본 날짜·시각 필드는 시간대 없이 UTC로 저장해 한국 시각과 9시간 어긋난다.
- 결정: `publishedAt`에 시각까지 적으면 그 시각, 날짜만 적으면 그날 사이트 시간대 0시가 공개 시각이다. 시각을 적을 때는 시간대를 붙인다(`2026-12-05T09:00:00+09:00`, 관리 화면이 자동으로 붙임, 없으면 검사 실패). 빌드는 공개 시각이 지난 글만 만든다(`postFilter`). 정기 재빌드는 매시간 "방금 공개 시각이 된 글"이 있을 때만 Workers Builds 빌드를 요청한다(`docs/workflows-pending/scheduled-rebuild.yml`, B-03 뒤에 켬). 본문 이미지는 `src/assets/content/<slug>/`에 두고 빌드가 WebP로 줄인다.
- 결과: 예약 글은 시각 뒤 최대 약 1시간 안에 열린다. 스키마는 바꾸지 않았다. 사용법은 `docs/scheduling.md`.

## ADR-019 본문·손글씨 글꼴은 unicode-range 조각으로 직접 내려준다
- 상태: 확정 (2026-12-04)
- 맥락: Pretendard KS X 1001 서브셋은 굵기마다 약 265KB라 한 화면에서 약 800KB를 받았다. Astro Fonts가 Nanum Pen Script(Google 조각)의 `@font-face` 93개를 모든 HTML 머리에 인라인으로 넣어 HTML이 약 50KB 커졌다(B-26 PR #24 '남은 문제').
- 결정: Pretendard는 공식 동적 서브셋(unicode-range 조각 92개, 자주 쓰는 한글이 앞 순위)을 `public/fonts/pretendard/`에 두고 굵기는 400·700·800만 쓴다. 드문 한글 조각은 unicode-range를 처음~끝 한 구간으로 줄이고 먼저 선언해(나중 선언이 겹치는 글자를 가져감) CSS를 약 1/5로 줄인다. `@font-face`는 묶음 CSS(외부 파일, 캐시됨)에 넣고 HTML에는 넣지 않는다. 모든 화면이 쓰는 조각(라틴·문장 부호·가장 자주 쓰는 한글) 400·800만 preload. Nanum Pen Script도 같은 방식으로 직접 두고, `--font-pen`을 쓰는 컴포넌트만 그 CSS를 불러온다('글자 크게·쉽게'에서는 손글씨를 끄므로 받지 않음). 모두 `font-display: swap`. 생성은 `scripts/build-fonts.mjs`(손으로 돌리고 결과를 커밋, 빌드에서는 돌지 않음). 코드 글꼴은 Astro Fonts 그대로.
- 결과: 첫 화면 글꼴 전송량 약 900KB~1.09MB → 약 360~500KB, HTML 약 71KB → 23KB(측정은 PR 설명). 저장소에 woff2 조각 약 5.6MB가 늘었다. 500·600 굵기는 400·700으로 보인다. Astro Fonts의 대체 글꼴 크기 맞춤은 `src/styles/fonts.css`의 "Pretendard Fallback"으로 옮겼다.

## ADR-020 실험 진행 상태에 '중단'(stopped)을 더한다
- 상태: 확정 (2026-12-04)
- 맥락: 설계 메모(화면 설계 P1-5)에는 '중단' 상태가 있는데 스키마는 `planned|running|done|failed`뿐이었다(B-11에서 미룸). 결과를 보기 전에 멈춘 실험을 '실패'로 적으면 가설이 틀렸다는 뜻으로 읽힌다.
- 결정: `labSchema.status`에 `stopped`를 더한다(화면 이름 '중단', 배지 타일 라벤더). 진행도 막대는 frontmatter의 `progress`(멈춘 지점)를 줄무늬로 그리고, 머리에 "도중에 멈춘 실험" 안내를 둔다. 멈춘 이유는 본문에 쓴다. 기존 값은 그대로라 기존 글은 바꿀 필요가 없다.
- 결과: Keystatic 선택지·실험 템플릿·글쓰기 안내에 '중단'이 생긴다. 다시 시작하면 `running`으로 바꾼다.

## ADR-021 공통 메뉴에 용어집을 둔다
- 상태: 확정 (2026-12-12)
- 맥락: 글을 읽다가 낯선 AI·IT 용어의 뜻을 찾아볼 곳이 필요하다.
- 결정: 공통 메뉴에 `/glossary`를 추가한다. 한국어 풀이와 영문 표기는 기존 `pages` 컬렉션의 마크다운 한 파일로 관리한다.
- 결과: 독자는 한 페이지에서 용어를 훑고, 작성자는 기존 마크다운 작성 방식으로 항목을 추가할 수 있다.

## ADR-022 Hermes 뉴스 발행 Worker
- 상태: 확정
- 맥락: Hostinger의 관리형 Hermes에서 하루 두 번 수집한 뉴스를 스크랩에 발행한다. 공개 사이트는 현재 정적 Workers 배포다.
- 결정: 기존 Worker에 `/api/ingest` 전용 진입점을 붙인다. 스크랩 화면은 정적 빌드로 제공한다. 뉴스 요약은 Durable Object에 저장하고, 기존 오전·오후 묶음 시간 이후에 GitHub의 `content/hermes-news-*` 브랜치로 보낸다. 저장소 소유자가 지정한 계정의 PR에서 해당 뉴스 파일 한 건만 추가되고 CI가 통과하면 자동 병합한다.
- 결과: 관리형 Hermes에서 HMAC 서명한 뉴스 요약만 전송한다. GitHub 토큰은 Worker에 둔다. 수신 API의 첫 구현은 한국어 Hermes 뉴스 묶음을 대상으로 한다. 자세한 설정은 `docs/hermes-news.md`에 둔다.


## ADR-023 Hermes 용어 제안은 검토 뒤 공개한다
- 상태: 확정 (2026-12-12)
- 맥락: 글을 수집하는 Hermes가 용어의 풀이와 출처를 제안할 수 있어야 한다.
- 결정: Hostinger의 Hermes가 기존 HMAC 수신 API에 용어를 한 건씩 보낸다. Worker는 `src/content/pages/glossary/<slug>.md`를 `draft`로 제안하는 PR을 만든다. 작성자가 출처와 풀이를 확인하고 `approved`로 바꾼 뒤 병합한다.
- 결과: 용어집은 정적 페이지에서 승인된 항목만 기존 본문 뒤에 표시한다. 연결 방법은 `docs/hermes-glossary.md`에 둔다.

## ADR-024 Hermes 수집함에서 작성자가 발행을 승인한다

- 결정: 헤르메스 수집 결과는 기존 Worker의 비공개 저장소에 기사와 용어 단위로 보관한다. 작성자는 Cloudflare Access로 보호한 `/admin/inbox`에서 내용을 확인하고 등록한다.
- 발행: 작성자가 등록한 내용만 공개 저장소에 콘텐츠 PR로 보낸다. 신뢰한 발행 계정이 생성한 승인본 파일 한 건에 대해 기존 필수 검사가 통과하면 워크플로가 병합한다. 공개 페이지는 기존 정적 빌드로 제공한다.
- 전환: ADR-022의 예약 자동 발행과 ADR-023의 수신 즉시 용어 PR 생성을 종료한다. 기존 공개 글은 유지한다. 이전 뉴스 묶음에서 받은 출처도 개별 후보로 수집하며 기사별 요약이 없는 경우 작성자가 보완한다.
