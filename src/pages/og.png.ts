import type { APIRoute } from "astro";
import { renderOgImage } from "@/utils/og/renderOgImage";
import config from "@/config";

export const GET: APIRoute = async () => {
  const png = await renderOgImage({
    title: config.site.title,
    subtitle: config.site.description,
    footerEnd: new URL(config.site.url).hostname,
  });

  return new Response(png, { headers: { "Content-Type": "image/png" } });
};
