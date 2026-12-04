# CI 검사 (B-04)

`.github/workflows/ci.yml`이 모든 PR과 main 푸시에서 돈다.

| 작업 | 하는 일 | 실패하면 |
|---|---|---|
| `코드 규칙·콘텐츠 스키마·빌드` (check) | lint · format:check · lint:api · `npm run validate`(TC-A 스키마 + 토큰 밖 색 값 검사 `lint:colors` + TC-B astro check·빌드 + RSS·사이트맵·llms.txt·.md 검사 `check:feeds`) | PR을 막는다 |
| `접근성·성능 (참고용, 막지 않음)` (quality) | pa11y-ci(TC-C, `.pa11yci.json`) · Lighthouse CI(TC-D, `lighthouserc.json`) | 막지 않는다. 결과는 실행 요약과 `quality-reports` 묶음에 남는다 |

- 접근성·성능을 실패로 막는 일은 B-25(접근성)·B-26(성능)에서 켠다. 그때 `continue-on-error`를 빼고 Lighthouse 기준을 `warn`에서 `error`로 바꾼다.
- 검사 주소를 늘리려면 두 설정 파일의 `urls`/`url`에 추가한다.
- esbuild 설치 스크립트는 `package.json`의 `allowScripts`에서 허용했다(npm 11 경고 정리).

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
4. `접근성·성능 (참고용, 막지 않음)`은 필수 체크에 넣지 않는다(B-25·B-26 전까지).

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
