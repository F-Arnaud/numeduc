// Crédits achetés par carte sur la page Mon compte, avec la page de paiement de Stripe (Checkout).
// Aucune donnée de carte ne passe par NumEduc.
//
//   1. GET  /api/compte/achats/carte          la vente est-elle ouverte, ce qui est vendu, et les achats déjà faits.
//      Compte personnel : packs, à titre personnel, par carte. Directeur : l'année et les recharges, au nom de l'établissement, par carte ou
//      par virement ; sa demande suffit pour payer l'année. La carte ouvre le compte tout de suite (offres.js, ouvrirAnnee) ; après un
//      virement, il reste fermé jusqu'au bouton « Débloquer » de /admin/utilisateurs.
//      Un enseignant connecté avec le code de son établissement ne voit et n'achète rien (compteReconnu l'ignore). Prix lus dans les réglages de l'admin (src/offres.js).
//   2. POST /api/compte/achats/carte { produit, acheteur, accord } crée le paiement chez Stripe et rend l'adresse de sa page.
//   3. La personne paie chez Stripe, puis revient sur /mon-compte?achat=fait&session=…
//   4. Les crédits et la facture arrivent par deux chemins, sans jamais compter double (même identifiant d'achat) :
//      - POST /api/stripe/webhook : Stripe prévient le site, même si la personne a fermé la page ;
//      - POST /api/compte/achats/carte/retour { session } : au retour, le site demande lui-même à Stripe si c'est payé.
//   5. GET  /api/compte/achats/carte/facture?numero=… : la facture ou l'avoir, en PDF (src/factures.js).
//   6. POST /api/compte/achats/carte/retractation { achat } : un particulier renonce à son achat dans les 14 jours. Les crédits
//      non utilisés sont retirés et remboursés, au prix payé ; un avoir est créé. Stripe en panne : repris toutes les heures.
//   7. Remboursement total fait depuis Stripe, ou contestation perdue : crédits retirés, sans passer sous zéro, et avoir.
//      Remboursement partiel fait depuis Stripe : rien n'est automatique, ni les crédits ni l'avoir.
//
// La vente demande VENTE_CARTE = "oui" (wrangler.jsonc) et des secrets Cloudflare :
//   STRIPE_SECRET_KEY      de préférence une clé limitée (rk_…) : Checkout Sessions et Refunds en écriture, rien d'autre. De test sur test.numeduc.fr, réelle sur numeduc.fr : l'inverse
//                          laisse la vente fermée.
//   STRIPE_WEBHOOK_SECRET  secret de signature (whsec_…) de la destination d'événements /api/stripe/webhook, qui écoute
//                          checkout.session.completed, checkout.session.async_payment_succeeded, charge.refunded et
//                          charge.dispute.closed.
//   MEDIATEUR              facultatif, lignes séparées par « | » : ajouté aux conditions de vente et au mail d'achat s'il est posé.
// VIREMENT = "oui" (wrangler.jsonc) propose aussi le virement aux établissements.
// L'adresse et le téléphone se saisissent dans /admin/devis (« Mes coordonnées »). Sans adresse, la vente reste fermée
// sur numeduc.fr ; le site de test affiche « à compléter ».
import { compteEnFormation, compteReconnu } from "./acces-testeurs.js";
import { crediterAchat, empreinteCompte, preparerAchats, retirerAchat, signer } from "./achats.js";
import { lireAcheteur } from "./acheteur.js";
import { lireReglagesCredits, preparerCredits } from "./credits.js";
import { PRESENTATION } from "./presentation-pdf.js";
import { creerTableFactures, courriel, ecrireFacture, euros, jourParis, lireCoordonnees, reponsePdf, vendeurActuel } from "./factures.js";
import { contenuOffre } from "./inclus.js";
import { devisAPayer, marquerDevisPaye } from "./devis-etablissement.js";
import { annulerAnnee, lireOffres, lirePacks, ouvrirAnnee } from "./offres.js";
import { preparerDevis } from "./devis.js";
import { DUREE_COMPTE, envoyerMail, json, memeOrigine, tropDeDemandes } from "./testeurs.js";

const API = "https://api.stripe.com/v1";
const VERSION = "2026-12-16.endive";
const SOURCE = "numeduc-credits"; // le compte Stripe peut servir à d'autres ventes : elles sont ignorées ici
const INTEGRATION = "numeduc-credits-qhvzmtbk"; // repère de cette page d'achat dans le tableau de bord Stripe
const SESSION = /^cs_[A-Za-z0-9_]{10,200}$/;
const DEMANDES_PAR_HEURE = 60;
const TOLERANCE_S = 300;
const JOURS_RETRACTATION = 14;
// Le délai est repoussé au jour ouvrable suivant quand il finit un week-end ou un jour férié : trois jours de marge couvrent tous les cas.
const JOURS_ACCEPTES = JOURS_RETRACTATION + 3;
const JOUR_MS = 86400000;
const JOURS_VIREMENT = 75; // après ce délai, Stripe rend un virement qui ne correspond à rien

export const conditionsVisibles = (env) => env.VENTE_CARTE === "oui";
export async function venteOuverte(env) {
  const cle = /^(?:sk|rk)_(test|live)_/.exec(env.STRIPE_SECRET_KEY || ""), essai = env.APERCU === "oui";
  if (!conditionsVisibles(env) || !cle || !env.STRIPE_WEBHOOK_SECRET || (cle[1] === "test") !== essai) return false;
  if (essai) return true;
  return !!(await lireCoordonnees(env.BUDGET)).adresse; // obligatoire sur la facture
}
export const virementPropose = (env) => env.VIREMENT === "oui";
const VIREMENT_FERME = { erreur: "moyen", message: "Le paiement par virement n’est pas encore proposé. Payez par carte." };

async function preparer(db) {
  await preparerAchats(db);
  await preparerDevis(db);
  await creerTableFactures(db).run();
  // Virements « attendu » (annoncés, argent pas encore arrivé) ou « recu » (argent chez Stripe, compte à débloquer par l'administrateur).
  // « infos » : { url, iban, bic, titulaire, reference } donnés par Stripe pour payer. La ligne disparaît quand tout est livré.
  await db.prepare(`CREATE TABLE IF NOT EXISTS virements (id TEXT PRIMARY KEY, compte TEXT NOT NULL, client TEXT NOT NULL, email TEXT NOT NULL, ts TEXT NOT NULL,
    designation TEXT NOT NULL, centimes INTEGER NOT NULL, statut TEXT NOT NULL, recu TEXT NOT NULL DEFAULT '', commande TEXT NOT NULL, infos TEXT NOT NULL DEFAULT '{}')`).run();
}

async function stripe(env, chemin, champs, unique) {
  const res = await fetch(API + chemin, {
    method: champs ? "POST" : "GET",
    headers: { Authorization: "Bearer " + env.STRIPE_SECRET_KEY, "Stripe-Version": VERSION, ...(unique && { "Idempotency-Key": unique }) },
    body: champs && new URLSearchParams(champs),
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Stripe ${res.status} ${(d.error && (d.error.code || d.error.type)) || ""}`);
  return d;
}

/** Compte du directeur, ouvert ou demandé (src/etablissement.js) : il achète pour l'établissement, jamais pour lui. */
const estDirecteur = (fiche) => !!(fiche && (fiche.etablissement || fiche.demande_etablissement));
/** Tant que c'est « non », l'année n'est pas vendue ici : personne ne paie sans que son compte s'ouvre. */
const anneeEnLigne = (env) => env.ANNEE_EN_LIGNE === "oui";
/** Ce que ce compte peut acheter : { id, credits, centimes }, avec genre et personnes pour un établissement. Avant l'ouverture : l'année seulement. */
export async function lireProduits(env, fiche) {
  if (!estDirecteur(fiche)) return lirePacks(env.BUDGET);
  const offres = await lireOffres(env.BUDGET);
  const produits = (genre, prix) => offres.map((o) => ({ id: `${genre}_${o.personnes}`, genre, personnes: o.personnes, credits: o.credits, centimes: Math.round(o[prix] * 100) }));
  return [...(fiche.etablissement ? produits("recharge", "recharge") : []), ...(anneeEnLigne(env) ? produits("annee", "prix") : [])];
}
const nombre = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, " ");
const designer = ({ genre, personnes, credits }, nom) => (genre === "annee" ? `Compte établissement NumEduc, 1 an, jusqu’à ${personnes} personnes` : `${nombre(credits)} ${nom[1]} pour les applications NumEduc`);
const lireFiche = (env, email) => env.TESTEURS.get("utilisateur:" + email, { type: "json" });

/** Client Stripe du compte : un virement en a besoin. Toujours le même, pour garder le même IBAN et retrouver un trop-perçu. */
async function clientStripe(env, email, acheteur) {
  const cle = "utilisateur:" + email, { client_stripe } = (await env.TESTEURS.get(cle, { type: "json" })) || {};
  if (client_stripe) return client_stripe;
  const { id } = await stripe(env, "/customers", { email, name: acheteur.nom, "preferred_locales[0]": "fr", "metadata[source]": SOURCE }, "client-" + (await empreinteCompte(env.TESTEURS, email)));
  const fiche = await env.TESTEURS.get(cle, { type: "json" });
  if (fiche) await env.TESTEURS.put(cle, JSON.stringify({ ...fiche, client_stripe: id }), { expirationTtl: DUREE_COMPTE });
  return id;
}

async function creerPaiement(env, email, produit, acheteur, origine, moyen) {
  const { nom } = await lireReglagesCredits(env.BUDGET);
  const metadata = { source: SOURCE, compte: email, produit: produit.id, credits: String(produit.credits), accord: acheteur.type === "particulier" ? new Date().toISOString() : "", moyen, ...(produit.genre === "annee" && { personnes: String(produit.personnes) }), devis: produit.devis || "" };
  for (const [c, v] of Object.entries(acheteur)) metadata["acheteur_" + c] = v;
  const session = await stripe(env, "/checkout/sessions", {
    mode: "payment",
    locale: "fr",
    ...(moyen === "virement" ? {
      customer: await clientStripe(env, email, acheteur),
      "allowed_payment_method_types[0]": "customer_balance",
      "payment_method_options[customer_balance][funding_type]": "bank_transfer",
      "payment_method_options[customer_balance][bank_transfer][type]": "eu_bank_transfer",
      "payment_method_options[customer_balance][bank_transfer][eu_bank_transfer][country]": "FR",
    } : { "allowed_payment_method_types[0]": "card", customer_email: email }),
    "adaptive_pricing[enabled]": "false",
    origin_context: "web",
    integration_identifier: INTEGRATION,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(produit.centimes),
    "line_items[0][price_data][product_data][name]": produit.genre === "annee" ? `${designer(produit, nom)}, ${nombre(produit.credits)} ${nom[1]} compris` : `${produit.credits} ${nom[1]} NumEduc`,
    "payment_intent_data[receipt_email]": email,
    // L'adresse du compte, et non celle de la page de paiement, décide qui reçoit les crédits.
    ...Object.fromEntries(Object.entries(metadata).filter(([, v]) => v).map(([c, v]) => [`metadata[${c}]`, v])),
    success_url: origine + "/mon-compte?achat=fait&session={CHECKOUT_SESSION_ID}",
    cancel_url: origine + "/mon-compte?achat=annule",
  });
  return session.url;
}

/** Donne les crédits et la facture d'une session payée ; rend { credits, facture }, ou null si elle n'est pas payée ou pas à nous. */
async function crediterSession(env, session, origine, { debloque = false } = {}) {
  const m = session.metadata || {}, credits = Number(m.credits);
  if (m.source !== SOURCE || session.payment_status !== "paid" || !m.compte || !Number.isInteger(credits) || credits <= 0) return null;
  const db = env.BUDGET, id = "stripe:" + session.id, essai = !session.livemode;
  const commande = String(session.payment_intent || ""), centimes = session.amount_total;
  await preparer(db);
  if (!(await db.prepare("SELECT 1 FROM credits_achats WHERE id = ?").bind(id).first())) {
    const compte = await empreinteCompte(env.TESTEURS, m.compte), ts = new Date().toISOString();
    const acheteur = { email: m.compte };
    for (const [c, v] of Object.entries(m)) if (c.startsWith("acheteur_")) acheteur[c.slice(9)] = v;
    const reglages = await lireReglagesCredits(db), { nom } = reglages, personnes = Number(m.personnes) || 0, moyen = m.moyen === "virement" ? "virement" : "carte";
    const designation = designer({ genre: personnes ? "annee" : "", personnes, credits }, nom);
    const fiche = await lireFiche(env, m.compte), ferme = !!fiche && !fiche.etablissement;
    // Règle d'Arnaud (28/12/2026) : payé par virement, un compte reste fermé jusqu'à ce que l'administrateur le débloque. La facture part tout de suite.
    const attente = moyen === "virement" && !!personnes && ferme && !debloque;
    // Avant la transaction : si elle échoue, Stripe renvoie l'événement et la date n'est pas repoussée deux fois.
    const annee = personnes && !attente ? (await ouvrirAnnee(env, m.compte, { personnes, paiement: id })).etablissement : null;
    if (personnes && !fiche && env.CONTACT_TO) await ecrire(env, env.CONTACT_TO, "NumEduc – année payée sans compte", ["Une année a été payée, mais le compte n'existe plus : à rembourser ou à rouvrir.", "", `Paiement : ${commande}`]);
    const donnees = {
      vendeur: await vendeurActuel(env), acheteur, reglement: { ts, reference: commande, moyen }, ...(personnes && { annee: true, avant: (fiche && fiche.etablissement && fiche.etablissement.personnes) || 0 }), ...(attente && { attente: true }), ...(m.devis && { devis: m.devis }),
      designation,
      inclus: contenuOffre({ genre: personnes ? "annee" : acheteur.type === "etablissement" ? "recharge" : "pack", personnes, credits }, reglages),
      detail: personnes ? `${nombre(credits)} ${nom[1]} compris${annee ? `. Accès jusqu’au ${jourParis(annee.jusqu + "T12:00:00Z")}, sans renouvellement automatique` : attente ? ". Accès d’un an à partir de l’ouverture du compte, sans renouvellement automatique" : ""}` : "Service numérique en ligne, sans abonnement ni date limite",
    };
    const ecritures = [ecrireFacture(db, { essai, achat: id, compte, centimes, donnees }), ...(m.devis ? [marquerDevisPaye(db, m.devis)] : [])];
    if (attente) {
      const deja = await db.prepare("SELECT statut FROM virements WHERE id = ?").bind(id).first();
      if (!deja || deja.statut !== "recu") {
        await db.batch([db.prepare(`INSERT INTO virements (id, compte, client, email, ts, designation, centimes, statut, recu, commande) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'recu', ?5, ?8)
          ON CONFLICT (id) DO UPDATE SET statut = 'recu', recu = excluded.recu`).bind(id, compte, acheteur.nom || "", m.compte, ts, designation, centimes, commande), ...ecritures]);
        if (env.CONTACT_TO) await ecrire(env, env.CONTACT_TO, "NumEduc – virement reçu, compte à débloquer", [`Stripe a reçu un virement de ${euros(centimes)} : ${acheteur.nom}, ${designation}.`, "", `Le compte ${m.compte} reste fermé tant que vous ne l'avez pas débloqué :`, `${origine}/admin/utilisateurs#t-virements`]);
      }
      return { credits: 0, attente: true };
    }
    const nouveau = await crediterAchat(db, m.compte,
      { id, compte, produit: m.produit, credits, commande, essai, centimes, note: `${essai ? "Achat d’essai" : moyen === "virement" ? "Virement" : "Carte"}, ${euros(centimes)}, ${commande}` },
      [...ecritures, db.prepare("DELETE FROM virements WHERE id = ?").bind(id)]);
    if (nouveau) await confirmerParMail(env, m, { credits, centimes, nom, ts, vendeur: donnees.vendeur, acheteur, origine, moyen, annee, designation: donnees.designation });
  }
  const f = await db.prepare("SELECT numero FROM factures WHERE achat = ? AND centimes > 0").bind(id).first();
  return { credits, facture: f ? f.numero : "", annee: !!Number(m.personnes) };
}

/** Le directeur a choisi le virement : on garde l'adresse des instructions, pour qu'il les retrouve sur Mon compte. */
async function noterVirement(env, session) {
  const m = session.metadata || {}, db = env.BUDGET, id = "stripe:" + session.id;
  if (m.source !== SOURCE || m.moyen !== "virement" || !m.compte || !session.payment_intent || session.payment_status === "paid") return false;
  const { next_action: suite } = await stripe(env, "/payment_intents/" + session.payment_intent);
  const { hosted_instructions_url: url, reference = "", financial_addresses: adresses = [] } = (suite && suite.display_bank_transfer_instructions) || {};
  if (!url) return false;
  const { iban = "", bic = "", account_holder_name: titulaire = "" } = (adresses.find((a) => a.iban) || {}).iban || {};
  await preparer(db);
  const { nom } = await lireReglagesCredits(db), personnes = Number(m.personnes) || 0;
  await db.prepare("INSERT OR IGNORE INTO virements (id, compte, client, email, ts, designation, centimes, statut, commande, infos) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, 'attendu', ?8, ?9 WHERE NOT EXISTS (SELECT 1 FROM credits_achats WHERE id = ?1)")
    .bind(id, await empreinteCompte(env.TESTEURS, m.compte), m.acheteur_nom || "", m.compte, new Date().toISOString(), designer({ genre: personnes ? "annee" : "", personnes, credits: Number(m.credits) }, nom), session.amount_total,
      String(session.payment_intent), JSON.stringify({ url, iban, bic, titulaire, reference })).run();
  return true;
}

async function ecrire(env, to, subject, lignes) {
  try {
    await envoyerMail(env, { to, from: { email: courriel(env), name: "NumEduc" }, subject, text: [...lignes, "", "NumEduc – https://numeduc.fr"].join("\n") });
    return true;
  } catch (e) {
    console.error("achat Stripe : mail non parti", e && (e.code || e.message));
    return false;
  }
}

/** Confirmation du contrat, que la loi demande sur un support que l'acheteur peut garder. */
function confirmerParMail(env, m, { credits, centimes, nom, ts, vendeur: v, acheteur, origine, moyen, annee, designation }) {
  const particulier = acheteur.type !== "etablissement";
  return ecrire(env, m.compte, annee ? "NumEduc – votre compte établissement est ouvert" : "NumEduc – votre achat de " + nom[1], [
    "Bonjour,", "",
    ...(annee && moyen === "virement" ? [`Nous avons bien reçu votre virement de ${euros(centimes)}.`, ""] : []),
    annee ? `Votre compte établissement est ouvert jusqu'au ${jourParis(annee.jusqu + "T12:00:00Z")} : ${designation}, ${nombre(credits)} ${nom[1]} compris, pour ${euros(centimes)}, payés par ${moyen} le ${jourParis(ts)}. Il n'y a pas de renouvellement automatique. Ajoutez vos utilisateurs depuis Mon compte : ${origine}/mon-compte`
      : `Votre achat est confirmé : ${credits} ${nom[1]} pour ${euros(centimes)}, payés par ${moyen} le ${jourParis(ts)}, en une fois et sans abonnement. Ils sont déjà sur votre compte et n'ont pas de date limite.`,
    "", `Votre facture : ${origine}/mon-compte#achats`, `Conditions de vente : ${origine}/conditions-de-vente`,
    ...(particulier ? [
      "", `CHANGER D'AVIS. Vous avez ${JOURS_RETRACTATION} jours pour renoncer à cet achat, sans donner de raison : lien « Renoncer au contrat ici » dans les Mentions légales, ou directement ${origine}/mon-compte#renoncer, ou un simple message à ${v.email}. Vous avez demandé à recevoir vos ${nom[1]} tout de suite : ceux que vous avez déjà utilisés ne sont pas remboursés, les autres le sont, sur la carte qui a servi à payer, dans les ${JOURS_RETRACTATION} jours.`,
      "", "GARANTIE. La garantie légale de conformité couvre ce service pendant deux ans.",
      "", `EN CAS DE LITIGE. Écrivez-nous d'abord à ${v.email}.${env.MEDIATEUR ? " Sans solution, vous pouvez saisir gratuitement le médiateur de la consommation : " + env.MEDIATEUR.replace(/\s*\|\s*/g, ", ") + "." : " Vous gardez le droit de saisir le tribunal de votre lieu de domicile."}`,
    ] : []),
    "", // Adresse complète et téléphone : seulement sur la facture (Arnaud, 29/12/2026).
    `Prestataire de service : ${v.nom}, ${v.marque}, 55100 Verdun, SIRET ${v.siret}. Ses coordonnées complètes sont sur votre facture.`,
  ]);
}

const jourIso = (ts) => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date(ts));
const finRetractation = (ts) => new Date(Date.parse(ts) + JOURS_RETRACTATION * JOUR_MS).toISOString();
/** Un particulier peut encore renoncer à cet achat. */
const peutRenoncer = (a, acheteur) => a.statut === "fait" && acheteur.type === "particulier" && Date.now() - Date.parse(a.ts) < JOURS_ACCEPTES * JOUR_MS;
/** Prix des crédits rendus, arrondi en faveur de l'acheteur. */
const montantRendu = (a, rendus) => (rendus >= a.credits ? a.centimes : Math.ceil((a.centimes * rendus) / a.credits));

async function lireAchats(env, email) {
  const db = env.BUDGET, compte = await empreinteCompte(env.TESTEURS, email);
  await preparer(db);
  const [achats, factures, solde, virements] = await Promise.all([
    db.prepare("SELECT * FROM credits_achats WHERE compte = ? AND id LIKE 'stripe:%' ORDER BY ts DESC LIMIT 100").bind(compte).all(),
    db.prepare("SELECT numero, achat, centimes, donnees FROM factures WHERE compte = ? ORDER BY ts DESC LIMIT 200").bind(compte).all(),
    db.prepare("SELECT achetes FROM credits_comptes WHERE compte = ?").bind(email).first(),
    db.prepare("SELECT id, ts, designation, centimes, statut, recu, infos FROM virements WHERE compte = ? ORDER BY ts DESC LIMIT 20").bind(compte).all(),
  ]);
  const lus = factures.results.map((f) => ({ ...f, donnees: JSON.parse(f.donnees) }));
  const { email: _email, ...dernier } = (lus.find((f) => f.centimes > 0) || { donnees: { acheteur: {} } }).donnees.acheteur;
  return {
    acheteur: dernier,
    virements: virements.results.map(({ id, infos, ...v }) => ({ ...v, url: "", iban: "", bic: "", titulaire: "", reference: "", ...JSON.parse(infos), facture: (lus.find((f) => f.achat === id && f.centimes > 0) || { numero: "" }).numero })),
    achats: achats.results.map((a) => {
      const docs = lus.filter((f) => f.achat === a.id), facture = docs.find((f) => f.centimes > 0), avoir = docs.find((f) => f.centimes < 0);
      const rendus = Math.min(a.credits, (solde && solde.achetes) || 0);
      return {
        id: a.id, ts: a.ts, designation: facture ? facture.donnees.designation : "", credits: a.credits, centimes: a.centimes, statut: a.statut, facture: facture ? facture.numero : "", avoir: avoir ? avoir.numero : "",
        ...(facture && peutRenoncer(a, facture.donnees.acheteur) && { renoncer: { nom: facture.donnees.acheteur.nom, jusqu: finRetractation(a.ts), credits: rendus, centimes: montantRendu(a, rendus) } }),
      };
    }),
  };
}

async function renoncer(env, email, id, origine) {
  const db = env.BUDGET, compte = await empreinteCompte(env.TESTEURS, email);
  await preparer(db);
  const lire = () => db.prepare("SELECT a.*, f.donnees, f.numero FROM credits_achats a JOIN factures f ON f.achat = a.id AND f.centimes > 0 WHERE a.id = ? AND a.compte = ?").bind(id, compte).first();
  let a = await lire();
  if (!a || !peutRenoncer(a, JSON.parse(a.donnees).acheteur)) return json({ erreur: "impossible", message: "Cet achat ne peut plus être annulé ici." }, 409);
  const recu = new Date();
  if (!(await retirerAchat(db, id, "Rétractation", { statut: "retractation" }))) return json({ erreur: "impossible", message: "Cet achat est déjà annulé." }, 409);
  a = await lire();
  const centimes = montantRendu(a, a.rendus), nom = JSON.parse(a.donnees).acheteur.nom;
  const quand = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "medium" }).format(recu);
  const mail = await ecrire(env, email, "NumEduc – votre rétractation est enregistrée", [
    "Bonjour,", "", "Nous accusons réception de votre déclaration de rétractation :", "",
    `« ${nom} (${email}) renonce à l'achat de ${a.credits} crédits NumEduc du ${jourParis(a.ts)}, facture ${a.numero}. »`, "",
    `Déclaration envoyée le ${quand} (heure de Paris).`, "",
    a.rendus ? `${a.rendus} crédits non utilisés sont retirés de votre compte. ${euros(centimes)} vous sont remboursés sur la carte qui a servi à payer, au plus tard sous ${JOURS_RETRACTATION} jours.` : "Tous les crédits de cet achat ont été utilisés : il n'y a rien à rembourser.",
    ...(centimes ? ["", `Votre avoir : ${origine}/mon-compte#achats`] : []),
  ]);
  let rembourse = true;
  try { await rembourserRetractation(env, a); } catch (e) {
    rembourse = false;
    console.error("rétractation : remboursement à reprendre", String(e));
    if (env.CONTACT_TO) await ecrire(env, env.CONTACT_TO, "NumEduc – remboursement en attente", [`Une personne a renoncé à son achat, mais Stripe n'a pas accepté le remboursement de ${euros(centimes)}.`, "", `Paiement : ${a.commande}`, `Facture : ${a.numero}`, "", "Le site réessaie toutes les heures. Vérifiez le solde du compte Stripe."]);
  }
  return json({ rendus: a.rendus, centimes, mail, rembourse });
}

/** Rembourse une seule fois, puis écrit l'avoir. Repris toutes les heures tant que l'achat est au statut « retractation ». */
async function rembourserRetractation(env, a) {
  const db = env.BUDGET, centimes = montantRendu(a, a.rendus);
  if (centimes) {
    const { data } = await stripe(env, "/refunds?limit=100&payment_intent=" + encodeURIComponent(a.commande));
    if (!data.some((r) => (r.metadata || {}).achat === a.id && !["failed", "canceled"].includes(r.status))) {
      await stripe(env, "/refunds", { payment_intent: a.commande, amount: String(centimes), reason: "requested_by_customer", "metadata[achat]": a.id }, `retractation-${a.id}`);
    }
  }
  await db.batch([
    ...(centimes ? [avoirPour(db, a, centimes, `Rétractation : ${a.rendus} crédits non utilisés sur ${a.credits}`)] : []),
    db.prepare("UPDATE credits_achats SET statut = 'annule' WHERE id = ?").bind(a.id),
  ]);
}

/** a : ligne de credits_achats jointe à sa facture (numero, donnees). */
function avoirPour(db, a, centimes, designation) {
  const { vendeur, acheteur } = JSON.parse(a.donnees);
  return ecrireFacture(db, { avoir: true, essai: !!a.essai, achat: a.id, compte: a.compte, centimes: -centimes, donnees: { vendeur: { ...vendeur, presentation: PRESENTATION }, acheteur, designation, origine: { numero: a.numero, ts: a.ts }, reglement: { ts: new Date().toISOString(), reference: a.commande, moyen: JSON.parse(a.donnees).reglement.moyen } } });
}

export async function reprendreRetractations(env) {
  await preparer(env.BUDGET);
  await env.BUDGET.prepare("DELETE FROM virements WHERE statut = 'attendu' AND ts < ?").bind(new Date(Date.now() - JOURS_VIREMENT * JOUR_MS).toISOString()).run();
  const { results } = await env.BUDGET.prepare("SELECT a.*, f.donnees, f.numero FROM credits_achats a JOIN factures f ON f.achat = a.id AND f.centimes > 0 WHERE a.statut = 'retractation' LIMIT 20").all();
  for (const a of results) await rembourserRetractation(env, a).catch((e) => console.error("rétractation à reprendre", a.id, String(e)));
}

/**
 * Factures, avoirs et achats (carte, virement, Google Play) effacés après 10 ans (durée validée par Arnaud, 28/12/2026). Les 10 ans partent
 * de la fin de l'année civile, clôture de l'exercice : une pièce de 2026 est gardée jusqu'au 31/12/2036. Une facture et son avoir
 * partent ensemble, à la date du plus récent ; l'achat part après eux, jamais avec un remboursement en cours.
 */
export async function purgerAchats(db, maintenant = new Date()) {
  await preparer(db);
  const premiere = Number(jourIso(maintenant).slice(0, 4)) - 10; // première année encore gardée
  await db.batch([
    db.prepare("DELETE FROM factures WHERE achat NOT IN (SELECT achat FROM factures WHERE annee >= ?1) AND achat NOT IN (SELECT id FROM credits_achats WHERE statut = 'retractation')").bind(premiere),
    db.prepare("DELETE FROM credits_achats WHERE ts < ?1 AND statut <> 'retractation' AND id NOT IN (SELECT achat FROM factures)").bind(`${premiere - 1}-12-31T22:00:00.000Z`),
  ]);
}

/** Virement déjà reçu : pas de second paiement en attendant que l'administrateur ouvre le compte. */
const aDebloquer = (fiche, { virements }) => estDirecteur(fiche) && !fiche.etablissement && virements.some((v) => v.statut === "recu");

/** Coordonnées gardées pour la fois suivante ; le bon de commande et la référence changent à chaque achat. */
async function garderFacturation(env, email, { engagement: _e, reference: _r, ...facturation }) {
  const cle = "utilisateur:" + email, fiche = await env.TESTEURS.get(cle, { type: "json" });
  if (fiche && JSON.stringify(fiche.facturation) !== JSON.stringify(facturation)) await env.TESTEURS.put(cle, JSON.stringify({ ...fiche, facturation }), { expirationTtl: DUREE_COMPTE });
}

/** Le prix et les coordonnées sont ceux du devis ; le bon de commande, souvent reçu après, peut être ajouté au moment de payer. */
async function payerDevis(env, email, corps, origine) {
  const d = estDirecteur(await lireFiche(env, email)) && (await devisAPayer(env, email, String(corps.devis)));
  const genre = d && d.produit.split("_")[0];
  if (!d || (genre === "annee" && !anneeEnLigne(env))) return json({ erreur: "devis", message: "Ce devis ne peut plus être payé ici. Refaites un devis, il est gratuit." }, 409);
  const { acheteur, ...refus } = lireAcheteur({ ...d.client, type: "etablissement", engagement: corps.engagement || d.client.engagement, reference: corps.reference || d.client.reference });
  if (!acheteur) return json({ erreur: "acheteur", ...refus }, 400);
  return json({ url: await creerPaiement(env, email, { id: d.produit, genre, personnes: d.personnes, credits: d.credits, centimes: d.centimes, devis: d.numero }, acheteur, origine, corps.moyen === "virement" ? "virement" : "carte") });
}

export async function handleAchatsStripe(request, env, url) {
  if (!env.TESTEURS || !env.BUDGET) return json({ erreur: "base_absente" }, 503);
  if (!memeOrigine(request)) return json({ erreur: "origine" }, 403);
  const action = url.pathname.slice("/api/compte/achats/carte".length);
  const methodes = { "": ["GET", "POST"], "/facture": ["GET"], "/retour": ["POST"], "/retractation": ["POST"] };
  if (!methodes[action].includes(request.method)) return json({ erreur: "methode" }, 405);
  const email = await compteReconnu(request, env.TESTEURS);
  if (!email) return json({ erreur: "non_connecte" }, 401);
  const db = env.BUDGET;
  if (action === "/facture") {
    await preparer(db);
    const f = await db.prepare("SELECT * FROM factures WHERE numero = ? AND compte = ?").bind(url.searchParams.get("numero") || "", await empreinteCompte(env.TESTEURS, email)).first();
    return f ? reponsePdf(f) : json({ erreur: "inconnue" }, 404);
  }
  if (request.method === "GET") {
    await preparerCredits(db);
    const [fiche, { nom }, deja, illimite] = await Promise.all([lireFiche(env, email), lireReglagesCredits(db), lireAchats(env, email), compteEnFormation(env.TESTEURS, email)]);
    const produits = await lireProduits(env, fiche);
    const ouvert = !(illimite && !estDirecteur(fiche)) && produits.length > 0 && !aDebloquer(fiche, deja) && (await venteOuverte(env));
    return json({ ouvert, nom, etablissement: estDirecteur(fiche), actif: !!(fiche && fiche.etablissement), ...(estDirecteur(fiche) && !fiche.etablissement && { choix: "annee_" + fiche.demande_etablissement.personnes }), ...deja, ...(estDirecteur(fiche) && deja.acheteur.type !== "etablissement" && { acheteur: fiche.facturation || { type: "etablissement", nom: (fiche.etablissement || fiche.demande_etablissement).nom || "", directeur: `${fiche.prenom || ""} ${fiche.nom || ""}`.trim() } }), ...(ouvert && { essai: env.APERCU === "oui", virement: estDirecteur(fiche) && virementPropose(env), produits }) });
  }
  if (await tropDeDemandes(env, request, "achat-carte", DEMANDES_PAR_HEURE)) return json({ erreur: "trop", message: "Trop de demandes. Réessayez dans une heure." }, 429);
  const corps = (await request.json().catch(() => null)) || {};
  try {
    // Une personne peut renoncer et retrouver ses crédits même si la vente vient d'être refermée.
    if (action === "/retractation") return await renoncer(env, email, String(corps.achat || ""), url.origin);
    if (action === "/retour") {
      if (!SESSION.test(corps.session || "")) return json({ erreur: "session" }, 400);
      const session = await stripe(env, "/checkout/sessions/" + corps.session);
      if ((session.metadata || {}).compte !== email) return json({ erreur: "autre_compte" }, 409);
      // Virement demandé : noté ici aussi, au cas où l'événement de Stripe tarde ou manque.
      return json((await crediterSession(env, session, url.origin)) || { credits: 0, ...((await noterVirement(env, session)) && { virement: true }) });
    }
    if (!(await venteOuverte(env))) return json({ erreur: "ferme", message: "L’achat de crédits n’est pas ouvert." }, 503);
    const fiche = await lireFiche(env, email), pourEtablissement = estDirecteur(fiche);
    if (pourEtablissement && aDebloquer(fiche, await lireAchats(env, email))) return json({ erreur: "attente", message: "Votre virement est bien reçu. Votre compte sera ouvert très bientôt : vous recevrez un mail." }, 409);
    if (corps.moyen === "virement" && pourEtablissement && !virementPropose(env)) return json(VIREMENT_FERME, 400);
    if (corps.devis) return await payerDevis(env, email, corps, url.origin);
    // Règle d'Arnaud (28/12/2026) : seul le compte de l'établissement, celui du directeur, paie pour l'établissement.
    if (((corps.acheteur || {}).type === "etablissement") !== pourEtablissement) {
      return json({ erreur: "type", message: pourEtablissement ? "Ce compte achète pour l’établissement." : "L’achat pour un établissement se fait depuis le compte de l’établissement." }, 403);
    }
    const produit = (await lireProduits(env, fiche)).find((p) => p.id === corps.produit);
    if (!produit) return json({ erreur: "produit", champ: "produit", message: pourEtablissement ? "Choisissez une formule ou une recharge." : "Choisissez un nombre de crédits." }, 400);
    const moyen = corps.moyen === "virement" ? "virement" : "carte";
    if (moyen === "virement" && !pourEtablissement) return json({ erreur: "moyen", message: "Le paiement par virement est réservé aux établissements." }, 400);
    const { acheteur, ...refus } = lireAcheteur(corps.acheteur);
    if (!acheteur) return json({ erreur: "acheteur", ...refus }, 400);
    if (acheteur.type === "particulier" && corps.accord !== true) return json({ erreur: "accord", champ: "accord", message: "Cochez la case pour recevoir vos crédits tout de suite." }, 400);
    if (pourEtablissement) await garderFacturation(env, email, acheteur);
    return json({ url: await creerPaiement(env, email, produit, acheteur, url.origin, moyen) });
  } catch (e) {
    console.error("achat Stripe", String(e));
    return json({ erreur: "indisponible", message: "Le service de paiement ne répond pas. Réessayez dans quelques minutes." }, 502);
  }
}

/** Signature de Stripe : « t=<secondes>,v1=<HMAC de "t.corps"> », plusieurs v1 possibles pendant un changement de secret. */
async function signatureValide(secret, entete, corps) {
  const champs = String(entete || "").split(",").map((c) => c.trim().split("="));
  const t = (champs.find(([k]) => k === "t") || [])[1];
  if (!/^\d{9,12}$/.test(t || "") || Math.abs(Date.now() / 1000 - Number(t)) > TOLERANCE_S) return false;
  const attendue = await signer(secret, t + "." + corps);
  return champs.some(([k, v = ""]) => {
    if (k !== "v1" || v.length !== attendue.length) return false;
    let ecart = 0;
    for (let i = 0; i < v.length; i++) ecart |= v.charCodeAt(i) ^ attendue.charCodeAt(i);
    return ecart === 0;
  });
}

/** Une erreur 500 fait renvoyer l'événement par Stripe plus tard : un achat payé n'est jamais perdu. Reste actif si la vente est refermée. */
export async function handleWebhookStripe(request, env) {
  if (request.method !== "POST") return json({ erreur: "methode" }, 405);
  if (!env.STRIPE_WEBHOOK_SECRET || !env.BUDGET || !env.TESTEURS) return json({ erreur: "ferme" }, 503);
  const corps = await request.text();
  if (!(await signatureValide(env.STRIPE_WEBHOOK_SECRET, request.headers.get("Stripe-Signature"), corps))) return json({ erreur: "signature" }, 400);
  try {
    const ev = JSON.parse(corps), objet = ev.data.object;
    // Un paiement de test ne donne jamais de crédits sur le vrai site.
    if (!!ev.livemode === (env.APERCU === "oui")) return json({ ignore: "mode" });
    // Le second événement sert aux moyens de paiement confirmés plus tard ; crediterSession ne donne rien tant que ce n'est pas payé.
    if (ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") {
      if (!(await crediterSession(env, objet, new URL(request.url).origin))) await noterVirement(env, objet);
    }
    else if ((ev.type === "charge.refunded" && objet.refunded) || (ev.type === "charge.dispute.closed" && objet.status === "lost")) await rembourser(env, objet.payment_intent);
    return json({ recu: true });
  } catch (e) {
    console.error("webhook Stripe", String(e));
    return json({ erreur: "interne" }, 500);
  }
}

/** Argent déjà rendu par Stripe : crédits retirés et avoir du prix entier. Sans effet après une rétractation. */
async function rembourser(env, commande) {
  if (!commande) return;
  const db = env.BUDGET;
  await preparer(db);
  const a = await db.prepare("SELECT a.*, f.donnees, f.numero FROM credits_achats a JOIN factures f ON f.achat = a.id AND f.centimes > 0 WHERE a.commande = ? AND a.id LIKE 'stripe:%'").bind(String(commande)).first();
  if (!a) {
    // Virement reçu puis rendu avant l'ouverture du compte : un avoir, et plus rien à débloquer.
    const v = await db.prepare("SELECT v.id, v.compte, v.commande, v.centimes, f.donnees, f.numero FROM virements v JOIN factures f ON f.achat = v.id AND f.centimes > 0 WHERE v.commande = ? AND v.statut = 'recu'").bind(String(commande)).first();
    if (v) await db.batch([avoirPour(db, { ...v, essai: v.numero.startsWith("TEST-") }, v.centimes, `Remboursement : ${JSON.parse(v.donnees).designation}`), db.prepare("DELETE FROM virements WHERE id = ?").bind(v.id)]);
    return;
  }
  const { annee, acheteur, avant } = JSON.parse(a.donnees);
  if (annee && a.statut === "fait") await annulerAnnee(env, acheteur.email, { paiement: a.id, jour: jourIso(a.ts), personnes: avant });
  await retirerAchat(db, a.id, "Stripe " + commande, { jointes: [avoirPour(db, a, a.centimes, annee ? `Remboursement : ${JSON.parse(a.donnees).designation}` : `Remboursement de l’achat de ${a.credits} crédits`)] });
}

/** Admin : { id } d'un virement reçu ; Stripe est interrogé de nouveau, puis le compte s'ouvre, les crédits arrivent et le directeur reçoit un seul mail. */
async function debloquer(request, env, url) {
  if (request.method !== "POST") return json({ erreur: "methode" }, 405);
  const { id = "" } = (await request.json().catch(() => null)) || {};
  const v = await env.BUDGET.prepare("SELECT id FROM virements WHERE id = ? AND statut = 'recu'").bind(String(id)).first();
  if (!v) return json({ erreur: "inconnu", message: "Ce virement n’est plus à débloquer. Rechargez la page." }, 409);
  try {
    const session = await stripe(env, "/checkout/sessions/" + v.id.slice("stripe:".length));
    const r = await crediterSession(env, session, url.origin, { debloque: true });
    return r && r.credits ? json({ ok: true }) : json({ erreur: "pas_paye", message: "Stripe ne confirme pas ce paiement. Rien n’a été ouvert." }, 409);
  } catch (e) {
    console.error("déblocage", String(e));
    return json({ erreur: "indisponible", message: "Stripe ne répond pas. Réessayez dans quelques minutes." }, 502);
  }
}

/** Admin : toutes les factures, ou une seule en PDF (?numero=…). Session administrateur déjà vérifiée. */
export async function handleFacturesAdmin(request, env, url) {
  if (!env.BUDGET) return json({ erreur: "base_absente" }, 503);
  if (!memeOrigine(request)) return json({ erreur: "origine" }, 403);
  await preparer(env.BUDGET);
  if (url.pathname.endsWith("/debloquer")) return debloquer(request, env, url);
  const numero = url.searchParams.get("numero");
  if (numero) {
    const f = await env.BUDGET.prepare("SELECT * FROM factures WHERE numero = ?").bind(numero).first();
    return f ? reponsePdf(f) : json({ erreur: "inconnue" }, 404);
  }
  const { results } = await env.BUDGET.prepare("SELECT numero, ts, centimes, donnees FROM factures ORDER BY ts DESC LIMIT 1000").all();
  const { results: virements } = await env.BUDGET.prepare("SELECT id, client, email, ts, designation, centimes, statut, recu, infos FROM virements ORDER BY statut DESC, ts DESC LIMIT 200").all();
  return json({ virements: virements.map(({ infos, ...v }) => ({ ...v, reference: JSON.parse(infos).reference || "" })), factures: results.map(({ donnees, ...f }) => { const { acheteur } = JSON.parse(donnees); return { ...f, client: acheteur.nom, siret: acheteur.siret || "" }; }) });
}
