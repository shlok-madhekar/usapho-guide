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

const withMDX = createMDX({
  options: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex],
  },
});

export default withMDX(nextConfig);
