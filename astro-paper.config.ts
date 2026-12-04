import { defineAstroPaperConfig } from "./src/types/config";

// 사이트 이름·주소·언어·시간대는 이 파일 한 곳에서만 고친다.
// (astro.config.ts의 site·i18n도 이 값을 읽는다.)
// 아래 제목·주소·작성자는 임시값이다. 이름과 도메인이 정해지면 여기만 바꾼다.
export default defineAstroPaperConfig({
  site: {
    url: "https://example.dev/",
    title: "실험노트",
    description: "실험과 배움을 기록하는 개인 지식 공유 사이트",
    author: "작성자",
    ogImage: "default-og.jpg",
    lang: "ko",
    timezone: "Asia/Seoul",
    dir: "ltr",
  },
  posts: {
    perPage: 4,
    perIndex: 4,
  },
  features: {
    lightAndDarkMode: true,
    dynamicOgImage: true,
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