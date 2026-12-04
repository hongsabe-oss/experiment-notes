import { readFile } from "node:fs/promises";
import path from "node:path";
import satori from "satori";
import sharp from "sharp";
import { token } from "@/utils/designTokens";

/**
 * OG 이미지(1200×630)를 C5 토큰과 Pretendard로 그린다.
 * satori는 woff2를 읽지 못해 OG 전용 woff 서브셋(KS X 1001 한글 2,350자)을 쓴다.
 * 서브셋에 없는 드문 글자는 빈칸으로 보일 수 있다.
 * 공개 페이지는 모두 prerender라 빌드할 때만 실행된다(작업 폴더 = 저장소 루트).
 */
const FONT_DIR = path.resolve("src/assets/fonts/pretendard/og");

let fontsPromise: Promise<[Buffer, Buffer]> | undefined;
function loadFonts() {
  fontsPromise ??= Promise.all([
    readFile(path.join(FONT_DIR, "Pretendard-Regular.subset.woff")),
    readFile(path.join(FONT_DIR, "Pretendard-ExtraBold.subset.woff")),
  ]);
  return fontsPromise;
}

type OgInput = {
  /** 큰 제목 */
  title: string;
  /** 제목 아래 한 줄(선택) */
  subtitle?: string;
  /** 아래 왼쪽(작성자 등) */
  footerStart?: string;
  /** 아래 오른쪽(사이트 이름·주소) */
  footerEnd: string;
  /** 카드 바탕 타일 토큰 이름. 없으면 surface */
  tile?: string;
};

type Node = {
  type: string;
  props: Record<string, unknown> & { style?: Record<string, unknown> };
};

const el = (
  type: string,
  style: Record<string, unknown>,
  children?: unknown
): Node => ({ type, props: { style, children } });

export async function renderOgImage(
  input: OgInput
): Promise<Uint8Array<ArrayBuffer>> {
  const [regular, extraBold] = await loadFonts();

  const ink = token("ink");
  const paper = token("paper");
  const grid = token("grid");
  const cardBg = token(input.tile ?? "surface");
  const muted = token("muted");
  const redPen = token("red-pen");

  const tree = el(
    "div",
    {
      width: 1200,
      height: 630,
      display: "flex",
      boxSizing: "border-box",
      padding: "48px 70px 70px 56px",
      backgroundColor: paper,
      backgroundImage: `linear-gradient(${grid} 2px, transparent 2px), linear-gradient(90deg, ${grid} 2px, transparent 2px)`,
      backgroundSize: "40px 40px",
      fontFamily: "Pretendard",
      color: ink,
    },
    el(
      "div",
      {
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        flexGrow: 1,
        boxSizing: "border-box",
        padding: "48px 56px",
        backgroundColor: cardBg,
        border: `4px solid ${ink}`,
        borderRadius: 28,
        boxShadow: `14px 14px 0 0 ${ink}`,
      },
      [
        el("div", { display: "flex", flexDirection: "column" }, [
          el(
            "div",
            {
              fontSize: input.title.length > 28 ? 60 : 72,
              fontWeight: 800,
              lineHeight: 1.25,
              wordBreak: "keep-all",
              maxHeight: 280,
              overflow: "hidden",
            },
            input.title
          ),
          ...(input.subtitle
            ? [
                el(
                  "div",
                  {
                    marginTop: 24,
                    fontSize: 30,
                    color: muted,
                    wordBreak: "keep-all",
                  },
                  input.subtitle
                ),
              ]
            : []),
        ]),
        el(
          "div",
          {
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            fontSize: 28,
          },
          [
            el("span", { color: muted }, input.footerStart ?? ""),
            el(
              "span",
              {
                fontWeight: 800,
                color: ink,
                borderBottom: `6px solid ${redPen}`,
              },
              input.footerEnd
            ),
          ]
        ),
      ]
    )
  );

  const svg = await satori(tree as Parameters<typeof satori>[0], {
    width: 1200,
    height: 630,
    fonts: [
      { name: "Pretendard", data: regular, weight: 400, style: "normal" },
      { name: "Pretendard", data: extraBold, weight: 800, style: "normal" },
    ],
  });

  return new Uint8Array(await sharp(Buffer.from(svg)).png().toBuffer());
}
