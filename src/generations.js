// Compteur public de l'accueil : GET /api/generations -> { total }.
//
// Total des générations de toutes les applis depuis le début du comptage, lu dans la table « conso »
// (base « numeduc-budget », binding CONSO). Mêmes règles que l'espace admin : une image pour Gemini,
// une génération pour Mistral, les pages lues par OCR ne comptent pas ; Scan Manuscrit n'est pas compté.
// Seul ce nombre est public : ni détail par appli, ni jetons, ni coût.

const CLES = [
  "exoeduc-web", "exoeduc-app", "numadapt-web", "numadapt-app", "pictoeduc-web", "pictoeduc-app",
  "fluxeduc-web", "fluxeduc-via-exoeduc", "fluxeduc-via-texteduc", "fluxeduc-via-scan",
];
const SQL = `SELECT SUM(CASE WHEN source = 'gemini' THEN unites ELSE requetes END) AS total
  FROM conso WHERE lower(modele) NOT LIKE '%ocr%' AND projet IN (${CLES.map(() => "?").join(", ")})`;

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
  if (memoire && Date.now() - memoire.ts < DUREE) return json({ total: memoire.total });
  try {
    const ligne = await env.CONSO.prepare(SQL).bind(...CLES).first();
    memoire = { total: Number(ligne && ligne.total) || 0, ts: Date.now() };
    return json({ total: memoire.total });
  } catch (e) {
    console.warn("generations", String(e));
    return json({ erreur: "indisponible" }, 503);
  }
}
