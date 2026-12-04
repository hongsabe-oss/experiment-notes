import { defineAstroPaperConfig } from "./src/types/config";

import { SITE } from "./site.config";

// 사이트 이름·도메인·작성자·언어·시간대는 site.config.ts 한 곳에서만 고친다.
// 이 파일은 그 값을 AstroPaper 설정 모양으로 옮길 뿐이다.
// (astro.config.ts의 site·i18n도 이 파일을 거쳐 같은 값을 읽는다.)
export default defineAstroPaperConfig({
  site: {
    url: `https://${SITE.domain}/`,
    title: SITE.name,
    description: SITE.description,
    author: SITE.author,
    ogImage: "default-og.jpg",
    lang: SITE.defaultLang,
    timezone: SITE.timezone,
    dir: "ltr",
  },
  posts: {
    perPage: SITE.pageSize,
    perIndex: 4,
  },
  features: {
    lightAndDarkMode: true,
    // 동적 OG 이미지 글꼴에 한글이 없어 제목이 네모로 깨진다. 글꼴을 정하는 B-05에서 다시 켠다.
    dynamicOgImage: false,
    showArchives: true,
    showBackButton: true,
    // 저장소 주소가 정해지면 다시 켠다.
    editPost: { enabled: false },
    search: "pagefind",
    toc: true,
  },
  // 연락처가 정해지면 채운다.
  socials: [],
  shareLinks: [
    { name: "whatsapp", url: "https://wa.me/?text=" },
    { name: "facebook", url: "https://www.facebook.com/sharer.php?u=" },
    { name: "x",        url: "https://x.com/intent/post?url=" },
    { name: "telegram", url: "https://t.me/share/url?url=" },
    { name: "pinterest", url: "https://pinterest.com/pin/create/button/?url=" },
    { name: "mail",     url: "mailto:?subject=See%20this%20post&body=" },
  ],
});