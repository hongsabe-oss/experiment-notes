# AGENTS.md (임시본)

> 이 파일은 임시본이다. 나중에 설계 키트의 AGENTS.md로 대체된다.

## 프로젝트

개인 지식 공유 사이트 "실험노트"(임시 이름).

## 스택

- Astro, AstroPaper v7.2.1 포크 (`upstream` = satnaing/astro-paper)
- 추후 도입: Keystatic(CMS), Pagefind(검색, 이미 기본 포함), Giscus(댓글)
- 배포: Cloudflare Workers 정적 배포 (아직 설정 안 함)

## 명령

- `npm run dev` : 개발 서버
- `npm run build` : `astro check` + 빌드 + Pagefind 색인
- `npm run validate` : 커밋·배포 전 검증 (지금은 build와 같음, 추후 스키마 검사 추가)

## 규칙

- 사이트 이름·주소·언어·시간대는 `astro-paper.config.ts` 한 곳에서만 고친다.
- 코드는 MIT, 글(`src/content/`)은 CC BY 4.0. AstroPaper 원 저작권 표시는 지우지 않는다.
- 응답과 커밋 메시지는 한국어로 쓴다.
