// Total des générations NumEduc : SEULE source du nombre affiché dans l'espace admin et du compteur public
// (accueil, page Applications). Décision d'Arnaud du 23/12/2026 : « Les compteurs sur le site ne sont que des copies
// du résultat dans l'espace admin. » Aucune estimation : seulement ce qui est enregistré document par document.
//
// Règle de comptage (table « conso » de la base numeduc-budget, web + app) :
//   - ExoEduc : lignes « exoeduc-generation » (1 exercice réussi), depuis le 21/12/2026 au soir ;
//   - FluxEduc : « fluxeduc-generation » (1 fiche), depuis le 22/12/2026 ;
//   - TextEduc : « texteduc-generation » (1 document créé), depuis le 23/12/2026 ;
//   - Scan Manuscrit web : « scanmanuscrit-generation » (1 page lue, hors photos de FluxEduc), depuis le 23/12/2026 ;
//   - PictoEduc : images rendues par Gemini (unites), depuis le 21/12/2026.
// Les appels à l'IA (requetes des lignes de modèle) et les lignes « estimation… » ne comptent jamais.
//
// S'y ajoutent les créations d'avant les compteurs, relevées une par une à la source le 23/12/2026
// (toutes antérieures aux premières lignes comptées, donc sans doublon) :
//   - PictoEduc : 65 images gardées dans la bibliothèque (14/12 : 39, 15/12 : 13, 17/12 : 11, 20/12 : 2) ;
//   - ExoEduc : 20 exercices dans 6 fiches gardées (18/12 : 16, 21/12 au matin : 4) ;
//   - Scan Manuscrit Android : 16 pages lues (somme de totalScansUsed dans Firestore, base créée le 04/11/2026).
// N'ajouter ici que des nombres relevés à la source, jamais une estimation.

export const AVANT_COMPTEURS = [
  { appli: "PictoEduc", nombre: 65, source: "images gardées dans la bibliothèque PictoEduc (14 au 20/12/2026)" },
  { appli: "ExoEduc", nombre: 20, source: "exercices des fiches gardées dans la bibliothèque ExoEduc (18 et 21/12/2026)" },
  { appli: "Scan Manuscrit Android", nombre: 16, source: "pages lues, somme de totalScansUsed dans Firestore (depuis le 04/11/2026)" },
];
export const DEPUIS = "2026-11-04";

const SQL = `SELECT SUM(n) AS total FROM (
    SELECT requetes AS n FROM conso
      WHERE (modele = 'exoeduc-generation' AND projet IN ('exoeduc-web', 'exoeduc-app'))
         OR (modele = 'fluxeduc-generation' AND projet = 'fluxeduc-web')
         OR (modele = 'texteduc-generation' AND projet IN ('numadapt-web', 'numadapt-app'))
         OR (modele = 'scanmanuscrit-generation' AND projet = 'scanmanuscrit-web')
    UNION ALL
    SELECT unites AS n FROM conso
      WHERE source = 'gemini' AND projet IN ('pictoeduc-web', 'pictoeduc-app') AND modele NOT LIKE 'estimation%'
  ) WHERE n > 0`;

/**
 * @param {{ CONSO: D1Database }} env  binding « CONSO » (base numeduc-budget de production)
 * @returns {Promise<{ total: number, depuis: string, comptees: number, avant: number }>}
 *   total = comptees + avant. Ne contient ni coût, ni détail par utilisateur : peut être rendu public.
 */
export async function totalGenerations(env) {
  const db = env && (env.CONSO || env.db);
  if (!db) throw new Error("binding CONSO absent");
  const ligne = await db.prepare(SQL).first();
  const comptees = Number(ligne && ligne.total) || 0;
  const avant = AVANT_COMPTEURS.reduce((s, a) => s + a.nombre, 0);
  return { total: comptees + avant, depuis: DEPUIS, comptees, avant };
}
