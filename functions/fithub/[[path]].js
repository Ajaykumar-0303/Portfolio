// Serves the FitHub app (a separate Cloudflare Worker) at ajaykumar.is-a.dev/fithub/.
// Uses the FITHUB service binding when it is set up (Pages project > Settings > Bindings),
// otherwise falls back to the Worker's public workers.dev address.
const ORIGIN = "https://fithub.rsajaykumar33.workers.dev";
// Small "back to my sites" pill, shown only inside the installed app.
const BACK = '<a id="hub-back" href="/sites/" aria-label="Back to my sites">‹ Sites</a><style>#hub-back{display:none}@media (display-mode: standalone){#hub-back{display:block;position:fixed;left:10px;bottom:calc(86px + env(safe-area-inset-bottom));z-index:2147483000;padding:9px 14px;border-radius:99px;background:#0f3138;color:#fff;font:600 13px/1 system-ui,-apple-system,sans-serif;text-decoration:none;opacity:.92;box-shadow:0 6px 16px -6px rgba(0,0,0,.5)}}</style>';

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
  if ((headers.get("content-type") || "").includes("text/html")) {
    const html = (await res.text()).replace("</body>", BACK + "</body>");
    headers.delete("content-length");
    return new Response(html, { status: res.status, statusText: res.statusText, headers });
  }
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
