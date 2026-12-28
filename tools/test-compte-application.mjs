// Lien application Android ↔ compte (src/compte-application.js), sans réseau : node --test tools/test-compte-application.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { compteReconnu, fabriquerCookie } from "../src/acces-testeurs.js";
import { estPageConnexionApp, handleCompteApplication } from "../src/compte-application.js";

const EMAIL = "camille@example.com", CLE = "utilisateur:" + EMAIL;
const SECRET = "s".repeat(43), DEFI = createHash("sha256").update(SECRET).digest("base64url");
function creer() {
  const m = new Map([["reglage:secret", "test"], [CLE, JSON.stringify({ email: EMAIL, prenom: "Camille", inscrit: "2026-12-01" })]]);
  return { m, TESTEURS: {
    get: async (c, o) => { const v = m.get(c); return v === undefined ? null : o && o.type === "json" ? JSON.parse(v) : v; },
    put: async (c, v) => void m.set(c, v), delete: async (c) => void m.delete(c),
  } };
}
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
  return { prepare, async batch(liste) {
    sql.exec("BEGIN");
    try { const r = liste.map((p) => p.lancer()); sql.exec("COMMIT"); return r; } catch (e) { sql.exec("ROLLBACK"); throw e; }
  } };
}
async function appel(env, action, corps, entetes = {}) {
  const url = new URL("https://numeduc.fr/api/compte/application" + action);
  const r = await handleCompteApplication(new Request(url, { method: corps ? "POST" : "GET", headers: entetes, body: corps && JSON.stringify(corps) }), env, url);
  return { statut: r.status, ...(await r.json()) };
}
const cookie = async (env) => ({ Cookie: (await fabriquerCookie(env.TESTEURS, EMAIL)).split(";")[0], Origin: "https://numeduc.fr" });
async function code(env) {
  const r = await appel(env, "/autoriser", { defi: DEFI }, await cookie(env));
  return new URL(r.adresse).searchParams.get("code");
}

test("parcours complet : code, jeton, lecture du compte", async () => {
  const env = creer(), c = await code(env);
  assert.ok(!Buffer.from(c.split(".")[1], "base64url").toString("latin1").includes("camille"));
  const r = await appel(env, "/echanger", { code: c, secret: SECRET });
  assert.equal(r.statut, 200);
  assert.equal(r.email, EMAIL);
  assert.equal((await appel(env, "", null, { Authorization: "Bearer " + r.jeton })).email, EMAIL);
});
test("refus : non connecté, autre site, mauvais secret, code altéré, code pris pour un jeton et l'inverse", async () => {
  const env = creer(), c = await code(env);
  assert.equal((await appel(env, "/autoriser", { defi: DEFI })).statut, 401);
  assert.equal((await appel(env, "/autoriser", { defi: DEFI }, { ...(await cookie(env)), Origin: "https://exemple.com" })).statut, 403);
  assert.equal((await appel(env, "/autoriser", { defi: "court" }, await cookie(env))).statut, 400);
  assert.equal((await appel(env, "/echanger", { code: c, secret: "x".repeat(43) })).statut, 400);
  assert.equal((await appel(env, "/echanger", { code: (c[0] === "A" ? "B" : "A") + c.slice(1), secret: SECRET })).statut, 400);
  assert.equal((await appel(env, "", null, { Authorization: "Bearer " + c })).statut, 401);
  const { jeton } = await appel(env, "/echanger", { code: c, secret: SECRET });
  assert.equal((await appel(env, "/echanger", { code: jeton, secret: SECRET })).statut, 400);
});
test("code périmé après 10 minutes", async (t) => {
  const env = creer(), c = await code(env);
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 11 * 60 * 1000 });
  assert.equal((await appel(env, "/echanger", { code: c, secret: SECRET })).statut, 400);
});
test("compte supprimé puis recréé : l'ancien jeton ne sert plus", async () => {
  const env = creer(), { jeton } = await appel(env, "/echanger", { code: await code(env), secret: SECRET });
  const lire = async () => (await appel(env, "", null, { Authorization: "Bearer " + jeton })).statut;
  assert.equal(await lire(), 200);
  env.m.delete(CLE);
  assert.equal(await lire(), 401);
  env.m.set(CLE, JSON.stringify({ email: EMAIL, inscrit: "2027-01-02" }));
  assert.equal(await lire(), 401);
});
test("application NumEduc : la session du compte, jamais pour un code de Scan Manuscrit", async () => {
  const env = creer(), { adresse } = await appel(env, "/autoriser", { defi: DEFI, application: "numeduc" }, await cookie(env));
  assert.ok(adresse.startsWith("numeduc://connexion?code="));
  const echanger = async (code, secret) => {
    const url = new URL("https://numeduc.fr/api/compte/application/echanger");
    return handleCompteApplication(new Request(url, { method: "POST", body: JSON.stringify({ code, secret }) }), env, url);
  };
  const c = new URL(adresse).searchParams.get("code");
  const refus = await echanger(c, "x".repeat(43));
  assert.equal(refus.status, 400);
  assert.equal(refus.headers.get("Set-Cookie"), null);
  const r = await echanger(c, SECRET);
  assert.deepEqual(await r.json(), { ok: true });
  const session = r.headers.get("Set-Cookie").split(";")[0];
  assert.equal(await compteReconnu(new Request("https://numeduc.fr/", { headers: { Cookie: session } }), env.TESTEURS), EMAIL);
  const scan = await echanger(await code(env), SECRET);
  assert.equal(scan.headers.get("Set-Cookie"), null);
  assert.ok((await scan.json()).jeton);
});
test("adresse de la page : seulement avec un défi complet", () => {
  assert.ok(estPageConnexionApp("/connexion-app/" + DEFI));
  assert.ok(estPageConnexionApp("/connexion-app/numeduc/" + DEFI));
  assert.ok(!estPageConnexionApp("/connexion-app/abc"));
  assert.ok(!estPageConnexionApp("/connexion-app/autre/" + DEFI));
});
test("un scan prend un crédit, une seule fois ; échec rendu ; solde vide refusé, même en mode « compter »", async () => {
  const env = { ...creer(), BUDGET: base() };
  const { jeton, credits } = await appel(env, "/echanger", { code: await code(env), secret: SECRET });
  const entetes = { Authorization: "Bearer " + jeton };
  const solde = async () => (await appel(env, "", null, entetes)).credits.reste;
  const reserver = async (scan) => (await appel(env, "/reserver", { scan }, entetes)).statut;
  const terminer = (scan, reussi) => appel(env, "/terminer", { scan, reussi }, entetes);
  const depart = credits.reste;
  assert.equal(credits.prix, 1);
  assert.equal(await reserver("scan-0001"), 200);
  assert.equal(await reserver("scan-0001"), 200);
  assert.equal(await solde(), depart - 1);
  await terminer("scan-0001", true);
  await terminer("scan-0001", false); // déjà validé : rien n'est rendu
  assert.equal(await solde(), depart - 1);
  assert.equal(await reserver("scan-0002"), 200);
  await terminer("scan-0002", false);
  await terminer("scan-0002", false);
  assert.equal(await solde(), depart - 1);
  assert.equal(await reserver("scan-0002"), 409);
  for (let i = 0; i < depart - 1; i++) assert.equal(await reserver("scan-1" + String(i).padStart(3, "0")), 200);
  assert.equal(await reserver("scan-fini"), 409);
  assert.equal(await solde(), 0);
  assert.equal((await appel(env, "/reserver", { scan: "scan-0003" })).statut, 401);
});
