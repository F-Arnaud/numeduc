// Crédits achetés par carte sur la page Mon compte, avec la page de paiement de Stripe (Checkout).
// Aucune donnée de carte ne passe par NumEduc.
//
//   1. GET  /api/compte/achats/carte         la vente est-elle ouverte, et les packs.
//   2. POST /api/compte/achats/carte { pack } crée le paiement chez Stripe et rend l'adresse de sa page.
//   3. La personne paie chez Stripe, puis revient sur /mon-compte?achat=fait&session=…
//   4. Les crédits arrivent par deux chemins, sans jamais compter double (même identifiant d'achat) :
//      - POST /api/stripe/webhook : Stripe prévient le site, même si la personne a fermé la page ;
//      - POST /api/compte/achats/carte/retour { session } : au retour, le site demande lui-même à Stripe si c'est payé.
//   5. Remboursement total depuis Stripe, ou contestation perdue : les crédits de l'achat sont retirés, sans passer sous zéro.
//      Remboursement partiel : rien n'est retiré tout seul, l'administrateur ajuste le solde.
//
// La vente demande VENTE_CARTE = "oui" (wrangler.jsonc) et deux secrets Cloudflare :
//   STRIPE_SECRET_KEY      clé limitée (rk_…) ou secrète (sk_…). De test sur test.numeduc.fr, réelle sur numeduc.fr : l'inverse
//                          laisse la vente fermée.
//   STRIPE_WEBHOOK_SECRET  secret de signature (whsec_…) de la destination d'événements /api/stripe/webhook, qui écoute
//                          checkout.session.completed, charge.refunded et charge.dispute.closed.
import { compteReconnu } from "./acces-testeurs.js";
import { crediterAchat, empreinteCompte, preparerAchats, retirerAchat, signer } from "./achats.js";
import { lireReglagesCredits, preparerCredits } from "./credits.js";
import { json, memeOrigine, tropDeDemandes } from "./testeurs.js";

const API = "https://api.stripe.com/v1";
const VERSION = "2026-12-16.endive";
/** Grille décidée par Arnaud le 28/12/2026 ; l'application Android a ses propres prix. */
export const PACKS = {
  carte_3: { credits: 3, centimes: 99 },
  carte_16: { credits: 16, centimes: 399 },
  carte_60: { credits: 60, centimes: 999 },
  carte_180: { credits: 180, centimes: 2499 },
};
const SOURCE = "numeduc-credits"; // le compte Stripe peut servir à d'autres ventes : elles sont ignorées ici
const SESSION = /^cs_[A-Za-z0-9_]{10,200}$/;
const PAIEMENTS_PAR_HEURE = 60;
const TOLERANCE_S = 300;

export function venteOuverte(env) {
  const cle = /^(?:sk|rk)_(test|live)_/.exec(env.STRIPE_SECRET_KEY || "");
  return env.VENTE_CARTE === "oui" && !!cle && !!env.STRIPE_WEBHOOK_SECRET && (cle[1] === "test") === (env.APERCU === "oui");
}

async function stripe(env, chemin, champs) {
  const res = await fetch(API + chemin, {
    method: champs ? "POST" : "GET",
    headers: { Authorization: "Bearer " + env.STRIPE_SECRET_KEY, "Stripe-Version": VERSION },
    body: champs && new URLSearchParams(champs),
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Stripe ${res.status} ${(d.error && (d.error.code || d.error.type)) || ""}`);
  return d;
}

async function creerPaiement(env, email, id, origine) {
  const pack = PACKS[id];
  const { nom } = await lireReglagesCredits(env.BUDGET);
  const session = await stripe(env, "/checkout/sessions", {
    mode: "payment",
    locale: "fr",
    "allowed_payment_method_types[0]": "card",
    "adaptive_pricing[enabled]": "false",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(pack.centimes),
    "line_items[0][price_data][product_data][name]": `${pack.credits} ${nom[1]} NumEduc`,
    customer_email: email,
    "payment_intent_data[receipt_email]": email,
    // L'adresse du compte, et non celle de la page de paiement, décide qui reçoit les crédits.
    "metadata[source]": SOURCE,
    "metadata[compte]": email,
    "metadata[pack]": id,
    "metadata[credits]": String(pack.credits),
    success_url: origine + "/mon-compte?achat=fait&session={CHECKOUT_SESSION_ID}",
    cancel_url: origine + "/mon-compte?achat=annule",
  });
  return session.url;
}

/** Donne les crédits d'une session payée ; rend leur nombre, ou 0 si elle n'est pas payée ou pas à nous. */
async function crediterSession(env, session) {
  const m = session.metadata || {}, credits = Number(m.credits);
  if (m.source !== SOURCE || session.payment_status !== "paid" || !m.compte || !Number.isInteger(credits) || credits <= 0) return 0;
  const db = env.BUDGET, id = "stripe:" + session.id, commande = String(session.payment_intent || "");
  await preparerAchats(db);
  if (!(await db.prepare("SELECT 1 FROM credits_achats WHERE id = ?").bind(id).first())) {
    const note = (session.livemode ? "Carte, Stripe " : "Achat d’essai, Stripe ") + commande;
    await crediterAchat(db, m.compte, { id, compte: await empreinteCompte(env.TESTEURS, m.compte), produit: m.pack, credits, commande, essai: !session.livemode, note });
  }
  return credits;
}

export async function handleAchatsStripe(request, env, url) {
  if (!env.TESTEURS || !env.BUDGET) return json({ erreur: "base_absente" }, 503);
  if (!memeOrigine(request)) return json({ erreur: "origine" }, 403);
  const retour = url.pathname.endsWith("/retour");
  if (!["GET", "POST"].includes(request.method) || (retour && request.method === "GET")) return json({ erreur: "methode" }, 405);
  const email = await compteReconnu(request, env.TESTEURS);
  if (!email) return json({ erreur: "non_connecte" }, 401);
  if (request.method === "GET") {
    if (!venteOuverte(env)) return json({ ouvert: false });
    await preparerCredits(env.BUDGET);
    const { nom } = await lireReglagesCredits(env.BUDGET);
    return json({ ouvert: true, essai: env.APERCU === "oui", nom, packs: Object.entries(PACKS).map(([id, p]) => ({ id, ...p })) });
  }
  if (!venteOuverte(env)) return json({ erreur: "ferme", message: "L’achat de crédits n’est pas ouvert." }, 503);
  if (await tropDeDemandes(env, request, "achat-carte", PAIEMENTS_PAR_HEURE)) return json({ erreur: "trop", message: "Trop de demandes. Réessayez dans une heure." }, 429);
  const corps = (await request.json().catch(() => null)) || {};
  try {
    if (retour) {
      if (!SESSION.test(corps.session || "")) return json({ erreur: "session" }, 400);
      const session = await stripe(env, "/checkout/sessions/" + corps.session);
      if ((session.metadata || {}).compte !== email) return json({ erreur: "autre_compte" }, 409);
      return json({ credits: await crediterSession(env, session) });
    }
    if (!Object.hasOwn(PACKS, String(corps.pack))) return json({ erreur: "pack" }, 400);
    await preparerCredits(env.BUDGET);
    return json({ url: await creerPaiement(env, email, corps.pack, url.origin) });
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
    if (ev.type === "checkout.session.completed") await crediterSession(env, objet);
    else if ((ev.type === "charge.refunded" && objet.refunded) || (ev.type === "charge.dispute.closed" && objet.status === "lost")) await rembourser(env, objet.payment_intent);
    return json({ recu: true });
  } catch (e) {
    console.error("webhook Stripe", String(e));
    return json({ erreur: "interne" }, 500);
  }
}

async function rembourser(env, commande) {
  if (!commande) return;
  await preparerAchats(env.BUDGET);
  const achat = await env.BUDGET.prepare("SELECT id FROM credits_achats WHERE commande = ? AND id LIKE 'stripe:%'").bind(String(commande)).first();
  if (achat) await retirerAchat(env.BUDGET, achat.id, "Stripe " + commande);
}
