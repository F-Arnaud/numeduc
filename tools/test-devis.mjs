// Tests des devis de l'espace admin (src/devis.js), sur une vraie base SQLite en mémoire :
//   node --test tools/test-devis.mjs
// Avec DOSSIER=…, les PDF d'exemple y sont écrits, pour les regarder.
import test from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { fabriquerCookieAdmin } from "../src/acces-testeurs.js";
import { handleDevis } from "../src/devis.js";

function d1() {
  const sql = new DatabaseSync(":memory:");
  sql.exec("CREATE TABLE reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)");
  const lancer = (s, v) => {
    const st = sql.prepare(s);
    if (st.columns().length) return { results: st.all(...v), meta: { changes: 0 } };
    return { results: [], meta: { changes: Number(st.run(...v).changes) } };
  };
  const prepare = (s, v = []) => ({
    bind: (...x) => prepare(s, x), exec: () => lancer(s, v), run: async () => lancer(s, v), all: async () => lancer(s, v), first: async () => lancer(s, v).results[0] ?? null,
  });
  return { prepare, async batch(liste) {
    sql.exec("BEGIN");
    try { const r = liste.map((p) => p.exec()); sql.exec("COMMIT"); return r; } catch (e) { sql.exec("ROLLBACK"); throw e; }
  } };
}
async function decor(plus = {}) {
  const env = { BUDGET: d1(), TESTEURS: { get: async (c) => (c === "reglage:secret" ? "test" : null) }, ...plus };
  const admin = (await fabriquerCookieAdmin(env.TESTEURS)).split(";")[0];
  const appel = async (chemin, corps, { cookie = admin, origine = "https://numeduc.fr" } = {}) => {
    const url = new URL("https://numeduc.fr/api/admin/devis" + chemin);
    const r = await handleDevis(new Request(url, { method: corps ? "POST" : "GET", headers: { Cookie: cookie, Origin: origine }, body: corps && JSON.stringify(corps) }), env, url);
    const pdf = r.headers.get("Content-Type") === "application/pdf";
    return { statut: r.status, corps: pdf ? Buffer.from(await r.arrayBuffer()).toString("latin1") : await r.json() };
  };
  return { appel };
}
const exemple = (plus = {}) => ({
  demande: crypto.randomUUID(), objet: "Formation et abonnement", date: "2026-12-28", validite: "2027-01-27", conditions: "Paiement à 30 jours à réception de la facture.",
  client: { type: "etablissement", nom: "École Exemple", attention: "la direction", adresse: "1 rue de l’Exemple", cp: "00000", ville: "Exempleville", email: "Direction@ecole.example" },
  lignes: [
    { designation: "Abonnement NumEduc établissement, jusqu’à 30 personnes", detail: "1 200 crédits compris", quantite: 1, unite: "an", centimes: 31900 },
    { designation: "Formation en groupe", quantite: 1.5, unite: "jour", centimes: 40001 },
    { designation: "Remise", quantite: 1, centimes: -1900 },
  ], ...plus,
});
const annee = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric" }).format(new Date());

test("réservé à l'administrateur, depuis le site", async () => {
  const { appel } = await decor();
  assert.equal((await appel("", null, { cookie: "" })).statut, 401);
  assert.equal((await appel("/pdf?numero=D-2026-0001", null, { cookie: "" })).statut, 401);
  assert.equal((await appel("/enregistrer", exemple(), { origine: "https://ailleurs.example" })).statut, 403);
});

test("création, total au centime, envoi répété, numéros jamais redonnés", async () => {
  const { appel } = await decor();
  const e = exemple();
  const [a, b] = [await appel("/enregistrer", e), await appel("/enregistrer", e)];
  assert.equal(a.corps.numero, `D-${annee}-0001`);
  assert.equal(b.corps.numero, a.corps.numero);
  const { corps } = await appel("");
  assert.equal(corps.devis.length, 1);
  assert.equal(corps.devis[0].centimes, 31900 + 60002 - 1900); // 1,5 × 400,01 = 600,015
  assert.equal(corps.devis[0].donnees.client.email, "direction@ecole.example");
  assert.equal((await appel("/supprimer", { numero: a.corps.numero })).statut, 200);
  assert.equal((await appel("/enregistrer", exemple())).corps.numero, `D-${annee}-0002`);
});

test("saisies refusées, avec le champ à corriger", async () => {
  const { appel } = await decor();
  const champ = async (plus) => { const r = await appel("/enregistrer", exemple(plus)); assert.equal(r.statut, 400); return r.corps.champ; };
  const client = exemple().client, [ligne] = exemple().lignes;
  assert.equal(await champ({ client: { ...client, nom: " " } }), "c-nom");
  assert.equal(await champ({ client: { ...client, siret: "12345678901234" } }), "c-siret");
  assert.equal(await champ({ client: { ...client, email: "ecole" } }), "c-email");
  assert.equal(await champ({ date: "2026-02-30" }), "d-date");
  assert.equal(await champ({ validite: "2026-12-01" }), "d-validite");
  assert.equal(await champ({ lignes: [] }), "d-ajout");
  assert.equal(await champ({ lignes: [ligne, { ...ligne, designation: "" }] }), "l-designation-1");
  assert.equal(await champ({ lignes: [{ ...ligne, quantite: 1.005 }] }), "l-quantite-0");
  assert.equal(await champ({ lignes: [{ ...ligne, centimes: null }] }), "l-prix-0");
  assert.equal(await champ({ lignes: [{ ...ligne, centimes: -100 }] }), "d-ajout");
});

test("un devis envoyé est figé, coordonnées comprises", async () => {
  const { appel } = await decor();
  const { numero } = (await appel("/enregistrer", exemple())).corps;
  assert.equal((await appel("/statut", { numero, statut: "envoye" })).corps.erreur, "adresse");
  await appel("/reglages", { adresse: "1 rue Ancienne\n00000 Exempleville", telephone: "", conditions: "" });
  assert.equal((await appel("/statut", { numero, statut: "envoye" })).statut, 200);
  await appel("/reglages", { adresse: "2 rue Nouvelle", telephone: "", conditions: "" });
  assert.equal((await appel("/enregistrer", { ...exemple(), numero })).statut, 409);
  assert.equal((await appel("/supprimer", { numero })).statut, 409);
  assert.match((await appel("/pdf?numero=" + numero)).corps, /1 rue Ancienne/);
  await appel("/statut", { numero, statut: "accepte" });
  assert.match((await appel("/pdf?numero=" + numero)).corps, /1 rue Ancienne/);
  await appel("/statut", { numero, statut: "brouillon" });
  assert.equal((await appel("/enregistrer", { ...exemple(), numero })).statut, 200);
  assert.match((await appel("/pdf?numero=" + numero)).corps, /2 rue Nouvelle/);
});

test("établissement public : mentions pour Chorus Pro ; rien de tout cela pour un particulier", async () => {
  const { appel } = await decor();
  const coord = { adresse: "1 rue de l’Exemple", telephone: "", conditions: "" };
  assert.equal((await appel("/reglages", { ...coord, iban: "FR76 3000 6000 0112 3456 7890 188" })).corps.champ, "r-iban");
  assert.equal((await appel("/reglages", { ...coord, bic: "ABC" })).corps.champ, "r-bic");
  // IBAN d'exemple publié dans les documentations.
  assert.equal((await appel("/reglages", { ...coord, iban: "fr76 3000 6000 0112 3456 7890 189", bic: "AGRIFRPP" })).corps.reglages.iban, "FR7630006000011234567890189");
  const client = { ...exemple().client, siret: "73282932000074", service: "INTENDANCE", engagement: "EJ-1234" };
  const pdf = async (plus) => (await appel("/pdf?numero=" + (await appel("/enregistrer", exemple(plus))).corps.numero)).corps;
  const complet = await pdf({ client, realisation: "mars 2027" });
  for (const t of ["SIRET : 732 829 320 00074", "INTENDANCE", "EJ-1234", "mars 2027", "FR76 3000 6000 0112 3456 7890 189", "BIC : AGRIFRPP", "40 \x80", "prestation de services"]) assert.ok(complet.includes(t), t);
  assert.equal(complet.split("d\x92engagement").length, 2); // déjà connu : pas redemandé dans le cadre à signer
  const particulier = await pdf({ client: { ...client, type: "particulier" } });
  for (const t of ["FR76", "INTENDANCE", "EJ-1234", "Chorus", "retard"]) assert.ok(!particulier.includes(t), t);
});

test("PDF : contenu, plusieurs pages, table des objets juste", async () => {
  const { appel } = await decor({ APERCU: "oui" });
  await appel("/reglages", { adresse: "[adresse professionnelle]", telephone: "", iban: "FR7630006000011234567890189", bic: "AGRIFRPP", conditions: "" });
  const court = (await appel("/enregistrer", exemple())).corps.numero;
  const long = (await appel("/enregistrer", exemple({ lignes: Array.from({ length: 40 }, (_, i) => ({ designation: `Prestation ${i + 1}`, detail: "Détail de la prestation. ".repeat(i % 9), quantite: 1, centimes: 1000 })) }))).corps.numero;
  assert.equal(court, `TEST-D-${annee}-0001`);
  for (const [nom, numero, pages] of [["exemple-devis", court, 1], ["exemple-devis-long", long, 0]]) {
    const { corps } = await appel("/pdf?numero=" + numero);
    const n = Number(/\/Count (\d+)/.exec(corps)[1]);
    assert.ok(pages ? n === pages : n > 1);
    assert.match(corps, /PRESTATAIRE DE SERVICE/);
    assert.match(corps, /Bon pour accord/);
    const debut = Number(/startxref\n(\d+)/.exec(corps)[1]);
    assert.ok(corps.startsWith("xref", debut));
    [...corps.slice(debut).matchAll(/^(\d{10}) 00000 n/gm)].forEach((m, i) => assert.ok(corps.startsWith(`${i + 1} 0 obj`, Number(m[1]))));
    if (process.env.DOSSIER) writeFileSync(`${process.env.DOSSIER}/${nom}.pdf`, corps, "latin1");
  }
});
