// Relais PictoEduc -> API Gemini de Google : ajoute la clé (secret Cloudflare GEMINI_API_KEY),
// qui n'est jamais envoyée au navigateur.
// Bibliothèque partagée (espace KV lié sous le nom BIBLIO) : chaque image créée est gardée,
// pour la resservir sans la refaire (ni la repayer) et pour la montrer dans l'onglet Bibliothèque.
const GOOGLE = "https://generativelanguage.googleapis.com";
const MAX_BODY = 8 * 1024 * 1024; // 8 Mo, images de référence comprises
const MODELES_IMAGE = ["gemini-nano-banana-2.1", "gemini-nano-banana-3"];
const MODELES = [...MODELES_IMAGE, "gemini-3.5-flash-lite"];
const PAR_PAGE = 60;

function json(status, data, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extra },
  });
}
const erreur = (status, message) => json(status, { error: { message } });

async function sha256(texte) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Même calcul que dans l'application : le texte envoyé + l'empreinte de chaque image de référence.
async function cleDemande(corps) {
  const parts = corps?.contents?.[0]?.parts ?? [];
  const texte = parts.map((p) => p.text).filter(Boolean).join("\n");
  const refs = [];
  for (const p of parts) {
    const d = p.inlineData?.data ?? p.inline_data?.data;
    if (d) refs.push(await sha256(d));
  }
  return sha256(`${texte}|${refs.join(",")}`);
}

function lireMeta(request) {
  try {
    const brut = request.headers.get("X-PictoEduc-Meta");
    if (!brut) return {};
    const m = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(brut), (c) => c.charCodeAt(0))));
    const court = (v, n) => String(v ?? "").slice(0, n);
    return { d: court(m.d, 200), s: court(m.s, 30), c: court(m.c, 20), p: court(m.p, 20), l: court(m.l, 80) };
  } catch {
    return {};
  }
}

async function ranger(env, cle, meta, image) {
  const id = `${String(1e13 - Date.now()).padStart(13, "0")}-${crypto.randomUUID().slice(0, 8)}`;
  const octets = Uint8Array.from(atob(image.data), (c) => c.charCodeAt(0));
  await env.BIBLIO.put(`img:${id}`, octets, { metadata: { m: image.mimeType || "image/png" } });
  await env.BIBLIO.put(`liste:${id}`, "", { metadata: { ...meta, t: Date.now(), h: cle } });
  await env.BIBLIO.put(`cle:${cle}`, id);
}

export async function handleGemini(request, env, url, ctx) {
  if (request.method !== "POST") return erreur(405, "Méthode non autorisée");
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return erreur(403, "Origine non autorisée");
  const chemin = url.pathname.replace(/^\/api\/gemini/, "");
  const m = chemin.match(/^\/v1beta\/models\/([a-z0-9.\-]+):generateContent$/);
  if (!m) return erreur(404, "Chemin inconnu");
  if (!MODELES.includes(m[1])) return erreur(403, `Modèle non autorisé : ${m[1]}`);
  if (!env.GEMINI_API_KEY) return erreur(503, "PictoEduc n'est pas encore configuré (clé manquante).");
  const body = await request.arrayBuffer();
  if (body.byteLength > MAX_BODY) return erreur(413, "Demande trop volumineuse");
  const rep = await fetch(GOOGLE + chemin, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body,
  });
  const texte = await rep.text();

  if (rep.ok && env.BIBLIO && MODELES_IMAGE.includes(m[1])) {
    try {
      const sortie = JSON.parse(texte);
      const part = (sortie?.candidates?.[0]?.content?.parts ?? []).find((p) => p.inlineData?.data || p.inline_data?.data);
      if (part) {
        const image = part.inlineData ?? { data: part.inline_data.data, mimeType: part.inline_data.mime_type };
        const cle = await cleDemande(JSON.parse(new TextDecoder().decode(body)));
        const tache = ranger(env, cle, lireMeta(request), image).catch(() => {});
        if (ctx?.waitUntil) ctx.waitUntil(tache);
        else await tache;
      }
    } catch {
      /* la bibliothèque ne doit jamais empêcher de rendre l'image */
    }
  }
  return new Response(texte, {
    status: rep.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

// Suppression réservée à l'administrateur : code secret Cloudflare PICTOEDUC_ADMIN.
async function estAdmin(request, env) {
  const donne = request.headers.get("X-PictoEduc-Admin") || "";
  if (!env.PICTOEDUC_ADMIN || !donne) return false;
  // Comparaison des empreintes, en temps constant.
  const [a, b] = await Promise.all([sha256(donne), sha256(env.PICTOEDUC_ADMIN)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Images servant d'exemples de style dans PictoEduc (même liste que presets.ts) : jamais supprimées.
const IDS_EXEMPLES = new Set([
  "8202490614647-09323458", // Semi-réaliste doux
  "8202490170722-462d6940", // Dessin simple
  "8202676843137-38a95dea", // Réaliste
  "8202490139232-575edfb1", // Noir et blanc
  "8202490118744-5cc9957d", // BD franco-belge
  "8202674759819-e3c6f572", // Ligne claire
  "8202674830880-69d12d43", // Anime doux
]);

async function supprimer(env, id) {
  const { metadata } = await env.BIBLIO.getWithMetadata(`liste:${id}`);
  await env.BIBLIO.delete(`img:${id}`);
  await env.BIBLIO.delete(`liste:${id}`);
  if (metadata?.h && (await env.BIBLIO.get(`cle:${metadata.h}`)) === id) await env.BIBLIO.delete(`cle:${metadata.h}`);
}

export async function handleBibliotheque(request, env, url) {
  if (!env.BIBLIO) return erreur(503, "Bibliothèque non disponible");
  const chemin = url.pathname.replace(/^\/api\/bibliotheque/, "");

  if (chemin === "/admin" && request.method === "POST") {
    return (await estAdmin(request, env)) ? json(200, { ok: true }) : erreur(403, "Code incorrect");
  }
  const sup = chemin.match(/^\/image\/([0-9]{13}-[0-9a-f]{8})$/);
  if (sup && request.method === "DELETE") {
    if (!(await estAdmin(request, env))) return erreur(403, "Suppression réservée à l'administrateur");
    if (IDS_EXEMPLES.has(sup[1])) return erreur(403, "Cette image sert d'exemple de style : elle ne peut pas être supprimée.");
    await supprimer(env, sup[1]);
    return json(200, { ok: true });
  }
  if (request.method !== "GET") return erreur(405, "Méthode non autorisée");

  let m = chemin.match(/^\/cle\/([0-9a-f]{64})$/);
  if (m) {
    const id = await env.BIBLIO.get(`cle:${m[1]}`);
    return id ? json(200, { id }) : erreur(404, "Absent");
  }
  m = chemin.match(/^\/image\/([0-9]{13}-[0-9a-f]{8})$/);
  if (m) {
    const { value, metadata } = await env.BIBLIO.getWithMetadata(`img:${m[1]}`, { type: "arrayBuffer" });
    if (!value) return erreur(404, "Image introuvable");
    return new Response(value, {
      headers: { "Content-Type": metadata?.m || "image/png", "Cache-Control": "public, max-age=31536000, immutable" },
    });
  }
  if (chemin === "/liste") {
    const r = await env.BIBLIO.list({ prefix: "liste:", limit: PAR_PAGE, cursor: url.searchParams.get("curseur") || undefined });
    return json(200, {
      items: r.keys.map((k) => ({ id: k.name.slice(6), ...(k.metadata || {}) })),
      curseur: r.list_complete ? null : r.cursor,
    });
  }
  return erreur(404, "Chemin inconnu");
}
