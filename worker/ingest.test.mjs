import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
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
