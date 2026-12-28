// Ouverture d'un compte établissement par le directeur, formules affichées par les pages, et téléchargement du logiciel PC.
//
//   GET  /api/offres                      public : formules et crédits d'une création, tels que réglés dans l'admin ; prix et recharge
//                                         seulement si l'administrateur les a rendus publics
//   GET  /api/compte/etablissement        { etat: "aucun" | "attente" | "actif", nom, personnes, facturation }
//   POST /api/compte/etablissement        { nom, personnes, facturation } : enregistre la demande, ou la corrige ; compte
//                                         déjà ouvert : ne corrige que facturation. Refus : { champ, message }
//   GET  /api/compte/logiciel             fichiers à télécharger, pour un compte établissement et ses utilisateurs
//
// Une demande est gardée à part, dans fiche.demande_etablissement { nom, personnes, le } : elle ne donne ni code ni crédit, car tout le
// reste du site ne regarde que fiche.etablissement. C'est le paiement qui ouvre le compte (ouvrirAnnee, offres.js).
//
// fiche.facturation : informations légales du devis et de la facture, visibles du directeur et de l'administrateur seulement.
//   { categorie, nom, siret, attention (directeur), email, adresse, complement, cp, ville, service, engagement, tva, reference }
import { lireAcheteur } from "./acheteur.js";
import { compteReconnu, etatAbonnement, posteReconnu } from "./acces-testeurs.js";
import { lireReglagesCredits } from "./credits.js";
import { lireOffres, lirePrixPublics } from "./offres.js";
import { sendMail } from "./contact.js";
import { DUREE_COMPTE, emailValide, json, memeOrigine, nettoie } from "./testeurs.js";

export async function handleOffres(request, env) {
  if (request.method !== "GET") return json({ erreur: "methode" }, 405);
  if (!env.BUDGET) return json({ erreur: "base_absente" }, 503);
  const offres = await lireOffres(env.BUDGET); // prépare aussi les tables lues ensuite
  const { prix, nom } = await lireReglagesCredits(env.BUDGET);
  const prix_affiches = await lirePrixPublics(env.BUDGET);
  const visibles = prix_affiches ? offres : offres.map(({ personnes, credits }) => ({ personnes, credits }));
  const res = json({ offres: visibles, prix_affiches, creations: prix, nom_credits: nom, paiement_en_ligne: false });
  res.headers.set("Cache-Control", "public, max-age=300");
  return res;
}

function etat(fiche) {
  const e = fiche.etablissement, d = fiche.demande_etablissement;
  if (e) return { etat: "actif", nom: e.nom || "", personnes: e.personnes || null };
  return d ? { etat: "attente", nom: d.nom, personnes: d.personnes } : { etat: "aucun" };
}

// Une ligne à ajouter pour ouvrir l'offre à d'autres structures.
export const CATEGORIES = { scolaire: "Établissement scolaire", medicosocial: "Établissement médico-social" };

/**
 * Informations légales reprises sur le devis et la facture : { facturation }, ou { champ, message } pour le premier champ à corriger.
 * attention : nom du directeur ; email : adresse écrite sur ces documents, celle du compte par défaut.
 */
export function lireFacturation(recu, compte) {
  const r = recu && typeof recu === "object" ? recu : {};
  if (!Object.hasOwn(CATEGORIES, r.categorie)) return { champ: "categorie", message: "Choisissez le type de votre établissement." };
  const { acheteur, ...refus } = lireAcheteur({ ...r, type: "etablissement" });
  if (!acheteur) return refus;
  if (!acheteur.attention) return { champ: "attention", message: "Indiquez le nom du directeur ou de la directrice." };
  const email = nettoie(r.email, 254).toLowerCase() || compte;
  if (!emailValide(email)) return { champ: "email", message: "Cette adresse e-mail n’est pas valable." };
  const { type: _type, ...champs } = acheteur;
  return { facturation: { categorie: r.categorie, ...champs, email } };
}

/** L'administrateur doit savoir qu'un paiement est attendu. Un envoi raté ne perd pas la demande : elle est déjà enregistrée. */
async function prevenir(env, email, { nom, personnes }, offre, f) {
  if (!env.CONTACT_TO) return;
  try {
    await sendMail(env, {
      to: env.CONTACT_TO,
      from: { email: env.CONTACT_FROM || "contact@numeduc.fr", name: "NumEduc" },
      replyTo: email,
      subject: "NumEduc – demande de compte établissement",
      text: [
        `Établissement : ${nom}`,
        `Compte : ${email}`,
        `Formule : jusqu'à ${personnes} personnes, ${offre.prix} € par an, ${offre.credits} crédits compris`,
        ...(f ? ["", CATEGORIES[f.categorie], f.nom, `SIRET : ${f.siret}`, `Direction : ${f.attention}, ${f.email}`, [f.adresse, f.complement, `${f.cp} ${f.ville}`].filter(Boolean).join(", ")] : []),
        "",
        "Le compte n'a ni code ni crédit tant que l'année payée n'est pas enregistrée :",
        "https://numeduc.fr/admin/utilisateurs",
      ].join("\n"),
    });
  } catch (e) {
    console.error("etablissement: envoi impossible", e && (e.code || e.message));
  }
}

const reponse = (fiche) => ({ ...etat(fiche), ...(fiche.facturation && { facturation: fiche.facturation }) });

export async function handleEtablissement(request, env) {
  const kv = env.TESTEURS;
  if (!memeOrigine(request)) return json({ erreur: "origine" }, 403);
  const email = await compteReconnu(request, kv);
  const cle = "utilisateur:" + email;
  const fiche = email && (await kv.get(cle, { type: "json" }));
  if (!fiche) return json({ erreur: "non_connecte", message: "Connectez-vous d’abord à votre compte NumEduc." }, 401);
  if (request.method === "GET") return json(reponse(fiche));
  if (request.method !== "POST") return json({ erreur: "methode" }, 405);
  if (!env.BUDGET) return json({ erreur: "base_absente" }, 503);
  const corps = (await request.json().catch(() => null)) || {};
  // Sans facturation : ancienne page, encore en ligne le temps que le formulaire complet la remplace.
  const { facturation, ...refus } = corps.facturation === undefined ? {} : lireFacturation(corps.facturation, email);
  if (refus.champ) return json({ erreur: "facturation", ...refus }, 400);
  if (fiche.etablissement) {
    // Compte déjà ouvert : seules les informations légales se corrigent ici ; la formule ne change qu'avec un paiement.
    if (!facturation) return json({ erreur: "deja_actif", message: "Votre compte établissement est déjà ouvert." }, 409);
    fiche.facturation = facturation;
    await kv.put(cle, JSON.stringify(fiche), { expirationTtl: DUREE_COMPTE });
    return json(reponse(fiche));
  }
  const nom = nettoie(corps.nom, 80) || (facturation ? facturation.nom.slice(0, 80) : "");
  if (!nom) return json({ erreur: "nom", champ: "nom", message: "Indiquez le nom de votre établissement." }, 400);
  const offre = (await lireOffres(env.BUDGET)).find((o) => o.personnes === corps.personnes);
  if (!offre) return json({ erreur: "offre", champ: "personnes", message: "Choisissez une formule de la liste." }, 400);
  const avant = fiche.demande_etablissement;
  const change = facturation && JSON.stringify(facturation) !== JSON.stringify(fiche.facturation);
  if (!avant || avant.nom !== nom || avant.personnes !== offre.personnes || change) {
    if (facturation) fiche.facturation = facturation;
    fiche.demande_etablissement = { nom, personnes: offre.personnes, le: avant ? avant.le : new Date().toISOString() };
    await kv.put(cle, JSON.stringify(fiche), { expirationTtl: DUREE_COMPTE });
    // Un seul message par heure et par compte, même si la demande est corrigée plusieurs fois.
    if (!(await kv.get("envoi-demande:" + email))) {
      await kv.put("envoi-demande:" + email, "1", { expirationTtl: 3600 });
      await prevenir(env, email, fiche.demande_etablissement, offre, fiche.facturation);
    }
  }
  return json(reponse(fiche));
}

/**
 * Fichiers de public/logiciel/, préparés par « npm run publication » du dépôt numeduc_logiciel. Les logiciels installés y lisent leurs mises
 * à jour sans être connectés : les fichiers restent donc publics, et seule leur adresse est réservée ici aux comptes concernés.
 */
export async function handleLogiciel(request, env) {
  if (request.method !== "GET") return json({ erreur: "methode" }, 405);
  const kv = env.TESTEURS;
  const email = await compteReconnu(request, kv);
  const poste = email ? null : await posteReconnu(request, kv);
  if (!email && !poste) return json({ erreur: "non_connecte" }, 401);
  const { etablissement } = (email && (await kv.get("utilisateur:" + email, { type: "json" }))) || {};
  if (poste ? poste.arret : !etablissement || etatAbonnement(etablissement) === "arret") return json({ acces: false, disponible: false, version: "", fichiers: [] });
  const res = await env.ASSETS.fetch(new Request(new URL("/logiciel/latest.json", request.url)));
  const { version } = res.ok ? await res.json().catch(() => ({})) : {};
  if (!/^\d+\.\d+\.\d+$/.test(version || "")) return json({ acces: true, disponible: false, version: "", fichiers: [] });
  const fichier = (format, fin) => ({ format, adresse: `https://numeduc.fr/logiciel/NumEduc_${version}_x64${fin}` });
  // Le .msi s'adresse au service informatique : le directeur seul le voit.
  return json({ acces: true, disponible: true, version, fichiers: [fichier("exe", "-setup.exe"), ...(poste ? [] : [fichier("msi", "_fr-FR.msi")])] });
}
