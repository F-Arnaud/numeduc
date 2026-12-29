// Devis fait par le directeur lui-même, depuis le compte de son établissement (ouvert, ou en attente de paiement).
//
//   GET  /api/compte/devis              ce qui se vend à un établissement, ses dernières coordonnées et ses devis
//   POST /api/compte/devis              { produit, client } : crée le devis et rend son numéro
//   GET  /api/compte/devis/pdf?numero=  le PDF
//
// Même moteur et même suivi que /admin/devis (src/devis.js). La personne choisit un produit, jamais un prix : il vient des réglages de
// l'admin (src/offres.js). Le devis est figé dès sa création, et son prix tient jusqu'à sa date de validité.
// Un enseignant connecté avec un code n'y a pas accès (compteReconnu l'ignore), ni un compte personnel.
//
// DEVIS_DIRECTEUR = "oui" (wrangler.jsonc) ouvre ces adresses.
import { compteReconnu } from "./acces-testeurs.js";
import { creerDevis, euros, jourParis, lireDevis, lireEnvoye, lirePrestataire, preparerDevis, reponseDevis } from "./devis.js";
import { lireReglagesCredits } from "./credits.js";
import { contenuOffre } from "./inclus.js";
import { lireOffres } from "./offres.js";
import { json, memeOrigine, nettoie } from "./testeurs.js";

const DEVIS_PAR_JOUR = 20;
const VALIDITE_JOURS = 30;
const conditions = (env) => `Paiement par carte${env.VIREMENT === "oui" ? " ou virement" : ""} depuis votre compte sur numeduc.fr.`;
const OBLIGATOIRES = { nom: "le nom de l’établissement", directeur: "le nom de la direction", adresse: "l’adresse", cp: "le code postal", ville: "la ville", siret: "le SIRET" };

const nombre = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, " ");
/** Une recharge s'ajoute à une année payée : elle n'est pas proposée tant que le compte n'est pas ouvert. */
export async function produitsEtablissement(env, fiche) {
  const offres = await lireOffres(env.BUDGET);
  return [
    ...offres.map((o) => ({ id: "annee_" + o.personnes, nom: `Compte établissement NumEduc, 1 an, jusqu’à ${o.personnes} personnes`, detail: nombre(o.credits) + " crédits compris", unite: "", personnes: o.personnes, credits: o.credits, centimes: Math.round(o.prix * 100) })),
    ...(fiche.etablissement ? offres : []).map((o) => ({ id: "recharge_" + o.personnes, nom: `Recharge de ${nombre(o.credits)} crédits NumEduc`, detail: "", unite: "", personnes: o.personnes, credits: o.credits, centimes: Math.round(o.recharge * 100) })),
  ];
}

const perime = (d) => d.donnees.validite < jourParis();
const payable = (d) => d.statut === "envoye" && !!d.donnees.produit && !perime(d);
async function devisDuCompte(db, email) {
  const { results } = await db.prepare("SELECT numero, statut, cree, centimes, donnees FROM devis WHERE json_extract(donnees, '$.compte') = ? AND statut <> 'brouillon' ORDER BY cree DESC, numero DESC LIMIT 100").bind(email).all();
  return results.map((d) => ({ ...d, donnees: JSON.parse(d.donnees) }));
}

/** Pour le paiement en ligne : ce que ce compte peut régler avec ce devis ; null s'il est périmé, déjà réglé, refusé ou à un autre. */
export async function devisAPayer(env, email, numero) {
  await preparerDevis(env.BUDGET);
  const d = await lireEnvoye(env.BUDGET, numero);
  if (!d || d.donnees.compte !== email || !payable(d)) return null;
  const { produit, client } = d.donnees;
  return { numero: d.numero, produit: produit.id, personnes: produit.personnes, credits: produit.credits, centimes: d.centimes, client };
}
/** À placer dans la transaction de l'achat. Un devis payé compte comme accepté, même classé refusé entre-temps : il ne s'efface pas. */
export const marquerDevisPaye = (db, numero) => db.prepare("UPDATE devis SET statut = 'accepte', modifie = ? WHERE numero = ? AND statut <> 'accepte'").bind(new Date().toISOString(), numero);

async function creer(env, email, fiche, corps) {
  const db = env.BUDGET;
  const produit = (await produitsEtablissement(env, fiche)).find((p) => p.id === corps.produit);
  if (!produit) return json({ erreur: "produit", champ: "produit", message: "Choisissez une formule ou une recharge de la liste." }, 400);
  const recu = corps.client && typeof corps.client === "object" ? corps.client : {};
  if (!["scolaire", "medicosocial"].includes(recu.genre)) return json({ erreur: "champ", champ: "genre", message: "Indiquez si l’établissement est scolaire ou médico-social." }, 400);
  const manque = Object.keys(OBLIGATOIRES).find((c) => !nettoie(recu[c], 150));
  if (manque) return json({ erreur: "champ", champ: manque, message: `Indiquez ${OBLIGATOIRES[manque]}.` }, 400);
  const prestataire = await lirePrestataire(env);
  if (!prestataire.adresse && env.APERCU !== "oui") return json({ erreur: "indisponible", message: "Le devis n’est pas disponible pour le moment. Écrivez-nous depuis la page Contact." }, 503);

  const fin = new Date(jourParis() + "T12:00:00Z");
  fin.setUTCDate(fin.getUTCDate() + VALIDITE_JOURS);
  const lu = lireDevis({
    client: { ...recu, type: "etablissement", email }, objet: produit.nom, date: jourParis(), validite: fin.toISOString().slice(0, 10), conditions: conditions(env),
    lignes: [{ designation: produit.nom, detail: produit.detail, quantite: 1, unite: produit.unite, centimes: produit.centimes }],
  });
  if (lu.message) return json({ erreur: "champ", champ: lu.champ.replace(/^c-/, ""), message: lu.message }, 400);
  lu.donnees.compte = email;
  lu.donnees.inclus = contenuOffre({ genre: produit.id.split("_")[0], personnes: produit.personnes, credits: produit.credits }, await lireReglagesCredits(env.BUDGET));
  lu.donnees.produit = { id: produit.id, personnes: produit.personnes, credits: produit.credits };

  // Le même devis redemandé le même jour garde son numéro.
  const octets = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([lu.donnees, lu.centimes])));
  const demande = "directeur:" + Array.from(new Uint8Array(octets), (b) => b.toString(16).padStart(2, "0")).join("");
  const deja = await db.prepare("SELECT numero, statut FROM devis WHERE demande = ?").bind(demande).first();
  if (deja && deja.statut === "envoye") return json({ numero: deja.numero });
  const { n } = await db.prepare("SELECT COUNT(*) AS n FROM devis WHERE json_extract(donnees, '$.compte') = ? AND cree > ?").bind(email, new Date(Date.now() - 86400000).toISOString()).first();
  if (n >= DEVIS_PAR_JOUR) return json({ erreur: "trop", message: "Vous avez déjà fait beaucoup de devis aujourd’hui. Réessayez demain." }, 429);
  return json({ numero: await creerDevis(env, { demande: deja ? crypto.randomUUID() : demande, ...lu, envoye: true }) });
}

export async function handleDevisEtablissement(request, env, url) {
  if (env.DEVIS_DIRECTEUR !== "oui") return json({ erreur: "inconnu" }, 404);
  if (!env.BUDGET || !env.TESTEURS) return json({ erreur: "base_absente" }, 503);
  if (!memeOrigine(request)) return json({ erreur: "origine" }, 403);
  const email = await compteReconnu(request, env.TESTEURS);
  const fiche = email && (await env.TESTEURS.get("utilisateur:" + email, { type: "json" }));
  if (!fiche) return json({ erreur: "non_connecte", message: "Connectez-vous d’abord à votre compte NumEduc." }, 401);
  const etablissement = fiche.etablissement || fiche.demande_etablissement;
  if (!etablissement) return json({ erreur: "pas_etablissement", message: "Les devis sont réservés aux comptes établissement." }, 403);
  const db = env.BUDGET, action = url.pathname.slice("/api/compte/devis".length);
  await preparerDevis(db);

  if (request.method === "GET" && action === "/pdf") {
    const d = await lireEnvoye(db, url.searchParams.get("numero"));
    return d && d.donnees.compte === email ? reponseDevis(d) : json({ erreur: "inconnu", message: "Ce devis n’existe pas." }, 404);
  }
  if (action) return json({ erreur: "inconnu" }, 404);
  if (request.method === "GET") {
    const [produits, devis] = await Promise.all([produitsEtablissement(env, fiche), devisDuCompte(db, email)]);
    const { type: _type, email: _email, engagement: _engagement, ...dernier } = devis.length ? devis[0].donnees.client : { nom: etablissement.nom || "", directeur: `${fiche.prenom || ""} ${fiche.nom || ""}`.trim() };
    return json({
      ouvert: true, produits: produits.map((p) => ({ ...p, prix: euros(p.centimes) })), client: dernier,
      devis: devis.map((d) => ({ numero: d.numero, date: d.donnees.date, validite: d.donnees.validite, statut: d.statut, objet: d.donnees.objet, centimes: d.centimes, payable: payable(d) })),
    });
  }
  if (request.method !== "POST") return json({ erreur: "methode" }, 405);
  let corps;
  try { corps = await request.json(); } catch { corps = null; }
  if (!corps || typeof corps !== "object") return json({ erreur: "json" }, 400);
  return creer(env, email, fiche, corps);
}
