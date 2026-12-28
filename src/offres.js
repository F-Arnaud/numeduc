// Offres des comptes établissement (logiciel PC) : un seul prix par an, crédits compris, et des recharges à tout moment.
//
// Montants validés par Arnaud le 28/12/2026. Ils se changent dans /admin/utilisateurs, onglet des
// réglages, et sont alors gardés dans credits_reglages (clé « offres »).
//   personnes   nombre de codes que permet la formule
//   prix        euros par an, crédits compris
//   credits     crédits compris dans l'année ; la recharge du même rang en donne autant
//   recharge    euros pour ces mêmes crédits, seuls
// Les crédits qui restent à la fin de l'année sont gardés. Le paiement se fait hors du site : l'administrateur l'enregistre.
import { ajouterAchat, lireReglagesCredits, preparerCredits } from "./credits.js";
import { etatAbonnement } from "./acces-testeurs.js";
import { DUREE_COMPTE } from "./testeurs.js";

export const OFFRES_DEPART = [
  { personnes: 10, prix: 229, credits: 400, recharge: 49 },
  { personnes: 30, prix: 319, credits: 1200, recharge: 139 },
  { personnes: 75, prix: 619, credits: 3000, recharge: 319 },
  { personnes: 200, prix: 1279, credits: 8000, recharge: 799 },
];
const LIMITES = { personnes: 300, prix: 100000, credits: 100000, recharge: 100000 };

/** Offres reçues ou enregistrées, triées par taille ; null si une valeur ne va pas. */
export function validerOffres(liste) {
  if (!Array.isArray(liste) || !liste.length || liste.length > 10) return null;
  const offres = liste.map((o) => Object.fromEntries(Object.keys(LIMITES).map((c) => [c, o && o[c]])));
  if (offres.some((o) => Object.entries(LIMITES).some(([c, max]) => !Number.isInteger(o[c]) || o[c] < 1 || o[c] > max))) return null;
  if (new Set(offres.map((o) => o.personnes)).size < offres.length) return null;
  return offres.sort((a, b) => a.personnes - b.personnes);
}

export async function lireOffres(db) {
  await preparerCredits(db);
  const l = await db.prepare("SELECT valeur FROM credits_reglages WHERE cle = 'offres'").first();
  try { return validerOffres(JSON.parse(l.valeur)) || OFFRES_DEPART; } catch { return OFFRES_DEPART; }
}

export async function enregistrerOffres(db, liste) {
  const offres = validerOffres(liste);
  if (offres) await db.prepare("INSERT OR REPLACE INTO credits_reglages (cle, valeur) VALUES ('offres', ?)").bind(JSON.stringify(offres)).run();
  return offres;
}

/** Un an après la fin actuelle si l'abonnement court encore (ou vient de finir), sinon un an à partir d'aujourd'hui. */
export function finSuivante(etablissement, aujourdhui = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date())) {
  const depart = etablissement.jusqu && etatAbonnement(etablissement) !== "arret" ? etablissement.jusqu : aujourdhui;
  const d = new Date(depart + "T12:00:00Z");
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Paiement reçu, enregistré par l'administrateur : une année (date et crédits compris) ou une recharge (crédits seuls).
 * demande : identifiant donné par la page ; le même envoi répété ne compte qu'une fois, pour la date comme pour les crédits.
 */
export async function enregistrerPaiement(env, email, { genre, personnes, demande }) {
  const offre = (await lireOffres(env.BUDGET)).find((o) => o.personnes === personnes);
  if (!offre) return { statut: 400, erreur: "offre" };
  const cle = "utilisateur:" + email;
  const compte = await env.TESTEURS.get(cle, { type: "json" });
  if (!compte) return { statut: 409, erreur: "sans_compte" };
  if (genre === "recharge" && !compte.etablissement) return { statut: 409, erreur: "pas_etablissement" };
  if (genre === "annee" && !(compte.etablissement && compte.etablissement.paiement === demande)) {
    const e = compte.etablissement || { depuis: new Date().toISOString() };
    compte.etablissement = { ...e, jusqu: finSuivante(e), personnes, paiement: demande };
    await env.TESTEURS.put(cle, JSON.stringify(compte), { expirationTtl: DUREE_COMPTE });
  }
  const { inscription } = await lireReglagesCredits(env.BUDGET);
  await ajouterAchat(env.BUDGET, { id: demande, compte: email, credits: offre.credits, gratuits: inscription, note: genre === "annee" ? `Année, jusqu'à ${personnes} personnes, ${offre.prix} €` : `Recharge, ${offre.recharge} €` });
  return { etablissement: compte.etablissement, credits: offre.credits };
}
