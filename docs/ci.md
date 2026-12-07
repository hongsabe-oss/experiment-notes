# CI 검사 (B-04)

`.github/workflows/ci.yml`이 모든 PR과 main 푸시에서 돈다.

| 작업 | 하는 일 | 실패하면 |
|---|---|---|
| `코드 규칙·콘텐츠 스키마·빌드` (check) | lint · format:check · lint:api · `npm run validate`(TC-A 스키마 + 토큰 밖 색 값 검사 `lint:colors` + TC-B astro check·빌드 + RSS·사이트맵·llms.txt·.md 검사 `check:feeds` + 글 상세 JS 50KB 예산 `check:budget`) | PR을 막는다 |
| `접근성·성능` (quality) | pa11y-ci(TC-C, `.pa11yci.json`) · Lighthouse CI(TC-D, `lighthouserc.json`, 주소마다 3번 돌림) | 막는다: pa11y 오류 1건 이상, Lighthouse 접근성 95·성능 90 미만, LCP 2.5초 초과, JS 전송량 50KB 초과. 권장사항·SEO는 `warn`(결과만). 결과는 실행 요약과 `quality-reports` 묶음에 남는다 |

- 접근성은 B-25, 성능은 B-26에서 `continue-on-error`를 빼고 Lighthouse 기준을 `error`로 바꿨다.
- 성능 예산(NFR-01·02): LCP 2.5초(Lighthouse 모바일 시뮬레이션), 글 상세 JS 50KB. JS는 빌드 단계 `check:budget`(압축 전, 필수 체크 안)과 Lighthouse `resource-summary:script:size`(전송량) 두 곳에서 본다.
- 이 작업은 아직 브랜치 보호의 **필수 체크가 아니다**. 실패하면 빨간 표시는 뜨지만 병합 버튼은 막지 않는다. 막으려면 주인이 Rulesets의 필수 체크에 `접근성·성능`을 추가한다(아래 3번).
- 검사 주소를 늘리려면 두 설정 파일의 `urls`/`url`에 추가한다.
- esbuild 설치 스크립트는 `package.json`의 `allowScripts`에서 허용했다(npm 11 경고 정리).

pa11y는 화면 아래에 고정된 첫 방문 안내 띠(`.first-band`)를 숨기고 검사한다. 띠가 본문을 덮으면 그 아래 글자의 배경색을 정할 수 없어 대비 오류로 잡히기 때문이다(글이 늘면 덮이는 위치가 바뀐다). 띠 자체는 `/about/`에서 숨기지 않고 검사한다.

## 로컬에서 돌리기
```sh
npm run validate
npm run build && npx astro preview --port 4321
npx pa11y-ci@5.0.0 --config .pa11yci.json   # 다른 터미널에서
npx @lhci/cli@0.16.1 autorun
```

## main 브랜치 보호 (사람이 설정)
GitHub 저장소 → Settings → Rules → Rulesets → New branch ruleset.
1. 이름: `main 보호`, Enforcement status: Active.
2. Target branches: Add target → Include default branch.
3. 켤 규칙
   - Restrict deletions, Block force pushes
   - Require a pull request before merging (승인 수는 혼자 쓰는 저장소라 0)
   - Require status checks to pass → Add checks에서 `코드 규칙·콘텐츠 스키마·빌드` 추가. "Require branches to be up to date before merging"도 켠다.
4. `접근성·성능`은 B-25·B-26 뒤 필수 체크에 넣을 수 있다(주인 판단). 넣으면 접근성·성능 기준 미달 PR이 병합되지 않는다.

명령으로 하려면(저장소 관리자 권한 필요):
```sh
gh api -X POST repos/hongsabe-oss/experiment-notes/rulesets --input - <<'JSON'
{
  "name": "main 보호",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    { "type": "pull_request", "parameters": {
        "required_approving_review_count": 0,
        "dismiss_stale_reviews_on_push": false,
        "require_code_owner_review": false,
        "require_last_push_approval": false,
        "required_review_thread_resolution": false } },
    { "type": "required_status_checks", "parameters": {
        "strict_required_status_checks_policy": true,
        "required_status_checks": [ { "context": "코드 규칙·콘텐츠 스키마·빌드" } ] } }
  ]
}
JSON
```
