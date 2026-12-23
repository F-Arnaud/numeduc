// Compteur public de l'accueil : GET /api/generations -> { total, depuis }.
//
// Uniquement des documents réellement enregistrés, un par un, dans la table « conso » (base « numeduc-budget »,
// binding CONSO). Aucune estimation (demande d'Arnaud, 23/12/2026) : les lignes « estimation-cloudflare » de
// l'espace admin sont écartées, et une appli n'entre dans le total que si son compteur donne un nombre exact :
//   - ExoEduc : ligne « exoeduc-generation », une par exercice réussi (depuis le 21/12/2026 au soir) ;
//   - FluxEduc : ligne « fluxeduc-generation », une par fiche réussie (depuis le 22/12/2026) ;
//   - PictoEduc : images rendues par Gemini (depuis le 21/12/2026).
//   - TextEduc : ligne « texteduc-generation », une par document créé (depuis le 23/12/2026) ; ses appels à l'API ne comptent pas ;
//   - Scan Manuscrit sur le web : ligne « scanmanuscrit-generation », une par page lue (depuis le 23/12/2026).
// L'appli Android Scan Manuscrit n'écrit pas dans cette table : ses scans sont dans AVANT_COMPTEUR.
// Seuls ce nombre et la date de début sont publics : ni détail par appli, ni jetons, ni coût.

// Documents créés avant le compteur, relevés dans les bibliothèques et la base des applis
// (relevé du 23/12/2026, tous antérieurs aux premières lignes comptées ci-dessous, donc sans doublon) :
//   - PictoEduc : 65 images gardées (14/12 : 39, 15/12 : 13, 17/12 : 11, 20/12 : 2) ;
//   - ExoEduc : 20 exercices dans 6 fiches gardées (18/12 : 16, 21/12 au matin : 4).
//   - Scan Manuscrit Android : 16 pages lues (somme de totalScansUsed dans Firestore, base créée le 04/11/2026),
//     à relever de nouveau pour suivre les scans suivants.
// N'ajouter ici que des nombres relevés à la source, jamais une estimation.
const AVANT_COMPTEUR = { total: 65 + 20 + 16, depuis: "2026-11-04" };

const SQL = `SELECT SUM(n) AS total FROM (
    SELECT jour, requetes AS n FROM conso
      WHERE (modele = 'exoeduc-generation' AND projet IN ('exoeduc-web', 'exoeduc-app'))
         OR (modele = 'fluxeduc-generation' AND projet = 'fluxeduc-web')
         OR (modele = 'texteduc-generation' AND projet IN ('numadapt-web', 'numadapt-app'))
         OR (modele = 'scanmanuscrit-generation' AND projet = 'scanmanuscrit-web')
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
    memoire = { corps: { total: AVANT_COMPTEUR.total + (Number(ligne && ligne.total) || 0), depuis: AVANT_COMPTEUR.depuis }, ts: Date.now() };
    return json(memoire.corps);
  } catch (e) {
    console.warn("generations", String(e));
    return json({ erreur: "indisponible" }, 503);
  }
}
