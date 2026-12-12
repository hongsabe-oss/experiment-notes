# Hostinger Hermes 용어집 연결

Hermes가 새 용어를 보내면 4wave가 항목 한 건을 GitHub PR로 등록한다. 작성자가 풀이와 출처를 확인하고 승인한 용어는 사이트가 다시 빌드될 때 공개된다.

## 처음 한 번 설정

1. [GitHub와 Cloudflare 설정](hermes-news.md#1-github와-cloudflare-준비)에 따라 운영 Worker에 `INGEST_GITHUB_TOKEN`과 `INGEST_HMAC_SECRET`을 등록한다. 용어집만 연결한다면 `HERMES_PUBLISHER_LOGIN`은 비워 둔다.
2. [Hostinger 앱별 설치 방법](hermes-news.md#2-hostinger-hermes에-전송-스크립트-준비)에 따라 [전송 스크립트](../scripts/send-hermes-news.mjs)를 저장하고, Hermes 작업에서 서명 키를 읽을 수 있는지 확인한다.

## Hermes 작업에 추가

기존 글·뉴스 수집 작업 끝에 아래 지시를 넣는다. 필요할 때 용어를 따로 수집하는 작업에도 같은 명령을 쓸 수 있다.

> 수집한 글을 이해하는 데 필요한 새 용어를 찾으면 4wave 용어집과 기존 용어 제안을 먼저 확인해 줘. 각 용어에 영문 표기, 짧은 한국어 풀이, 확인한 공식 출처 하나를 담아 JSON 파일을 용어마다 따로 만들어 줘. 같은 용어에는 항상 같은 영문 슬러그를 쓰고, 확인할 출처가 없으면 건너뛰어 줘. 저장한 뒤 전송 명령을 한 번 실행해 줘.

용어 제안 JSON 예시

```json
{
  "kind": "glossary",
  "slug": "http",
  "title": "HTTP (Hypertext Transfer Protocol)",
  "definition": "브라우저와 웹 서버가 페이지나 데이터를 요청하고 응답하는 데 쓰는 약속이에요.",
  "source_url": "https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview"
}
```

Managed apps에서 아래처럼 실행한다. 파일을 다른 위치에 저장했다면 실제 절대경로를 쓴다.

```bash
node --env-file="$HOME/.config/4wave/ingest.env" \
  "$HOME/.config/4wave/send-hermes-news.mjs" \
  https://4wave.dev/api/ingest /path/to/term.json
```

서명 키 파일을 쓰는 경우 `node` 뒤에 `--env-file="$HOME/.config/4wave/ingest.env"`를 붙인다. `HTTP 202`와 `pr_url`이 나오면 GitHub에 접수된 상태다. 같은 슬러그를 다시 보내면 기존 PR을 돌려준다. 풀이를 정정하려면 그 PR이나 병합된 항목 파일에서 고친다.

## 검토와 공개

1. `pr_url`에서 `src/content/pages/glossary/<slug>.md`를 열고 풀이와 출처를 확인한다.
2. 파일의 `status: draft`를 `status: approved`로 바꾸고 CI 통과 뒤 PR을 병합한다.
3. 운영 배포 뒤 [용어집](https://4wave.dev/glossary)에서 새 항목을 확인한다.
