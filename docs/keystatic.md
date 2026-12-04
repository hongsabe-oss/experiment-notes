# 관리 화면(Keystatic) 쓰는 법

글을 브라우저에서 쓰는 화면이다. 주소는 `/keystatic`(`routes.admin()`). 설정은 루트의 `keystatic.config.ts` 한 파일.

## 무엇을 쓸 수 있나

| 메뉴       | 저장 위치                          | 필드(스키마 `src/content/schema.ts`와 같음)                      |
| ---------- | ---------------------------------- | ---------------------------------------------------------------- |
| 노트       | `src/content/notes/<slug>/ko.md`   | 공통 + 성장 단계·판 번호·독자판 만들기·수정 기록                 |
| 실험       | `src/content/lab/<slug>/ko.md`     | 공통 + 성장 단계·판 번호·실험 번호·진행 상태·진행률·가설·환경    |
| 스크랩     | `src/content/scrap/<slug>/ko.md`   | 공통 + 원문(제목·주소·출처·날짜)·내 한마디·실린 호               |
| 다이제스트 | `src/content/digest/<slug>/ko.md`  | 공통 + 호·실을 스크랩(스크랩 목록에서 고름)                      |

- 공통: 제목·주소 이름(슬러그)·요약·카테고리(7개, `taxonomy.ts`)·태그(5개까지)·발행 시각(한국 시각, 미래면 예약)·크게 고친 날·초안·AI 도움·오늘의 노트.
- 넣지 않은 것: 독자판·번역(AI가 만들고 사람이 승인, 규칙 8), 에이전트 글(규칙 9), 고정 페이지(`src/content/pages`, 코드와 같이 고친다).
- 학습 경로(`path`)는 화면에 없고, 저장할 때 원래 값을 그대로 둔다.
- 본문 이미지·예약 발행·미리보기 규칙은 `docs/scheduling.md`.
- 스키마를 바꾸면 `keystatic.config.ts`도 같이 바꾼다. 저장한 글은 CI의 `npm run validate:content`가 같은 스키마로 다시 검사한다. 화면 검사를 통과해도 CI가 마지막 관문이다.
- Keystatic은 frontmatter 뒤에 빈 줄을 넣지 않는다. 그래서 원문 `ko.md`는 Prettier 검사에서 뺐다(`.prettierignore`).

## 두 가지 저장 방식

| 환경                     | 저장 방식 | 어디에 저장되나                                         |
| ------------------------ | --------- | ------------------------------------------------------- |
| `npm run dev` (내 컴퓨터) | `local`   | 작업 폴더의 파일. 커밋·PR은 평소처럼 직접 한다          |
| 배포(B-03 뒤)            | `github`  | GitHub 저장소의 `content/…` 브랜치에 커밋 → PR로 발행   |

- 기본값: 개발 서버는 `local`, 배포 빌드는 `github`. `PUBLIC_KEYSTATIC_STORAGE=github|local`로 바꿀 수 있다.
- 관리 화면은 서버 코드가 있어 어댑터가 필요하다. 어댑터(B-03) 전에는 **개발 서버에서만** 켠다. 배포 빌드에 넣으려면 `KEYSTATIC_ADMIN=true`(어댑터 없이 켜면 빌드가 `NoAdapterInstalled`로 멈춘다).

### 로컬에서 쓰기

```sh
npm run dev
# http://127.0.0.1:4321/keystatic
```

1. 왼쪽 메뉴에서 유형을 고르고 '추가'.
2. 제목·주소 이름·요약을 채우고 본문을 쓴 뒤 '생성'. `src/content/<type>/<slug>/ko.md`가 생긴다.
3. 오른쪽 위 미리보기 버튼은 개발 서버의 실제 글 주소를 연다(개발 서버는 초안·예약 글도 보여 준다). 휴대폰 폭은 브라우저 개발자 도구의 기기 모드로 본다.
4. `npm run validate:content`로 검사하고, 브랜치·PR은 평소처럼 만든다.

## 배포 환경: 저장은 브랜치, 발행은 PR

main은 보호되어 있다(PR 필수, 필수 체크 `코드 규칙·콘텐츠 스키마·빌드`). 그래서 Keystatic이 main에 바로 커밋하면 GitHub가 거절한다. 대신 이렇게 쓴다(ADR-017).

1. 관리 화면 위쪽 브랜치 메뉴에서 **새 브랜치**를 만든다. 이름 앞에 `content/`가 자동으로 붙는다(`branchPrefix`). 예: `content/prompt-cache-result`.
2. 그 브랜치에서 글을 쓰고 저장한다. 저장할 때마다 그 브랜치에 커밋된다.
3. 다 쓰면 Keystatic의 'Pull request 만들기'로 GitHub에서 PR을 연다(제목은 글 제목).
4. CI가 스키마·빌드를 검사한다. 통과하면 자동 병합(아래)되고, main 병합으로 Workers Builds가 배포한다.
5. 미리보기: Workers Builds는 main이 아닌 브랜치도 미리보기 주소로 빌드한다(B-03에서 '브랜치 미리보기' 켬). PR에 붙는 미리보기 주소가 실제 테마로 본 화면이다.

> main 브랜치를 고른 채로 저장하면 보호 규칙 때문에 실패한다. 항상 `content/` 브랜치에서 쓴다.

### CI 통과 시 자동 병합

`docs/workflows-pending/content-automerge.yml`이 준비한 워크플로다. `content/`로 시작하는 브랜치의 PR이 열리면, 바뀐 파일이 글 폴더(`src/content/{notes,lab,scrap,digest}/`)뿐인지 확인한 뒤 GitHub 자동 병합(`--auto --squash`)을 켠다. 실제 병합은 필수 체크가 초록이 된 뒤 GitHub가 한다.

켤 때 저장소 주인이 할 일:

| 설정                                                         | 위치                                          |
| ------------------------------------------------------------ | --------------------------------------------- |
| **Allow auto-merge** 켜기                                    | Settings → General → Pull Requests            |
| 워크플로 권한 **Read and write**                             | Settings → Actions → General → Workflow permissions |
| 보호 규칙의 '승인 필요 수'가 0인지 확인(혼자 쓰는 저장소)    | Settings → Branches(또는 Rules) → main         |
| 파일을 `.github/workflows/`로 옮기기                         | PR로                                          |

- 자동 병합은 작성자 계정(`hongsabe-oss`)이 연 PR만 켠다. 다른 사람이 `content/` 브랜치를 만들어도 병합되지 않는다.
- 글 폴더 밖 파일(코드·설정)이 섞이면 자동 병합을 켜지 않는다. 사람이 검토한다.
- `GITHUB_TOKEN`으로 병합한 커밋은 다른 Actions를 다시 띄우지 않는다. 배포는 Cloudflare의 GitHub 연동(Workers Builds)이 main 변경을 보고 하므로 영향이 없다.

## GitHub 모드에 필요한 값

GitHub App은 저장소 주인이 만든다(에이전트가 만들지 않는다). Keystatic 화면을 GitHub 모드로 처음 열면 App 만들기 안내가 나온다.

| 이름                               | 종류   | 넣는 곳                                      |
| ---------------------------------- | ------ | -------------------------------------------- |
| `KEYSTATIC_GITHUB_CLIENT_ID`       | 비밀값 | Worker 비밀값(배포) · 로컬 `.env`(시험용)    |
| `KEYSTATIC_GITHUB_CLIENT_SECRET`   | 비밀값 | 위와 같음                                    |
| `KEYSTATIC_SECRET`                 | 비밀값 | 위와 같음(긴 임의 문자열, 쿠키 서명)         |
| `PUBLIC_KEYSTATIC_GITHUB_APP_SLUG` | 공개값 | 빌드 환경 변수                               |
| `PUBLIC_KEYSTATIC_STORAGE`         | 공개값 | 빌드 환경 변수(`github`, 생략 가능)          |
| `KEYSTATIC_ADMIN`                  | 빌드값 | 빌드 환경 변수(`true`, 어댑터가 생긴 뒤)     |

- 이름 목록은 `.dev.vars.example`에도 있다. 실제 값은 저장소에 쓰지 않는다(규칙 7).
- App 콜백 주소: 배포는 `https://<도메인>/api/keystatic/github/oauth/callback`, 로컬 시험은 `http://127.0.0.1:4321/api/keystatic/github/oauth/callback`(Keystatic이 개발 서버를 `127.0.0.1`로 띄운다).
- App 권한: Contents·Pull requests 읽기·쓰기, Metadata 읽기. 설치 대상은 이 저장소 하나.

## Workers에서 돌 때 걱정되는 점 (B-30에서 확인, ADR-012)

| 걱정                                                                  | 확인 방법                                                         |
| --------------------------------------------------------------------- | ----------------------------------------------------------------- |
| 어댑터 없이는 빌드에 못 넣는다                                        | B-03 뒤 `KEYSTATIC_ADMIN=true npm run build`                       |
| Worker 크기: Keystatic API·React가 서버 묶음에 들어간다(무료 3MB 압축) | `wrangler deploy --dry-run --outdir`로 크기 확인(배포 아님)        |
| 비밀값을 `astro:env`의 `getSecret`으로 읽는다. 어댑터가 Worker env를 넘기는지 | 로그인 → 저장 한 번                                              |
| `nodejs_compat`에서 Keystatic API가 Node 모듈(`fs` 등)을 부르지 않는지  | `github` 모드로만 빌드하고 저장·브랜치 만들기 시험                |
| 관리 화면 정적 파일(수 MB)이 공개 사이트 파일 수·크기에 더해진다        | `dist/` 크기 비교                                                 |

하나라도 막히면 ADR-012대로 관리 화면만 Hostinger(Node)나 Vercel로 나누고, 공개 사이트는 Workers에 둔다. 최후 수단은 노트북 `local` 모드.

## 보호

`/keystatic`·`/api/keystatic`은 Cloudflare Access로 작성자 이메일만 연다(B-21, 대시보드에서 사람이 설정). GitHub 로그인은 그 다음 관문이다.
