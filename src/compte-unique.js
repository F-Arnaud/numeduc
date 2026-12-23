// Une personne = un solde de crédits, même si elle supprime puis recrée son compte.
//
// 1. Suppression : il ne reste que les crédits déjà pris ce mois-ci, rangés sous une empreinte de l'adresse
//    (HMAC avec la clé reglage:secret : on ne peut pas retrouver l'adresse à partir d'elle). Si la même adresse
//    revient dans le mois, ces crédits restent pris. Tout est effacé au début du mois suivant (purgerEmpreintes).
// 2. Gmail : « jean.dupont+test@gmail.com » et « jeandupont@gmail.com » sont une seule boîte. L'index
//    boite:<adresse simplifiée> donne l'adresse du compte existant ; le lien de connexion part vers ce compte.
//    Rien n'est refusé : la personne retrouve son compte au lieu d'en créer un second.
import { effacerCredits, moisParis, ouvrirCompte, preparerCredits } from "./credits.js";

const DUREE_INDEX_S = 2 * 365 * 24 * 3600; // comme la fiche du compte

/** Adresse sans les variantes que Gmail ignore ; inchangée chez les autres fournisseurs, où elles peuvent compter. */
export function adresseUnique(email) {
  const m = /^([^@+]+)(?:\+[^@]*)?@(?:gmail|googlemail)\.com$/.exec(email);
  const boite = m ? m[1].replace(/\./g, "") : "";
  return boite ? boite + "@gmail.com" : email;
}
const estGmail = (email) => adresseUnique(email).endsWith("@gmail.com");

async function ficheExiste(kv, email) {
  if (await kv.get("utilisateur:" + email)) return true;
  const t = await kv.get("testeur:" + email, { type: "json" });
  return !!t && t.statut === "confirme";
}

/** Adresse du compte qui utilise déjà cette boîte mail, sinon l'adresse donnée. */
export async function compteDeLaBoite(env, email) {
  if (!estGmail(email) || (await ficheExiste(env.TESTEURS, email))) return email;
  const connue = await env.TESTEURS.get("boite:" + adresseUnique(email));
  return connue && (await ficheExiste(env.TESTEURS, connue)) ? connue : email;
}

/** À l'ouverture ou à la connexion d'un compte : retient sa boîte et reprend les crédits déjà pris ce mois-ci. */
export async function accueillirCompte(env, email) {
  if (estGmail(email)) await env.TESTEURS.put("boite:" + adresseUnique(email), email, { expirationTtl: DUREE_INDEX_S });
  if (!env.BUDGET) return;
  try {
    await preparer(env.BUDGET);
    const mois = moisParis(), id = await empreinte(env.TESTEURS, email, mois);
    const garde = await env.BUDGET.prepare("SELECT pris FROM credits_empreintes WHERE id = ?").bind(id).first();
    if (!garde) return;
    await env.BUDGET.batch([
      ...ouvrirCompte(env.BUDGET, email, mois),
      env.BUDGET.prepare("UPDATE credits_comptes SET pris_mois = MAX(pris_mois, ?) WHERE compte = ? AND mois = ?").bind(garde.pris, email, mois),
      env.BUDGET.prepare("DELETE FROM credits_empreintes WHERE id = ?").bind(id),
    ]);
  } catch (e) {
    // La connexion passe avant le compteur ; l'empreinte est encore là pour la connexion suivante.
    console.error("empreinte: reprise impossible", String(e));
  }
}

/** Quand il ne reste ni compte ni fiche testeur : tout effacer, sauf l'empreinte des crédits pris ce mois-ci. */
export async function oublierCompte(env, email) {
  const cle = "boite:" + adresseUnique(email);
  if (estGmail(email) && (await env.TESTEURS.get(cle)) === email) await env.TESTEURS.delete(cle);
  if (!env.BUDGET) return;
  await preparer(env.BUDGET);
  const mois = moisParis();
  await env.BUDGET.prepare(
    `INSERT INTO credits_empreintes (id, mois, pris) SELECT ?1, mois, pris_mois FROM credits_comptes WHERE compte = ?2 AND mois = ?3 AND pris_mois > 0
     ON CONFLICT (id) DO UPDATE SET pris = MAX(pris, excluded.pris)`,
  ).bind(await empreinte(env.TESTEURS, email, mois), email, mois).run();
  await effacerCredits(env, email);
}

/** Une fois par heure : les empreintes d'un mois terminé ne servent plus à rien. */
export async function purgerEmpreintes(db) {
  await preparer(db);
  await db.prepare("DELETE FROM credits_empreintes WHERE mois < ?").bind(moisParis()).run();
}

async function preparer(db) {
  await preparerCredits(db);
  await db.prepare("CREATE TABLE IF NOT EXISTS credits_empreintes (id TEXT PRIMARY KEY, mois TEXT NOT NULL, pris INTEGER NOT NULL)").run();
}

async function empreinte(kv, email, mois) {
  const secret = await kv.get("reglage:secret", { cacheTtl: 60 });
  if (!secret) throw new Error("reglage:secret absent");
  const octets = (t) => new TextEncoder().encode(t);
  const cle = await crypto.subtle.importKey("raw", octets(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", cle, octets(`empreinte|${mois}|${adresseUnique(email)}`));
  return Array.from(new Uint8Array(s), (b) => b.toString(16).padStart(2, "0")).join("");
}
