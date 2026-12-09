// numadapt.numeduc.fr : relaie l'application NumAdapt (hébergée sur Vercel) sous l'adresse NumEduc.
const ORIGIN = "https://docadapt.vercel.app";
const ORIGIN_HOST = new URL(ORIGIN).host;

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const target = new URL(url.pathname + url.search, ORIGIN);
    const headers = new Headers(request.headers);
    headers.delete("host");
    if (headers.has("origin")) headers.set("origin", ORIGIN);
    if (headers.has("referer")) headers.set("referer", ORIGIN + "/");
    const init = { method: request.method, headers, redirect: "manual" };
    if (!["GET", "HEAD"].includes(request.method)) init.body = request.body;
    const res = await fetch(target, init);
    const out = new Response(res.body, res);
    const loc = out.headers.get("location");
    if (loc) {
      try {
        const l = new URL(loc, ORIGIN);
        if (l.host === ORIGIN_HOST) { l.protocol = url.protocol; l.host = url.host; out.headers.set("location", l.toString()); }
      } catch (e) { /* on garde l'en-tête tel quel */ }
    }
    return out;
  }
};
