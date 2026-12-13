import { ZodError } from "zod";
import { routes } from "../src/data/routes.ts";
import { agentId, day, keyPattern, makeEntry } from "./news-entry.mjs";
import { glossaryAgentId, makeGlossaryEntry } from "./glossary-entry.mjs";
import { openContentPullRequest, openNewsPullRequest } from "./news-github.mjs";

import { inboxCandidates } from "./inbox-entry.mjs";
import { canOpenInbox, Inbox, inboxReply } from "./inbox.mjs";

const endpoint = routes.ingest();
const inboxPath = routes.inbox();
const inboxApi = routes.inboxApi();
const encoder = new TextEncoder();
const minute = 60_000;
const maxBytes = 1024 * 1024;

const reply = (data, status = 200, headers = {}) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });

async function readBody(request) {
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.length;
  }
  return body;
}

async function verified(secret, timestamp, signature, body) {
  const prefix = encoder.encode(`${timestamp}.`);
  const bytes = new Uint8Array(prefix.length + body.length);
  bytes.set(prefix);
  bytes.set(body, prefix.length);
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const digest = Uint8Array.from(signature.match(/../g), hex =>
    Number.parseInt(hex, 16)
  );
  return crypto.subtle.verify("HMAC", key, digest, bytes);
}

const queue = env => env.NEWS_QUEUE.get(env.NEWS_QUEUE.idFromName(agentId));

async function adminInbox(request, env, url) {
  if (!(await canOpenInbox(request, env))) {
    return inboxReply({ error: "작성자 이메일로 로그인해 주세요." }, 403);
  }
  if (url.pathname !== inboxApi) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return inboxReply({ error: "지원하지 않는 요청입니다." }, 405);
    }
    const response = await env.ASSETS.fetch(
      new Request(new URL(inboxPath, url), request)
    );
    const headers = new Headers(response.headers);
    headers.set("Cache-Control", "no-store");
    headers.set("X-Robots-Tag", "noindex");
    return new Response(response.body, { status: response.status, headers });
  }
  if (request.method === "GET") {
    return queue(env).fetch("https://queue/inbox" + url.search);
  }
  if (
    request.method !== "POST" ||
    request.headers.get("Origin") !== url.origin ||
    request.headers.get("Content-Type")?.split(";")[0] !== "application/json"
  ) {
    return inboxReply({ error: "허용하지 않는 등록 요청입니다." }, 403);
  }
  const body = await readBody(request);
  if (!body || body.length > 4096) {
    return inboxReply({ error: "등록 내용이 너무 깁니다." }, 413);
  }
  return queue(env).fetch("https://queue/inbox", { method: "POST", body });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    if (
      pathname === inboxApi ||
      pathname === inboxPath ||
      pathname.startsWith(inboxPath + "/")
    ) {
      return adminInbox(request, env, url);
    }
    const reviewMode = env.HERMES_INBOX_MODE === "review";
    const post = pathname === endpoint && request.method === "POST";
    const key = pathname.startsWith(`${endpoint}/`)
      ? pathname.slice(endpoint.length + 1)
      : "";
    const lookup = keyPattern.test(key) && request.method === "GET";
    if (!post && !lookup) return env.ASSETS.fetch(request);
    if (!env.INGEST_HMAC_SECRET || (!reviewMode && !env.INGEST_GITHUB_TOKEN)) {
      return reply({ error: "발행 설정을 사용할 수 없습니다." }, 503);
    }
    const agent = request.headers.get("X-Agent-Id");
    const glossaryPost = post && agent === glossaryAgentId;
    const timestamp = request.headers.get("X-Timestamp") ?? "";
    const signature = /^sha256=([0-9a-f]{64})$/.exec(
      request.headers.get("X-Signature") ?? ""
    );
    const now = Date.now();
    const unauthorized = () =>
      reply({ error: "서명 또는 요청 시각이 올바르지 않습니다." }, 401);
    if (
      (agent !== agentId && !glossaryPost) ||
      !/^\d{10}$/.test(timestamp) ||
      Math.abs(now - Number(timestamp) * 1000) > 300_000 ||
      !signature
    ) {
      return unauthorized();
    }
    if (post && Number(request.headers.get("Content-Length")) > maxBytes) {
      return reply({ error: "본문이 1MB를 넘었습니다." }, 413);
    }
    const body = post ? await readBody(request) : new Uint8Array();
    if (!body) return reply({ error: "본문이 1MB를 넘었습니다." }, 413);
    if (
      !(await verified(env.INGEST_HMAC_SECRET, timestamp, signature[1], body))
    )
      return unauthorized();
    if (post) {
      let entry;
      try {
        const input = JSON.parse(
          new TextDecoder("utf-8", { fatal: true }).decode(body)
        );
        entry = reviewMode
          ? await inboxCandidates(input, glossaryPost)
          : glossaryPost
            ? makeGlossaryEntry(input)
            : makeEntry(input);
      } catch (error) {
        if (error instanceof ZodError)
          return reply(
            {
              error: "입력 형식을 확인해 주세요.",
              errors: error.issues.map(issue => ({
                field: issue.path.join("."),
                message: issue.message,
              })),
            },
            400
          );
        if (error instanceof RangeError) {
          return reply({ error: error.message, errors: [] }, 400);
        }
        if (error instanceof SyntaxError || error instanceof TypeError) {
          return reply(
            { error: "본문은 UTF-8 JSON이어야 합니다.", errors: [] },
            400
          );
        }
        throw error;
      }
      if (reviewMode)
        return queue(env).fetch("https://queue/inbox/submit", {
          method: "POST",
          body: JSON.stringify(entry),
        });
      if (glossaryPost) {
        try {
          const prUrl = await openContentPullRequest(
            env.INGEST_GITHUB_TOKEN,
            entry,
            {
              title: `Hermes 용어 제안 · ${entry.title}`,
              body: "출처와 풀이를 검토하고 항목의 상태를 approved로 바꾼 뒤 병합해 주세요.",
            }
          );
          return reply({ status: "queued", pr_url: prUrl }, 202);
        } catch {
          return reply({ error: "용어 제안 PR을 만들지 못했습니다." }, 503);
        }
      }
      return queue(env).fetch("https://queue/submit", {
        method: "POST",
        body: JSON.stringify(entry),
      });
    }
    const result = await queue(env).fetch(`https://queue/status?key=${key}`);
    if (!result.ok) return result;
    const queued = await result.json();
    if (queued.pr_url) {
      const asset = await env.ASSETS.fetch(
        new Request(queued.url, { method: "HEAD" })
      );
      if (asset.ok) return reply({ status: "published", url: queued.url });
    }
    return reply(queued);
  },
  async scheduled(_event, env) {
    if (
      env.HERMES_INBOX_MODE === "review" ||
      !env.INGEST_GITHUB_TOKEN ||
      !env.INGEST_HMAC_SECRET
    )
      return;
    const result = await queue(env).fetch("https://queue/publish", {
      method: "POST",
    });
    if (!result.ok)
      throw new Error(
        "Hermes 뉴스 PR을 만들지 못했습니다. 예약 작업에서 다시 시도합니다."
      );
  },
};

export class NewsQueue {
  #publishing = false;

  constructor(state, env) {
    this.storage = state.storage;
    this.sql = state.storage.sql;
    this.env = env;
    this.inbox = new Inbox(this.storage, env);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS news (
      key TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, url TEXT NOT NULL,
      saved INTEGER NOT NULL, due INTEGER NOT NULL, retry_at INTEGER NOT NULL DEFAULT 0,
      entry TEXT, pr TEXT
    )`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS sources (
      url TEXT PRIMARY KEY, news_url TEXT NOT NULL, saved INTEGER NOT NULL
    )`);
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS rate (minute INTEGER PRIMARY KEY, count INTEGER NOT NULL)"
    );
  }

  async fetch(request) {
    const url = new URL(request.url);
    const now = Date.now();
    if (url.pathname === "/inbox/submit") {
      return this.rateLimit(now) ?? this.inbox.accept(await request.json());
    }
    if (url.pathname === "/inbox" && request.method === "POST") {
      const input = await request.json().catch(() => null);
      if (!/^[a-f0-9]{64}$/.test(input?.id ?? ""))
        return inboxReply({ error: "등록할 항목을 확인해 주세요." }, 400);
      return this.inbox.approve(input.id, input.values);
    }
    if (url.pathname === "/inbox") {
      const id = url.searchParams.get("id");
      if (id !== null) return this.inbox.status(id);
      const before = Number(
        url.searchParams.get("before") ?? Number.MAX_SAFE_INTEGER
      );
      if (!Number.isSafeInteger(before) || before < 1)
        return inboxReply({ error: "목록 주소를 확인해 주세요." }, 400);
      return this.inbox.list(before);
    }
    if (url.pathname === "/publish") return this.publish(now);
    if (url.pathname === "/status") {
      const found = this.sql
        .exec(
          "SELECT * FROM news WHERE key = ? AND saved >= ?",
          url.searchParams.get("key"),
          now - 7 * day
        )
        .toArray()[0];
      if (!found) return reply({ error: "요청을 찾을 수 없습니다." }, 404);
      return reply({
        status: "queued",
        url: found.url,
        publish_after: new Date(found.due).toISOString(),
        ...(found.pr ? { pr_url: found.pr } : {}),
      });
    }
    const entry = await request.json();
    return this.storage.transactionSync(() => this.accept(entry, now));
  }

  rateLimit(now) {
    const bucket = Math.floor(now / minute);
    this.sql.exec("DELETE FROM rate WHERE minute < ?", bucket);
    const limit = this.sql
      .exec(
        `INSERT INTO rate VALUES (?, 1)
      ON CONFLICT(minute) DO UPDATE SET count = count + 1 RETURNING count`,
        bucket
      )
      .one();
    if (limit.count > 10) {
      return reply({ error: "분당 수신 한도를 넘었습니다." }, 429, {
        "Retry-After": String(Math.ceil((minute - (now % minute)) / 1000)),
      });
    }
    return null;
  }

  accept(entry, now) {
    const receipt = row =>
      reply(
        {
          status: "queued",
          url: row.url,
          publish_after: new Date(row.due).toISOString(),
        },
        202
      );
    const limit = this.rateLimit(now);
    if (limit) return limit;
    const existing = this.sql
      .exec("SELECT * FROM news WHERE key = ?", entry.key)
      .toArray()[0];
    if (existing) return receipt(existing);
    if (entry.collected > now + 300_000 || entry.collected < now - 2 * day) {
      return reply(
        {
          error: "수집 시각을 확인해 주세요.",
          errors: [
            {
              field: "collected_at",
              message: "수집 시각은 최근 48시간 안이어야 합니다.",
            },
          ],
        },
        400
      );
    }
    const slot = this.sql
      .exec("SELECT url FROM news WHERE slug = ?", entry.slug)
      .toArray()[0];
    if (slot)
      return reply({ status: "duplicate", existing_url: slot.url }, 409);
    this.sql.exec("DELETE FROM sources WHERE saved < ?", now - 30 * day);
    for (const url of entry.urls) {
      const source = this.sql
        .exec("SELECT news_url FROM sources WHERE url = ?", url)
        .toArray()[0];
      if (source)
        return reply(
          { status: "duplicate", existing_url: source.news_url },
          409
        );
    }
    this.sql.exec(
      "DELETE FROM news WHERE saved < ? AND pr IS NOT NULL",
      now - 30 * day
    );
    this.sql.exec(
      "INSERT INTO news (key, slug, url, saved, due, entry) VALUES (?, ?, ?, ?, ?, ?)",
      entry.key,
      entry.slug,
      entry.url,
      now,
      entry.due,
      JSON.stringify(entry)
    );
    for (const url of entry.urls) {
      this.sql.exec(
        "INSERT INTO sources VALUES (?, ?, ?)",
        url,
        entry.url,
        now
      );
    }
    return receipt(entry);
  }

  async publish(now) {
    if (this.#publishing) return new Response(null, { status: 204 });
    const row = this.sql
      .exec(
        `SELECT key, entry FROM news
      WHERE entry IS NOT NULL AND due <= ? AND retry_at <= ? ORDER BY due LIMIT 1`,
        now,
        now
      )
      .toArray()[0];
    if (!row) return new Response(null, { status: 204 });
    this.#publishing = true;
    try {
      const pr = await openNewsPullRequest(
        this.env.INGEST_GITHUB_TOKEN,
        JSON.parse(row.entry)
      );
      this.sql.exec(
        "UPDATE news SET pr = ?, entry = NULL WHERE key = ?",
        pr,
        row.key
      );
      return new Response(null, { status: 204 });
    } catch (error) {
      this.sql.exec(
        "UPDATE news SET retry_at = ? WHERE key = ?",
        now + 15 * minute,
        row.key
      );
      return reply(
        { error: error instanceof Error ? error.message : "GitHub 요청 실패" },
        503
      );
    } finally {
      this.#publishing = false;
    }
  }
}
