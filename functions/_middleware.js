// Visit log for ajaykumar.is-a.dev.
// Records page views and resume downloads into FitHub's database through the FITHUB service binding.
// Stored: time, page, ?r= tag, referring site, city/region/country, network name, device/OS/browser,
// and an anonymous daily visitor code. IP addresses are NOT stored.

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|embedly|curl|wget|python|httpclient|okhttp|headless|lighthouse|pingdom|uptime|monitor|scan/i;

function device(ua) {
  const os = /android/i.test(ua) ? "Android" : /iphone|ipad|ipod/i.test(ua) ? "iOS" : /windows/i.test(ua) ? "Windows" : /mac os x|macintosh/i.test(ua) ? "macOS" : /cros/i.test(ua) ? "ChromeOS" : /linux/i.test(ua) ? "Linux" : "Other";
  const dev = /ipad|tablet/i.test(ua) ? "Tablet" : /mobi|iphone|android/i.test(ua) ? "Mobile" : "Desktop";
  const browser = /linkedinapp/i.test(ua) ? "LinkedIn app" : /edg\//i.test(ua) ? "Edge" : /samsungbrowser/i.test(ua) ? "Samsung" : /opr\/|opera/i.test(ua) ? "Opera"
    : /firefox|fxios/i.test(ua) ? "Firefox" : /chrome|crios/i.test(ua) ? "Chrome" : /safari/i.test(ua) ? "Safari" : "Other";
  return { device: dev, os, browser };
}

async function visitorCode(ip, ua, day) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`pf|${day}|${ip}|${ua}`));
  return [...new Uint8Array(d).slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function record(request, env, kind) {
  const url = new URL(request.url);
  const ua = request.headers.get("user-agent") || "";
  const cf = request.cf || {};
  let ref = null;
  try { const r = request.headers.get("referer"); if (r) { const h = new URL(r).hostname.replace(/^www\./, ""); if (h !== url.hostname) ref = /linkedin|lnkd/.test(h) ? "linkedin.com" : h; } } catch {}
  if (!ref && /linkedinapp/i.test(ua)) ref = "linkedin.com";
  const src = url.searchParams.get("utm_source");
  if (!ref && src) ref = src.slice(0, 40);
  const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const visit = {
    site: url.hostname, kind, path: url.pathname, tag: url.searchParams.get("r") || url.searchParams.get("ref"), ref,
    country: cf.country, region: cf.region, city: cf.city, org: cf.asOrganization,
    ...device(ua), bot: BOT.test(ua) || !ua,
    visitor: await visitorCode(request.headers.get("cf-connecting-ip") || "", ua, day),
  };
  await env.FITHUB.track(visit);
}

export async function onRequest(context) {
  const { request, env } = context;
  const res = await context.next();
  try {
    const url = new URL(request.url);
    const p = url.pathname;
    const kind = p === "/" || p === "/index.html" ? "view" : /\.pdf$/i.test(p) ? "resume" : null;
    const cookies = request.headers.get("cookie") || "";
    const prefetch = /prefetch|prerender/i.test((request.headers.get("sec-purpose") || "") + (request.headers.get("purpose") || ""));
    if (kind && request.method === "GET" && res.status < 400 && !prefetch && !/(?:^|;\s*)pf_ignore=1/.test(cookies) && env.FITHUB && typeof env.FITHUB.track === "function") {
      context.waitUntil(record(request, env, kind).catch((e) => console.log("visit log failed", String(e))));
    }
  } catch (e) { console.log("visit log error", String(e)); }
  return res;
}
