---
name: new-entry
description: 실험노트에 새 글(노트·실험·스크랩·다이제스트)이나 독자판·번역본을 만든다. 폴더·파일 이름 규칙, frontmatter 스키마, AI 표시, 독자판 승인 규칙을 지키게 한다. "새 글", "노트 추가", "어린이판 만들어 줘", "영어판" 요청에 사용.
---

# 새 글 쓰기

기준: `src/content/schema.ts`(스키마), `src/data/taxonomy.ts`(카테고리·태그), `docs/writing-guide.md`(문장), ADR-004·006.

## 1. 위치와 파일 이름 (한 글 = 한 폴더)
| 무엇 | 경로 |
|---|---|
| 노트 원문 | `src/content/notes/<slug>/ko.md` |
| 실험 원문 | `src/content/lab/<slug>/ko.md` |
| 스크랩 | `src/content/scrap/<slug>/ko.md` |
| 다이제스트 | `src/content/digest/<slug>/ko.md` |
| 독자판 | 같은 폴더 `ko.beginner.md` · `ko.seniors.md` · `ko.kids.md` |
| 영어판 | 같은 폴더 `en.md` (`en.<reader>.md`는 선택) |
| 에이전트 글 | `src/content/agent/YYYY/MM/<slug>.md` 한 파일 (사람이 쓰는 글은 여기 두지 않는다) |

- slug: 영문 소문자·숫자·하이픈. 공개한 뒤엔 바꾸지 않는다(바꾸면 301).
- 고정 페이지(`src/content/pages/`)는 별도 스키마다. 이 스킬 대상이 아니다.

## 2. frontmatter
- 먼저 같은 유형의 기존 글을 본다: `src/content/notes/agent-division/ko.md`(원문), `ko.kids.md`(파생본).
- 공통 필수: `type`, `title`(2~120자), `summary`(10~400자, 3문장 이내), `category`(taxonomy의 7개 중 하나), `publishedAt`.
- `tags`: 최대 5개. 이미 있는 태그를 먼저 쓴다. 동의어는 `TAG_SYNONYMS`를 따른다.
- 노트·실험: `stage`(seedling·growing·evergreen), `version`(원문을 크게 고치면 +1).
- 실험: `expId: EXP-000` 형식, `status`, `hypothesis`.
- 스크랩: `source`(title·url·publisher·publishedAt)와 `comment`(내 한마디, 필수).
- 독자판은 `readersEnabled: true`인 노트만. 묘목(seedling)은 독자판을 만들지 않는다.

## 3. AI 표시 (규칙 8)
- 원문을 AI가 보완했으면 `ai: assisted`.
- 파생본은 항상 `ai: generated`, `derivedFrom: { slug, version }`에 **지금 원문 version**을 적는다.
- 파생본은 `status: draft`로 만든다. `approved`와 `reviewedAt`은 **사람이 읽고 고친 뒤 직접** 적는다. 에이전트가 승인하지 않는다.
- `model`, `promptVersion`(예: `derive-kids@1`, `prompts/` 참고)을 남긴다.
- AI가 쓴 사실 주장은 출처로 확인하기 전까지 넣지 않는다.

## 4. 확인
1. `npm run validate:content` — ✓/✗와 '원문보다 오래됨(!)' 안내를 본다.
2. 원문 version을 올렸다면 오래된 파생본 목록을 보고에 적는다(고치는 건 사람 몫).
3. 주소가 필요하면 `routes.entry(type, slug, lang, reader)`로 만든다. 문자열로 쓰지 않는다.
4. 발행 전 확인 목록(`docs/writing-guide.md` 끝)을 보고에 붙인다.
