// Relais PictoEduc -> API Gemini de Google : ajoute la clé (secret Cloudflare GEMINI_API_KEY),
// qui n'est jamais envoyée au navigateur.
const GOOGLE = "https://generativelanguage.googleapis.com";
const MAX_BODY = 8 * 1024 * 1024; // 8 Mo, images de référence comprises
const MODELES = ["gemini-nano-banana-2.1", "gemini-nano-banana-3", "gemini-3.5-flash-lite"];

function json(status, message) {
  return new Response(JSON.stringify({ error: { message } }), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export async function handleGemini(request, env, url) {
  if (request.method !== "POST") return json(405, "Méthode non autorisée");
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return json(403, "Origine non autorisée");
  const chemin = url.pathname.replace(/^\/api\/gemini/, "");
  const m = chemin.match(/^\/v1beta\/models\/([a-z0-9.\-]+):generateContent$/);
  if (!m) return json(404, "Chemin inconnu");
  if (!MODELES.includes(m[1])) return json(403, `Modèle non autorisé : ${m[1]}`);
  if (!env.GEMINI_API_KEY) return json(503, "PictoEduc n'est pas encore configuré (clé manquante).");
  const body = await request.arrayBuffer();
  if (body.byteLength > MAX_BODY) return json(413, "Demande trop volumineuse");
  const rep = await fetch(GOOGLE + chemin, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body,
  });
  return new Response(rep.body, {
    status: rep.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
