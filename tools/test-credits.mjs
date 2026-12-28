// Tests des crédits (src/credits.js, src/credits-admin.js), sur une vraie base SQLite en mémoire :
//   node --test tools/test-credits.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { fabriquerCookie, fabriquerCookieAdmin } from "../src/acces-testeurs.js";
import { creditsDuCompte, ENTETE_DEJA_COMPTE, laissezPasser, moisParis, ouvrirGeneration, prixAppli, preparerCredits } from "../src/credits.js";
import { handleCreditsAdmin, purgerCredits } from "../src/credits-admin.js";
import { handleCompte, phraseCreditsOfferts } from "../src/comptes.js";

const EMAIL = "camille@example.com";
function d1() {
  const sql = new DatabaseSync(":memory:");
  // Le tableau Budget ne crée cette table qu'une fois par démarrage, alors que chaque essai a sa base.
  sql.exec("CREATE TABLE reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)");
  const lancer = (s, v) => {
    const st = sql.prepare(s);
    if (st.columns().length) return { results: st.all(...v), meta: { changes: 0 } };
    return { results: [], meta: { changes: Number(st.run(...v).changes) } };
  };
  const prepare = (s, v = []) => ({
    bind: (...x) => prepare(s, x),
    exec: () => lancer(s, v),
    run: async () => lancer(s, v),
    all: async () => lancer(s, v),
    first: async () => lancer(s, v).results[0] ?? null,
  });
  return {
    sql, prepare,
    async batch(liste) {
      sql.exec("BEGIN");
      try { const r = liste.map((p) => p.exec()); sql.exec("COMMIT"); return r; } catch (e) { sql.exec("ROLLBACK"); throw e; }
    },
  };
}
function kv(entrees) {
  const m = new Map([["reglage:secret", "test"], ...entrees]);
  return {
    get: async (c, o) => { const v = m.get(c); return v === undefined ? null : o && o.type === "json" ? JSON.parse(v) : v; },
    put: async (c, v) => void m.set(c, v),
    delete: async (c) => void m.delete(c),
    list: async ({ prefix }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }),
  };
}
async function decor(reglages = {}) {
  const env = { BUDGET: d1(), COMPTEUR_CLE: "exoeduc-web", TESTEURS: kv([["utilisateur:" + EMAIL, JSON.stringify({ email: EMAIL, prenom: "Camille", nom: "Exemple" })]]) };
  const cookie = (await fabriquerCookie(env.TESTEURS, EMAIL)).split(";")[0];
  const admin = (await fabriquerCookieAdmin(env.TESTEURS)).split(";")[0];
  const requete = (entetes = {}) => new Request("https://numeduc.fr/api/exoeduc", { method: "POST", headers: { Cookie: cookie, ...entetes } });
  const api = async (chemin, corps, c = admin) => {
    const url = new URL("https://numeduc.fr/api/admin/credits" + chemin);
    const r = await handleCreditsAdmin(new Request(url, { method: corps ? "POST" : "GET", headers: { Cookie: c }, body: corps && JSON.stringify(corps) }), env, url);
    return { statut: r.status, ...(await r.json()) };
  };
  if (Object.keys(reglages).length) assert.equal((await api("/reglages", reglages)).statut, 200);
  return { env, cookie, admin, requete, api, solde: () => creditsDuCompte(env, EMAIL), ajuster: (quantite, demande = crypto.randomUUID()) => api("/ajuster", { email: EMAIL, quantite, demande }) };
}

test("compte 1 pour ExoEduc et 3 pour FluxEduc ; un échec rend les crédits, une seule fois", async () => {
  const { env, requete, solde } = await decor();
  await (await ouvrirGeneration(requete(), env, "exoeduc")).fin(true);
  await (await ouvrirGeneration(requete(), env, "fluxeduc")).fin(true);
  assert.equal((await solde()).reste, 26);
  const g = await ouvrirGeneration(requete(), env, "fluxeduc");
  assert.equal((await solde()).reste, 23);
  await g.fin(false); await g.fin(false); await g.fin(true);
  const s = await solde();
  assert.deepEqual([s.reste, s.utilises, s.generations], [26, 4, 2]);
});
test("mode compter : jamais refusé, même à zéro", async () => {
  const { env, requete, solde } = await decor({ inscription: 2 });
  const g = await ouvrirGeneration(requete(), env, "fluxeduc");
  assert.equal(g.refus, ""); await g.fin(true);
  assert.equal((await solde()).reste, 0);
  assert.equal((await ouvrirGeneration(requete(), env, "fluxeduc")).refus, "");
});
test("mode bloquer : dix clics simultanés ne dépassent pas la limite ; l'administrateur passe toujours", async () => {
  const { env, requete, solde, cookie, admin } = await decor({ mode: "bloquer", inscription: 4 });
  const r = await Promise.all(Array.from({ length: 10 }, () => ouvrirGeneration(requete(), env, "exoeduc")));
  assert.equal(r.filter((g) => !g.refus).length, 4);
  assert.match(r.find((g) => g.refus).refus, /plus de crédits/);
  assert.equal((await solde()).reste, 0);
  assert.equal((await ouvrirGeneration(requete({ Cookie: cookie + "; " + admin }), env, "exoeduc")).refus, "");
});
test("ordre des réserves : inscription, puis offerts, puis achetés ; l'échec rend chacune", async () => {
  const { env, requete, solde, ajuster } = await decor({ mode: "bloquer", inscription: 1 });
  await ajuster(1);
  env.BUDGET.sql.exec("UPDATE credits_comptes SET achetes = 5");
  const g = await ouvrirGeneration(requete(), env, "fluxeduc");
  let s = await solde(); assert.deepEqual([s.reste_gratuits, s.offerts, s.achetes], [0, 0, 4]);
  await g.fin(false);
  s = await solde(); assert.deepEqual([s.reste_gratuits, s.offerts, s.achetes], [1, 1, 5]);
});
test("ajout et retrait : jamais sous zéro, achats intacts, double envoi sans effet", async () => {
  const { env, solde, ajuster, api } = await decor({ inscription: 10 });
  const d = crypto.randomUUID();
  assert.equal((await ajuster(20, d)).applique, 20);
  assert.equal((await ajuster(20, d)).applique, 20);
  assert.equal((await solde()).reste, 30);
  env.BUDGET.sql.exec("UPDATE credits_comptes SET achetes = 7");
  assert.equal((await ajuster(-25)).applique, -25);
  let s = await solde(); assert.deepEqual([s.reste_gratuits, s.offerts, s.achetes], [5, 0, 7]);
  assert.equal((await ajuster(-100)).applique, -5);
  s = await solde(); assert.deepEqual([s.reste_gratuits, s.offerts, s.achetes], [0, 0, 7]);
  assert.equal((await api("/ajuster", { email: "inconnu@example.com", quantite: 1, demande: crypto.randomUUID() })).statut, 404);
});
test("crédits gratuits donnés une seule fois : rien de neuf au mois suivant ; un échec les rend", async () => {
  const { env, requete, solde, ajuster } = await decor({ mode: "bloquer", inscription: 5 });
  await ajuster(2);
  const g = await ouvrirGeneration(requete(), env, "fluxeduc");
  env.BUDGET.sql.exec("UPDATE credits_comptes SET mois = '2026-01'; UPDATE credits_mouvements SET mois = '2026-01'");
  assert.deepEqual([(await solde()).reste_gratuits, (await solde()).offerts], [2, 2]);
  await (await ouvrirGeneration(requete(), env, "exoeduc")).fin(true);
  assert.equal((await solde()).reste_gratuits, 1);
  await g.fin(false);
  assert.equal((await solde()).reste_gratuits, 4);
  for (let i = 0; i < 6; i++) await (await ouvrirGeneration(requete(), env, "exoeduc")).fin(true);
  assert.match((await ouvrirGeneration(requete(), env, "exoeduc")).refus, /^Vous n’avez plus de crédits\. Votre solde/);
});
test("nombre de crédits à l'inscription : un changement ne touche pas les comptes déjà ouverts", async () => {
  const { env, requete, solde, api } = await decor();
  await (await ouvrirGeneration(requete(), env, "exoeduc")).fin(true);
  for (const inscription of [10, 100]) {
    assert.equal((await api("/reglages", { inscription })).statut, 200);
    assert.deepEqual([(await solde()).reste, (await solde()).gratuits], [29, 30]);
  }
  assert.equal((await creditsDuCompte(env, "neuf@example.com")).reste, 100);
});
test("page fermée en cours de route : crédits rendus après 30 minutes", async () => {
  const { env, requete, solde } = await decor();
  await ouvrirGeneration(requete(), env, "fluxeduc");
  env.BUDGET.sql.exec("UPDATE credits_mouvements SET ts = '2026-01-01T00:00:00Z'");
  assert.equal((await solde()).reste, 30);
});
test("même solde partout (Mon compte, applications, administration), après un ajout ou une génération interrompue", async () => {
  const { env, cookie, requete, api, ajuster } = await decor({ mode: "bloquer" });
  const partout = async (ordre) => {
    const url = new URL("https://numeduc.fr/api/compte");
    const lire = {
      compte: async () => (await (await handleCompte(new Request(url, { headers: { Cookie: cookie } }), env, url)).json()).credits.reste,
      appli: async () => (await prixAppli(requete(), env, "texteduc")).reste,
      admin: async () => (await api("")).comptes.find((c) => c.email === EMAIL).solde.reste,
    };
    const soldes = {};
    for (const o of ordre) soldes[o] = await lire[o]();
    return soldes;
  };
  await (await ouvrirGeneration(requete(), env, "fluxeduc")).fin(true);
  await ajuster(2);
  assert.deepEqual(await partout(["compte", "appli", "admin"]), { compte: 29, appli: 29, admin: 29 });
  // Interrompue depuis plus de 30 minutes : rendue quel que soit le premier endroit consulté.
  for (const ordre of [["admin", "appli", "compte"], ["appli", "admin", "compte"]]) {
    await ouvrirGeneration(requete(), env, "fluxeduc");
    env.BUDGET.sql.exec("UPDATE credits_mouvements SET ts = '2026-01-01T00:00:00Z' WHERE statut = 'reserve'");
    assert.deepEqual(await partout(ordre), { admin: 29, appli: 29, compte: 29 });
  }
});
test("sans compte ou base en panne : rien n'est noté ni bloqué", async () => {
  const { env, requete } = await decor({ mode: "bloquer", inscription: 0 });
  assert.equal((await ouvrirGeneration(requete({ Cookie: "" }), env, "exoeduc")).refus, "");
  const panne = { ...env, BUDGET: { prepare() { throw new Error("panne"); } } };
  assert.equal((await ouvrirGeneration(requete(), panne, "exoeduc")).refus, "");
});
test("appel de FluxEduc vers TextEduc : gratuit avec la signature, compté si elle est inventée", async () => {
  const { env, requete, solde } = await decor();
  await (await ouvrirGeneration(requete({ [ENTETE_DEJA_COMPTE]: await laissezPasser(env.TESTEURS) }), env, "texteduc")).fin(true);
  assert.equal((await solde()).reste, 30);
  await (await ouvrirGeneration(requete({ [ENTETE_DEJA_COMPTE]: "9999999999." + "a".repeat(64) }), env, "texteduc")).fin(true);
  assert.equal((await solde()).reste, 29);
});
test("admin : coût par utilisateur, aides gratuites mais chiffrées, réglages vérifiés, accès protégé", async () => {
  const { env, requete, api, cookie } = await decor();
  const g = await ouvrirGeneration(requete(), env, "exoeduc");
  g.noter("mistral", "mistral-medium-latest", 1e6, 0, 0); g.noter("mistral", "mistral-medium-latest", 1e6, 0, 0);
  await g.fin(true);
  const aide = await ouvrirGeneration(requete(), env, "fluxeduc", { aide: true });
  aide.noter("gemini", "gemini-nano-banana-3", 0, 0, 1000); await aide.fin(true);
  // TextEduc : deux documents validés puis une création = 2 crédits et une seule génération.
  for (const o of [{ document: true }, { document: true }, { avecDocuments: true }]) await (await ouvrirGeneration(requete(), env, "texteduc", o)).fin(true);
  const [c] = (await api("")).comptes;
  assert.deepEqual([c.prenom, c.mois.n, c.mois.credits, c.solde.reste], ["Camille", 2, 3, 27]);
  assert.ok(Math.abs(c.mois.cout - (2 * 1.5 + 39) * 0.85) < 1e-9);
  assert.equal((await api("/historique?email=" + EMAIL)).mouvements.length, 4);
  assert.equal((await api("/reglages", { inscription: -1 })).statut, 400);
  assert.equal((await api("/reglages", { prix: { exoeduc: 1.5, texteduc: 1, pictoeduc: 1, fluxeduc: 3 } })).statut, 400);
  assert.equal((await api("", null, cookie)).statut, 401);
});
test("suppression du compte et purge : plus rien dans la base", async () => {
  const { env, requete, cookie } = await decor();
  await (await ouvrirGeneration(requete(), env, "exoeduc")).fin(true);
  const url = new URL("https://numeduc.fr/api/compte/supprimer");
  const n = () => env.BUDGET.sql.prepare("SELECT (SELECT COUNT(*) FROM credits_comptes) + (SELECT COUNT(*) FROM credits_mouvements) AS n").get().n;
  assert.equal(n(), 2);
  assert.equal((await handleCompte(new Request(url, { method: "POST", headers: { Cookie: cookie } }), env, url)).status, 200);
  assert.equal(n(), 0);
  await preparerCredits(env.BUDGET);
  env.BUDGET.sql.exec(`INSERT INTO credits_mouvements (id, compte, ts, mois, type, statut) VALUES ('x', 'a', '2020-01-01', '${moisParis()}', 'generation', 'fait')`);
  await purgerCredits(env.BUDGET);
  assert.equal(n(), 0);
});
test("Mon compte ne reçoit que le total de crédits, jamais le nombre de générations", async () => {
  const { env, cookie, requete } = await decor();
  await (await ouvrirGeneration(requete(), env, "fluxeduc")).fin(true);
  const url = new URL("https://numeduc.fr/api/compte");
  const r = await handleCompte(new Request(url, { headers: { Cookie: cookie } }), env, url);
  const { credits } = await r.json();
  assert.deepEqual(Object.keys(credits).sort(), ["nom", "reste"]);
  assert.equal(credits.reste, 27);
});
test("services gratuits : plafond sur 24 heures par compte, sans toucher aux crédits ni aux autres services", async () => {
  const { env, requete, solde, admin } = await decor();
  const aide = (r = requete()) => ouvrirGeneration(r, env, "texteduc", { aide: true, aidesMax: 3 });
  const dix = await Promise.all(Array.from({ length: 10 }, () => aide()));
  assert.equal(dix.filter((c) => !c.refus).length, 3);
  assert.match(dix.find((c) => c.refus).refus, /service gratuit/);
  assert.equal((await solde()).reste, 30);
  assert.equal((await ouvrirGeneration(requete(), env, "texteduc")).refus, "");
  assert.equal((await ouvrirGeneration(requete(), { ...env, COMPTEUR_CLE: "autre" }, "texteduc", { aide: true, aidesMax: 3 })).refus, "");
  assert.equal((await aide(new Request("https://numeduc.fr/", { headers: { Cookie: admin } }))).refus, "");
  env.BUDGET.sql.exec("UPDATE credits_mouvements SET ts = '2026-01-01T00:00:00.000Z' WHERE type = 'aide'");
  assert.equal((await aide()).refus, "");
});
test("participant à une formation : jamais bloqué, solde intact, générations comptées ; puis limité de nouveau à la fin", async () => {
  const { env, cookie, requete, solde, api } = await decor({ inscription: 1, mode: "bloquer" });
  const formation = (f) => env.TESTEURS.put("utilisateur:" + EMAIL, JSON.stringify({ email: EMAIL, ...(f && { formation: f }) }));
  await formation({ depuis: "2026-01-01", jusqu: "" });
  for (let i = 0; i < 3; i++) {
    const g = await ouvrirGeneration(requete(), env, "pictoeduc");
    assert.equal(g.refus, ""); await g.fin(true);
  }
  const s = await solde();
  assert.deepEqual([s.reste, s.generations, s.illimite, s.bloque], [1, 3, true, false]);
  assert.equal((await prixAppli(requete(), env, "texteduc")).prix, 0);
  const url = new URL("https://numeduc.fr/api/compte");
  const vu = await (await handleCompte(new Request(url, { headers: { Cookie: cookie } }), env, url)).json();
  assert.deepEqual([vu.credits.illimite, vu.formation], [true, { jusqu: "" }]);
  assert.equal("generations" in vu.credits, false);
  await formation({ depuis: "2026-01-01", jusqu: "2026-01-31" }); // terminée
  await (await ouvrirGeneration(requete(), env, "pictoeduc")).fin(true);
  assert.notEqual((await ouvrirGeneration(requete(), env, "pictoeduc")).refus, "");
  assert.equal((await solde()).illimite, false);
  assert.equal((await api("")).statut, 200);
});

test("page d'inscription : la phrase suit le nombre de crédits réglé dans l'admin", async () => {
  const { env } = await decor();
  await preparerCredits(env.BUDGET);
  const regler = (n) => env.BUDGET.sql.exec(`INSERT OR REPLACE INTO credits_reglages (cle, valeur) VALUES ('inscription', '${n}')`);
  regler(15);
  assert.equal(await phraseCreditsOfferts(env), "15 crédits vous sont offerts à l’ouverture de votre compte.");
  regler(1);
  assert.equal(await phraseCreditsOfferts(env), "1 crédit vous est offert à l’ouverture de votre compte.");
  regler(0);
  assert.equal(await phraseCreditsOfferts(env), "");
  assert.equal(await phraseCreditsOfferts({ BUDGET: { prepare() { throw new Error("panne"); } } }), "");
});
