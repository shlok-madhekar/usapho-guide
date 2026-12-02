/**
 * usapho.one on Cloudflare.
 *
 * Every page is a static file (scripts/build-cloudflare.mjs builds them into
 * dist/), served free from Cloudflare's CDN. This worker only runs for:
 *  - the server routes: /api/content, /api/github/device and /discord, which
 *    are the same route handlers the Next.js app uses, bundled in here;
 *  - page requests, to send www to the apex domain and set the ug_c country
 *    cookie that first-party analytics reads (the old middleware did both).
 */
import * as content from "../src/app/api/content/route";
import * as device from "../src/app/api/github/device/route";
import * as discord from "../src/app/discord/route";
import { NextRequest } from "./shims/next-server";
import { cookieContext, parseCookies, serializeCookie, type CookieJar } from "./shims/next-headers";

type Env = { ASSETS: { fetch: (req: Request) => Promise<Response> } };
type Handler = (req: NextRequest) => Promise<Response> | Response;
type RouteModule = Partial<Record<"GET" | "POST" | "PUT" | "PATCH" | "DELETE", Handler>>;

const ROUTES: Record<string, RouteModule> = {
  "/api/content": content as RouteModule,
  "/api/github/device": device as RouteModule,
  "/discord": discord as RouteModule,
};

const CANONICAL_HOST = "usapho.one";

function country(request: Request): string | undefined {
  return (request as any).cf?.country as string | undefined;
}

async function runRoute(mod: RouteModule, request: Request): Promise<Response> {
  const handler = mod[request.method as keyof RouteModule];
  if (!handler) return new Response("Method Not Allowed", { status: 405 });

  // the handlers read the visitor's country from Vercel's header name
  const headers = new Headers(request.headers);
  const c = country(request);
  if (c) headers.set("x-vercel-ip-country", c);
  const req = new NextRequest(new Request(request, { headers }));

  const jar: CookieJar = { incoming: parseCookies(request.headers.get("cookie")), outgoing: [] };
  const res = await cookieContext.run(jar, () => handler(req));
  if (!jar.outgoing.length) return res;
  const out = new Response(res.body, res);
  for (const { name, value, options } of jar.outgoing) {
    out.headers.append("Set-Cookie", serializeCookie(name, value, options));
  }
  return out;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.hostname === `www.${CANONICAL_HOST}`) {
      url.hostname = CANONICAL_HOST;
      return Response.redirect(url.toString(), 308);
    }

    const route = ROUTES[url.pathname.replace(/\/$/, "") || "/"];
    if (route) {
      try {
        return await runRoute(route, request);
      } catch (err) {
        console.error(err);
        return Response.json({ error: "Server error" }, { status: 500 });
      }
    }

    // Search Console re-checks the verification file at its exact .html URL;
    // the asset handler would 307 it to the extensionless path instead.
    if (/^\/google[0-9a-f]+\.html$/.test(url.pathname)) {
      url.pathname = url.pathname.slice(0, -5);
      const file = await env.ASSETS.fetch(new Request(url.toString(), request));
      return new Response(file.body, { status: file.status, headers: file.headers });
    }

    const res = await env.ASSETS.fetch(request);
    const c = country(request)?.slice(0, 8);
    const isPage = (res.headers.get("content-type") ?? "").startsWith("text/html");
    if (!c || !isPage || parseCookies(request.headers.get("cookie")).get("ug_c") === c) return res;
    const out = new Response(res.body, res);
    out.headers.append("Set-Cookie", `ug_c=${c}; Path=/; Max-Age=86400; SameSite=Lax`);
    return out;
  },
};
