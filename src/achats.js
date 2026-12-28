// Achats de crédits, communs à Google Play (achats-google.js) et au paiement par carte sur le site (achats-stripe.js).
//
// Table credits_achats (base BUDGET) : une ligne par achat, sans adresse, gardée après la suppression du compte pour qu'un
// achat ne serve jamais deux fois.
//   id        « google:<empreinte du jeton> » ou « stripe:<session de paiement> » ; le mouvement de crédits porte le même
//   compte    empreinte de l'adresse, jamais l'adresse
//   commande  référence à retrouver chez Google ou Stripe
import { lireReglagesCredits, moisParis, ouvrirCompte, preparerCredits, reporter } from "./credits.js";

export const hex = (tampon) => Array.from(new Uint8Array(tampon), (b) => b.toString(16).padStart(2, "0")).join("");
const octets = (t) => new TextEncoder().encode(t);

export async function signer(secret, texte) {
  const cle = await crypto.subtle.importKey("raw", octets(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", cle, octets(texte)));
}

export async function empreinteCompte(kv, email) {
  const secret = await kv.get("reglage:secret", { cacheTtl: 60 });
  if (!secret) throw new Error("reglage:secret absent");
  return signer(secret, "achat|" + email);
}

export async function preparerAchats(db) {
  await preparerCredits(db);
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS credits_achats (
      id TEXT PRIMARY KEY, compte TEXT NOT NULL, ts TEXT NOT NULL, produit TEXT NOT NULL, credits INTEGER NOT NULL,
      commande TEXT NOT NULL DEFAULT '', essai INTEGER NOT NULL DEFAULT 0, statut TEXT NOT NULL)`,
  ).run();
}

/** Ajoute les crédits, une seule fois par achat : tout est écrit ensemble, ou rien. */
export async function crediterAchat(db, email, { id, compte, produit, credits, commande, essai, note }) {
  const ts = new Date().toISOString();
  const { inscription } = await lireReglagesCredits(db);
  try {
    await db.batch([
      db.prepare("INSERT INTO credits_achats (id, compte, ts, produit, credits, commande, essai, statut) VALUES (?, ?, ?, ?, ?, ?, ?, 'fait')")
        .bind(id, compte, ts, produit, credits, commande, essai ? 1 : 0),
      ouvrirCompte(db, email, inscription),
      db.prepare("INSERT INTO credits_mouvements (id, compte, ts, mois, type, statut, d_achetes, note) VALUES (?, ?, ?, ?, 'achat', 'fait', ?, ?)")
        .bind(id, email, ts, moisParis(), credits, note),
      reporter(db, id, email),
    ]);
  } catch (e) {
    // Deux demandes en même temps pour le même achat : l'autre a déjà tout écrit.
    if (!(await db.prepare("SELECT 1 FROM credits_achats WHERE id = ?").bind(id).first())) throw e;
  }
}

/** Achat remboursé : retire ses crédits une seule fois, sans descendre sous zéro. */
export async function retirerAchat(db, id, note) {
  const m = await db.prepare(
    "SELECT a.credits, m.compte FROM credits_achats a LEFT JOIN credits_mouvements m ON m.id = a.id WHERE a.id = ? AND a.statut = 'fait'",
  ).bind(id).first();
  if (!m) return;
  const annulation = id + ":annule";
  await db.batch([
    db.prepare("UPDATE credits_achats SET statut = 'annule' WHERE id = ?").bind(id),
    // Compte supprimé depuis : il n'y a plus rien à retirer.
    ...(m.compte ? [
      db.prepare(
        `INSERT INTO credits_mouvements (id, compte, ts, mois, type, statut, d_achetes, note)
         SELECT ?1, compte, ?3, ?4, 'remboursement', 'fait', -MIN(?5, achetes), ?6 FROM credits_comptes WHERE compte = ?2`,
      ).bind(annulation, m.compte, new Date().toISOString(), moisParis(), m.credits, note),
      reporter(db, annulation, m.compte),
    ] : []),
  ]);
}
