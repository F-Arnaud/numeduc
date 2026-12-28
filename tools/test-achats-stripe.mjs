// Achats de crédits par carte (Stripe), sans réseau : node --test tools/test-achats-stripe.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { fabriquerCookie } from "../src/acces-testeurs.js";
import { handleAchatsStripe, handleWebhookStripe } from "../src/achats-stripe.js";
import { creditsDuCompte } from "../src/credits.js";
import { enregistrerPacks, lirePacks, PACKS_DEPART } from "../src/offres.js";

const EMAIL = "camille@example.com", AUTRE = "sacha@example.com", ORIGINE = "https://test.numeduc.fr";
/** Même interface que D1, sur une base SQLite en mémoire. */
function base() {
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

function decor() {
  const m = new Map([["reglage:secret", "test"], ...[EMAIL, AUTRE].map((e) => ["utilisateur:" + e, JSON.stringify({ email: e, prenom: "X" })])]);
  const env = { APERCU: "oui", VENTE_CARTE: "oui", STRIPE_SECRET_KEY: "rk_test_abc", STRIPE_WEBHOOK_SECRET: "whsec_abc", BUDGET: base(), TESTEURS: {
    get: async (c, o) => { const v = m.get(c); return v === undefined ? null : o && o.type === "json" ? JSON.parse(v) : v; },
    put: async (c, v) => void m.set(c, v), delete: async (c) => void m.delete(c),
  } };
  const sessions = {};
  let n = 0;
  // Faux Stripe : garde les sessions créées, au format de l'API.
  globalThis.fetch = async (adresse, o = {}) => {
    const u = new URL(adresse);
    assert.equal(u.hostname, "api.stripe.com");
    assert.equal(o.headers.Authorization, "Bearer " + env.STRIPE_SECRET_KEY);
    if (o.method === "POST") {
      const metadata = {};
      for (const [k, v] of o.body) { const c = /^metadata\[(\w+)\]$/.exec(k); if (c) metadata[c[1]] = v; }
      const s = { id: "cs_test_00000000" + ++n, payment_status: "unpaid", payment_intent: "pi_" + n, livemode: false, metadata, demande: Object.fromEntries(o.body) };
      sessions[s.id] = s;
      return Response.json({ ...s, url: "https://checkout.stripe.com/c/pay/" + s.id });
    }
    const s = sessions[u.pathname.split("/").pop()];
    return s ? Response.json(s) : Response.json({ error: { type: "invalid_request_error" } }, { status: 404 });
  };
  const appel = async (corps, { email = EMAIL, chemin = "", origine = ORIGINE } = {}) => {
    const url = new URL(ORIGINE + "/api/compte/achats/carte" + chemin);
    const Cookie = email && (await fabriquerCookie(env.TESTEURS, email)).split(";")[0];
    const r = await handleAchatsStripe(new Request(url, { method: corps ? "POST" : "GET", headers: { Cookie, Origin: origine }, body: corps && JSON.stringify(corps) }), env, url);
    return { statut: r.status, ...(await r.json()) };
  };
  const evenement = async (type, objet, { secret = env.STRIPE_WEBHOOK_SECRET, livemode = false, t = Math.floor(Date.now() / 1000) } = {}) => {
    const corps = JSON.stringify({ type, livemode, data: { object: objet } });
    const v1 = createHmac("sha256", secret).update(t + "." + corps).digest("hex");
    return (await handleWebhookStripe(new Request(ORIGINE + "/api/stripe/webhook", { method: "POST", headers: { "Stripe-Signature": `t=${t},v1=${"0".repeat(64)},v1=${v1},v0=x` }, body: corps }), env)).status;
  };
  const acheter = async (pack = "carte_60") => {
    const { url } = await appel({ pack });
    const s = sessions[url.split("/").pop()];
    s.payment_status = "paid";
    return s;
  };
  const achetes = async (e = EMAIL) => (await creditsDuCompte(env, e)).achetes;
  return { env, m, appel, evenement, acheter, achetes, sessions };
}

test("vente fermée par défaut, sans clés, ou avec des clés du mauvais mode", async () => {
  const { env, appel } = decor();
  assert.equal((await appel()).ouvert, true);
  for (const change of [{ VENTE_CARTE: "non" }, { STRIPE_SECRET_KEY: "" }, { STRIPE_WEBHOOK_SECRET: "" }, { STRIPE_SECRET_KEY: "sk_live_abc" }, { APERCU: undefined }]) {
    const avant = { ...env };
    Object.assign(env, change);
    assert.deepEqual(await appel(), { statut: 200, ouvert: false }, JSON.stringify(change));
    assert.equal((await appel({ pack: "carte_3" })).statut, 503);
    Object.assign(env, avant);
  }
});

test("compte exigé, autre site et pack inconnu refusés", async () => {
  const { appel } = decor();
  assert.equal((await appel(null, { email: "" })).statut, 401);
  assert.equal((await appel({ pack: "carte_3" }, { origine: "https://exemple.com" })).statut, 403);
  assert.equal((await appel({ pack: "constructor" })).statut, 400);
});

test("le prix et les crédits viennent du serveur", async () => {
  const { appel, sessions } = decor();
  for (const { id: pack, credits, centimes } of PACKS_DEPART) {
    const { url } = await appel({ pack, credits: 9999, centimes: 1 });
    const { demande } = sessions[url.split("/").pop()];
    assert.equal(demande["line_items[0][price_data][unit_amount]"], String(centimes));
    assert.equal(demande["metadata[credits]"], String(credits));
    assert.equal(demande["metadata[compte]"], EMAIL);
  }
});

test("un achat payé donne ses crédits une seule fois : webhook répété et retour en même temps", async () => {
  const { appel, evenement, acheter, achetes, env } = decor();
  const s = await acheter();
  const r = await Promise.all([evenement("checkout.session.completed", s), appel({ session: s.id }, { chemin: "/retour" }), evenement("checkout.session.completed", s)]);
  assert.deepEqual([r[0], r[1].credits, r[2]], [200, 60, 200]);
  assert.equal(await achetes(), 60);
  assert.ok(!JSON.stringify(env.BUDGET.sql.prepare("SELECT * FROM credits_achats").all()).includes(EMAIL));
  await evenement("checkout.session.completed", await acheter("carte_3"));
  assert.equal(await achetes(), 63);
});

test("rien n'est donné : pas payé, session d'un autre compte, autre vente du même compte Stripe", async () => {
  const { appel, evenement, acheter, achetes } = decor();
  const s = await acheter();
  assert.equal((await appel({ session: s.id }, { chemin: "/retour", email: AUTRE })).statut, 409);
  s.payment_status = "unpaid";
  assert.equal((await appel({ session: s.id }, { chemin: "/retour" })).credits, 0);
  assert.equal((await appel({ session: "../balance" }, { chemin: "/retour" })).statut, 400);
  await evenement("checkout.session.completed", { ...s, payment_status: "paid", metadata: {} });
  assert.equal(await achetes(), 0);
  assert.equal(await achetes(AUTRE), 0);
});

test("webhook : fausse signature, événement trop ancien et mauvais mode refusés", async () => {
  const { evenement, acheter, achetes, env } = decor();
  const s = await acheter();
  assert.equal(await evenement("checkout.session.completed", s, { secret: "whsec_faux" }), 400);
  assert.equal(await evenement("checkout.session.completed", s, { t: Math.floor(Date.now() / 1000) - 3600 }), 400);
  assert.equal(await evenement("checkout.session.completed", s, { livemode: true }), 200);
  env.APERCU = undefined; // vrai site : un paiement de test ne compte pas
  assert.equal(await evenement("checkout.session.completed", s), 200);
  assert.equal(await achetes(), 0);
});

test("panne de la base : Stripe est invité à renvoyer l'événement", async () => {
  const { evenement, acheter, achetes, env } = decor();
  const s = await acheter(), batch = env.BUDGET.batch;
  env.BUDGET.batch = async () => { throw new Error("panne"); };
  assert.equal(await evenement("checkout.session.completed", s), 500);
  env.BUDGET.batch = batch;
  assert.equal(await evenement("checkout.session.completed", s), 200);
  assert.equal(await achetes(), 60);
});

test("remboursement total ou contestation perdue : crédits retirés une fois, sans passer sous zéro ; partiel : inchangé", async () => {
  const { evenement, acheter, achetes, env } = decor();
  const a = await acheter(), b = await acheter("carte_16");
  await evenement("checkout.session.completed", a);
  await evenement("checkout.session.completed", b);
  await evenement("charge.refunded", { payment_intent: a.payment_intent, refunded: false });
  await evenement("charge.dispute.closed", { payment_intent: a.payment_intent, status: "won" });
  assert.equal(await achetes(), 76);
  await evenement("charge.refunded", { payment_intent: a.payment_intent, refunded: true });
  await evenement("charge.refunded", { payment_intent: a.payment_intent, refunded: true });
  assert.equal(await achetes(), 16);
  await evenement("checkout.session.completed", a); // renvoyé en retard
  assert.equal(await achetes(), 16);
  env.BUDGET.sql.exec(`UPDATE credits_comptes SET achetes = 5 WHERE compte = '${EMAIL}'`);
  await evenement("charge.dispute.closed", { payment_intent: b.payment_intent, status: "lost" });
  assert.equal(await achetes(), 0);
});

test("un prix changé dans l'admin vaut dès le paiement suivant", async () => {
  const { env, appel, sessions } = decor();
  await enregistrerPacks(env.BUDGET, (await lirePacks(env.BUDGET)).map((p) => (p.id === "carte_60" ? { ...p, credits: 70, centimes: 1099 } : p)));
  assert.deepEqual((await appel()).packs[2], { id: "carte_60", credits: 70, centimes: 1099 });
  const { demande } = sessions[(await appel({ pack: "carte_60" })).url.split("/").pop()];
  assert.deepEqual([demande["line_items[0][price_data][unit_amount]"], demande["metadata[credits]"]], ["1099", "70"]);
});
