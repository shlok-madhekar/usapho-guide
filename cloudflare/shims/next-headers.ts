// next/headers cookies() for the Worker: reads the current request's cookies
// and collects any the handler sets, which the worker adds to the response.
import { AsyncLocalStorage } from "node:async_hooks";

export type CookieJar = {
  incoming: Map<string, string>;
  outgoing: { name: string; value: string; options?: Record<string, any> }[];
};

export const cookieContext = new AsyncLocalStorage<CookieJar>();

export function parseCookies(header: string | null): Map<string, string> {
  const jar = new Map<string, string>();
  for (const part of (header ?? "").split(/;\s*/)) {
    const i = part.indexOf("=");
    if (i > 0) {
      const raw = part.slice(i + 1);
      let value = raw;
      try { value = decodeURIComponent(raw); } catch {}
      jar.set(part.slice(0, i).trim(), value);
    }
  }
  return jar;
}

export function serializeCookie(name: string, value: string, o: Record<string, any> = {}) {
  let s = `${name}=${encodeURIComponent(value)}`;
  s += `; Path=${o.path ?? "/"}`;
  if (o.maxAge !== undefined) s += `; Max-Age=${Math.floor(o.maxAge)}`;
  if (o.expires) s += `; Expires=${new Date(o.expires).toUTCString()}`;
  if (o.domain) s += `; Domain=${o.domain}`;
  if (o.httpOnly) s += "; HttpOnly";
  if (o.secure) s += "; Secure";
  if (o.sameSite) s += `; SameSite=${o.sameSite === true ? "Strict" : String(o.sameSite)}`;
  return s;
}

export function cookies() {
  const jar = cookieContext.getStore();
  if (!jar) throw new Error("cookies() called outside a request");
  return {
    getAll: () => [...jar.incoming].map(([name, value]) => ({ name, value })),
    get: (name: string) => {
      const value = jar.incoming.get(name);
      return value === undefined ? undefined : { name, value };
    },
    set: (name: string, value: string, options?: Record<string, any>) => {
      jar.incoming.set(name, value);
      jar.outgoing.push({ name, value, options });
    },
  };
}

export function headers() {
  throw new Error("headers() is not available in the Cloudflare worker");
}
