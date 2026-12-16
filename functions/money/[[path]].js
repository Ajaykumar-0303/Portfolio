// Money Ledger (private) at ajaykumar.is-a.dev/money/. The app and its database live in the private FitHub project;
// this passes requests through the FITHUB service binding (or the workers.dev address if the binding is missing).
const ORIGIN = "https://fithub.rsajaykumar33.workers.dev";

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  if (url.pathname === "/money") { url.pathname = "/money/"; return Response.redirect(url.toString(), 301); }
  const upstream = new Request(new URL(url.pathname + url.search, ORIGIN).toString(), request);
  upstream.headers.set("x-forwarded-host", url.host);
  const res = env.FITHUB ? await env.FITHUB.fetch(upstream) : await fetch(upstream, { redirect: "manual" });

  const headers = new Headers(res.headers);
  // keep the sign-in cookie to /money only
  const cookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  if (cookies.length) {
    headers.delete("set-cookie");
    cookies.forEach((c) => headers.append("set-cookie", c.replace(/;\s*Path=\/(?=;|$)/i, "; Path=/money")));
  }
  headers.set("x-robots-tag", "noindex, nofollow");
  if (url.pathname.startsWith("/money/api/")) headers.set("cache-control", "no-store");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
