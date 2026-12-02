// Builds usapho.one for Cloudflare: every page as a static file in dist/.
// Server routes (src/app/api, src/app/discord) and the middleware are left out
// of the export; cloudflare/worker.ts serves them instead.
import { cpSync, rmSync, mkdirSync, symlinkSync, existsSync, writeFileSync, readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();

// The public values (Supabase URL and anon key, GitHub client id) live in
// wrangler.jsonc for the worker; the static pages need the same ones.
const wrangler = readFileSync(path.join(root, "wrangler.jsonc"), "utf8");
const vars = JSON.parse(wrangler.match(/"vars": (\{[^}]*\})/)[1]);
const buildEnv = { ...vars, ...process.env };
const tmp = path.join(root, ".cf-build");
const dist = path.join(root, "dist");

rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp);
for (const f of [
  "src", "public", "package.json", "next.config.mjs", "tsconfig.json",
  "tailwind.config.ts", "postcss.config.mjs", "next-env.d.ts", ".env.local", ".env.production",
]) {
  if (existsSync(path.join(root, f))) cpSync(path.join(root, f), path.join(tmp, f), { recursive: true });
}
symlinkSync(path.join(root, "node_modules"), path.join(tmp, "node_modules"));
for (const f of ["src/app/api", "src/app/discord", "src/middleware.ts"]) {
  rmSync(path.join(tmp, f), { recursive: true, force: true });
}

execSync("npx next build", {
  cwd: tmp,
  stdio: "inherit",
  env: { ...buildEnv, CF_EXPORT: "1", NODE_OPTIONS: "--max-old-space-size=8192" },
});

rmSync(dist, { recursive: true, force: true });
cpSync(path.join(tmp, "out"), dist, { recursive: true });
writeFileSync(
  path.join(dist, "_headers"),
  [
    // the exported social images have no file extension, so name their type
    ...["/opengraph-image", "/guide/*/opengraph-image"].map(
      (p) => `${p}\n  Content-Type: image/png\n  Cache-Control: public, max-age=86400\n`
    ),
    // Scripts, styles and fonts under /_next/static have a content hash in
    // their names, so a changed file always gets a new URL. Let browsers keep
    // them for a year without asking again; by default every page view
    // revalidated each of the ~30 a page loads.
    "/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable\n",
  ].join("\n")
);
rmSync(tmp, { recursive: true, force: true });
console.log("static site ready in dist/");
