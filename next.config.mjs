import createMDX from "@next/mdx";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

// CF_EXPORT=1 (scripts/build-cloudflare.mjs) builds the whole site as static
// files for Cloudflare. The few server routes live in cloudflare/worker.ts.
const staticExport = process.env.CF_EXPORT === "1";

/** @type {import('next').NextConfig} */
const nextConfig = {
  pageExtensions: ["ts", "tsx", "mdx"],
  ...(staticExport ? { output: "export", images: { unoptimized: true } } : {}),
};

/**
 * Lessons write most standalone equations on one line as $$...$$. remark-math
 * reads a one-line $$...$$ as inline math, so KaTeX set those in text style,
 * with shrunken fractions and sums. Setting them in \displaystyle gives the
 * full-size layout the author meant without moving them off the left margin.
 */
function remarkDisplayStyleDoubleDollar() {
  return (tree, file) => {
    const source = String(file.value ?? "");
    // only math that stands on its own: a paragraph holding nothing but $$
    // math and punctuation. $$ in the middle of a sentence stays text style
    // so it does not stretch the line.
    const standalone = (para) =>
      para.children.every(
        (c) => c.type === "inlineMath" || (c.type === "text" && /^[\s.,;:]*$/.test(c.value))
      );
    const walk = (node, parent) => {
      if (node.type === "inlineMath" && parent?.type === "paragraph" && standalone(parent)) {
        const at = node.position?.start?.offset;
        if (at != null && source.startsWith("$$", at) && !node.value.startsWith("\\displaystyle")) {
          node.value = `\\displaystyle ${node.value}`;
          const text = node.data?.hChildren?.[0];
          if (text && text.type === "text") text.value = node.value;
        }
      }
      for (const child of node.children ?? []) walk(child, node);
    };
    walk(tree, null);
  };
}

const withMDX = createMDX({
  options: {
    remarkPlugins: [remarkMath, remarkDisplayStyleDoubleDollar],
    rehypePlugins: [rehypeKatex],
  },
});

export default withMDX(nextConfig);
