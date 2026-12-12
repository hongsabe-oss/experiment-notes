import { createHmac, createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";

const [endpoint, argument] = process.argv.slice(2);
const newsAgent = "hermes-news";
const secret = process.env.INGEST_HMAC_SECRET;
const keyPattern = /^[a-zA-Z0-9_-]{16,100}$/;

async function main() {
  if (!endpoint || !argument || !secret) {
    throw new Error(
      "사용법: node send-hermes-news.mjs <HTTPS 수신 주소> <JSON 파일 또는 --status=접수키>"
    );
  }
  const url = new URL(endpoint);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "수신 주소는 쿼리와 인증 정보가 없는 HTTPS 주소여야 합니다."
    );
  }
  const statusKey = argument.startsWith("--status=") ? argument.slice(9) : null;
  let agent = newsAgent;
  let body = "";
  if (statusKey !== null) {
    if (!keyPattern.test(statusKey))
      throw new Error("접수키 형식을 확인해 주세요.");
    url.pathname += `/${statusKey}`;
  } else {
    const data = JSON.parse(await readFile(argument, "utf8"));
    if (data.kind === "glossary") {
      agent = "hermes-glossary";
      body = JSON.stringify(data);
    } else {
      body = makeNewsBody(data);
    }
  }

  return send(url, statusKey, agent, body);
}

function makeNewsBody(data) {
  if (
    typeof data.collected_at !== "string" ||
    !/(?:Z|[+-]\d{2}:\d{2})$/.test(data.collected_at) ||
    !Number.isFinite(Date.parse(data.collected_at))
  ) {
    throw new Error("collected_at에 수집 완료 시각과 시간대를 넣어 주세요.");
  }
  const date = new Date(data.collected_at);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map(({ type, value }) => [type, value])
  );
  const run = `${parts.year}-${parts.month}-${parts.day}-${Number(parts.hour) < 12 ? "am" : "pm"}`;
  const key = createHash("sha256").update(`${newsAgent}/${run}`).digest("hex");
  console.log(`접수키: ${key}`);
  return JSON.stringify({
    ...data,
    agent_id: newsAgent,
    kind: "digest",
    lang: "ko",
    run_id: run,
    idempotency_key: key,
  });
}

async function send(url, statusKey, agent, body) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = createHmac("sha256", secret)
      .update(`${timestamp}.`)
      .update(body)
      .digest("hex");
    let response;
    try {
      response = await fetch(url, {
        method: statusKey === null ? "POST" : "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(15_000),
        headers: {
          "Content-Type": "application/json",
          "X-Agent-Id": agent,
          "X-Timestamp": timestamp,
          "X-Signature": `sha256=${signature}`,
        },
        body: statusKey === null ? body : undefined,
      });
    } catch (error) {
      if (attempt === 2) throw error;
      await setTimeout(2000 * (attempt + 1));
      continue;
    }
    if ((response.status === 429 || response.status >= 500) && attempt < 2) {
      const retryAfter = Number(response.headers.get("Retry-After"));
      await response.body?.cancel();
      await setTimeout(
        retryAfter > 0 ? Math.min(retryAfter, 60) * 1000 : 2000 * (attempt + 1)
      );
      continue;
    }
    console.log(`HTTP ${response.status} ${await response.text()}`);
    return response.ok ? 0 : 1;
  }
  return 1;
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "전송에 실패했습니다."
  );
  process.exitCode = 1;
}
