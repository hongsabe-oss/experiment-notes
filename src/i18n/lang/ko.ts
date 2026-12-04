import type { UIStrings } from "../types";

export default {
  nav: {
    home: "홈",
    posts: "글",
    tags: "태그",
    about: "소개",
    archives: "보관함",
    search: "검색",
  },
  post: {
    publishedAt: "게시일",
    updatedAt: "수정일",
    sharePostIntro: "이 글 공유하기:",
    sharePostOn: "{{platform}}에 이 글 공유하기",
    sharePostViaEmail: "이메일로 이 글 공유하기",
    tagLabel: "태그",
    backToTop: "맨 위로",
    tableOfContents: "목차",
    goBack: "뒤로 가기",
    editPage: "페이지 수정",
    previousPost: "이전 글",
    nextPost: "다음 글",
  },
  pagination: {
    prev: "이전",
    next: "다음",
    page: "페이지",
  },
  home: {
    socialLinks: "소셜 링크",
    featured: "추천 글",
    recentPosts: "최근 글",
    allPosts: "모든 글",
  },
  header: {
    mainMenu: "주 메뉴",
    search: "검색",
    readingSettings: "읽기 설정",
    readingDefault: "기본",
    readingSoon: "읽기 설정은 준비 중입니다",
    themeLight: "밝은 화면",
    themeDark: "어두운 화면",
  },
  footer: {
    copyright: "저작권",
    allRightsReserved: "글은 CC BY 4.0으로 공개합니다.",
    siteInfo: "사이트 정보",
    licenseLine: "글은 CC BY 4.0, 코드는 MIT로 공개합니다.",
    licenses: "라이선스",
    privacy: "개인정보 처리방침",
    rss: "RSS",
    llms: "AI용 안내(llms.txt)",
  },
  pages: {
    tagTitle: "태그",
    tagDesc: "이 태그가 붙은 모든 글",

    tagsTitle: "태그",
    tagsDesc: "글에 쓰인 모든 태그",

    postsTitle: "글",
    postsDesc: "지금까지 쓴 모든 글",

    archivesTitle: "보관함",
    archivesDesc: "날짜별로 정리한 모든 글",

    searchTitle: "검색",
    searchDesc: "글을 검색합니다 ...",
  },
  a11y: {
    skipToContent: "본문으로 건너뛰기",
    skipTableOfContents: "목차 건너뛰기",
    openMenu: "메뉴 열기",
    closeMenu: "메뉴 닫기",
    toggleTheme: "테마 전환",
    searchPlaceholder: "글 검색...",
    noResults: "검색 결과가 없습니다",
    goToPreviousPage: "이전 페이지로",
    goToNextPage: "다음 페이지로",
  },
  notFound: {
    title: "404 Not Found",
    message: "페이지를 찾을 수 없습니다",
    goHome: "홈으로 돌아가기",
  },
} satisfies UIStrings;
