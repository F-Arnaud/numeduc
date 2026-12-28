// Crédits achetés dans l'application Android NumEduc (facturation Google Play).
//
//   1. GET /api/compte/achats/google : l'application demande si la vente est ouverte, les packs et le numéro de compte à
//      transmettre à Google (empreinte de l'adresse, jamais l'adresse).
//   2. La personne paie dans la fenêtre de Google Play, qui rend un jeton d'achat à l'application.
//   3. POST /api/compte/achats/google { jeton } : le site demande lui-même à Google si ce jeton est payé, pour quel pack et par
//      quel compte. L'application n'est jamais crue sur parole. Les crédits sont ajoutés une seule fois par jeton, puis
//      l'achat est « consommé » chez Google : il est confirmé et le même pack peut être racheté.
//      Un achat jamais confirmé (panne, compte supprimé) est remboursé par Google après 3 jours.
//   4. Toutes les heures : les achats remboursés ou annulés par Google sont retirés du solde, sans descendre sous zéro.
//
// La vente est fermée tant que le secret Cloudflare GOOGLE_PLAY_SA_JSON n'est pas posé : clé JSON d'un compte de service invité
// dans la Play Console (droits « Afficher les données financières » et « Gérer les commandes et les abonnements »).
//
// Table credits_achats : voir achats.js. compte : même empreinte que celle transmise à Google ; le jeton n'est pas gardé.
import { compteReconnu } from "./acces-testeurs.js";
import { crediterAchat, empreinteCompte, hex, preparerAchats, retirerAchat } from "./achats.js";
import { jetonAcces } from "./facturation-google.js";
import { json, memeOrigine, tropDeDemandes } from "./testeurs.js";

const PAQUET = "fr.numeduc.app";
const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PAQUET}/purchases`;
/** Identifiant du produit dans la Play Console -> crédits donnés. Le prix est réglé dans la Play Console. */
export const PACKS = { credits_16: 16, credits_60: 60, credits_180: 180 };
const JETON = /^[A-Za-z0-9._-]{20,1000}$/;
const REFUS_PAR_HEURE = 60;

const idAchat = async (jeton) => "google:" + hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(jeton)));

function appelGoogle(env) {
  let jeton;
  return async (chemin, methode = "GET") => {
    jeton ||= jetonAcces(JSON.parse(env.GOOGLE_PLAY_SA_JSON), "https://www.googleapis.com/auth/androidpublisher");
    return fetch(API + chemin, { method: methode, headers: { Authorization: "Bearer " + (await jeton) } });
  };
}

/** Ce que Google dit d'un achat ; null si le jeton n'existe pas pour cette application. */
async function lireAchat(google, jeton) {
  const res = await google("/productsv2/tokens/" + encodeURIComponent(jeton));
  if ([400, 404, 410].includes(res.status)) return null;
  if (!res.ok) throw new Error("Google Play " + res.status);
  const a = await res.json();
  const ligne = (a.productLineItem || []).length === 1 ? a.productLineItem[0] : {};
  const detail = ligne.productOfferDetails || {};
  return {
    etat: (a.purchaseStateContext || {}).purchaseState,
    produit: ligne.productId || "",
    quantite: Math.max(1, Number(detail.quantity) || 1),
    consomme: detail.consumptionState === "CONSUMPTION_STATE_CONSUMED",
    compte: a.obfuscatedExternalAccountId || "",
    commande: String(a.orderId || "").slice(0, 80),
    essai: !!a.testPurchaseContext,
  };
}

async function valider(request, env, email) {
  let corps;
  try { corps = await request.json(); } catch { corps = null; }
  const jeton = String((corps && corps.jeton) || "");
  const refuser = async (erreur, message, statut = 400) =>
    (await tropDeDemandes(env, request, "achat", REFUS_PAR_HEURE)) ? json({ erreur: "trop", message: "Trop de demandes. Réessayez dans une heure." }, 429) : json({ erreur, message }, statut);
  if (!JETON.test(jeton)) return refuser("jeton", "Cet achat n’est pas reconnu.");
  const db = env.BUDGET, id = await idAchat(jeton), google = appelGoogle(env);
  await preparerAchats(db);
  const compte = await empreinteCompte(env.TESTEURS, email);
  const achat = await lireAchat(google, jeton);
  if (!achat) return refuser("jeton", "Cet achat n’est pas reconnu.");
  // Lu après la réponse de Google : un achat consommé a toujours été écrit ici avant.
  const connu = await db.prepare("SELECT credits, statut FROM credits_achats WHERE id = ?").bind(id).first();
  if (achat.etat === "PENDING") return json({ etat: "attente" });
  if (connu && connu.statut !== "fait") return refuser("rembourse", "Cet achat a été remboursé.");
  if (achat.etat !== "PURCHASED" || !Object.hasOwn(PACKS, achat.produit)) return refuser("annule", "Cet achat n’a pas abouti.");
  if (achat.compte !== compte) return refuser("autre_compte", "Cet achat a été fait avec un autre compte NumEduc. Connectez-vous à ce compte pour recevoir les crédits.", 409);
  // Déjà consommé sans trace ici : jeton d'une autre base (site de test), jamais crédité une seconde fois.
  if (!connu && achat.consomme) return refuser("deja", "Cet achat a déjà été utilisé.");
  const credits = connu ? connu.credits : PACKS[achat.produit] * achat.quantite;
  if (!connu) {
    const note = achat.essai ? "Achat d’essai Google Play" : "Google Play " + achat.commande;
    await crediterAchat(db, email, { ...achat, id, credits, note });
  }
  if (!achat.consomme) {
    // En cas d'échec, l'application renvoie le jeton à sa prochaine ouverture : les crédits ne sont pas comptés deux fois.
    const res = await google(`/products/${achat.produit}/tokens/${encodeURIComponent(jeton)}:consume`, "POST").catch(() => null);
    if (!res || !res.ok) console.warn("achat Google : consommation à reprendre", res ? res.status : "réseau");
  }
  return json({ etat: "fait", credits });
}

export async function handleAchatsGoogle(request, env) {
  const kv = env.TESTEURS;
  if (!kv || !env.BUDGET) return json({ erreur: "base_absente" }, 503);
  if (!memeOrigine(request)) return json({ erreur: "origine" }, 403);
  const email = await compteReconnu(request, kv);
  if (!email) return json({ erreur: "non_connecte" }, 401);
  const ouvert = !!env.GOOGLE_PLAY_SA_JSON;
  if (request.method === "GET") return json(ouvert ? { ouvert, compte: await empreinteCompte(kv, email), packs: PACKS } : { ouvert });
  if (request.method !== "POST") return json({ erreur: "methode" }, 405);
  if (!ouvert) return json({ erreur: "ferme", message: "L’achat de crédits n’est pas ouvert." }, 503);
  try {
    return await valider(request, env, email);
  } catch (e) {
    console.error("achat Google", String(e));
    return json({ erreur: "indisponible", message: "L’achat n’a pas pu être vérifié. Vos crédits arriveront à la prochaine ouverture de l’application." }, 502);
  }
}

/** Une fois par heure : retire les crédits des achats remboursés ou annulés (Google garde cette liste 30 jours). */
export async function retirerAchatsAnnules(env) {
  const db = env.BUDGET, google = appelGoogle(env);
  await preparerAchats(db);
  let suite = "";
  for (let page = 0; page < 20; page++) {
    const res = await google("/voidedpurchases?type=0" + (suite && "&token=" + encodeURIComponent(suite)));
    if (!res.ok) throw new Error("Google Play " + res.status);
    const d = await res.json();
    for (const { purchaseToken } of d.voidedPurchases || []) await retirerAchat(db, await idAchat(purchaseToken), "Google Play");
    suite = (d.tokenPagination || {}).nextPageToken;
    if (!suite) return;
  }
}
