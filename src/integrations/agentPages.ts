/**
 * 사이트맵에서 뺄 에이전트 화면 주소(규칙 9, R1). 승격 전 글과 에이전트 요약 목록은 noindex라
 * 사이트맵에도 넣지 않는다. astro.config.ts 단계라 astro:content 대신 파일을 직접 읽는다.
 */
import { readFileSync, globSync } from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { routes } from "../data/routes";

export function readNoindexAgentPaths(root: string = process.cwd()) {
  const paths = new Set<string>([routes.type("agent")]);
  for (const file of globSync("src/content/agent/**/*.md", { cwd: root })) {
    const text = readFileSync(path.join(root, file), "utf8");
    const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    const data = fm ? parseYaml(fm[1]) : {};
    const promoted = data?.promoted === true && !!data?.authorComment;
    if (!promoted) {
      paths.add(routes.entry("agent", path.basename(file, ".md")));
    }
  }
  return paths;
}
