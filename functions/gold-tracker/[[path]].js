// Gold tracker at ajaykumar.is-a.dev/gold-tracker/, behind the same login as Stats and FitHub.
// FitHub checks the name + password (service binding RPC); this site keeps its own cookie, scoped to /gold-tracker.
// The page and /api/rates come from the separate gold-tracker Worker; its admin endpoints are never forwarded.
const ORIGIN = "https://gold-tracker.rsajaykumar33.workers.dev";
const BASE = "/gold-tracker";
const COOKIE = "pf_gold";
const BACK = '<a id="hub-back" href="/sites/" aria-label="Back to my sites">‹ Sites</a><style>#hub-back{display:none}@media (display-mode: standalone){#hub-back{display:block;position:fixed;left:10px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:2147483000;padding:9px 14px;border-radius:99px;background:#0f3138;color:#fff;font:600 13px/1 system-ui,-apple-system,sans-serif;text-decoration:none;opacity:.92;box-shadow:0 6px 16px -6px rgba(0,0,0,.5)}}</style>';
const cookie = (val, maxAge) => `${COOKIE}=${val}; Path=${BASE}; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
const token = (request) => { const m = (request.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`)); return m ? m[1] : ""; };
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex", ...headers } });

export async function onRequest({ request, env }) {
  try { return await handle(request, env); }
  catch (e) { console.log("gold gate error", String((e && e.stack) || e)); return json({ error: "Server error." }, 500); }
}

async function handle(request, env) {
  const url = new URL(request.url);
  if (url.pathname === BASE) { url.pathname = BASE + "/"; return Response.redirect(url.toString(), 301); }
  if (!env.FITHUB) return json({ error: "Not set up yet: the FITHUB service binding is missing." }, 503);
  const path = url.pathname.slice(BASE.length) || "/";

  if (path === "/health") return json({ gold_binding: !!env.GOLD, fithub_binding: !!env.FITHUB });
  if (path === "/login" && request.method === "POST") {
    const site = request.headers.get("sec-fetch-site");
    if (site && site !== "same-origin") return json({ error: "Blocked." }, 403);
    const body = await request.json().catch(() => ({}));
    const r = await env.FITHUB.statsLogin(body.user, body.password);
    if (!r || !r.token) return json({ error: (r && r.error) || "Could not log in." }, 401);
    return json({ ok: true }, 200, { "set-cookie": cookie(r.token, 30 * 86400) });
  }
  if (path === "/logout" && request.method === "POST") return json({ ok: true }, 200, { "set-cookie": cookie("", 0) });

  const ok = await env.FITHUB.statsSession(token(request));
  if (!ok) {
    if (path.startsWith("/api/")) return json({ error: "Please log in." }, 401);
    return new Response(LOGIN, { status: 401, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
  }
  if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "Not allowed." }, 405);
  if (path !== "/" && path !== "/index.html" && path !== "/api/rates") return json({ error: "Not found." }, 404);

  // Uses the GOLD service binding when set (lets the Worker's public workers.dev address stay switched off).
  const target = new URL(path === "/index.html" ? "/" : path, ORIGIN).toString();
  const init = { headers: { accept: request.headers.get("accept") || "*/*" } };
  const res = env.GOLD ? await env.GOLD.fetch(target, init) : await fetch(target, init);
  const h = new Headers(res.headers);
  h.set("cache-control", "private, no-store"); h.set("x-robots-tag", "noindex, nofollow"); h.delete("set-cookie");
  if ((h.get("content-type") || "").includes("text/html")) {
    let html = await res.text();
    html = html.split('getJSON("/api/rates")').join(`getJSON("${BASE}/api/rates")`);
    html = html.replace("</body>", BACK + "</body>");
    h.delete("content-length");
    return new Response(html, { status: res.status, headers: h });
  }
  return new Response(res.body, { status: res.status, headers: h });
}

const LOGIN = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Gold tracker · Sign in</title>
<style>:root{color-scheme:light dark;--bg:light-dark(#f3f6f4,#0c1d21);--panel:light-dark(#fff,#13292e);--ink:light-dark(#10262b,#e6efed);--muted:light-dark(#4b6267,#9db3b2);--line:light-dark(#d5e0dd,#24414a)}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
form{width:100%;max-width:360px;background:var(--panel);border:1px solid var(--line);border-radius:22px;padding:28px 24px;box-shadow:0 14px 34px -18px rgba(10,40,48,.4)}
.ico{width:56px;height:56px;border-radius:18px;background:linear-gradient(135deg,#8a5a00,#f2b632);display:grid;place-items:center;font-size:28px;margin-bottom:14px}
h1{font-size:22px;margin:0 0 4px}p{margin:0 0 18px;color:var(--muted);font-size:14.5px}
label{display:block;font-size:13px;font-weight:600;margin:12px 0 5px}input{width:100%;font:inherit;padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:transparent;color:inherit}
button{width:100%;margin-top:18px;padding:13px;border:0;border-radius:12px;font:inherit;font-weight:600;color:#fff;background:#0f3138;cursor:pointer}
#e{color:#c0262c;font-size:14px;min-height:20px;margin-top:10px}a{color:var(--muted);font-size:13.5px;display:block;text-align:center;margin-top:14px}</style></head>
<body><form id="f"><div class="ico">🪙</div><h1>Gold tracker</h1><p>Sign in with the same username and password as FitHub.</p>
<label for="u">Username</label><input id="u" autocomplete="username" autocapitalize="none" required>
<label for="p">Password</label><input id="p" type="password" autocomplete="current-password" required>
<div id="e" role="alert"></div><button>Sign in</button><a href="/sites/">← All my sites</a></form>
<script>document.getElementById("f").onsubmit=async function(ev){ev.preventDefault();var e=document.getElementById("e");e.textContent="";
try{var r=await fetch("/gold-tracker/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({user:document.getElementById("u").value.trim(),password:document.getElementById("p").value})});
var d=await r.json().catch(function(){return{}});if(r.ok)location.reload();else e.textContent=d.error||"Could not sign in."}catch(x){e.textContent="Can't reach the server."}}</script></body></html>`;
