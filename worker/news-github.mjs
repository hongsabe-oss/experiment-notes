const repo = "hongsabe-oss/experiment-notes";
const owner = repo.split("/")[0];

export async function requestGitHub(
  token,
  path,
  method = "GET",
  body,
  allowMissing = false
) {
  const response = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    method,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "4wave-ingest",
    },
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (allowMissing && response.status === 404) return null;
  if (!response.ok)
    throw new Error(`GitHub 게시 요청 실패 (${response.status})`);
  return response.json();
}

export async function openContentPullRequest(token, entry, pullRequest) {
  const github = (path, ...args) => requestGitHub(token, path, ...args);
  const branch = `content/${entry.slug}`;
  const pulls = await github(
    `/pulls?state=all&base=main&head=${encodeURIComponent(`${owner}:${branch}`)}`
  );
  if (pulls.length > 0) return pulls[0].html_url;
  const ref = await github(`/git/ref/heads/${branch}`, "GET", undefined, true);
  if (!ref) {
    const main = await github("/git/ref/heads/main");
    await github("/git/refs", "POST", {
      ref: `refs/heads/${branch}`,
      sha: main.object.sha,
    });
  }
  const path = `/contents/${entry.path}`;
  const file = await github(
    `${path}?ref=${encodeURIComponent(branch)}`,
    "GET",
    undefined,
    true
  );
  if (!file) {
    const bytes = new TextEncoder().encode(entry.markdown);
    const content = btoa(
      Array.from(bytes, byte => String.fromCharCode(byte)).join("")
    );
    await github(path, "PUT", {
      message: `docs: ${entry.title.replace(/\s+/g, " ")}`,
      content,
      branch,
    });
  }
  const pr = await github("/pulls", "POST", {
    ...pullRequest,
    head: branch,
    base: "main",
  });
  return pr.html_url;
}

export function openNewsPullRequest(token, entry) {
  return openContentPullRequest(token, entry, {
    title: `Hermes 뉴스 · ${entry.slug}`,
    body: "Hermes가 수집한 뉴스 요약 한 건입니다. 출처는 글에 들어 있습니다.",
  });
}
