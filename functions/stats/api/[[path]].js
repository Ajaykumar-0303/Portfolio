// Private API for ajaykumar.is-a.dev/stats.
// Login: the same name + password as FitHub (only the site owner). FitHub checks it and signs the session.
// Data comes from FitHub's database through the FITHUB service binding (RPC; not reachable from the web).

const COOKIE = "pf_stats";
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex", ...headers } });
const cookie = (val, maxAge) => `${COOKIE}=${val}; Path=/stats; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
const token = (request) => { const m = (request.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`)); return m ? m[1] : ""; };

export async function onRequest(ctx) {
  try { return await handle(ctx); }
  catch (e) { console.log("stats api error", String((e && e.stack) || e)); return json({ error: "Server error: " + String((e && e.message) || e).slice(0, 160) }, 500); }
}

async function handle({ request, env }) {
  if (!env.FITHUB) return json({ error: "Not set up yet: add the FITHUB service binding to this Pages project." }, 503);
  const path = new URL(request.url).pathname.replace(/^\/stats\/api/, "");
  const site = request.headers.get("sec-fetch-site");
  if (request.method !== "GET" && site && site !== "same-origin") return json({ error: "Blocked." }, 403);

  if (path === "/login" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const r = await env.FITHUB.statsLogin(body.user, body.password);
    if (!r || !r.token) return json({ error: (r && r.error) || "Could not log in." }, 401);
    return json({ ok: true }, 200, { "set-cookie": cookie(r.token, 30 * 86400) });
  }
  if (path === "/logout" && request.method === "POST") return json({ ok: true }, 200, { "set-cookie": cookie("", 0) });
  if (!(await env.FITHUB.statsSession(token(request)))) return json({ error: "Please log in." }, 401);

  if (path === "/visits" && request.method === "GET") {
    const q = new URL(request.url).searchParams;
    return json(await env.FITHUB.visitStats({ bots: q.get("bots") === "1", tag: q.get("tag") || null }));
  }
  return json({ error: "Not found." }, 404);
}
