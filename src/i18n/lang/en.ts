import type { UIStrings } from "../types";

export default {
  nav: {
    home: "Home",
    posts: "Posts",
    tags: "Tags",
    about: "About",
    archives: "Archives",
    search: "Search",
  },
  post: {
    publishedAt: "Published at",
    updatedAt: "Updated",
    sharePostIntro: "Share this post:",
    sharePostOn: "Share this post on {{platform}}",
    sharePostViaEmail: "Share this post via email",
    tagLabel: "Tags",
    backToTop: "Back to top",
    tableOfContents: "Table of contents",
    goBack: "Go back",
    editPage: "Edit page",
    previousPost: "Previous Post",
    nextPost: "Next Post",
  },
  entry: {
    breadcrumb: "Breadcrumb",
    published: "Published",
    updated: "Updated",
    minutes: "{{n}} min",
    stageLabel: "Growth stage",
    aiLabel: "AI note",
    aiAssisted:
      "Written by the author and polished with AI. Last review: author.",
    aiGenerated: "Drafted by AI and reviewed by the author.",
    aiDerived:
      "This version was made by AI from the original and checked by the author on {{date}}.",
    otherVersions: "Other versions",
    staleNotice:
      "The original is newer than this version. Check the default version for changes.",
    toc: "Contents",
    related: "Read next",
    tags: "Tags",
    license: "CC BY 4.0",
    revisionNote: "{{date}} edit: {{note}}",
  },
  pagination: {
    prev: "Prev",
    next: "Next",
    page: "Page",
  },
  home: {
    socialLinks: "Social Links",
    featured: "Featured",
    recentPosts: "Recent Posts",
    allPosts: "All Posts",
  },
  header: {
    mainMenu: "Main menu",
    search: "Search",
    readingSettings: "Reading settings",
    readingDefault: "Default",
    readingSoon: "Reading settings are coming soon",
    themeLight: "Light",
    themeDark: "Dark",
  },
  footer: {
    copyright: "Copyright",
    allRightsReserved: "All rights reserved.",
    siteInfo: "Site info",
    licenseLine: "Posts are CC BY 4.0, code is MIT.",
    licenses: "Licenses",
    privacy: "Privacy",
    rss: "RSS",
    llms: "For AI (llms.txt)",
  },
  pages: {
    tagTitle: "Tag",
    tagDesc: "All the articles with the tag",

    tagsTitle: "Tags",
    tagsDesc: "All the tags used in posts.",

    postsTitle: "Posts",
    postsDesc: "All the articles I've posted.",

    archivesTitle: "Archives",
    archivesDesc: "All the articles I've archived.",

    searchTitle: "Search",
    searchDesc: "Search any article ...",
  },
  a11y: {
    skipToContent: "Skip to content",
    skipTableOfContents: "Skip table of contents",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    toggleTheme: "Toggle theme",
    searchPlaceholder: "Search posts...",
    noResults: "No results found",
    goToPreviousPage: "Go to previous page",
    goToNextPage: "Go to next page",
  },
  notFound: {
    title: "404 Not Found",
    message: "Page Not Found",
    goHome: "Go back home",
  },
} satisfies UIStrings;
