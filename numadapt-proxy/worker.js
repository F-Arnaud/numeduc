// numadapt.numeduc.fr : ancienne adresse de NumAdapt, renommée TextEduc (texteduc.numeduc.fr, Worker « texteduc » du dépôt docadapt).
// Les pages renvoient vers la nouvelle adresse (301, même chemin). Les appels /api restent relayés vers TextEduc
// (texteduc.numeduc.fr, désormais servi par Cloudflare et plus par Vercel),
// pour qu'une appli déjà ouverte ou installée sur l'ancienne adresse continue de marcher.
const NOUVELLE_ADRESSE = "https://texteduc.numeduc.fr";
const ORIGIN = NOUVELLE_ADRESSE;

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) {
      return Response.redirect(new URL(url.pathname + url.search, NOUVELLE_ADRESSE).toString(), 301);
    }
    const target = new URL(url.pathname + url.search, ORIGIN);
    const headers = new Headers(request.headers);
    headers.delete("host");
    if (headers.has("origin")) headers.set("origin", ORIGIN);
    if (headers.has("referer")) headers.set("referer", ORIGIN + "/");
    const init = { method: request.method, headers, redirect: "manual" };
    if (!["GET", "HEAD"].includes(request.method)) init.body = request.body;
    return fetch(target, init);
  }
};
