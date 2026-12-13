import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { parse } from "yaml";
import { agentSchema } from "../src/content/schema.ts";
import worker, { NewsQueue } from "./ingest.mjs";

test("서명된 뉴스 접수부터 중복 확인, 예약 PR 생성·공개 상태까지", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const secret = "local-test-key";
  const prUrl = "https://github.com/example/site/pull/1";
  let live = false;
  const env = {
    INGEST_HMAC_SECRET: secret,
    INGEST_GITHUB_TOKEN: "test",
    ASSETS: { fetch: () => new Response(null, { status: live ? 200 : 404 }) },
    NEWS_QUEUE: {
      idFromName: name => name,
      get: () => ({
        fetch: (url, options) => queue.fetch(new Request(url, options)),
      }),
    },
  };
  const queue = new NewsQueue(
    {
      storage: {
        sql: {
          exec(query, ...params) {
            const rows = db.prepare(query).all(...params);
            return { toArray: () => rows, one: () => rows[0] };
          },
        },
        transactionSync(action) {
          db.exec("BEGIN");
          try {
            const result = action();
            db.exec("COMMIT");
            return result;
          } catch (error) {
            db.exec("ROLLBACK");
            throw error;
          }
        },
      },
    },
    env
  );
  const clock = t.mock.method(Date, "now", () =>
    Date.parse("2026-12-11T08:10:00+09:00")
  );
  const base = "https://4wave.dev/api/ingest";
  const key = "hermes-20261211-test";
  const data = {
    kind: "digest",
    lang: "ko",
    agent_id: "hermes-news",
    run_id: "2026-12-11-am",
    idempotency_key: key,
    collected_at: "2026-12-11T08:10:00+09:00",
    title: "오늘의 AI 뉴스",
    summary: "오늘 수집한 소식을 짧게 정리했습니다.",
    body_md: "첫 소식\n<script>본문에서 실행되면 안 되는 문자열</script>",
    category: "ai",
    sources: [
      {
        title: "기사 제목",
        publisher: "발행처",
        url: "https://example.com/news#section",
        published_at: "2026-12-10",
      },
    ],
  };
  const send = (url, value, signingKey = secret) => {
    const body = value === undefined ? undefined : JSON.stringify(value);
    const timestamp = String(Date.now() / 1000);
    const signature = createHmac("sha256", signingKey)
      .update(`${timestamp}.${body ?? ""}`)
      .digest("hex");
    return worker.fetch(
      new Request(url, {
        method: body === undefined ? "GET" : "POST",
        body,
        headers: {
          "X-Agent-Id": "hermes-news",
          "X-Timestamp": timestamp,
          "X-Signature": `sha256=${signature}`,
        },
      }),
      env
    );
  };

  assert.equal((await send(base, data, "잘못된 키")).status, 401);
  assert.equal(
    (
      await send(base, {
        ...data,
        sources: [{ ...data.sources[0], url: "javascript:alert(1)" }],
      })
    ).status,
    400
  );
  const accepted = await send(base, data);
  assert.equal(accepted.status, 202);
  const receipt = await accepted.json();
  assert.equal(receipt.publish_after, "2026-12-10T23:30:00.000Z");
  assert.deepEqual(await (await send(base, data)).json(), receipt);
  assert.equal(
    (await send(base, { ...data, idempotency_key: "different-receipt-key" }))
      .status,
    409
  );
  assert.equal((await send(`${base}/${key}`)).status, 200);

  const calls = [];
  t.mock.method(globalThis, "fetch", async (address, options) => {
    const path = new URL(address).pathname.split("/experiment-notes")[1];
    calls.push([options.method, path]);
    if (path === "/pulls" && options.method === "GET") return Response.json([]);
    if (path === "/git/ref/heads/main")
      return Response.json({ object: { sha: "main-sha" } });
    if (path === "/git/refs") return Response.json({}, { status: 201 });
    if (
      path.startsWith("/git/ref/") ||
      (path.startsWith("/contents/") && options.method === "GET")
    ) {
      return Response.json({}, { status: 404 });
    }
    if (path.startsWith("/contents/")) {
      const file = JSON.parse(options.body);
      const markdown = Buffer.from(file.content, "base64").toString("utf8");
      const [, frontmatter, body] = markdown.split(/^---\n/m);
      const article = agentSchema.parse(parse(frontmatter));
      assert.equal(article.sources[0].url, "https://example.com/news");
      assert.equal(article.promoted, false);
      assert.doesNotMatch(body, /<script>/);
      assert.match(path, /\/2026\/12\/hermes-news-2026-12-11-am\.md$/);
      return Response.json({}, { status: 201 });
    }
    assert.equal(path, "/pulls");
    return Response.json({ html_url: prUrl }, { status: 201 });
  });
  await worker.scheduled({}, env);
  assert.equal(calls.length, 0);
  clock.mock.mockImplementation(() => Date.parse("2026-12-11T18:30:00+09:00"));
  const repeatedArticle = await send(base, {
    ...data,
    collected_at: "2026-12-11T18:00:00+09:00",
    idempotency_key: "afternoon-receipt",
  });
  assert.equal(repeatedArticle.status, 409);
  await worker.scheduled({}, env);
  assert.equal(calls.length, 7);
  await worker.scheduled({}, env);
  assert.equal(calls.length, 7);
  assert.equal((await (await send(`${base}/${key}`)).json()).pr_url, prUrl);
  live = true;
  assert.deepEqual(await (await send(`${base}/${key}`)).json(), {
    status: "published",
    url: receipt.url,
  });
});

test("서명된 Hermes 용어 제안은 초안 PR을 만들고 재전송 시 기존 PR을 돌려준다", async t => {
  const secret = "local-glossary-key";
  const prUrl = "https://github.com/example/site/pull/2";
  const term = {
    kind: "glossary",
    slug: "http",
    title: "HTTP (Hypertext Transfer Protocol)",
    definition:
      "브라우저와 웹 서버가 데이터를 요청하고 응답할 때 쓰는 약속이에요.",
    source_url: "https://example.com/http?a=1&b=2",
  };
  const send = (data, key = secret) => {
    const body = JSON.stringify(data);
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = createHmac("sha256", key)
      .update(`${timestamp}.${body}`)
      .digest("hex");
    return worker.fetch(
      new Request("https://4wave.dev/api/ingest", {
        method: "POST",
        body,
        headers: {
          "X-Agent-Id": "hermes-glossary",
          "X-Timestamp": timestamp,
          "X-Signature": `sha256=${signature}`,
        },
      }),
      { INGEST_HMAC_SECRET: secret, INGEST_GITHUB_TOKEN: "test" }
    );
  };

  assert.equal((await send(term, "wrong-key")).status, 401);
  assert.equal((await send({ ...term, slug: "../about" })).status, 400);
  assert.equal(
    (await send({ ...term, source_url: "javascript:alert(1)" })).status,
    400
  );

  let created = false;
  let written = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.redirect, "manual");
    const { pathname } = new URL(url);
    const path = pathname.replace("/repos/hongsabe-oss/experiment-notes", "");
    if (path === "/pulls" && options.method === "GET")
      return Response.json(created ? [{ html_url: prUrl }] : []);
    if (path === "/git/ref/heads/main")
      return Response.json({ object: { sha: "main-sha" } });
    if (path === "/git/refs") return Response.json({}, { status: 201 });
    if (path === "/git/ref/heads/content/hermes-glossary-http")
      return Response.json({}, { status: 404 });
    if (path === "/contents/src/content/pages/glossary/http.md") {
      if (options.method === "GET") return Response.json({}, { status: 404 });
      const file = JSON.parse(options.body);
      const markdown = Buffer.from(file.content, "base64").toString("utf8");
      const [, frontmatter, body] = markdown.split(/^---\n/m);
      assert.deepEqual(parse(frontmatter), {
        title: term.title,
        description: term.definition,
        status: "draft",
      });
      assert.match(
        body,
        /\[출처\]\(<https:\/\/example\.com\/http\?a=1&amp;b=2>\)/
      );
      written++;
      return Response.json({}, { status: 201 });
    }
    assert.equal(path, "/pulls");
    assert.equal(JSON.parse(options.body).head, "content/hermes-glossary-http");
    created = true;
    return Response.json({ html_url: prUrl }, { status: 201 });
  });
  const accepted = await send(term);
  assert.equal(accepted.status, 202);
  const result = { status: "queued", pr_url: prUrl };
  assert.deepEqual(await accepted.json(), result);
  assert.deepEqual(await (await send(term)).json(), result);
  assert.equal(written, 1);
});

test("수집함은 서명된 제안만 담고 작성자의 승인본만 한 번 발행한다", async t => {
  const { SignJWT, exportJWK, generateKeyPair } = await import("jose");
  const keys = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(keys.publicKey)), kid: "access-test" };
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const secret = "review-test-key";
  const team = "https://review-test.cloudflareaccess.com";
  const audience = "inbox-test";
  const owner = "owner@example.com";
  const site = "https://4wave.dev";
  const api = site + "/api/admin/inbox";
  const pr = "https://github.com/hongsabe-oss/experiment-notes/pull/1";
  const env = {
    HERMES_INBOX_MODE: "review",
    INGEST_HMAC_SECRET: secret,
    INGEST_GITHUB_TOKEN: "test",
    INBOX_ACCESS_TEAM: team,
    INBOX_ACCESS_AUD: audience,
    INBOX_OWNER_EMAIL: owner,
    ASSETS: { fetch: request => new Response(new URL(request.url).pathname) },
    NEWS_QUEUE: {
      idFromName: name => name,
      get: () => ({
        fetch: (url, options) => queue.fetch(new Request(url, options)),
      }),
    },
  };
  const queue = new NewsQueue(
    {
      storage: {
        sql: {
          exec(query, ...params) {
            const rows = db.prepare(query).all(...params);
            return { toArray: () => rows, one: () => rows[0] };
          },
        },
        transactionSync: action => action(),
      },
    },
    env
  );
  let githubCalls = 0;
  const committed = [];
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = new URL(input);
    if (url.origin === team) return Response.json({ keys: [jwk] });
    assert.equal(url.origin, "https://api.github.com");
    githubCalls++;
    if (url.pathname.endsWith("/pulls") && init.method === "GET")
      return Response.json([]);
    if (url.pathname.includes("/git/ref/heads/content/"))
      return new Response(null, { status: 404 });
    if (url.pathname.endsWith("/git/ref/heads/main"))
      return Response.json({ object: { sha: "main-ref" } });
    if (url.pathname.endsWith("/git/refs"))
      return Response.json({}, { status: 201 });
    if (url.pathname.includes("/contents/")) {
      if (init.method === "GET") return new Response(null, { status: 404 });
      const value = JSON.parse(init.body);
      committed.push({
        path: url.pathname,
        markdown: Buffer.from(value.content, "base64").toString("utf8"),
        branch: value.branch,
      });
      return Response.json({}, { status: 201 });
    }
    if (url.pathname.endsWith("/pulls/1"))
      return Response.json({ state: "open", merged: false });
    return Response.json({ html_url: pr }, { status: 201 });
  });
  const login = email =>
    new SignJWT({ email })
      .setProtectedHeader({ alg: "RS256", kid: jwk.kid })
      .setIssuer(team)
      .setAudience(audience)
      .setExpirationTime("5m")
      .sign(keys.privateKey);

  const token = await login(owner);
  const request = (url, suppliedToken, value, origin = site) =>
    worker.fetch(
      new Request(url, {
        method: value === undefined ? "GET" : "POST",
        ...(value === undefined ? {} : { body: JSON.stringify(value) }),
        headers: {
          "Cf-Access-Jwt-Assertion": suppliedToken,
          "Content-Type": "application/json",
          Origin: origin,
        },
      }),
      env
    );
  const send = (agent, data) => {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const body = JSON.stringify(data);
    const signature = createHmac("sha256", secret)
      .update(timestamp + "." + body)
      .digest("hex");
    return worker.fetch(
      new Request(site + "/api/ingest", {
        method: "POST",
        body,
        headers: {
          "X-Agent-Id": agent,
          "X-Timestamp": timestamp,
          "X-Signature": "sha256=" + signature,
        },
      }),
      env
    );
  };

  assert.equal((await request(api, "")).status, 403);
  assert.equal(
    (await request(api, await login("other@example.com"))).status,
    403
  );
  assert.equal(
    (await request("https://preview.example.com/api/admin/inbox", token))
      .status,
    403
  );
  const screen = await request(site + "/admin/inbox", token);
  assert.equal(await screen.text(), "/admin/inbox");
  assert.equal(screen.headers.get("Cache-Control"), "no-store");

  const baseSource = {
    title: "새 글 제목",
    summary: "작성자가 확인할 첫 기사 요약입니다.",
    publisher: "발행처",
    published_at: "2026-12-10",
  };
  const batch = {
    kind: "digest",
    lang: "ko",
    agent_id: "hermes-news",
    run_id: "test-run",
    idempotency_key: "inbox-test-receipt",
    collected_at: new Date().toISOString(),
    title: "테스트 뉴스",
    summary: "오늘 수집한 뉴스 요약입니다.",
    body_md: "묶음 요약",
    category: "ai",
    sources: [
      { ...baseSource, url: "https://example.com/first" },
      { ...baseSource, url: "https://example.com/second", summary: undefined },
    ],
  };
  assert.equal((await send("hermes-news", batch)).status, 202);
  assert.equal((await send("hermes-news", batch)).status, 202);
  assert.equal(
    (
      await send("hermes-glossary", {
        kind: "glossary",
        slug: "tls",
        title: "TLS",
        definition: "통신 내용을 안전하게 보호하는 규칙이에요.",
        source_url: "https://example.com/tls",
      })
    ).status,
    202
  );
  await worker.scheduled(null, env);
  assert.equal(githubCalls, 0);

  const { items } = await (await request(api, token)).json();
  assert.equal(items.length, 3);
  const first = items.find(item => item.sourceUrl.endsWith("/first"));
  const second = items.find(item => item.sourceUrl.endsWith("/second"));
  const term = items.find(item => item.kind === "glossary");
  assert.equal(second.summary, "");
  const article = {
    id: first.id,
    values: {
      title: first.title,
      summary: first.summary,
      category: "ai",
      comment: "내가 고른 기사예요.",
    },
  };
  assert.equal(
    (await request(api, token, article, "https://other.example")).status,
    403
  );
  assert.equal(
    (await request(api, token, { id: first.id, values: {} })).status,
    400
  );
  assert.equal((await request(api, token, article)).status, 202);
  assert.equal((await request(api, token, article)).status, 200);
  assert.equal(
    (
      await request(api, token, {
        id: term.id,
        values: {
          title: term.title,
          summary: "서버와 사용자 사이의 통신을 보호해요.",
          sourceUrl: term.sourceUrl,
        },
      })
    ).status,
    202
  );
  assert.equal(committed.length, 2);
  assert.match(committed[0].path, /\/scrap\/hermes-.*\/ko\.md$/);
  assert.match(committed[0].markdown, /comment: 내가 고른 기사예요\./);
  assert.match(committed[1].path, /\/glossary\/tls\.md$/);
  assert.match(committed[1].markdown, /status: approved/);
  for (const entry of committed) {
    assert.ok(
      entry.branch.endsWith(
        createHash("sha256").update(entry.markdown).digest("hex")
      )
    );
  }
  assert.equal(
    (await (await request(api + "?id=" + second.id, token)).json()).status,
    "pending"
  );
});
