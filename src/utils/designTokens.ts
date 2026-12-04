import tokensCss from "@/styles/tokens.css?raw";

/**
 * tokens.css의 기본(라이트) 테마 값을 읽는다.
 * CSS 변수를 쓸 수 없는 곳(OG 이미지 등)에서도 색 값을 다시 적지 않으려고 쓴다.
 */
function readRootTokens(css: string): Record<string, string> {
  const block = /:root\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
  const tokens: Record<string, string> = {};
  for (const [, name, value] of block.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) {
    tokens[name] = value.replace(/\s+/g, " ").trim();
  }
  return tokens;
}

const lightTokens = readRootTokens(tokensCss);

/** 기본 테마 토큰 값. 없는 이름이면 빌드를 멈춘다. */
export function token(name: string): string {
  const value = lightTokens[name];
  if (value === undefined) {
    throw new Error(`tokens.css에 --${name} 토큰이 없습니다.`);
  }
  return value;
}
