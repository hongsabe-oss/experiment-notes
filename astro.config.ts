import {
  defineConfig,
  envField,
  fontProviders,
  svgoOptimizer,
} from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import react from "@astrojs/react";
import keystatic from "@keystatic/astro";
import { rehypeHeadingIds, unified } from "@astrojs/markdown-remark";
import rehypeCallouts from "rehype-callouts";
import {
  transformerNotationDiff,
  transformerNotationHighlight,
  transformerNotationWordHighlight,
} from "@shikijs/transformers";
import { transformerFileName } from "./src/utils/transformers/fileName";
import { rehypeTableWrapper } from "./src/utils/rehypeTableWrapper";
import {
  inlineTocDeprecation,
  rehypeInlineToc,
} from "./src/utils/rehypeInlineToc";
import config from "./astro-paper.config";
import redirectsFile, {
  readPublishedPosts,
} from "./src/integrations/redirects";
import { legacyPostRedirects } from "./src/data/redirects";

// 옛 /posts/<slug> 리다이렉트 페이지는 사이트맵에서 뺀다(B-08)
const legacyPaths = new Set(
  legacyPostRedirects(readPublishedPosts()).map(r => r.from)
);

/**
 * 관리 화면(/keystatic, B-20)은 서버 코드가 필요하다. 어댑터(B-03) 전에는 개발 서버에서만 켠다.
 * 배포에 넣을 때는 KEYSTATIC_ADMIN=true (docs/keystatic.md, ADR-012).
 */
const adminEnabled =
  process.argv.includes("dev") || process.env.KEYSTATIC_ADMIN === "true";

export default defineConfig({
  site: config.site.url,
  integrations: [
    mdx(),
    sitemap({
      filter: page =>
        (config.features?.showArchives !== false ||
          !/\/archives\/?$/.test(page)) &&
        !legacyPaths.has(new URL(page).pathname.replace(/\/+$/, "")) &&
        // 수정 이력 화면은 noindex라 사이트맵에 넣지 않는다(B-14)
        !/\/history\/?$/.test(new URL(page).pathname),
      // 주소 끝에 슬래시를 붙이지 않는다(routes.ts·canonical과 같게, ADR-016)
      serialize: item => {
        const url = new URL(item.url);
        if (url.pathname.length > 1) {
          url.pathname = url.pathname.replace(/\/+$/, "");
        }
        return { ...item, url: url.href };
      },
    }),
    // 옛 /posts/<slug> → 새 주소 301 표(dist/_redirects), B-08
    redirectsFile(),
    inlineTocDeprecation(),
    ...(adminEnabled ? [react(), keystatic()] : []),
  ],
  i18n: {
    locales: [config.site.lang ?? "en"],
    defaultLocale: config.site.lang ?? "en",
    routing: {
      prefixDefaultLocale: false,
    },
  },
  markdown: {
    // Deprecated: the theme no longer uses remark-toc or remark-collapse. They
    // stay in package.json so a customised config importing them still builds,
    // and are removed in v8.
    processor: unified({
      rehypePlugins: [
        rehypeHeadingIds,
        rehypeInlineToc,
        rehypeCallouts,
        rehypeTableWrapper,
      ],
    }),
    shikiConfig: {
      themes: { light: "min-light", dark: "night-owl" },
      defaultColor: false,
      wrap: false,
      transformers: [
        transformerFileName({ style: "v2", hideDot: false }),
        transformerNotationHighlight(),
        transformerNotationWordHighlight(),
        transformerNotationDiff({ matchAlgorithm: "v3" }),
      ],
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
  fonts: [
    // 본문 글꼴(C5 sans). 한글 KS X 1001 서브셋 woff2(굵기 4개). 라이선스: src/assets/fonts/pretendard/LICENSE.txt
    {
      name: "Pretendard",
      cssVariable: "--font-pretendard",
      provider: fontProviders.local(),
      fallbacks: ["sans-serif"],
      options: {
        variants: [
          {
            weight: 400,
            style: "normal",
            src: [
              "./src/assets/fonts/pretendard/Pretendard-Regular.subset.woff2",
            ],
          },
          {
            weight: 500,
            style: "normal",
            src: [
              "./src/assets/fonts/pretendard/Pretendard-Medium.subset.woff2",
            ],
          },
          {
            weight: 700,
            style: "normal",
            src: ["./src/assets/fonts/pretendard/Pretendard-Bold.subset.woff2"],
          },
          {
            weight: 800,
            style: "normal",
            src: [
              "./src/assets/fonts/pretendard/Pretendard-ExtraBold.subset.woff2",
            ],
          },
        ],
      },
    },
    // 손글씨 메모 글꼴(C5 pen). 쓰는 글자가 있을 때만 내려받는다.
    {
      name: "Nanum Pen Script",
      cssVariable: "--font-nanum-pen",
      provider: fontProviders.google(),
      fallbacks: ["cursive"],
      weights: [400],
      styles: ["normal"],
      formats: ["woff2"],
    },
    // 코드 글꼴. 모든 페이지 머리에 @font-face가 들어가므로 쓰는 굵기·형식만 둔다(B-26).
    // 기울임은 브라우저가 흉내 낸다.
    {
      name: "Google Sans Code",
      cssVariable: "--font-google-sans-code",
      provider: fontProviders.google(),
      fallbacks: ["monospace"],
      weights: [400, 700],
      styles: ["normal"],
      formats: ["woff2"],
    },
  ],
  env: {
    schema: {
      // 댓글(Giscus). 네 값이 모두 있을 때만 글 상세에 댓글 칸이 생긴다(docs/giscus.md)
      PUBLIC_GISCUS_REPO: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      PUBLIC_GISCUS_REPO_ID: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      PUBLIC_GISCUS_CATEGORY: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      PUBLIC_GISCUS_CATEGORY_ID: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      PUBLIC_GOOGLE_SITE_VERIFICATION: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
    },
  },
  experimental: {
    svgOptimizer: svgoOptimizer(),
  },
});
