# Hostinger Hermes 용어집 연결

Hermes가 새 용어를 보내면 4wave가 항목 한 건을 GitHub PR로 등록한다. 작성자가 풀이와 출처를 확인하고 승인한 용어는 사이트가 다시 빌드될 때 공개된다.

## 처음 한 번 설정

1. Hermes 수신 Worker를 운영에 배포하고 [Hermes 뉴스 연결 안내](hermes-news.md#1-github와-cloudflare-준비)의 서명 키와 GitHub 토큰을 설정한다. Worker의 토큰에는 이 저장소의 **Contents**, **Pull requests** 쓰기 권한이 필요하다. 용어집에만 연결한다면 뉴스 자동 병합 변수는 필요 없다.
2. Hostinger의 Hermes에 최신 [전송 스크립트](../scripts/send-hermes-news.mjs)를 저장한다. 뉴스 작업에서 이미 쓰는 경우 같은 위치의 스크립트를 교체한다. 이 예시는 `$HOME/.config/4wave/send-hermes-news.mjs`를 쓴다.
3. Hermes 작업에 `INGEST_HMAC_SECRET`을 주입한다. 비밀값 파일을 사용한다면 [기존 안내](hermes-news.md#2-hostinger-hermes에-전송-스크립트-준비)에 따라 준비한다.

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

`/path/to/term.json`은 방금 저장한 파일 경로로 바꾼다.

```bash
node --env-file="$HOME/.config/4wave/ingest.env" \
  "$HOME/.config/4wave/send-hermes-news.mjs" \
  https://4wave.dev/api/ingest /path/to/term.json
```

Hostinger가 작업 환경에 비밀값을 주입하면 `--env-file`을 뺀다. `HTTP 202`와 `pr_url`이 나오면 GitHub에 접수된 상태다. 같은 슬러그를 다시 보내면 기존 PR을 돌려준다. 풀이를 정정하려면 그 PR이나 병합된 항목 파일에서 고친다.

## 검토와 공개

1. `pr_url`에서 `src/content/pages/glossary/<slug>.md`를 열고 풀이와 출처를 확인한다.
2. 파일의 `status: draft`를 `status: approved`로 바꾸고 CI 통과 뒤 PR을 병합한다.
3. 운영 배포 뒤 [용어집](https://4wave.dev/glossary)에서 새 항목을 확인한다.
