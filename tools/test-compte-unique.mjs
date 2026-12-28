// Supprimer puis recréer son compte ne redonne pas les crédits de l'inscription : node --test tools/test-compte-unique.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { adresseUnique, purgerEmpreintes } from "../src/compte-unique.js";
import { handleCompte } from "../src/comptes.js";
import { ouvrirGeneration, preparerCredits } from "../src/credits.js";

function d1() {
  const sql = new DatabaseSync(":memory:");
  const lancer = (s, v) => {
    const st = sql.prepare(s);
    return st.columns().length ? { results: st.all(...v), meta: { changes: 0 } } : { results: [], meta: { changes: Number(st.run(...v).changes) } };
  };
  const prepare = (s, v = []) => ({ bind: (...x) => prepare(s, x), exec: () => lancer(s, v), run: async () => lancer(s, v), all: async () => lancer(s, v), first: async () => lancer(s, v).results[0] ?? null });
  return { sql, prepare, async batch(l) { sql.exec("BEGIN"); try { const r = l.map((p) => p.exec()); sql.exec("COMMIT"); return r; } catch (e) { sql.exec("ROLLBACK"); throw e; } } };
}
async function decor() {
  const m = new Map([["reglage:secret", "test"]]);
  const TESTEURS = {
    get: async (c, o) => { const v = m.get(c); return v === undefined ? null : o && o.type === "json" ? JSON.parse(v) : v; },
    put: async (c, v) => void m.set(c, v), delete: async (c) => void m.delete(c),
    list: async ({ prefix }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }),
  };
  const env = { BUDGET: d1(), TESTEURS };
  await preparerCredits(env.BUDGET);
  await env.BUDGET.prepare(`INSERT INTO credits_reglages VALUES ('mode', '"bloquer"')`).run();
  const appel = (chemin, cookie, corps) => {
    const url = new URL("https://numeduc.fr/api/compte" + chemin);
    return handleCompte(new Request(url, { method: corps ? "POST" : "GET", headers: { Cookie: cookie, Origin: url.origin }, body: corps && new URLSearchParams(corps) }), env, url);
  };
  let n = 0;
  /** Le clic sur le lien reçu par mail. */
  const ouvrir = async (email) => {
    const t = String(++n).padStart(48, "a");
    m.set("verif-compte:" + t, JSON.stringify({ email, prenom: "Camille", nom: "Exemple" }));
    return (await appel("/confirmer", "", { t })).headers.get("Set-Cookie").split(";")[0];
  };
  const reste = async (cookie) => (await (await appel("", cookie)).json()).credits.reste;
  const supprimer = (cookie) => appel("/supprimer", cookie, { x: "1" });
  const generer = async (cookie, fois) => {
    let ok = 0;
    for (let i = 0; i < fois; i++) {
      const g = await ouvrirGeneration(new Request("https://numeduc.fr/x", { headers: { Cookie: cookie } }), env, "exoeduc");
      if (!g.refus) { ok++; await g.fin(true); }
    }
    return ok;
  };
  return { env, m, ouvrir, reste, supprimer, generer };
}
const tables = (env) => JSON.stringify(["credits_comptes", "credits_mouvements", "credits_empreintes"].map((t) => env.BUDGET.sql.prepare(`SELECT * FROM ${t}`).all()));

test("supprimer puis recréer, même plusieurs fois : 30 crédits au total, même des mois après", async () => {
  const { env, ouvrir, reste, supprimer, generer } = await decor();
  let total = 0;
  for (const fois of [10, 15, 20]) {
    const cookie = await ouvrir("camille@example.com");
    assert.equal(await reste(cookie), 30 - total);
    total += await generer(cookie, fois);
    await supprimer(cookie);
    env.BUDGET.sql.exec("UPDATE credits_empreintes SET mois = '2026-01'");
    await purgerEmpreintes(env.BUDGET);
    assert.ok(!tables(env).includes("camille"), "aucune adresse ne reste en base");
  }
  assert.equal(total, 30);
  assert.equal(await reste(await ouvrir("camille@example.com")), 0);
  assert.equal(await reste(await ouvrir("autre@example.com")), 30);
});
test("variantes Gmail : même compte, et rien à gagner en revenant avec une autre", async () => {
  const { m, ouvrir, reste, supprimer, generer } = await decor();
  const a = await ouvrir("jean.dupont@gmail.com");
  await generer(a, 5);
  const b = await ouvrir("jeandupont+test@gmail.com");
  assert.equal(await reste(b), 25);
  assert.deepEqual([...m.keys()].filter((k) => k.startsWith("utilisateur:")), ["utilisateur:jean.dupont@gmail.com"]);
  await supprimer(b);
  assert.deepEqual([...m.keys()].filter((k) => /dupont/.test(k)), []);
  assert.equal(await reste(await ouvrir("j.e.a.n.dupont@googlemail.com")), 25);
});
test("adresse simplifiée : seulement chez Gmail", () => {
  assert.equal(adresseUnique("Jean.dupont+a+b@gmail.com".toLowerCase()), "jeandupont@gmail.com");
  for (const e of ["jean.dupont@ac-lyon.fr", "jean+a@outlook.com", "+x@gmail.com", "a@notgmail.com"]) assert.equal(adresseUnique(e), e);
});
test("l'empreinte est effacée après 2 ans", async () => {
  const { env, ouvrir, supprimer, generer } = await decor();
  const c = await ouvrir("camille@example.com");
  await generer(c, 3);
  await supprimer(c);
  const compter = () => env.BUDGET.sql.prepare("SELECT COUNT(*) AS n FROM credits_empreintes").get().n;
  await purgerEmpreintes(env.BUDGET);
  assert.equal(compter(), 1);
  env.BUDGET.sql.exec("UPDATE credits_empreintes SET mois = '2020-01'");
  await purgerEmpreintes(env.BUDGET);
  assert.equal(compter(), 0);
});
