// Compteur public de l'accueil : GET /api/generations -> { total, depuis }.
//
// Uniquement des documents réellement enregistrés, un par un, dans la table « conso » (base « numeduc-budget »,
// binding CONSO). Aucune estimation (demande d'Arnaud, 23/12/2026) : les lignes « estimation-cloudflare » de
// l'espace admin sont écartées, et une appli n'entre dans le total que si son compteur donne un nombre exact :
//   - ExoEduc : ligne « exoeduc-generation », une par exercice réussi (depuis le 21/12/2026 au soir) ;
//   - FluxEduc : ligne « fluxeduc-generation », une par fiche réussie (depuis le 22/12/2026) ;
//   - PictoEduc : images rendues par Gemini (depuis le 21/12/2026).
// Absents : TextEduc, qui enregistre des appels et non des documents (un QCM en fait deux, la grammaire plusieurs),
// et Scan Manuscrit, qui n'enregistre rien. À ajouter ici quand leur compteur notera une ligne par document.
// Seuls ce nombre et la date de début sont publics : ni détail par appli, ni jetons, ni coût.

const SQL = `SELECT SUM(n) AS total, MIN(jour) AS depuis FROM (
    SELECT jour, requetes AS n FROM conso
      WHERE (modele = 'exoeduc-generation' AND projet IN ('exoeduc-web', 'exoeduc-app'))
         OR (modele = 'fluxeduc-generation' AND projet = 'fluxeduc-web')
    UNION ALL
    SELECT jour, unites AS n FROM conso
      WHERE source = 'gemini' AND projet IN ('pictoeduc-web', 'pictoeduc-app') AND modele NOT LIKE 'estimation%'
  ) WHERE n > 0`;

// La base est lue au plus une fois toutes les 15 secondes par instance du Worker, quel que soit le nombre de visiteurs.
const DUREE = 15000;
let memoire = null;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "X-Content-Type-Options": "nosniff" },
  });
}

export async function handleGenerations(request, env) {
  if (request.method !== "GET") return json({ erreur: "methode" }, 405);
  if (!env.CONSO) return json({ erreur: "indisponible" }, 503);
  if (memoire && Date.now() - memoire.ts < DUREE) return json(memoire.corps);
  try {
    const ligne = await env.CONSO.prepare(SQL).first();
    memoire = { corps: { total: Number(ligne && ligne.total) || 0, depuis: (ligne && ligne.depuis) || null }, ts: Date.now() };
    return json(memoire.corps);
  } catch (e) {
    console.warn("generations", String(e));
    return json({ erreur: "indisponible" }, 503);
  }
}
