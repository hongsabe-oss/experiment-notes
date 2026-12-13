import { createRemoteJWKSet, jwtVerify } from "jose";
import { ZodError } from "zod";
import { SITE } from "../site.config.ts";
import { approvedEntry } from "./inbox-entry.mjs";
import { openContentPullRequest, requestGitHub } from "./news-github.mjs";

const siteOrigin = "https://" + SITE.domain;
let keys;

export const inboxReply = (value, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });

export async function canOpenInbox(request, env) {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  const issuer = env.INBOX_ACCESS_TEAM;
  if (
    new URL(request.url).origin !== siteOrigin ||
    !token ||
    !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer ?? "") ||
    !env.INBOX_ACCESS_AUD ||
    !env.INBOX_OWNER_EMAIL
  )
    return false;

  try {
    if (keys?.issuer !== issuer) {
      keys = {
        issuer,
        resolver: createRemoteJWKSet(new URL("/cdn-cgi/access/certs", issuer)),
      };
    }
    const { payload } = await jwtVerify(token, keys.resolver, {
      issuer,
      audience: env.INBOX_ACCESS_AUD,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "email"],
    });
    return (
      typeof payload.email === "string" &&
      payload.email.toLowerCase() === env.INBOX_OWNER_EMAIL.trim().toLowerCase()
    );
  } catch {
    return false;
  }
}

export class Inbox {
  #pending = new Set();

  constructor(storage, env) {
    this.storage = storage;
    this.sql = storage.sql;
    this.env = env;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS inbox (
      id TEXT PRIMARY KEY, received INTEGER NOT NULL, candidate TEXT NOT NULL,
      approved TEXT, pr TEXT
    )`);
  }

  accept(candidates) {
    const now = Date.now();
    this.storage.transactionSync(() => {
      for (const candidate of candidates) {
        this.sql.exec(
          "INSERT OR IGNORE INTO inbox (id, received, candidate) VALUES (?, ?, ?)",
          candidate.id,
          now,
          JSON.stringify(candidate)
        );
      }
    });
    return inboxReply(
      { status: "received", ids: candidates.map(candidate => candidate.id) },
      202
    );
  }

  item(id) {
    return this.sql.exec("SELECT * FROM inbox WHERE id = ?", id).toArray()[0];
  }

  list(before) {
    const entries = this.sql
      .exec(
        "SELECT rowid, * FROM inbox WHERE rowid < ? ORDER BY rowid DESC LIMIT 41",
        before
      )
      .toArray();
    const items = entries.slice(0, 40).map(row => ({
      ...JSON.parse(row.candidate),
      received: row.received,
      status: row.pr ? "submitted" : row.approved ? "retry" : "pending",
    }));
    const next = entries.length > 40 ? entries[39].rowid : null;
    return inboxReply({ items, next });
  }

  async approve(id, values) {
    const row = this.item(id);
    if (!row) return inboxReply({ error: "수집 항목을 찾지 못했습니다." }, 404);
    if (row.pr) return this.status(id);
    if (this.#pending.has(id)) {
      return inboxReply(
        { error: "이미 등록 중입니다. 잠시 후 상태를 확인해 주세요." },
        409
      );
    }
    const token = this.env.INGEST_GITHUB_TOKEN;
    if (!token)
      return inboxReply({ error: "발행 설정을 사용할 수 없습니다." }, 503);

    let approvalSaved = Boolean(row.approved);
    this.#pending.add(id);
    try {
      const entry = row.approved
        ? JSON.parse(row.approved)
        : await approvedEntry(JSON.parse(row.candidate), values, Date.now());
      if (!row.approved) {
        const existing = await requestGitHub(
          token,
          "/contents/" + entry.path + "?ref=main",
          "GET",
          undefined,
          true
        );
        if (existing)
          return inboxReply(
            { error: "같은 항목이 이미 공개 저장소에 있습니다." },
            409
          );
        this.sql.exec(
          "UPDATE inbox SET approved = ? WHERE id = ?",
          JSON.stringify(entry),
          id
        );
        approvalSaved = true;
      }
      const pr = await openContentPullRequest(token, entry, {
        title: "수집함 등록 · " + entry.title,
        body: "작성자가 4wave 수집함에서 등록한 항목입니다.",
      });
      this.sql.exec("UPDATE inbox SET pr = ? WHERE id = ?", pr, id);
      return inboxReply({ status: "submitted", pr }, 202);
    } catch (error) {
      if (error instanceof ZodError || error instanceof RangeError) {
        return inboxReply(
          { error: "제목, 요약 또는 풀이, 출처와 필수 항목을 확인해 주세요." },
          400
        );
      }
      console.error("수집함 발행 PR 요청 실패", id, error);
      return inboxReply(
        {
          error: "발행 요청에 실패했습니다. 잠시 후 다시 시도해 주세요.",
          ...(approvalSaved && { status: "retry" }),
        },
        503
      );
    } finally {
      this.#pending.delete(id);
    }
  }

  async status(id) {
    const row = this.item(id);
    if (!row) return inboxReply({ error: "수집 항목을 찾지 못했습니다." }, 404);
    if (!row.pr)
      return inboxReply({ status: row.approved ? "retry" : "pending" });
    const pr = row.pr;
    try {
      const number = new URL(pr).pathname.split("/").at(-1);
      if (!/^\d+$/.test(number)) throw new Error("잘못된 PR 번호");
      const pull = await requestGitHub(
        this.env.INGEST_GITHUB_TOKEN,
        "/pulls/" + number
      );
      const entry = JSON.parse(row.approved);
      if (pull.merged) {
        const href = new URL(entry.url, siteOrigin);
        const response = await this.env.ASSETS.fetch(
          new Request(href, {
            method: href.hash ? "GET" : "HEAD",
          })
        );
        if (
          response.ok &&
          (!href.hash ||
            (await response.text()).includes('id="' + href.hash.slice(1) + '"'))
        ) {
          return inboxReply({ status: "published", url: entry.url, pr });
        }
        return inboxReply({ status: "deploying", pr });
      }
      return inboxReply({
        status: pull.state === "closed" ? "closed" : "submitted",
        pr,
      });
    } catch (error) {
      console.error("수집함 발행 상태 확인 실패", id, error);
      return inboxReply(
        {
          error: "발행 상태를 확인하지 못했습니다. 잠시 후 다시 확인해 주세요.",
        },
        503
      );
    }
  }
}
