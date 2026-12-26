// Session administrateur et Scan Manuscrit : chaque génération est comptée une fois, au bon endroit.
//   node --test tools/test-comptage-applis.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { fabriquerCookie, fabriquerCookieAdmin } from "../src/acces-testeurs.js";
import { COMPTE_ADMIN, ouvrirGeneration, preparerCredits } from "../src/credits.js";
import { handleCreditsAdmin } from "../src/credits-admin.js";
import { creditsInsuffisants } from "../src/scan-acces.js";

function d1() {
  const sql = new DatabaseSync(":memory:");
  const lancer = (s, v) => {
    const st = sql.prepare(s);
    return st.columns().length ? { results: st.all(...v), meta: { changes: 0 } } : { results: [], meta: { changes: Number(st.run(...v).changes) } };
  };
  const prepare = (s, v = []) => ({ bind: (...x) => prepare(s, x), exec: () => lancer(s, v), run: async () => lancer(s, v), all: async () => lancer(s, v), first: async () => lancer(s, v).results[0] ?? null });
  return { prepare, async batch(l) { sql.exec("BEGIN"); try { const r = l.map((p) => p.exec()); sql.exec("COMMIT"); return r; } catch (e) { sql.exec("ROLLBACK"); throw e; } } };
}
const BUDGET = d1(); // une seule base : src/budget.js ne crée ses tables qu’une fois par processus
async function decor() {
  const m = new Map([["reglage:secret", "test"], ["utilisateur:a@b.fr", '{"email":"a@b.fr"}']]);
  const TESTEURS = {
    get: async (c, o) => { const v = m.get(c); return v === undefined ? null : o && o.type === "json" ? JSON.parse(v) : v; },
    list: async ({ prefix }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }),
  };
  const env = { BUDGET, TESTEURS, COMPTEUR_CLE: "test" };
  const admin = (await fabriquerCookieAdmin(TESTEURS)).split(";")[0], compte = (await fabriquerCookie(TESTEURS, "a@b.fr")).split(";")[0];
  await preparerCredits(env.BUDGET);
  for (const t of ["mouvements", "comptes", "reglages"]) await env.BUDGET.prepare(`DELETE FROM credits_${t}`).run();
  await env.BUDGET.prepare("INSERT INTO credits_reglages VALUES ('mode', '\"bloquer\"'), ('inscription', '1')").run();
  const generer = async (Cookie, appli) => { const g = await ouvrirGeneration(new Request("https://numeduc.fr/x", { headers: { Cookie } }), env, appli); if (!g.refus) await g.fin(true); return g.refus; };
  const lignes = async () => {
    const url = new URL("https://numeduc.fr/api/admin/credits");
    const { comptes } = await (await handleCreditsAdmin(new Request(url, { headers: { Cookie: admin } }), env, url)).json();
    return Object.fromEntries(comptes.map((c) => [c.email, c.total.applis]));
  };
  return { admin, compte, generer, lignes };
}

test("admin sans compte : ligne « admin », jamais bloquée ; avec un compte : sa ligne à lui, pas les deux", async () => {
  const { admin, compte, generer, lignes } = await decor();
  assert.deepEqual(await lignes(), { "a@b.fr": {}, [COMPTE_ADMIN]: {} });
  for (let i = 0; i < 3; i++) assert.equal(await generer(admin, "pictoeduc"), "");
  for (let i = 0; i < 2; i++) assert.equal(await generer(admin + "; " + compte, "exoeduc"), "");
  assert.deepEqual(await lignes(), { "a@b.fr": { exoeduc: 2 }, [COMPTE_ADMIN]: { pictoeduc: 3 } });
});
test("Scan Manuscrit : 1 crédit par page, refusé à zéro avec un message lisible", async () => {
  const { compte, generer, lignes } = await decor();
  assert.equal(await generer(compte, "scan"), "");
  const refus = await generer(compte, "scan");
  assert.match(refus, /en demande 1 crédit/);
  const r = creditsInsuffisants(refus);
  assert.equal(r.status, 429);
  assert.equal((await r.json()).error.message, refus);
  assert.deepEqual((await lignes())["a@b.fr"], { scan: 1 });
});
test("sans compte ni session admin : rien n'est noté", async () => {
  const { generer, lignes } = await decor();
  assert.equal(await generer("", "texteduc"), "");
  assert.deepEqual(await lignes(), { "a@b.fr": {}, [COMPTE_ADMIN]: {} });
});
