// Offres des comptes établissement (logiciel PC) : un seul prix par an, crédits compris, et des recharges à tout moment.
//
// Packs vendus aux particuliers par carte sur « Mon compte » : lirePacks(), à lire par la vente en ligne au moment du paiement.
//
// Montants validés par Arnaud le 28/12/2026. Ils se changent dans /admin/utilisateurs, onglet des
// réglages, et sont alors gardés dans credits_reglages (clés « offres » et « packs »).
//   personnes   nombre de codes que permet la formule
//   prix        euros par an, crédits compris
//   credits     crédits compris dans l'année ; la recharge du même rang en donne autant
//   recharge    euros pour ces mêmes crédits, seuls
// Les crédits qui restent à la fin de l'année sont gardés. Le paiement se fait hors du site : l'administrateur l'enregistre.
import { adressesDepart } from "./adresses-pro.js";
import { ajouterAchat, lireReglagesCredits, preparerCredits } from "./credits.js";
import { DELAI_ABONNEMENT_JOURS, etatAbonnement } from "./acces-testeurs.js";
import { DUREE_COMPTE } from "./testeurs.js";

export const OFFRES_DEPART = [
  { personnes: 10, prix: 229, credits: 400, recharge: 49 },
  { personnes: 30, prix: 319, credits: 1200, recharge: 139 },
  { personnes: 75, prix: 619, credits: 3000, recharge: 319 },
  { personnes: 200, prix: 1279, credits: 8000, recharge: 799 },
];
/** centimes : prix du pack ; l'application Android a ses propres prix, réglés dans la Play Console. */
export const PACKS_DEPART = [
  { id: "carte_3", credits: 3, centimes: 99 },
  { id: "carte_16", credits: 16, centimes: 399 },
  { id: "carte_60", credits: 60, centimes: 999 },
  { id: "carte_180", credits: 180, centimes: 2499 },
];
const LIMITES = { personnes: 300, prix: 100000, credits: 100000, recharge: 100000 };
const EN_EUROS = ["prix", "recharge"]; // centimes admis

/** Offres reçues ou enregistrées, triées par taille ; null si une valeur ne va pas. */
export function validerOffres(liste) {
  if (!Array.isArray(liste) || !liste.length || liste.length > 10) return null;
  const offres = liste.map((o) => Object.fromEntries(Object.keys(LIMITES).map((c) => [c, o && o[c]])));
  const juste = (c, v) => (EN_EUROS.includes(c) ? Number.isFinite(v) && v === Math.round(v * 100) / 100 : Number.isInteger(v));
  if (offres.some((o) => Object.entries(LIMITES).some(([c, max]) => !juste(c, o[c]) || o[c] < 1 || o[c] > max))) return null;
  if (new Set(offres.map((o) => o.personnes)).size < offres.length) return null;
  return offres.sort((a, b) => a.personnes - b.personnes);
}

/** Packs reçus ou enregistrés : toujours les mêmes identifiants, au moins 50 centimes (minimum de Stripe) ; null si une valeur ne va pas. */
export function validerPacks(liste) {
  if (!Array.isArray(liste) || liste.length !== PACKS_DEPART.length) return null;
  const packs = PACKS_DEPART.map(({ id }) => {
    const { credits, centimes } = liste.find((p) => p && p.id === id) || {};
    return { id, credits, centimes };
  });
  const juste = (v, min) => Number.isInteger(v) && v >= min && v <= 100000;
  return packs.every((p) => juste(p.credits, 1) && juste(p.centimes, 50)) ? packs : null;
}

async function lire(db, cle, valider, depart) {
  await preparerCredits(db);
  const l = await db.prepare("SELECT valeur FROM credits_reglages WHERE cle = ?").bind(cle).first();
  try { return valider(JSON.parse(l.valeur)) || depart; } catch { return depart; }
}
async function enregistrer(db, cle, valeur) {
  if (valeur) await db.prepare("INSERT OR REPLACE INTO credits_reglages (cle, valeur) VALUES (?, ?)").bind(cle, JSON.stringify(valeur)).run();
  return valeur;
}
export const lireOffres = (db) => lire(db, "offres", validerOffres, OFFRES_DEPART);
export const enregistrerOffres = (db, liste) => enregistrer(db, "offres", validerOffres(liste));
export const lirePacks = (db) => lire(db, "packs", validerPacks, PACKS_DEPART);
export const enregistrerPacks = (db, liste) => enregistrer(db, "packs", validerPacks(liste));

/** Les prix ne sortent sur les pages publiques que si l'administrateur l'a décidé ; non par défaut. */
export const lirePrixPublics = (db) => lire(db, "prix_publics", (v) => v === true, false);
export const enregistrerPrixPublics = async (db, actif) => {
  await db.prepare("INSERT OR REPLACE INTO credits_reglages (cle, valeur) VALUES ('prix_publics', ?)").bind(JSON.stringify(actif)).run();
  return actif;
};

/** « 229 € » ou « 229,50 € ». */
const euros = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ",")) + " €";

/** Un an après la fin actuelle si l'abonnement court encore (ou vient de finir), sinon un an à partir d'aujourd'hui. */
export function finSuivante(etablissement, aujourdhui = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date())) {
  const depart = etablissement.jusqu && etatAbonnement(etablissement) !== "arret" ? etablissement.jusqu : aujourdhui;
  const d = new Date(depart + "T12:00:00Z");
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Ouvre le compte établissement, ou le prolonge, d'une année payée. Ne donne pas de crédits.
 * paiement : identifiant du paiement ; le même, reçu plusieurs fois et même après d'autres, ne compte qu'une année.
 * Rend { etablissement }, ou { erreur: "sans_compte" }. Les formules ne sont pas relues : ce qui est payé est dû, même si elles ont changé.
 */
export async function ouvrirAnnee(env, email, { personnes, paiement }) {
  if (!Number.isInteger(personnes) || personnes < 1 || !paiement) throw new Error("ouvrirAnnee : personnes ou paiement absent");
  const cle = "utilisateur:" + email;
  const compte = await env.TESTEURS.get(cle, { type: "json" });
  if (!compte) return { erreur: "sans_compte" };
  const e = compte.etablissement, connus = compte.annees_payees || (e && e.paiement ? [e.paiement] : []);
  if (!connus.includes(paiement)) {
    const attente = compte.demande_etablissement; // faite par le directeur (etablissement.js)
    const base = e || { depuis: new Date().toISOString(), ...(attente && { nom: attente.nom }), ...adressesDepart(email, compte) };
    delete compte.demande_etablissement;
    compte.etablissement = { ...base, jusqu: finSuivante(base), personnes, paiement };
    compte.annees_payees = [...connus, paiement]; // hors de « etablissement » : gardé si l'administrateur ferme puis rouvre le compte
    await env.TESTEURS.put(cle, JSON.stringify(compte), { expirationTtl: DUREE_COMPTE });
  }
  return { etablissement: compte.etablissement || null };
}

/**
 * Paiement reçu, enregistré par l'administrateur : une année (date et crédits compris) ou une recharge (crédits seuls).
 * demande : identifiant donné par la page ; le même envoi répété ne compte qu'une fois, pour la date comme pour les crédits.
 */
export async function enregistrerPaiement(env, email, { genre, personnes, demande }) {
  const offre = (await lireOffres(env.BUDGET)).find((o) => o.personnes === personnes);
  if (!offre) return { statut: 400, erreur: "offre" };
  let compte = await env.TESTEURS.get("utilisateur:" + email, { type: "json" });
  if (!compte) return { statut: 409, erreur: "sans_compte" };
  if (genre === "recharge" && !compte.etablissement) return { statut: 409, erreur: "pas_etablissement" };
  if (genre === "annee") compte = await ouvrirAnnee(env, email, { personnes, paiement: demande });
  if (compte.erreur) return { statut: 409, erreur: compte.erreur };
  const { inscription } = await lireReglagesCredits(env.BUDGET);
  await ajouterAchat(env.BUDGET, { id: demande, compte: email, credits: offre.credits, gratuits: inscription, note: genre === "annee" ? `Année, jusqu'à ${personnes} personnes, ${euros(offre.prix)}` : `Recharge, ${euros(offre.recharge)}` });
  return { etablissement: compte.etablissement, credits: offre.credits };
}

/** Année remboursée : la date recule d'un an. Si elle retombe sur le jour de l'ouverture, il n'y avait rien avant : l'accès s'arrête tout de suite. */
export async function annulerAnnee(env, email, { paiement, jour, personnes }) {
  const cle = "utilisateur:" + email, compte = await env.TESTEURS.get(cle, { type: "json" }), e = compte && compte.etablissement;
  if (!e || !e.jusqu || e.annule === paiement) return;
  const d = new Date(e.jusqu + "T12:00:00Z");
  d.setUTCFullYear(d.getUTCFullYear() - 1);
  let jusqu = d.toISOString().slice(0, 10);
  if (jusqu <= jour) jusqu = new Date(Date.parse(jour + "T12:00:00Z") - (DELAI_ABONNEMENT_JOURS + 2) * 86400000).toISOString().slice(0, 10);
  // Le nombre de personnes d'avant ne revient que si aucune autre année n'a été payée depuis.
  compte.etablissement = { ...e, jusqu, annule: paiement, ...(e.paiement === paiement && personnes && { personnes }) };
  await env.TESTEURS.put(cle, JSON.stringify(compte), { expirationTtl: DUREE_COMPTE });
}
