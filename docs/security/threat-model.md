# 보안 설계·위협 모델 (설계서 6장 상세)

범위: 정적 사이트(Cloudflare Workers 정적 파일 모드), 관리자(/keystatic, Keystatic), 수신 API·MCP·봇(Workers), GitHub 저장소와 Actions, 헤르메스 에이전트.

## 지킬 것
| 자산 | 왜 중요한가 |
|---|---|
| 저장소 쓰기 권한 | 사이트 전체를 바꿀 수 있다 |
| 비밀값(구독 토큰, API 키, 에이전트 비밀키, 봇 토큰, GitHub App 키) | 유출 시 비용·계정 제재·위조 게시 |
| 구독자 이메일·채팅 ID | 개인정보 |
| 사이트의 신뢰 | 가짜 글·악성 링크 한 번이 치명적 |

## 위협과 대응
| ID | 위협 | 대응 | 요구사항 |
|---|---|---|---|
| T-01 | 수신 API에 위조 요청 | HMAC 서명 + 300초 시각 창, 에이전트별 키, 분당 10회·하루 10건 상한 | FR-INGEST-01·04 |
| T-02 | 뉴스 페이지에 숨긴 지시(간접 프롬프트 인젝션)가 요약에 섞여 게시 | 본문 링크는 sources 도메인만, 이미지 금지, 원문 50자 이상 일치 금지, 금칙어, 승격 전 스크랩 보드에만 노출·noindex, 1클릭 회수 | FR-INGEST-06·07, R3 |
| T-03 | 에이전트 PR 내용이 Claude Code Actions를 조종해 저장소 변경 | agent/* 브랜치·포크 PR에서는 AI 워크플로 실행 금지(if 조건), AI 워크플로 도구 허용 목록 최소화 | ai-enhance.yml, ai-derive.yml |
| T-04 | 헤르메스 수집 작업이 비밀키·파일에 접근 | 수집 작업엔 웹 읽기 도구만, 게시 키는 전송 스크립트만 읽음(환경변수), 키 폐기 즉시 반영 | site-publish 스킬 |
| T-05 | 관리자 화면 탈취 | Cloudflare Access(허용 이메일 1개) + GitHub 2단계 인증, /keystatic noindex | NFR-08 |
| T-06 | 비밀값이 저장소·로그에 노출 | GitHub Secrets·Workers secret만, `ANTHROPIC_API_KEY`와 구독 토큰 같이 두지 않기, 로그에 서명·키 출력 금지 | NFR-09 |
| T-07 | 봇 질문으로 시스템 지시 탈취·비용 폭주 | 사이트 노트만 근거, 사용자당 하루 횟수 제한, API 월 예산 상한, 대화 시작 시 AI 고지 | FR-BOT-04 |
| T-08 | 댓글로 악성 링크·개인정보 노출 | Giscus(GitHub 계정), 신고 연락처, 어린이판 댓글 없음 | FR-CMT |
| T-09 | 의존성 공급망 공격 | Dependabot, lockfile, Actions는 버전 고정(@v4 등 → 주요 액션은 SHA 고정 권장) | CI |
| T-10 | 구독 계정 약관 위반으로 정지 | 구독 OAuth는 Claude Code에만, 봇·헤르메스는 API 키 | L-01 |

## 키 목록과 폐기
| 키 | 보관 | 권한 | 폐기 방법 |
|---|---|---|---|
| CLAUDE_CODE_OAUTH_TOKEN | GitHub Secrets | Claude Code(구독) | `claude setup-token` 재발급 후 교체 |
| INGEST_SECRET_<agent> | Workers secret | 수신 API 서명 검증 | 관리자 > 에이전트 > 키 폐기(즉시 401) |
| GITHUB_APP_PRIVATE_KEY | Workers secret | 이 저장소 contents·pull_requests 쓰기만 | GitHub App 설정에서 키 삭제 |
| ANTHROPIC_API_KEY(봇) | Workers secret | 봇 답변 | Console에서 키 삭제, 월 한도 설정 |
| TELEGRAM_BOT_TOKEN | Workers secret | 봇 | BotFather /revoke |
| NEWSLETTER_API_KEY | Workers secret | 구독자 추가·발송 | 서비스 설정에서 재발급 |

## 사고 대응(짧게)
1. 이상한 게시물 발견 → 관리자 '전체 자동 게시 중지' → 해당 글 회수 → 에이전트 키 폐기.
2. 키 유출 의심 → 위 표대로 폐기·재발급 → 최근 7일 수신 기록 확인.
3. 개인정보 유출 의심 → 범위 확인 후 정보주체에게 알리고, 필요하면 개인정보보호위원회 신고(처리방침에 절차 기재).
