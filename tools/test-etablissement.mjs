// Tests de l'ouverture d'un compte établissement, des codes envoyés par mail et du téléchargement (src/etablissement.js, src/postes.js) :
//   node --test tools/test-etablissement.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { fabriquerCookie, fabriquerCookieAdmin } from "../src/acces-testeurs.js";
import { creditsDuCompte } from "../src/credits.js";
import { handleCreditsAdmin } from "../src/credits-admin.js";
import { handleCompte } from "../src/comptes.js";
import { handleOffres, lireFacturation } from "../src/etablissement.js";
import { ouvrirAnnee } from "../src/offres.js";
import { domaineGrandPublic } from "../src/adresses-grand-public.js";
import { handleTesteur, retourValide } from "../src/testeurs.js";

const ECOLE = "direction@ecole.example";
function d1() {
  const sql = new DatabaseSync(":memory:");
  sql.exec("CREATE TABLE reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)");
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
async function decor(ECOLE = "direction@ecole.example") {
  const m = new Map([["reglage:secret", "test"], ["utilisateur:" + ECOLE, JSON.stringify({ email: ECOLE, prenom: "Dominique", nom: "Exemple", inscrit: "2026-12-01" })]]);
  const mails = [], etat = { version: "" };
  const env = {
    CONTACT_TO: "admin@numeduc.example", CONTACT_FROM: "contact@numeduc.fr", BUDGET: d1(),
    EMAIL: { send: async (x) => { if (etat.panne) throw new Error("panne"); mails.push(x); } },
    ASSETS: { fetch: async () => (etat.version ? Response.json({ version: etat.version }) : new Response("absent", { status: 404 })) },
    TESTEURS: {
      get: async (c, o) => { const v = m.get(c); return v === undefined ? null : o && o.type === "json" ? JSON.parse(v) : v; },
      put: async (c, v) => void m.set(c, v), delete: async (c) => void m.delete(c),
      list: async ({ prefix }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }),
    },
  };
  const directeur = (await fabriquerCookie(env.TESTEURS, ECOLE)).split(";")[0], admin = (await fabriquerCookieAdmin(env.TESTEURS)).split(";")[0];
  const appel = async (gerer, chemin, cookie, corps, origine = "https://numeduc.fr") => {
    const url = new URL("https://numeduc.fr" + chemin);
    const r = await gerer(new Request(url, { method: corps ? "POST" : "GET", headers: { Cookie: cookie, Origin: origine }, body: corps && JSON.stringify(corps) }), env, url);
    return { statut: r.status, cookie: (r.headers.get("Set-Cookie") || "").split(";")[0], corps: await r.json() };
  };
  const compte = (chemin, corps, cookie = directeur, origine) => appel(handleCompte, "/api/compte" + chemin, cookie, corps, origine);
  const payer = (demande = "00000000-0000-4000-8000-000000000001") => appel(handleCreditsAdmin, "/api/admin/credits/paiement", admin, { email: ECOLE, genre: "annee", personnes: 10, demande });
  return { env, m, mails, etat, compte, payer, appel, admin, directeur };
}

test("ouverture par le directeur : ni code ni crédit avant le paiement, puis le nom est repris", async () => {
  const { env, mails, compte, payer } = await decor();
  assert.deepEqual((await compte("/etablissement")).corps, { etat: "aucun" });
  assert.equal((await compte("/etablissement", { nom: "École Test", personnes: 10 }, "")).statut, 401);
  assert.equal((await compte("/etablissement", { nom: "École Test", personnes: 10 }, undefined, "https://exemple.com")).statut, 403);
  assert.equal((await compte("/etablissement", { nom: " ", personnes: 10 })).statut, 400);
  assert.equal((await compte("/etablissement", { nom: "École Test", personnes: 11 })).statut, 400);
  const avant = (await creditsDuCompte(env, ECOLE)).reste;
  assert.deepEqual((await compte("/etablissement", { nom: "École Test", personnes: 30 })).corps, { etat: "attente", nom: "École Test", personnes: 30 });
  assert.equal((await compte("/etablissement", { nom: "École Test", personnes: 10 })).corps.personnes, 10);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, "admin@numeduc.example");
  assert.equal((await compte("/postes")).statut, 403);
  assert.equal((await compte("/postes/ajouter", { personnes: [{ adresse: "a@ac-lyon.fr" }] })).statut, 403);
  assert.equal((await compte("/logiciel")).corps.acces, false);
  assert.equal((await compte("")).corps.etablissement, undefined);
  assert.equal((await creditsDuCompte(env, ECOLE)).reste, avant);
  assert.equal((await payer()).statut, 200);
  assert.deepEqual((await compte("/etablissement")).corps, { etat: "actif", nom: "École Test", personnes: 10 });
  assert.equal((await creditsDuCompte(env, ECOLE)).reste, avant + 400);
  assert.equal((await compte("/etablissement", { nom: "Autre", personnes: 10 })).statut, 409);
});

const LEGAL = { genre: "medicosocial", nom: "Institut Exemple", siret: "732 829 320 00074", directeur: "Dominique Exemple", adresse: "1 rue Test", cp: "69001", ville: "Lyon" };

test("informations légales : vérifiées champ par champ, gardées, corrigeables, jamais montrées à un collègue", async () => {
  const { m, mails, compte, payer } = await decor();
  const envoyer = (change, plus = { nom: "Institut", personnes: 10 }) => compte("/etablissement", { ...plus, facturation: { ...LEGAL, ...change } });
  for (const [champ, v] of [["genre", "toString"], ["nom", ""], ["siret", "73282932000075"], ["directeur", " "], ["adresse", ""], ["cp", ""], ["ville", ""], ["tva", "x"]]) {
    const r = await envoyer({ [champ]: v });
    assert.deepEqual([r.statut, r.corps.champ, !!r.corps.message], [400, champ, true]);
  }
  assert.equal((await compte("/etablissement", { nom: "Institut", personnes: 10, facturation: null })).corps.champ, "genre");
  assert.equal((await compte("/etablissement")).corps.etat, "aucun");
  const r = await envoyer({ inconnu: "x", type: "particulier", email: "autre@ecole.example", engagement: "BC-12", reference: "R-3" }, { personnes: 10 });
  const attendu = { type: "etablissement", ...LEGAL, siret: "73282932000074" };
  assert.deepEqual(r.corps, { etat: "attente", nom: "Institut Exemple", personnes: 10, facturation: attendu });
  assert.match(mails[0].text, /médico-social[^]*73282932000074[^]*Dominique Exemple/);
  await payer();
  assert.deepEqual((await compte("/etablissement")).corps, { etat: "actif", nom: "Institut Exemple", personnes: 10, facturation: attendu });
  // Compte ouvert : la formule et le nom affiché ne bougent pas.
  const corrige = await envoyer({ ville: "Paris" }, { nom: "Autre", personnes: 200 });
  assert.deepEqual([corrige.corps.facturation.ville, corrige.corps.nom, corrige.corps.personnes], ["Paris", "Institut Exemple", 10]);
  const { code } = (await compte("/postes/ajouter", { personnes: [{ nom: "Anne", adresse: "anne@ecole.example" }] })).corps.personnes[0];
  const { cookie } = await compte("/activation", { code, adresse: "anne@ecole.example" }, "");
  assert.ok(cookie);
  assert.equal((await compte("/etablissement", undefined, cookie)).statut, 401);
  assert.ok(!JSON.stringify((await compte("", undefined, cookie)).corps).includes("73282932000074"));
  await compte("/supprimer", {});
  assert.ok(![...m.values()].some((v) => v.includes("73282932000074")));
});

test("UAI et FINESS : facultatifs, chacun pour son type d'établissement", () => {
  const lire = (genre, plus) => lireFacturation({ ...LEGAL, genre, ...plus });
  for (const v of ["0750655E", " 075 0655 e"]) assert.equal(lire("scolaire", { uai: v }).facturation.uai, "0750655E");
  for (const v of ["750712184", "75 071 218 4"]) assert.equal(lire("medicosocial", { finess: v }).facturation.finess, "750712184");
  assert.equal(lire("medicosocial", { finess: "2a0000014" }).facturation.finess, "2A0000014");
  for (const v of ["0750655A", "750655E", "x"]) { const r = lire("scolaire", { uai: v }); assert.deepEqual([r.champ, !!r.message], ["uai", true], v); }
  for (const v of ["750712185", "75071218", "x"]) { const r = lire("medicosocial", { finess: v }); assert.deepEqual([r.champ, !!r.message], ["finess", true], v); }
  for (const [genre, plus] of [["scolaire", { uai: "", finess: "x" }], ["medicosocial", { uai: "x" }], ["scolaire", {}]]) {
    const { facturation } = lire(genre, plus);
    assert.ok(!("uai" in facturation) && !("finess" in facturation));
  }
});

test("fins d'adresse : médico-social, celle du directeur ; scolaire, l'Éducation nationale ; réglage de l'admin gardé", async () => {
  const demande = (genre) => ({ nom: "Test", personnes: 10, facturation: { ...LEGAL, genre } });
  const admises = async (d) => (await d.compte("/postes/ajouter", { personnes: ["a@ecole.example", "b@ac-lyon.fr", "c@gmail.com"].map((adresse) => ({ adresse })) })).corps.personnes.map((p) => p.adresse).sort();
  const regler = (d, corps, action = "") => d.appel(handleTesteur, "/api/testeur/admin/etablissement" + action, d.admin, { email: ECOLE, ...corps });
  for (const ouvrir of [(d) => d.payer(), (d) => regler(d, { actif: true, jusqu: "2099-01-01" })]) {
    const d = await decor();
    assert.equal((await d.compte("/etablissement", demande("medicosocial"))).statut, 200);
    await ouvrir(d);
    assert.deepEqual(await admises(d), ["a@ecole.example"]);
    // Le directeur ne change rien : ni en corrigeant ses informations, ni en renouvelant.
    await d.compte("/etablissement", demande("scolaire"));
    await regler(d, { adresses: ["ac-lyon.fr"] }, "/adresses");
    await d.payer("00000000-0000-4000-8000-000000000002");
    assert.deepEqual(JSON.parse(d.m.get("utilisateur:" + ECOLE)).etablissement.adresses, ["ac-lyon.fr"]);
  }
  const ecole = await decor();
  await ecole.compte("/etablissement", demande("scolaire"));
  await ecole.payer();
  assert.deepEqual(await admises(ecole), ["b@ac-lyon.fr"]);
  for (const perso of ["x@gmail.com", "x@orange.fr", "x@yahoo.co.uk", "x@hotmail.be"]) {
    const d = await decor(perso);
    const r = await d.compte("/etablissement", demande("medicosocial"));
    assert.deepEqual([r.statut, r.corps.champ, !!r.corps.message], [400, "email", true], perso);
    assert.equal((await d.compte("/etablissement")).corps.etat, "aucun");
    assert.equal((await d.compte("/etablissement", demande("scolaire"))).statut, 200);
  }
  for (const pro of ["apf.asso.fr", "outlook-association.fr", "monfree.fr", "live.asso.fr", "enseignementcatholique.fr", "ac-lyon.fr"]) assert.equal(domaineGrandPublic(pro), false, pro);
});

test("ouvrirAnnee : une année par paiement, même reçu en retard, sans crédits", async () => {
  const { env, m, mails, compte, payer } = await decor();
  await compte("/etablissement", { nom: "École Test", personnes: 30 });
  const avant = (await creditsDuCompte(env, ECOLE)).reste;
  const un = (await ouvrirAnnee(env, ECOLE, { personnes: 30, paiement: "stripe:1" })).etablissement;
  assert.deepEqual([un.nom, un.personnes], ["École Test", 30]);
  // L'année part du jour de l'appel, pas de la demande ni du virement ; aucun mail n'est envoyé.
  const jour = (d) => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(d), dans1an = new Date();
  dans1an.setUTCFullYear(dans1an.getUTCFullYear() + 1);
  assert.equal(un.jusqu, jour(dans1an));
  assert.equal(mails.length, 1); // celui de la demande, à l'administrateur
  assert.equal((await creditsDuCompte(env, ECOLE)).reste, avant);
  const deux = (await ouvrirAnnee(env, ECOLE, { personnes: 75, paiement: "stripe:2" })).etablissement;
  assert.equal(Number(deux.jusqu.slice(0, 4)), Number(un.jusqu.slice(0, 4)) + 1);
  assert.deepEqual((await ouvrirAnnee(env, ECOLE, { personnes: 30, paiement: "stripe:1" })).etablissement, deux);
  assert.deepEqual(await ouvrirAnnee(env, "absent@ecole.example", { personnes: 30, paiement: "stripe:3" }), { erreur: "sans_compte" });
  await assert.rejects(ouvrirAnnee(env, ECOLE, { personnes: "30", paiement: "stripe:4" }));
  // Compte ouvert avant cette règle : son seul paiement connu reste reconnu.
  const fiche = JSON.parse(m.get("utilisateur:" + ECOLE));
  delete fiche.annees_payees;
  m.set("utilisateur:" + ECOLE, JSON.stringify(fiche));
  assert.equal((await ouvrirAnnee(env, ECOLE, { personnes: 75, paiement: "stripe:2" })).etablissement.jusqu, deux.jusqu);
  await payer();
  assert.equal((await creditsDuCompte(env, ECOLE)).reste, avant + 400);
});

test("code réservé à l'adresse donnée, envoyé par mail ; adresses refusées, doublons et formule", async () => {
  const { mails, m, etat, compte, payer } = await decor();
  await payer();
  const { corps } = await compte("/postes/ajouter", { personnes: [{ adresse: "Lea.Martin@ac-lyon.fr", nom: "Mme Martin" }, { adresse: "paul@ac-lyon.fr" }, { adresse: "x@gmail.com" }, { adresse: "" }] });
  assert.deepEqual(corps.personnes.map((p) => [p.nom, p.adresse, p.envoye]), [["Mme Martin", "lea.martin@ac-lyon.fr", ""], ["paul", "paul@ac-lyon.fr", ""]]);
  assert.deepEqual(corps.refus.map((r) => r.adresse), ["x@gmail.com", ""]);
  const [lea, paul] = corps.personnes;
  const encore = await compte("/postes/ajouter", { personnes: [{ adresse: "lea.martin@ac-lyon.fr", nom: "Léa" }] });
  assert.deepEqual(encore.corps.personnes.map((p) => p.code), [lea.code, paul.code]);
  // Mail : une fois, puis pas avant dix minutes ; une panne est dite et n'est pas comptée comme un envoi.
  etat.panne = true;
  assert.deepEqual((await compte("/postes/envoyer", { ids: [lea.id] })).corps.envoyes, []);
  etat.panne = false;
  const envoi = (await compte("/postes/envoyer", { ids: [lea.id, lea.id] })).corps;
  assert.deepEqual([envoi.envoyes, envoi.echecs], [[lea.id], []]);
  assert.ok(envoi.personnes[0].envoye);
  assert.deepEqual(envoi.personnes.map((p) => p.etat), ["envoye", "a_envoyer"]);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, "lea.martin@ac-lyon.fr");
  assert.ok(mails[0].text.includes(lea.code));
  assert.equal((await compte("/postes/envoyer", { ids: [lea.id] })).corps.echecs.length, 1);
  assert.equal((await compte("/postes/envoyer", { ids: Array(11).fill(lea.id) })).statut, 400);
  assert.equal((await compte("/postes/envoyer", { ids: [lea.id] }, "")).statut, 401);
  // Plafond du jour de l'établissement, puis du site.
  m.set("envois-codes:" + ECOLE, "100");
  assert.equal((await compte("/postes/envoyer", { ids: [paul.id] })).corps.envoyes.length, 0);
  m.delete("envois-codes:" + ECOLE);
  m.set("mails:" + new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date()), "200");
  assert.equal((await compte("/postes/envoyer", { ids: [paul.id] })).corps.envoyes.length, 0);
  // Le code ne marche qu'avec son adresse, dès la première fois.
  assert.equal((await compte("/activation", { code: lea.code, adresse: "paul@ac-lyon.fr" }, "")).statut, 409);
  const relie = await compte("/activation", { code: lea.code, adresse: "lea.martin@ac-lyon.fr" }, "");
  assert.equal(relie.statut, 200);
  assert.equal((await compte("/postes")).corps.personnes[0].etat, "connecte");
  assert.ok(!JSON.stringify((await compte("", null, relie.cookie)).corps).includes("lea.martin"));
  assert.equal((await compte("/postes/ajouter", { personnes: Array.from({ length: 9 }, (_, i) => ({ adresse: `p${i}@ac-lyon.fr` })) })).statut, 409);
  // Code retiré : l'adresse part avec lui.
  await compte("/postes/retirer", { id: lea.id });
  assert.ok(![...m.entries()].some(([c, v]) => (c + v).includes("lea.martin")));
});

test("ancien ajout par noms (logiciel PC) : inchangé, sans adresse ni envoi", async () => {
  const { compte, payer } = await decor();
  await payer();
  const [anne] = (await compte("/postes/ajouter", { noms: ["Anne"] })).corps.personnes;
  assert.equal(anne.adresse, "");
  assert.equal((await compte("/postes/envoyer", { ids: [anne.id] })).corps.echecs.length, 1);
  assert.equal((await compte("/activation", { code: anne.code, adresse: "anne@ac-lyon.fr" }, "")).statut, 200);
  // Son adresse est maintenant connue : elle ne reçoit pas un second code.
  assert.equal((await compte("/postes/ajouter", { personnes: [{ adresse: "anne@ac-lyon.fr" }] })).corps.personnes.length, 1);
});

test("logiciel : le .exe pour tous, le .msi pour le directeur, rien sans abonnement", async () => {
  const { env, etat, compte, payer } = await decor();
  assert.equal((await compte("/logiciel", null, "")).statut, 401);
  await payer();
  assert.deepEqual((await compte("/logiciel")).corps, { acces: true, disponible: false, version: "", fichiers: [] });
  etat.version = "0.8.0";
  const [exe, msi] = [{ format: "exe", adresse: "https://numeduc.fr/logiciel/NumEduc_0.8.0_x64-setup.exe" }, { format: "msi", adresse: "https://numeduc.fr/logiciel/NumEduc_0.8.0_x64_fr-FR.msi" }];
  assert.deepEqual((await compte("/logiciel")).corps.fichiers, [exe, msi]);
  const [p] = (await compte("/postes/ajouter", { personnes: [{ adresse: "a@ac-lyon.fr" }] })).corps.personnes;
  const { cookie } = await compte("/activation", { code: p.code, adresse: "a@ac-lyon.fr" }, "");
  assert.deepEqual((await compte("/logiciel", null, cookie)).corps.fichiers, [exe]);
  const cle = "utilisateur:" + ECOLE, fiche = await env.TESTEURS.get(cle, { type: "json" });
  await env.TESTEURS.put(cle, JSON.stringify({ ...fiche, etablissement: { ...fiche.etablissement, jusqu: "2020-01-01" } }));
  for (const c of [undefined, cookie]) assert.equal((await compte("/logiciel", null, c)).corps.acces, false);
});

test("formules publiques : sans aucun prix tant que l'administrateur ne l'a pas décidé", async () => {
  const { appel, admin, directeur } = await decor();
  const lire = async () => (await appel(handleOffres, "/api/offres", "")).corps;
  const regler = (corps, cookie = admin) => appel(handleCreditsAdmin, "/api/admin/credits/prix-publics", cookie, corps);
  const { offres, creations, prix_affiches, paiement_en_ligne } = await lire();
  assert.deepEqual([offres[0], creations.exoeduc, prix_affiches, paiement_en_ligne], [{ personnes: 10, credits: 400 }, 1, false, false]);
  assert.equal((await regler({ actif: true }, directeur)).statut, 401);
  assert.equal((await regler({ actif: "oui" })).statut, 400);
  assert.equal((await regler({ actif: true })).statut, 200);
  assert.deepEqual((await lire()).offres[0], { personnes: 10, prix: 229, credits: 400, recharge: 49 });
  await regler({ actif: false });
  assert.equal((await lire()).offres[0].prix, undefined);
});

test("retour après le lien reçu par mail : la formule choisie est gardée, rien d'autre", () => {
  const page = "https://numeduc.fr/compte-etablissement";
  assert.equal(retourValide(page + "?personnes=30&x=1#y"), page + "?personnes=30");
  for (const n of ["", "0", "1e3", "9999", "30%22"]) assert.equal(retourValide(page + "?personnes=" + n), page);
  assert.equal(retourValide("https://exoeduc.numeduc.fr/?personnes=30"), "https://exoeduc.numeduc.fr/");
  for (const r of ["https://exemple.com/compte-etablissement?personnes=30", "https://numeduc.fr.exemple.com/compte-etablissement", "http://numeduc.fr/compte-etablissement", "javascript:alert(1)"]) assert.equal(retourValide(r), "");
});
