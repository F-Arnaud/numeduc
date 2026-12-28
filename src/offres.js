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
// Les crédits qui restent à la fin de l'année sont gardés. Le directeur paie sur le site (achats-stripe.js), ou
// l'administrateur enregistre un paiement reçu autrement.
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
  return ansPlus(depart, 1);
}

const ansPlus = (jour, n) => { const d = new Date(jour + "T12:00:00Z"); d.setUTCFullYear(d.getUTCFullYear() + n); return d.toISOString().slice(0, 10); };

/** Ouvre le compte établissement, ou le prolonge d'un an. Le même paiement répété ne prolonge qu'une fois. Rend l'établissement, ou null sans compte. */
export async function ouvrirAnnee(env, email, { personnes, paiement }) {
  const cle = "utilisateur:" + email, compte = await env.TESTEURS.get(cle, { type: "json" });
  if (!compte) return null;
  if (compte.etablissement && compte.etablissement.paiement === paiement) return compte.etablissement;
  const attente = compte.demande_etablissement; // faite par le directeur (etablissement.js)
  const e = compte.etablissement || { depuis: new Date().toISOString(), ...(attente && { nom: attente.nom }) };
  delete compte.demande_etablissement;
  compte.etablissement = { ...e, jusqu: finSuivante(e), personnes, paiement, ...(e.personnes && { personnes_avant: e.personnes }) };
  await env.TESTEURS.put(cle, JSON.stringify(compte), { expirationTtl: DUREE_COMPTE });
  return compte.etablissement;
}

/** Année remboursée : la date recule d'un an. Si elle retombe sur le jour du paiement, il n'y avait rien avant : l'accès s'arrête tout de suite. */
export async function annulerAnnee(env, email, { paiement, jour }) {
  const cle = "utilisateur:" + email, compte = await env.TESTEURS.get(cle, { type: "json" }), e = compte && compte.etablissement;
  if (!e || !e.jusqu || e.annule === paiement) return;
  let jusqu = ansPlus(e.jusqu, -1);
  if (jusqu <= jour) jusqu = new Date(Date.parse(jour + "T12:00:00Z") - (DELAI_ABONNEMENT_JOURS + 2) * 86400000).toISOString().slice(0, 10);
  compte.etablissement = { ...e, jusqu, annule: paiement, ...(e.paiement === paiement && e.personnes_avant && { personnes: e.personnes_avant }) };
  await env.TESTEURS.put(cle, JSON.stringify(compte), { expirationTtl: DUREE_COMPTE });
}

/**
 * Paiement reçu, enregistré par l'administrateur : une année (date et crédits compris) ou une recharge (crédits seuls).
 * demande : identifiant donné par la page ; le même envoi répété ne compte qu'une fois, pour la date comme pour les crédits.
 */
export async function enregistrerPaiement(env, email, { genre, personnes, demande }) {
  const offre = (await lireOffres(env.BUDGET)).find((o) => o.personnes === personnes);
  if (!offre) return { statut: 400, erreur: "offre" };
  const compte = await env.TESTEURS.get("utilisateur:" + email, { type: "json" });
  if (!compte) return { statut: 409, erreur: "sans_compte" };
  if (genre === "recharge" && !compte.etablissement) return { statut: 409, erreur: "pas_etablissement" };
  const etablissement = genre === "annee" ? await ouvrirAnnee(env, email, { personnes, paiement: demande }) : compte.etablissement;
  const { inscription } = await lireReglagesCredits(env.BUDGET);
  await ajouterAchat(env.BUDGET, { id: demande, compte: email, credits: offre.credits, gratuits: inscription, note: genre === "annee" ? `Année, jusqu'à ${personnes} personnes, ${euros(offre.prix)}` : `Recharge, ${euros(offre.recharge)}` });
  return { etablissement, credits: offre.credits };
}
