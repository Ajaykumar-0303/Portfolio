// Serves the FitHub app (a separate Cloudflare Worker) at ajaykumar.is-a.dev/fithub/.
// Uses the FITHUB service binding when it is set up (Pages project > Settings > Bindings),
// otherwise falls back to the Worker's public workers.dev address.
const ORIGIN = "https://fithub.rsajaykumar33.workers.dev";

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  if (url.pathname === "/fithub") { url.pathname = "/fithub/"; return Response.redirect(url.toString(), 301); }
  const path = url.pathname.replace(/^\/fithub/, "") || "/";
  const target = new URL(path + url.search, ORIGIN);
  const upstream = new Request(target.toString(), request);
  upstream.headers.set("x-forwarded-host", url.host);

  const res = env.FITHUB ? await env.FITHUB.fetch(upstream) : await fetch(upstream, { redirect: "manual" });

  // Keep the login cookie scoped to /fithub on the portfolio domain.
  const headers = new Headers(res.headers);
  const cookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  if (cookies.length) {
    headers.delete("set-cookie");
    cookies.forEach((c) => headers.append("set-cookie", c.replace(/;\s*Path=\/(?=;|$)/i, "; Path=/fithub")));
  }
  const loc = headers.get("location");
  if (loc && loc.startsWith("/")) headers.set("location", "/fithub" + loc);
  headers.set("x-robots-tag", "noindex, nofollow");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
