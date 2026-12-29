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
  return { appel, env };
}
const exemple = (plus = {}) => ({
  demande: crypto.randomUUID(), objet: "Formation et abonnement", date: "2026-12-28", validite: "2027-01-27", conditions: "Paiement à 30 jours à réception de la facture.",
  client: { type: "etablissement", nom: "École Exemple", directeur: "Dominique Exemple", adresse: "1 rue de l’Exemple", cp: "00000", ville: "Exempleville", email: "Direction@ecole.example" },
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
  const client = { ...exemple().client, siret: "73282932000074", service: "INTENDANCE", engagement: "EJ-1234", uai: "075 1234a" };
  assert.equal((await appel("/enregistrer", exemple({ client: { ...client, uai: "123" } }))).corps.champ, "c-uai");
  assert.equal((await appel("/enregistrer", exemple({ client: { ...client, finess: "123" } }))).corps.champ, "c-finess");
  assert.ok((await appel("/pdf?numero=" + (await appel("/enregistrer", exemple({ client: { ...client, uai: "", finess: "2A 000 0123" } }))).corps.numero)).corps.includes("FINESS : 2A0000123"));
  const pdf = async (plus) => (await appel("/pdf?numero=" + (await appel("/enregistrer", exemple(plus))).corps.numero)).corps;
  const complet = await pdf({ client, realisation: "mars 2027" });
  for (const t of ["SIRET : 732 829 320 00074", "UAI : 0751234A", "INTENDANCE", "EJ-1234", "mars 2027", "FR76 3000 6000 0112 3456 7890 189", "BIC : AGRIFRPP", "40 \x80", "prestation de services"]) assert.ok(complet.includes(t), t);
  assert.equal(complet.split("d\x92engagement").length, 2); // déjà connu : pas redemandé dans le cadre à signer
  const particulier = await pdf({ client: { ...client, type: "particulier" } });
  for (const t of ["FR76", "UAI", "INTENDANCE", "EJ-1234", "Chorus", "retard"]) assert.ok(!particulier.includes(t), t);
});

test("devis fait par le directeur : prix du site, son nom et son adresse, à lui seul", async () => {
  const { handleDevisEtablissement: gerer, devisAPayer, marquerDevisPaye } = await import("../src/devis-etablissement.js");
  const DIR = "direction@ecole.example", AUTRE = "autre@ecole.example", PERSO = "perso@ecole.example";
  const fiches = { ["utilisateur:" + DIR]: { email: DIR, prenom: "Dominique", nom: "Exemple", demande_etablissement: { nom: "École Exemple", personnes: 30 } }, ["utilisateur:" + AUTRE]: { email: AUTRE, etablissement: {} }, ["utilisateur:" + PERSO]: { email: PERSO } };
  const { appel, env } = await decor({ DEVIS_DIRECTEUR: "oui", TESTEURS: { get: async (c) => (c === "reglage:secret" ? "test" : fiches[c] || null) } });
  const { fabriquerCookie } = await import("../src/acces-testeurs.js");
  const comme = (email) => async (chemin, corps) => {
    const url = new URL("https://numeduc.fr/api/compte/devis" + chemin);
    const r = await gerer(new Request(url, { method: corps ? "POST" : "GET", headers: { Cookie: email ? (await fabriquerCookie(env.TESTEURS, email)).split(";")[0] : "", Origin: "https://numeduc.fr" }, body: corps && JSON.stringify(corps) }), env, url);
    return { statut: r.status, corps: r.headers.get("Content-Type") === "application/pdf" ? Buffer.from(await r.arrayBuffer()).toString("latin1") : await r.json() };
  };
  const directeur = comme(DIR);
  assert.equal((await comme("")("")).statut, 401);
  assert.equal((await comme(PERSO)("")).statut, 403);
  const vu = (await directeur("")).corps;
  assert.deepEqual(vu.client, { nom: "École Exemple", directeur: "Dominique Exemple" });
  const client = { ...vu.client, genre: "scolaire", adresse: "1 rue de l’Exemple", cp: "00000", ville: "Exempleville", siret: "73282932000074", email: "faux@ailleurs.example" };
  const envoi = { produit: "annee_30", centimes: 1, client };
  assert.equal((await directeur("", envoi)).statut, 503); // adresse du prestataire absente
  await appel("/reglages", { adresse: "1 rue du Prestataire", telephone: "", iban: "FR7630006000011234567890189", conditions: "" });
  assert.equal((await directeur("", { ...envoi, client: { ...client, genre: "" } })).corps.champ, "genre");
  assert.equal((await directeur("", { ...envoi, produit: "recharge_30" })).corps.champ, "produit"); // compte pas encore ouvert
  assert.equal((await directeur("", { ...envoi, client: { ...client, siret: "" } })).corps.champ, "siret");
  assert.equal((await directeur("", { ...envoi, client: { ...client, siret: "1" } })).corps.champ, "siret");
  assert.equal((await directeur("", { ...envoi, client: { ...client, uai: "1" } })).corps.champ, "uai");
  assert.equal((await directeur("", { ...envoi, produit: "annee_31" })).corps.champ, "produit");
  const { numero } = (await directeur("", envoi)).corps;
  assert.equal((await directeur("", envoi)).corps.numero, numero); // redemandé : le même
  const pdf = (await directeur("/pdf?numero=" + numero)).corps;
  for (const t of ["Direction : Dominique Exemple", DIR, "319,00", "1 rue du Prestataire"]) assert.ok(pdf.includes(t), t);
  assert.ok(pdf.includes("Net \xe0 payer") && pdf.includes("Montant hors taxe : 319,00") && !/\bHT\b|TTC|coll\xe8gue/.test(pdf));
  assert.ok(!pdf.includes("faux@") && !pdf.includes("IBAN"));
  assert.equal((await comme(AUTRE)("/pdf?numero=" + numero)).statut, 404);
  assert.equal((await comme(AUTRE)("")).corps.devis.length, 0);
  // Visible dans l'admin, figé.
  const [admin] = (await appel("")).corps.devis;
  assert.equal(admin.statut + admin.donnees.compte, "envoye" + DIR);
  // Paiement : au prix du devis, une seule fois, par son compte.
  const aPayer = await devisAPayer(env, DIR, numero);
  assert.deepEqual([aPayer.client.genre, aPayer.client.directeur], ["scolaire", "Dominique Exemple"]);
  assert.deepEqual([aPayer.produit, aPayer.credits, aPayer.centimes], ["annee_30", 1200, 31900]);
  assert.equal(await devisAPayer(env, AUTRE, numero), null);
  await marquerDevisPaye(env.BUDGET, numero).run();
  assert.equal(await devisAPayer(env, DIR, numero), null);
  assert.equal((await directeur("")).corps.devis[0].statut, "accepte");
  assert.notEqual((await directeur("", envoi)).corps.numero, numero); // le premier est réglé : un nouveau
  fiches["utilisateur:" + DIR].etablissement = { nom: "École Exemple" };
  // Repris par l'administrateur : reste dans le compte, sans paiement en ligne.
  const second = (await directeur("", { ...envoi, produit: "recharge_30" })).corps.numero;
  await appel("/statut", { numero: second, statut: "brouillon" });
  assert.equal((await directeur("/pdf?numero=" + second)).statut, 404);
  assert.equal((await appel("/enregistrer", { ...exemple(), numero: second })).statut, 200);
  await appel("/statut", { numero: second, statut: "envoye" });
  assert.equal(await devisAPayer(env, DIR, second), null);
  assert.equal((await directeur("")).corps.devis.length, 3);
  env.DEVIS_DIRECTEUR = "non";
  assert.equal((await directeur("")).statut, 404);
});

test("devis : accès et crédits compris, aux réglages du moment ; un devis envoyé avant le nouvel aspect ne change pas", async () => {
  const { appel, env } = await decor();
  await appel("/reglages", { adresse: "1 rue de l’Exemple", telephone: "", conditions: "" });
  const formule = { designation: "Compte établissement NumEduc, 1 an, jusqu’à 30 personnes", detail: "1\u202f200 crédits compris", quantite: 1, centimes: 31900 };
  const lire = async (numero) => (await appel("/pdf?numero=" + numero)).corps;
  const { numero } = (await appel("/enregistrer", exemple({ lignes: [formule] }))).corps;
  const pdf = await lire(numero);
  for (const t of ["Jusqu\x92\xe0 30 codes personnels", "1 200 cr\xe9dits pour l\x92ann\xe9e", "Bient\xf4t disponibles", "(Flux)", "acc\xe8s anticip\xe9", "Nunito"]) assert.ok(pdf.includes(t), t);
  await appel("/statut", { numero, statut: "envoye" });
  await env.BUDGET.prepare("INSERT OR REPLACE INTO credits_reglages (cle, valeur) VALUES ('nom', ?)").bind('["jeton","jetons"]').run();
  assert.equal(await lire(numero), pdf); // figé
  // Lignes libres, formules mélangées ou deux années : rien n'est promis tout seul.
  for (const lignes of [exemple().lignes, [formule, formule], [{ ...formule, quantite: 2 }]]) assert.ok(!(await lire((await appel("/enregistrer", exemple({ lignes }))).corps.numero)).includes("Vos acc"));
  const recharge = await lire((await appel("/enregistrer", exemple({ lignes: [{ designation: "Recharge de 400 crédits NumEduc", quantite: 2, centimes: 4900 }] }))).corps.numero);
  assert.ok(recharge.includes("800 jetons, ajout\xe9s"));
  const d = JSON.parse((await env.BUDGET.prepare("SELECT donnees FROM devis WHERE numero = ?").bind(numero).first()).donnees);
  d.prestataire.presentation = 2; // envoyé le 29/12 au matin : prix « HT »
  await env.BUDGET.prepare("UPDATE devis SET donnees = ? WHERE numero = ?").bind(JSON.stringify(d), numero).run();
  assert.ok((await lire(numero)).includes("Total HT et TTC"));
  delete d.prestataire.presentation; delete d.inclus;
  await env.BUDGET.prepare("UPDATE devis SET donnees = ? WHERE numero = ?").bind(JSON.stringify(d), numero).run();
  assert.ok((await lire(numero)).includes("/BaseFont /Helvetica-Bold"));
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

test("un devis non accepté est effacé après un an, un devis accepté ou payé est gardé", async () => {
  const { effacerVieuxDevis } = await import("../src/devis.js");
  const { marquerDevisPaye } = await import("../src/devis-etablissement.js");
  const { appel, env } = await decor();
  const db = env.BUDGET, maintenant = new Date("2030-06-15T10:00:00Z");
  await effacerVieuxDevis(db, maintenant); // tables absentes ou vides : rien ne casse
  const poser = async (statut, modifie, validite = "2029-07-01") => {
    const { numero } = (await appel("/enregistrer", exemple({ validite }))).corps;
    await db.prepare("UPDATE devis SET statut = ?, cree = '2027-01-01T00:00:00.000Z', modifie = ? WHERE numero = ?").bind(statut, modifie, numero).run();
    return numero;
  };
  const vieux = "2029-06-15T09:59:59.000Z", recent = "2029-06-15T10:00:01.000Z";
  for (const statut of ["brouillon", "envoye", "refuse"]) await poser(statut, vieux);
  const paye = await poser("refuse", vieux);
  await marquerDevisPaye(db, paye).run(); // virement arrivé après un refus
  await db.prepare("UPDATE devis SET modifie = ? WHERE numero = ?").bind(vieux, paye).run();
  const gardes = [paye, await poser("accepte", vieux), await poser("envoye", recent), await poser("envoye", vieux, "2030-06-15")];
  const dernier = await poser("envoye", vieux);
  await effacerVieuxDevis(db, maintenant);
  assert.deepEqual((await appel("")).corps.devis.map((d) => d.numero).sort(), gardes.sort());
  const suivant = (await appel("/enregistrer", exemple())).corps.numero;
  assert.equal(Number(suivant.slice(-4)), Number(dernier.slice(-4)) + 1); // le numéro effacé n'est pas redonné
});
