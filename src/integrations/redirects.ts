/**
 * 빌드가 끝나면 dist/_redirects를 쓴다(B-08).
 * astro:content를 쓸 수 없는 단계라 원문 파일(<type>/<slug>/ko.md)의 frontmatter를 직접 읽는다.
 */
import type { AstroIntegration } from "astro";
import { readFileSync, writeFileSync, globSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { TYPES, type ContentType } from "../data/taxonomy";
import {
  categoryRedirects,
  legacyPostRedirects,
  toRedirectsFile,
} from "../data/redirects";

/** 옛 /posts/ 화면에 나오던 유형(에이전트 글은 처음부터 /scrap/agent/에만 있었다) */
const LISTED: ContentType[] = ["note", "lab", "scrap", "digest"];

export function readPublishedPosts(root: string = process.cwd()) {
  return LISTED.flatMap(type =>
    globSync(`src/content/${TYPES[type].path}/*/ko.md`, { cwd: root }).flatMap(
      file => {
        const text = readFileSync(path.join(root, file), "utf8");
        const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
        const data = fm ? parseYaml(fm[1]) : {};
        if (data?.draft === true) return [];
        return [{ type, slug: path.basename(path.dirname(file)) }];
      }
    )
  );
}

export default function redirectsFile(): AstroIntegration {
  let root = process.cwd();
  return {
    name: "silheom-redirects",
    hooks: {
      "astro:config:done": ({ config }) => {
        root = fileURLToPath(config.root);
      },
      "astro:build:done": ({ dir, logger }) => {
        const list = [
          ...legacyPostRedirects(readPublishedPosts(root)),
          ...categoryRedirects(),
        ];
        writeFileSync(
          path.join(fileURLToPath(dir), "_redirects"),
          toRedirectsFile(list)
        );
        logger.info(`_redirects ${list.length}건`);
      },
    },
  };
}
