# 댓글(Giscus) 켜는 법

글 상세 화면 끝에 GitHub Discussions 댓글 칸을 붙인다. 코드는 이미 들어가 있다(`src/components/entry/Comments.astro`가 설정 값을 보고, `GiscusFrame.astro`가 댓글 칸을 그린다).
설정 값 네 개가 모두 있어야 댓글 칸이 보인다. 하나라도 없으면 화면에도, 페이지 코드에도 아무것도 나오지 않는다.

아래 1~4는 **사람(주인)이 할 일**이다. 에이전트는 저장소 설정이나 앱 설치를 하지 않는다.

## 1. 저장소에서 Discussions 켜기

1. GitHub에서 댓글을 모을 저장소를 연다. 공개(public) 저장소여야 한다.
2. **Settings → General → Features**에서 **Discussions**에 체크한다.
3. **Discussions** 탭에서 댓글용 카테고리를 하나 만든다. 이름 예: `댓글`.
   - 형식은 **Announcement**를 고른다. 그래야 새 글 토론을 giscus와 관리자만 만들 수 있다.

## 2. giscus 앱 설치

1. https://github.com/apps/giscus 에서 **Install**을 누른다.
2. **Only select repositories**를 고르고 1에서 정한 저장소 하나만 고른다.

## 3. 설정 값 얻기

1. https://giscus.app/ko 를 연다.
2. **저장소** 칸에 `소유자/저장소`를 적는다. "모든 조건을 만족해요"가 떠야 한다.
3. **페이지 ↔ Discussion 연결**은 `경로(pathname)`를 고른다(코드가 이 방식으로 고정돼 있다).
4. **Discussion 카테고리**에서 1-3에서 만든 카테고리를 고른다.
5. 아래쪽에 나온 스크립트에서 네 값을 옮겨 적는다.

| 스크립트 속성 | 환경 변수 |
| --- | --- |
| `data-repo` | `PUBLIC_GISCUS_REPO` |
| `data-repo-id` | `PUBLIC_GISCUS_REPO_ID` |
| `data-category` | `PUBLIC_GISCUS_CATEGORY` |
| `data-category-id` | `PUBLIC_GISCUS_CATEGORY_ID` |

나머지 속성(테마·언어·반응·지연 불러오기)은 코드가 정한다. 옮겨 적지 않아도 된다.

## 4. 빌드 환경에 넣기

네 값은 **비밀값이 아니다.** 완성된 페이지에 그대로 실린다. 그래도 저장소 파일에 적지 않고 빌드 환경 변수로 넣는다. 저장소를 옮기거나 끌 때 코드를 고치지 않아도 되게 하려는 것이다.

- **Cloudflare Workers Builds**(실제 배포, ADR-010): 대시보드 → Workers → 이 사이트 → Settings → **Build → Variables and secrets**에 네 값을 **Text**로 넣는다.
- **로컬에서 확인할 때**: 터미널에서 잠깐만 넣고 빌드한다. `.env` 파일은 만들지 않는다.

  ```bash
  PUBLIC_GISCUS_REPO=소유자/저장소 PUBLIC_GISCUS_REPO_ID=R_... \
  PUBLIC_GISCUS_CATEGORY=댓글 PUBLIC_GISCUS_CATEGORY_ID=DIC_... \
  npm run build && npm run preview
  ```

- GitHub Actions(CI)에는 넣지 않아도 된다. CI는 댓글 없이 빌드·검사한다.

값을 넣은 뒤 다시 배포하면 글 상세 끝에 "댓글" 칸이 생긴다.

## 동작 방식

- 댓글 칸이 화면 가까이(600px 앞) 오기 전에는 giscus 스크립트를 받지 않는다. 첫 화면 전송량과 JS 예산(NFR-02)에 영향이 없다.
- 사이트 테마(밝게·어둡게)를 따라간다. 읽는 중에 테마를 바꾸면 댓글 창도 바로 바뀐다.
- 어린이용 화면(읽기 설정 "어린이용")에서는 댓글 칸을 숨기고 스크립트도 받지 않는다(댓글 원칙, `community.md`).
- 검색 색인(Pagefind)에서 뺀다.
- 글과 토론은 페이지 경로로 이어진다. 글 주소를 바꾸면 이전 토론과 끊긴다. 주소를 바꿀 땐 Discussions의 토론 제목을 새 경로로 고친다.

## 끄는 법

환경 변수 하나만 지워도 댓글 칸이 사라진다. 이미 달린 댓글은 GitHub Discussions에 그대로 남는다.

## 함께 볼 것

- 개인정보 처리방침의 댓글 줄: `src/content/pages/privacy.md`
- 댓글 원칙: `src/content/pages/community.md`
- 위협 모델 T-08: `docs/security/threat-model.md`
