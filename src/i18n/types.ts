export interface UIStrings {
  nav: {
    home: string;
    posts: string;
    tags: string;
    about: string;
    archives: string;
    search: string;
    /** 유형별 목록(B-16) */
    notes: string;
    lab: string;
    scrap: string;
    glossary: string;
    /** 카테고리 메뉴(B-16) */
    categories: string;
    all: string;
  };
  post: {
    publishedAt: string;
    updatedAt: string;
    sharePostIntro: string;
    sharePostOn: string;
    sharePostViaEmail: string;
    tagLabel: string;
    backToTop: string;
    /** Optional until v8, so older locale files still type-check. */
    tableOfContents?: string;
    goBack: string;
    editPage: string;
    previousPost: string;
    nextPost: string;
  };
  /** 글 상세(B-09) */
  entry: {
    breadcrumb: string;
    published: string;
    updated: string;
    minutes: string;
    stageLabel: string;
    aiLabel: string;
    aiAssisted: string;
    aiGenerated: string;
    aiDerived: string;
    otherVersions: string;
    staleNotice: string;
    toc: string;
    related: string;
    tags: string;
    license: string;
    revisionNote: string;
    history: string;
    /** 마크다운 원문 링크(B-19) */
    markdown: string;
  };
  pagination: {
    prev: string;
    next: string;
    page: string;
  };
  home: {
    socialLinks: string;
    featured: string;
    recentPosts: string;
    allPosts: string;
  };
  /** 공통 헤더(B-06) */
  header: {
    mainMenu: string;
    search: string;
    /** 읽기 설정 칩(B-12) */
    readingSettings: string;
    readingDefault: string;
    themeLight: string;
    themeDark: string;
  };
  /** 읽기 설정 칩·창(B-12) */
  reading: {
    reader: string;
    size: string;
    sizeSmall: string;
    sizeNormal: string;
    sizeLarge: string;
    saved: string;
    reset: string;
    close: string;
    easyNote: string;
    noVariant: string;
    sharedVariant: string;
    useMine: string;
    keepThis: string;
    /** 테마·언어 고르기(B-12 후속) */
    theme: string;
    themeSystem: string;
    language: string;
    noTranslation: string;
  };
  /** 첫 방문 하단 띠(B-13) */
  band: {
    title: string;
    desc: string;
    /** 처음 오셨나요 페이지(B-15)로 가는 링크 */
    startLink: string;
  };
  footer: {
    copyright: string;
    allRightsReserved: string;
    /** 공통 푸터(B-06) */
    siteInfo: string;
    licenseLine: string;
    licenses: string;
    privacy: string;
    community: string;
    policies: string;
    draft: string;
    rss: string;
    llms: string;
  };
  pages: {
    tagTitle: string;
    tagDesc: string;

    tagsTitle: string;
    tagsDesc: string;

    postsTitle: string;
    postsDesc: string;

    archivesTitle: string;
    archivesDesc: string;

    searchTitle: string;
    searchDesc: string;
  };
  a11y: {
    skipToContent: string;
    /** Optional until v8, so older locale files still type-check. */
    skipTableOfContents?: string;
    openMenu: string;
    closeMenu: string;
    toggleTheme: string;
    searchPlaceholder: string;
    noResults: string;
    goToPreviousPage: string;
    goToNextPage: string;
  };
  notFound: {
    title: string;
    message: string;
    goHome: string;
  };
}
