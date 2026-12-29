// Décor des essais d'achat par carte : base en mémoire et faux Stripe, au format de l'API.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { fabriquerCookie } from "../src/acces-testeurs.js";
import { handleAchatsStripe, handleFacturesAdmin, handleWebhookStripe } from "../src/achats-stripe.js";
import { handleDevisEtablissement } from "../src/devis-etablissement.js";
import { creditsDuCompte } from "../src/credits.js";

export const EMAIL = "camille@example.com", AUTRE = "sacha@example.com", ORIGINE = "https://test.numeduc.fr";
export const PARTICULIER = { type: "particulier", nom: "Camille Martin" };
export const ECOLE = { type: "etablissement", genre: "scolaire", directeur: "Dominique Exemple", nom: "École Les Tilleuls (essai)", siret: "732 829 320 00074", attention: "Service comptabilité", adresse: "1 rue de l’Essai", cp: "00000", ville: "Exempleville", engagement: "BC-2026-0142", service: "SCOLAIRE" };
/** Même interface que D1, sur une base SQLite en mémoire. */
export function base() {
  const sql = new DatabaseSync(":memory:");
  const prepare = (s, v = []) => {
    const lancer = () => {
      const st = sql.prepare(s);
      return st.columns().length ? { results: st.all(...v), meta: { changes: 0 } } : { results: [], meta: { changes: Number(st.run(...v).changes) } };
    };
    return { bind: (...x) => prepare(s, x), lancer, run: async () => lancer(), all: async () => lancer(), first: async () => lancer().results[0] ?? null };
  };
  return { sql, prepare, async batch(liste) {
    sql.exec("BEGIN");
    try { const r = liste.map((p) => p.lancer()); sql.exec("COMMIT"); return r; } catch (e) { sql.exec("ROLLBACK"); throw e; }
  } };
}

export function decor() {
  const m = new Map([["reglage:secret", "test"], ...[EMAIL, AUTRE].map((e) => ["utilisateur:" + e, JSON.stringify({ email: e, prenom: "X" })])]);
  const env = { APERCU: "oui", VENTE_CARTE: "oui", ANNEE_EN_LIGNE: "oui", VIREMENT: "oui", DEVIS_DIRECTEUR: "oui", STRIPE_SECRET_KEY: "rk_test_abc", STRIPE_WEBHOOK_SECRET: "whsec_abc", BUDGET: base(), TESTEURS: {
    get: async (c, o) => { const v = m.get(c); return v === undefined ? null : o && o.type === "json" ? JSON.parse(v) : v; },
    put: async (c, v) => void m.set(c, v), delete: async (c) => void m.delete(c),
  } };
  const sessions = {}, remboursements = [], mails = [];
  const etat = { panneRemboursement: false };
  env.EMAIL = { send: async (x) => void mails.push(x) };
  let n = 0, clients = 0;
  // Faux Stripe : garde les sessions créées, au format de l'API.
  globalThis.fetch = async (adresse, o = {}) => {
    const u = new URL(adresse);
    assert.equal(u.hostname, "api.stripe.com");
    assert.equal(o.headers.Authorization, "Bearer " + env.STRIPE_SECRET_KEY);
    if (u.pathname === "/v1/refunds") {
      if (o.method !== "POST") return Response.json({ data: remboursements.filter((r) => r.payment_intent === u.searchParams.get("payment_intent")) });
      if (etat.panneRemboursement) return Response.json({ error: { code: "balance_insufficient" } }, { status: 400 });
      const f = Object.fromEntries(o.body);
      remboursements.push({ payment_intent: f.payment_intent, amount: Number(f.amount), status: "succeeded", metadata: { achat: f["metadata[achat]"] } });
      return Response.json({ id: "re_1" });
    }
    if (u.pathname === "/v1/customers") return Response.json({ id: "cus_" + ++clients });
    if (u.pathname.startsWith("/v1/payment_intents/")) return Response.json({ next_action: { display_bank_transfer_instructions: { hosted_instructions_url: "https://payments.stripe.com/bank_transfers/instructions/x", reference: "ABCD1234", financial_addresses: [{ type: "iban", iban: { iban: "FR1420041010050500013M02606", bic: "ESSAIFRP", account_holder_name: "Essai" } }] } } });
    if (o.method === "POST") {
      const metadata = {};
      for (const [k, v] of o.body) { const c = /^metadata\[(\w+)\]$/.exec(k); if (c) metadata[c[1]] = v; }
      const s = { id: "cs_test_00000000" + ++n, payment_status: "unpaid", payment_intent: "pi_" + n, livemode: false, amount_total: Number(o.body.get("line_items[0][price_data][unit_amount]")), metadata, demande: Object.fromEntries(o.body) };
      sessions[s.id] = s;
      return Response.json({ ...s, url: "https://checkout.stripe.com/c/pay/" + s.id });
    }
    const s = sessions[u.pathname.split("/").pop()];
    return s ? Response.json(s) : Response.json({ error: { type: "invalid_request_error" } }, { status: 404 });
  };
  const demander = async (corps, { email = EMAIL, chemin = "", origine = ORIGINE, cookie } = {}) => {
    const url = new URL(ORIGINE + "/api/compte/achats/carte" + chemin);
    const Cookie = cookie || email && (await fabriquerCookie(env.TESTEURS, email)).split(";")[0];
    return handleAchatsStripe(new Request(url, { method: corps ? "POST" : "GET", headers: { Cookie, Origin: origine }, body: corps && JSON.stringify(corps) }), env, url);
  };
  /** Devis du directeur : { produit, client } crée, sans corps lit la liste. */
  const devis = async (corps, email = EMAIL) => {
    const url = new URL(ORIGINE + "/api/compte/devis"), Cookie = (await fabriquerCookie(env.TESTEURS, email)).split(";")[0];
    const r = await handleDevisEtablissement(new Request(url, { method: corps ? "POST" : "GET", headers: { Cookie, Origin: ORIGINE }, body: corps && JSON.stringify(corps) }), env, url);
    return { statut: r.status, ...(await r.json()) };
  };
  /** Page d'administration : { id } débloque un virement, sans corps lit la liste. */
  const admin = async (corps) => {
    const url = new URL(ORIGINE + "/api/admin/factures" + (corps ? "/debloquer" : ""));
    const r = await handleFacturesAdmin(new Request(url, corps && { method: "POST", headers: { Origin: ORIGINE }, body: JSON.stringify(corps) }), env, url);
    return { statut: r.status, ...(await r.json()) };
  };
  const fiche = (email = EMAIL) => JSON.parse(m.get("utilisateur:" + email));
  const appel = async (...a) => { const r = await demander(...a); return { statut: r.status, ...(await r.json()) }; };
  const evenement = async (type, objet, { secret = env.STRIPE_WEBHOOK_SECRET, livemode = false, t = Math.floor(Date.now() / 1000) } = {}) => {
    const corps = JSON.stringify({ type, livemode, data: { object: objet } });
    const v1 = createHmac("sha256", secret).update(t + "." + corps).digest("hex");
    return (await handleWebhookStripe(new Request(ORIGINE + "/api/stripe/webhook", { method: "POST", headers: { "Stripe-Signature": `t=${t},v1=${"0".repeat(64)},v1=${v1},v0=x` }, body: corps }), env)).status;
  };
  /** Paiement accepté chez Stripe ; le site ne le sait pas encore. */
  const payer = async (produit = "carte_60", acheteur = PARTICULIER, options) => {
    const r = await appel({ produit, acheteur, accord: true }, options);
    assert.ok(r.url, JSON.stringify(r));
    const s = sessions[r.url.split("/").pop()];
    s.payment_status = "paid";
    return s;
  };
  /** Achat complet : crédits et facture. */
  const acheter = async (...a) => { const s = await payer(...a); assert.equal(await evenement("checkout.session.completed", s), 200); return s; };
  const achetes = async (e = EMAIL) => (await creditsDuCompte(env, e)).achetes;
  /** Compte établissement, celui du directeur. */
  const directeur = (email = EMAIL) => m.set("utilisateur:" + email, JSON.stringify({ email, etablissement: { jusqu: "" } }));
  /** Compte établissement demandé, pas encore payé. */
  const demande = (email = EMAIL) => m.set("utilisateur:" + email, JSON.stringify({ email, prenom: "X", demande_etablissement: { nom: "École", personnes: 10 } }));
  return { env, m, directeur, demande, devis, admin, fiche, demander, appel, evenement, payer, acheter, achetes, sessions, remboursements, mails, etat };
}
