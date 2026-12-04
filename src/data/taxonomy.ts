/**
 * 분류 사전 — FR-CAT-01, FR-CAT-05.
 * 카테고리는 고정 목록. 슬러그는 URL에 쓰이므로 바꾸면 redirects에 옛 슬러그를 남긴다.
 * tile은 디자인 시스템 C5의 타일 토큰 이름(src/styles/tokens.css의 --tile-*).
 * 색 값을 직접 쓰지 않는다. 짝은 디자인 시스템 README의 '카테고리 타일'을 따른다.
 * 타일 색만으로 구분하지 않고 늘 카테고리 이름 글자와 함께 쓴다.
 * desc는 한 줄 설명(메뉴·메타 태그), intro는 카테고리 페이지(/c/<slug>) 머리의 설명 문단.
 */
export type TileToken =
  | "tile-lavender"
  | "tile-peach"
  | "tile-mint"
  | "tile-butter"
  | "tile-sky"
  | "tile-rose";

export const CATEGORIES = {
  ai: {
    ko: "AI",
    en: "AI",
    desc: "모델, 에이전트, AI 서비스와 정책",
    intro:
      "LLM, 에이전트, RAG, 프롬프트처럼 AI를 직접 써 보고 정리한 글이에요. 새 모델과 서비스 소식, AI를 둘러싼 정책도 여기에 모아요. 처음이라면 '처음 오셨나요'부터 읽어 보세요.",
    tile: "tile-lavender",
  },
  dev: {
    ko: "개발",
    en: "Dev",
    desc: "언어·프레임워크, 개발 도구, 오픈소스",
    intro:
      "프로그래밍 언어와 프레임워크, 개발 도구, 오픈소스를 다뤄요. 직접 만들어 보면서 막혔던 곳과 푼 방법을 적어요.",
    tile: "tile-mint",
  },
  security: {
    ko: "보안",
    en: "Security",
    desc: "취약점, 침해 사고, 보안 패치·정책",
    intro:
      "취약점과 침해 사고, 보안 패치와 정책을 정리해요. 무엇이 문제였고, 내 환경에서는 무엇을 확인하면 되는지에 집중해요.",
    tile: "tile-peach",
  },
  infra: {
    ko: "인프라·클라우드",
    en: "Infra",
    desc: "클라우드, 서버, 네트워크, 장애",
    intro:
      "클라우드, 서버, 네트워크, 배포를 다뤄요. 장애가 났을 때 무슨 일이 있었고 어떻게 막을 수 있는지도 기록해요.",
    tile: "tile-sky",
  },
  data: {
    ko: "데이터",
    en: "Data",
    desc: "데이터베이스, 분석, 데이터 엔지니어링",
    intro:
      "데이터베이스, 분석, 데이터 엔지니어링 글이에요. 데이터를 모으고, 저장하고, 읽어 내는 방법을 예시와 함께 적어요.",
    tile: "tile-sky",
  },
  tools: {
    ko: "도구·생산성",
    en: "Tools",
    desc: "앱·서비스, 업무 자동화",
    intro:
      "일을 덜어 주는 앱과 서비스, 업무 자동화를 소개해요. 직접 써 보고 좋았던 점과 아쉬운 점을 솔직하게 적어요.",
    tile: "tile-butter",
  },
  it: {
    ko: "IT 일반",
    en: "IT",
    desc: "업계 동향과 그 밖의 IT 소식",
    intro:
      "업계 동향과 다른 카테고리에 딱 맞지 않는 IT 소식을 모아요. 어디에 둘지 애매한 글도 여기로 와요.",
    tile: "tile-rose",
  },
} as const satisfies Record<
  string,
  { ko: string; en: string; desc: string; intro: string; tile: TileToken }
>;

export type Category = keyof typeof CATEGORIES;
export const CATEGORY_SLUGS = Object.keys(CATEGORIES) as [
  Category,
  ...Category[],
];

/** 슬러그를 바꾼 이력. 빌드가 301 리다이렉트로 만든다. */
export const CATEGORY_REDIRECTS: Record<string, Category> = {};

/**
 * 태그 동의어. 왼쪽 값은 저장 전에 오른쪽 정규형으로 바뀐다.
 * 태그 규칙: 소문자 영문(하이픈) 또는 한글 명사, 2~24자.
 */
export const TAG_SYNONYMS: Record<string, string> = {
  LLM: "llm",
  대형언어모델: "llm",
  "large-language-model": "llm",
  RAG: "rag",
  MCP: "mcp",
  에이전트: "agent",
  "ai-agent": "agent",
};

/**
 * 글 유형. path는 주소 첫 칸(routes.type·routes.entry), list는 유형별 목록(/notes 등) 제목,
 * desc는 그 목록 머리의 설명(B-16).
 */
export const TYPES = {
  note: {
    ko: "노트",
    path: "notes",
    list: "노트",
    desc: "개념과 방법을 정리한 글이에요. 한 번 쓰고 끝내지 않고 계속 고쳐 써요.",
  },
  lab: {
    ko: "실험",
    path: "lab",
    list: "실험실",
    desc: "직접 돌려 본 실험 기록이에요. 가설과 환경을 적고, 실패한 실험도 그대로 남겨요.",
  },
  scrap: {
    ko: "스크랩",
    path: "scrap",
    list: "스크랩",
    desc: "다른 사람의 좋은 글이나 소식을 하나씩 골라 내 한마디와 함께 소개해요.",
  },
  digest: {
    ko: "다이제스트",
    path: "digest",
    list: "다이제스트",
    desc: "한 주 동안 고른 스크랩을 한 번에 묶은 글이에요.",
  },
  agent: {
    ko: "에이전트 요약",
    path: "scrap/agent",
    list: "에이전트 요약",
    desc: "AI 에이전트가 모은 소식이에요. 작성자 한마디가 달리기 전에는 검색에 나오지 않아요.",
  },
} as const;
export type ContentType = keyof typeof TYPES;

/** 성장 단계. tile은 배지 바탕 타일 토큰(C5 홈 시안: 묘목 butter · 성장 중 mint · 성숙 sky). */
export const STAGES = {
  seedling: {
    ko: "묘목",
    hint: "아직 다듬는 중인 글",
    tile: "tile-butter",
  },
  growing: {
    ko: "성장 중",
    hint: "쓸 만하지만 계속 고치는 글",
    tile: "tile-mint",
  },
  evergreen: {
    ko: "성숙",
    hint: "충분히 다듬어진 글",
    tile: "tile-sky",
  },
} as const satisfies Record<
  string,
  { ko: string; hint: string; tile: TileToken }
>;

/**
 * 실험 진행 상태(FR-LAB-02). 실패도 숨기지 않고 배지로 보여 준다.
 * tile은 배지 바탕 타일 토큰. 색만으로 구분하지 않고 늘 이름과 함께 쓴다.
 */
export const LAB_STATUSES = {
  planned: { ko: "계획", hint: "아직 시작하지 않았어요", tile: "tile-sky" },
  running: { ko: "진행 중", hint: "지금 돌리고 있어요", tile: "tile-butter" },
  done: { ko: "완료", hint: "끝까지 해 봤어요", tile: "tile-mint" },
  failed: {
    ko: "실패",
    hint: "기대한 결과가 안 나왔어요",
    tile: "tile-peach",
  },
  stopped: {
    ko: "중단",
    hint: "도중에 멈췄어요",
    tile: "tile-lavender",
  },
} as const satisfies Record<
  string,
  { ko: string; hint: string; tile: TileToken }
>;
export type LabStatus = keyof typeof LAB_STATUSES;

/** 성장 단계가 자라는 순서(설명 툴팁·처음 오셨나요에서 쓴다) */
export const STAGE_ORDER = ["seedling", "growing", "evergreen"] as const;
export type Stage = keyof typeof STAGES;

export function normalizeTag(raw: string): string {
  const t = raw.trim();
  return TAG_SYNONYMS[t] ?? TAG_SYNONYMS[t.toLowerCase()] ?? t.toLowerCase();
}
