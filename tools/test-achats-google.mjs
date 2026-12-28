// Achats Google Play, signalements et accès des examinateurs, sans réseau : node --test tools/test-achats-google.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { compteReconnu, fabriquerCookie, testeurReconnu } from "../src/acces-testeurs.js";
import { handleAchatsGoogle, retirerAchatsAnnules } from "../src/achats-google.js";
import { effacerCredits, creditsDuCompte } from "../src/credits.js";
import { handleExamen } from "../src/examen.js";
import { handleSignalement } from "../src/signalement.js";

const EMAIL = "camille@example.com", AUTRE = "sacha@example.com", JETON = "jeton-d-achat-de-google-play.1";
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
async function cleDeTest() {
  const { privateKey } = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const b64 = Buffer.from(await crypto.subtle.exportKey("pkcs8", privateKey)).toString("base64");
  return JSON.stringify({ client_email: "x@y.iam", private_key: `-----BEGIN PRIVATE KEY-----\n${b64}\n-----END PRIVATE KEY-----\n` });
}
const SA = await cleDeTest();

async function decor() {
  const m = new Map([["reglage:secret", "test"], ...[EMAIL, AUTRE].map((e) => ["utilisateur:" + e, JSON.stringify({ email: e, prenom: "X" })])]);
  const env = { GOOGLE_PLAY_SA_JSON: SA, BUDGET: base(), TESTEURS: {
    get: async (c, o) => { const v = m.get(c); return v === undefined ? null : o && o.type === "json" ? JSON.parse(v) : v; },
    put: async (c, v) => void m.set(c, v), delete: async (c) => void m.delete(c),
  } };
  const google = { achats: {}, consommes: [], annules: [], panneConsommation: false };
  globalThis.fetch = async (adresse, o = {}) => {
    const u = new URL(adresse);
    if (u.hostname === "oauth2.googleapis.com") return Response.json({ access_token: "acces" });
    assert.equal(o.headers.Authorization, "Bearer acces");
    const chemin = u.pathname.replace("/androidpublisher/v3/applications/fr.numeduc.app/purchases", "");
    if (chemin === "/voidedpurchases") return Response.json({ voidedPurchases: google.annules.map((purchaseToken) => ({ purchaseToken })) });
    const consomme = /^\/products\/(\w+)\/tokens\/(.+):consume$/.exec(chemin);
    if (consomme) {
      if (google.panneConsommation) return new Response("", { status: 500 });
      google.consommes.push(consomme[1]);
      google.achats[consomme[2]].productLineItem[0].productOfferDetails.consumptionState = "CONSUMPTION_STATE_CONSUMED";
      return new Response("");
    }
    const a = google.achats[chemin.replace("/productsv2/tokens/", "")];
    return a ? Response.json(a) : new Response("{}", { status: 404 });
  };
  const appel = async (corps, email = EMAIL, entetes = {}) => {
    const Cookie = email && (await fabriquerCookie(env.TESTEURS, email)).split(";")[0];
    const r = await handleAchatsGoogle(new Request("https://numeduc.fr/api/compte/achats/google", { method: corps ? "POST" : "GET", headers: { Cookie, Origin: "https://numeduc.fr", ...entetes }, body: corps && JSON.stringify(corps) }), env);
    return { statut: r.status, ...(await r.json()) };
  };
  const { compte } = await appel();
  const payer = (jeton = JETON, plus = {}) => {
    google.achats[jeton] = { purchaseStateContext: { purchaseState: "PURCHASED" }, orderId: "GPA.1", obfuscatedExternalAccountId: compte,
      productLineItem: [{ productId: "credits_60", productOfferDetails: { quantity: 1, consumptionState: "CONSUMPTION_STATE_YET_TO_BE_CONSUMED" } }], ...plus };
  };
  const achetes = async (e = EMAIL) => (await creditsDuCompte(env, e)).achetes;
  return { env, m, google, appel, payer, achetes, compte };
}

test("vente fermée sans la clé Google, compte exigé, autre site refusé", async () => {
  const { env, appel } = await decor();
  assert.equal((await appel(null, "")).statut, 401);
  assert.equal((await appel({ jeton: JETON }, EMAIL, { Origin: "https://exemple.com" })).statut, 403);
  delete env.GOOGLE_PLAY_SA_JSON;
  assert.deepEqual(await appel(), { statut: 200, ouvert: false });
  assert.equal((await appel({ jeton: JETON })).statut, 503);
});

test("un achat payé donne ses crédits une seule fois, même envoyé deux fois en même temps", async () => {
  const { appel, payer, achetes, google, env } = await decor();
  payer();
  const r = await Promise.all([appel({ jeton: JETON }), appel({ jeton: JETON })]);
  assert.deepEqual(r.map((x) => [x.etat, x.credits]), [["fait", 60], ["fait", 60]]);
  assert.equal((await appel({ jeton: JETON })).etat, "fait");
  assert.equal(await achetes(), 60);
  assert.ok(google.consommes.length >= 1);
  assert.ok(!JSON.stringify(env.BUDGET.sql.prepare("SELECT * FROM credits_achats").all()).includes(EMAIL));
});

test("Google ne répond pas à la consommation : crédits donnés, consommation reprise au renvoi", async () => {
  const { appel, payer, achetes, google } = await decor();
  payer();
  google.panneConsommation = true;
  assert.equal((await appel({ jeton: JETON })).etat, "fait");
  google.panneConsommation = false;
  assert.equal((await appel({ jeton: JETON })).etat, "fait");
  assert.deepEqual(google.consommes, ["credits_60"]);
  assert.equal(await achetes(), 60);
});

test("refusés sans crédit : jeton inventé, paiement en attente ou annulé, autre compte, produit inconnu, déjà consommé", async () => {
  const { appel, payer, achetes } = await decor();
  assert.equal((await appel({ jeton: "x" })).statut, 400);
  assert.equal((await appel({ jeton: JETON })).statut, 400);
  payer(JETON, { purchaseStateContext: { purchaseState: "PENDING" } });
  assert.equal((await appel({ jeton: JETON })).etat, "attente");
  payer(JETON, { purchaseStateContext: { purchaseState: "CANCELLED" } });
  assert.equal((await appel({ jeton: JETON })).erreur, "annule");
  payer(JETON, { productLineItem: [{ productId: "toString" }] });
  assert.equal((await appel({ jeton: JETON })).erreur, "annule");
  payer(JETON, { productLineItem: [{ productId: "credits_60", productOfferDetails: { consumptionState: "CONSUMPTION_STATE_CONSUMED" } }] });
  assert.equal((await appel({ jeton: JETON })).erreur, "deja");
  payer();
  assert.equal((await appel({ jeton: JETON }, AUTRE)).statut, 409);
  assert.equal(await achetes(), 0);
  assert.equal(await achetes(AUTRE), 0);
});

test("achat remboursé : crédits retirés une fois, sans passer sous zéro, et jamais redonnés", async () => {
  const { appel, payer, achetes, google, env } = await decor();
  payer();
  await appel({ jeton: JETON });
  env.BUDGET.sql.exec(`UPDATE credits_comptes SET achetes = 45 WHERE compte = '${EMAIL}'`); // 15 déjà dépensés
  google.annules = [JETON, "jeton-inconnu-de-ce-site-0001"];
  await retirerAchatsAnnules(env);
  await retirerAchatsAnnules(env);
  assert.equal(await achetes(), 0);
  assert.equal((await appel({ jeton: JETON })).erreur, "rembourse");
  // Un second achat n'est pas touché.
  payer("jeton-d-achat-de-google-play.2");
  await appel({ jeton: "jeton-d-achat-de-google-play.2" });
  await retirerAchatsAnnules(env);
  assert.equal(await achetes(), 60);
});

test("compte supprimé : le même achat ne recrédite pas un compte recréé", async () => {
  const { appel, payer, achetes, env, google } = await decor();
  payer();
  await appel({ jeton: JETON });
  await effacerCredits(env, EMAIL);
  await appel({ jeton: JETON });
  assert.equal(await achetes(), 0);
  google.annules = [JETON];
  await retirerAchatsAnnules(env);
});

test("signalement : un mail, compte exigé, message obligatoire", async () => {
  const { env } = await decor();
  const mails = [];
  Object.assign(env, { CONTACT_TO: "admin@example.com", EMAIL: { send: async (x) => void mails.push(x) } });
  const envoyer = async (corps, email = EMAIL) => (await handleSignalement(new Request("https://numeduc.fr/api/compte/signaler", { method: "POST", headers: { Cookie: email && (await fabriquerCookie(env.TESTEURS, email)).split(";")[0] }, body: JSON.stringify(corps) }), env)).status;
  assert.equal(await envoyer({ appli: "pictoeduc", message: "Choquant" }, ""), 401);
  assert.equal(await envoyer({ appli: "pictoeduc", message: " " }), 400);
  assert.equal(await envoyer({ appli: "constructor", message: "x" }), 400);
  assert.equal(await envoyer({ appli: "pictoeduc", titre: "Mains", message: "Choquant" }), 200);
  assert.equal(mails.length, 1);
  assert.match(mails[0].text, /PictoEduc[\s\S]*Mains[\s\S]*Choquant/);
});

test("examinateurs de Google : page absente sans code, connexion au compte d'essai avec le bon code seulement", async () => {
  const { env } = await decor();
  const envoyer = (code) => { const f = new FormData(); f.set("code", code); return handleExamen(new Request("https://numeduc.fr/acces-examen", { method: "POST", body: f }), env); };
  assert.equal(await handleExamen(new Request("https://numeduc.fr/acces-examen"), env), null);
  env.EXAMEN_CODE = "court";
  assert.equal(await envoyer("court"), null);
  env.EXAMEN_CODE = "un-code-assez-long";
  const refus = await envoyer("un-code-assez-lonG");
  assert.equal(refus.status, 403);
  assert.equal(refus.headers.get("Set-Cookie"), null);
  const Cookie = (await envoyer("un-code-assez-long")).headers.get("Set-Cookie").split(";")[0];
  const requete = new Request("https://numeduc.fr/", { headers: { Cookie } });
  assert.equal(await compteReconnu(requete, env.TESTEURS), "examen-google-play@numeduc.fr");
  assert.ok(await testeurReconnu(requete, env.TESTEURS));
});
