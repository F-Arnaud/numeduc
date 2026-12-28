// Tests du compte établissement (src/postes.js), sur une vraie base SQLite en mémoire :
//   node --test tools/test-postes.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { fabriquerCookie, fabriquerCookieAdmin, verifierAcces } from "../src/acces-testeurs.js";
import { creditsDuCompte, ouvrirGeneration } from "../src/credits.js";
import { handleCompteApplication } from "../src/compte-application.js";
import { handleCreditsAdmin } from "../src/credits-admin.js";
import { finSuivante } from "../src/offres.js";
import { handleCompte } from "../src/comptes.js";
import { handleTesteur } from "../src/testeurs.js";

const ECOLE = "direction@ecole.example";
const AUTRE = "autre@ecole.example";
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

async function decor() {
  const fiche = (email) => ["utilisateur:" + email, JSON.stringify({ email, prenom: "Dominique", nom: "Exemple", inscrit: "2026-12-01" })];
  const env = { BUDGET: d1(), TESTEURS: kv([fiche(ECOLE), fiche(AUTRE)]) };
  const cookieDe = async (email) => (await fabriquerCookie(env.TESTEURS, email)).split(";")[0];
  const admin = (await fabriquerCookieAdmin(env.TESTEURS)).split(";")[0];
  const appel = async (gerer, chemin, cookie, corps, origine = "https://numeduc.fr", entetes = {}) => {
    const url = new URL("https://numeduc.fr" + chemin);
    const r = await gerer(new Request(url, { method: corps ? "POST" : "GET", headers: { Cookie: cookie || "", Origin: origine, ...entetes }, body: corps && JSON.stringify(corps) }), env, url);
    return { statut: r.status, cookie: (r.headers.get("Set-Cookie") || "").split(";")[0], corps: await r.json().catch(() => null) };
  };
  // L'adresse professionnelle est ajoutée d'office : une seule pour tous, sauf quand le test en donne une.
  const compte = (chemin, cookie, corps, origine) => appel(handleCompte, "/api/compte" + chemin, cookie, chemin === "/activation" ? { adresse: "prenom.nom@ac-lyon.fr", ...corps } : corps, origine);
  const declarer = (actif = true, email = ECOLE, jusqu = "") => appel(handleTesteur, "/api/testeur/admin/etablissement", admin, { email, actif, jusqu });
  const avecCode = (chemin, cookie, code, corps) => appel(handleCompte, "/api/compte" + chemin, cookie, corps, undefined, { "X-NumEduc-Directeur": encodeURIComponent(code) });
  const credits = (chemin, corps, cookie = admin) => appel(handleCreditsAdmin, "/api/admin/credits" + chemin, cookie, corps);
  const directeur = await cookieDe(ECOLE);
  const ajouter = async (...noms) => (await compte("/postes/ajouter", directeur, { noms })).corps.personnes;
  const relier = async (nom) => compte("/activation", "", { code: (await ajouter(nom)).find((p) => p.nom === nom).code });
  const requete = (cookie) => new Request("https://exoeduc.numeduc.fr/api/exoeduc", { method: "POST", headers: { Cookie: cookie } });
  const generer = async (cookie, appli = "exoeduc") => (await ouvrirGeneration(requete(cookie), env, appli)).fin(true);
  return { env, admin, credits, avecCode, directeur, cookieDe, appel, compte, declarer, ajouter, relier, requete, generer };
}

test("un code par enseignant, un seul solde ; le directeur voit ce qui reste, jamais qui le dépense", async () => {
  const { env, directeur, compte, declarer, ajouter, generer } = await decor();
  assert.equal((await compte("/postes", directeur)).statut, 403);
  await declarer();
  const [lea, paul] = await ajouter("Mme Léa Martin", "M. Paul Durand", " ", "mme léa martin").then((l) => [l[1], l[0]]);
  assert.deepEqual([lea.nom, paul.nom], ["Mme Léa Martin", "M. Paul Durand"]);
  assert.match(lea.code, /^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  assert.notEqual(lea.code, paul.code);
  const a = await compte("/activation", "", { code: lea.code }), b = await compte("/activation", "", { code: paul.code });
  const a2 = await compte("/activation", "", { code: lea.code }); // le même code sur son second ordinateur
  assert.deepEqual(a.corps.poste, { nom: "Mme Léa Martin", etablissement: "" });
  await generer(a.cookie); await generer(a2.cookie, "pictoeduc"); await generer(b.cookie);
  assert.equal((await creditsDuCompte(env, ECOLE)).reste, 27);
  const vu = (await compte("", b.cookie)).corps;
  assert.deepEqual([vu.connecte, vu.poste.nom, vu.credits.reste, vu.prenom], [true, "M. Paul Durand", 27, ""]);
  const t = (await compte("/postes", directeur)).corps;
  assert.deepEqual(t.personnes.map((p) => Object.keys(p).sort().join()), ["code,id,nom,relie", "code,id,nom,relie"]);
  assert.deepEqual(t.personnes.map((p) => [p.nom, p.relie]), [["M. Paul Durand", true], ["Mme Léa Martin", true]]);
  assert.equal(t.credits.reste, 27);
});
test("nom déjà présent : garde son code ; plus de 50 noms d'un coup ou plus de 300 en tout : refusé", async () => {
  const { directeur, compte, declarer, ajouter } = await decor();
  await declarer();
  const [avant] = await ajouter("Léa"), [apres] = await ajouter("Léa");
  assert.equal(apres.code, avant.code);
  const noms = (n, k) => Array.from({ length: n }, (_, i) => `Personne ${k}-${i}`);
  assert.equal((await compte("/postes/ajouter", directeur, { noms: noms(51, 0) })).statut, 400);
  for (let k = 1; k < 6; k++) assert.equal((await compte("/postes/ajouter", directeur, { noms: noms(50, k) })).statut, 200);
  assert.equal((await compte("/postes/ajouter", directeur, { noms: noms(50, 6) })).statut, 409);
});
test("code tapé en minuscules, sans tiret ou avec des espaces : accepté ; faux code ou autre site : refusé", async () => {
  const { compte, declarer, ajouter } = await decor();
  await declarer();
  const [{ code }] = await ajouter("Léa");
  assert.equal((await compte("/activation", "", { code: " " + code.toLowerCase().replace("-", " ") })).statut, 200);
  assert.equal((await compte("/activation", "", { code: "AAAAA-AAAAA" })).statut, 400);
  assert.equal((await compte("/activation", "", { code }, "https://ailleurs.example")).statut, 403);
});
test("un ordinateur relié ne peut ni supprimer le compte, ni voir ou changer le code", async () => {
  const { env, compte, declarer, relier, appel } = await decor();
  await declarer();
  const { cookie } = await relier("Anne");
  assert.equal((await compte("/supprimer", cookie, {})).statut, 401);
  assert.ok(await env.TESTEURS.get("utilisateur:" + ECOLE));
  for (const [chemin, corps] of [["/postes"], ["/postes/ajouter", { noms: ["x"] }], ["/postes/retirer", { id: "0".repeat(16) }]]) assert.equal((await compte(chemin, cookie, corps)).statut, 401);
});
test("code retiré ou établissement arrêté : ses ordinateurs ne dépensent plus rien ; les autres continuent", async () => {
  const { env, directeur, compte, declarer, relier, generer } = await decor();
  await declarer();
  const a = await relier("Anne"), b = await relier("Benoît");
  await generer(a.cookie);
  const anne = (await compte("/postes", directeur)).corps.personnes[0];
  const apres = (await compte("/postes/retirer", directeur, { id: anne.id })).corps;
  assert.deepEqual(apres.personnes.map((p) => p.nom), ["Benoît"]);
  assert.deepEqual((await compte("", a.cookie)).corps, { connecte: false });
  assert.equal((await compte("/activation", "", { code: anne.code })).statut, 400);
  await generer(a.cookie); await generer(b.cookie);
  assert.equal((await creditsDuCompte(env, ECOLE)).reste, 28);
  await declarer(false);
  assert.deepEqual((await compte("", b.cookie)).corps, { connecte: false });
});
test("un établissement ne voit ni ne retire les ordinateurs d'un autre", async () => {
  const { directeur, cookieDe, compte, declarer, relier } = await decor();
  await declarer(); await declarer(true, AUTRE);
  const { cookie } = await relier("Anne");
  const id = (await compte("/postes", directeur)).corps.personnes[0].id, autre = await cookieDe(AUTRE);
  assert.deepEqual((await compte("/postes", autre)).corps.personnes, []);
  await compte("/postes/retirer", autre, { id });
  assert.equal((await compte("", cookie)).corps.connecte, true);
});
test("cookie de poste modifié : refusé", async () => {
  const { compte, declarer, relier } = await decor();
  await declarer();
  const { cookie } = await relier("Anne");
  const m = cookie.split(".");
  for (const faux of [[m[0], m[1], "0".repeat(16), m[3], m[4]], [m[0], btoa(AUTRE).replace(/=+$/, ""), m[2], m[3], m[4]], [m[0].replace("p1", "v1"), m[1], m[3], m[4]]]) assert.deepEqual((await compte("", faux.join("."))).corps, { connecte: false });
});
test("accès aux applications : un établissement ouvre aussi celles des testeurs (ExoEduc) ; les autres comptes non", async () => {
  const { env, directeur, cookieDe, declarer, relier, requete } = await decor();
  await declarer();
  const { cookie } = await relier("Anne"), testeurs = { ...env, ACCES: "testeurs" };
  await env.TESTEURS.put("reglage:acces", "inscrits");
  for (const c of [cookie, directeur]) for (const e of [env, testeurs]) assert.equal(await verifierAcces(requete(c), e), null);
  assert.equal((await verifierAcces(requete(await cookieDe(AUTRE)), testeurs)).status, 401);
  await declarer(true, ECOLE, "2020-01-01");
  assert.equal((await verifierAcces(requete(directeur), testeurs)).status, 401);
  assert.equal(await verifierAcces(requete(cookie), testeurs), null); // refusé plus loin, à la création, avec l'explication
  await declarer(false);
  for (const c of [cookie, directeur]) assert.equal((await verifierAcces(requete(c), testeurs)).status, 401);
});
test("compte supprimé : ordinateurs, code et suivi effacés", async () => {
  const { env, directeur, compte, declarer, relier, generer } = await decor();
  await declarer();
  const { cookie } = await relier("Anne");
  await generer(cookie);
  await compte("/supprimer", directeur, {});
  assert.deepEqual((await env.TESTEURS.list({ prefix: "" })).keys.map((k) => k.name).filter((k) => /poste|code/.test(k)), []);
  assert.deepEqual((await compte("", cookie)).corps, { connecte: false });
});
test("nom de l'établissement : choisi par le directeur, transmis aux ordinateurs, jamais modifiable par eux", async () => {
  const { directeur, compte, declarer, relier } = await decor();
  await declarer();
  const { cookie } = await relier("Anne");
  assert.equal((await compte("/postes/nom", directeur, { nom: "  École Jules-Verne " })).corps.nom, "École Jules-Verne");
  assert.equal((await compte("", cookie)).corps.poste.etablissement, "École Jules-Verne");
  assert.equal((await compte("/postes/nom", cookie, { nom: "Autre" })).statut, 401);
  await declarer(); // l'administrateur le déclare de nouveau : le nom reste
  assert.equal((await compte("/postes", directeur)).corps.nom, "École Jules-Verne");
});
test("espace directeur : ouvert sur un ordinateur relié avec le code choisi, sans donner les droits du compte", async () => {
  const { directeur, compte, declarer, relier, avecCode } = await decor();
  await declarer();
  const { cookie } = await relier("Anne");
  assert.equal((await avecCode("/postes", cookie, "motté-2026")).corps.erreur, "sans_code");
  assert.equal((await compte("/postes/directeur", directeur, { code: "court" })).statut, 400);
  assert.equal((await compte("/postes/directeur", directeur, { code: "motté-2026" })).corps.directeur, true);
  const vu = await avecCode("/postes", cookie, "motté-2026");
  assert.deepEqual([vu.statut, vu.corps.personnes.length], [200, 1]);
  assert.equal(JSON.stringify(vu.corps).includes("motté"), false);
  assert.equal((await avecCode("/postes/nom", cookie, "motté-2026", { nom: "École Jules-Verne" })).corps.nom, "École Jules-Verne");
  assert.equal((await avecCode("/postes/directeur", cookie, "motté-2026", { code: "nouveau-code" })).statut, 401);
  assert.equal((await avecCode("/supprimer", cookie, "motté-2026", {})).statut, 401);
  assert.equal((await avecCode("/postes", "", "motté-2026")).statut, 401);
});
test("code directeur : 10 essais par quart d'heure, même simultanés ; un bon code remet à zéro", async () => {
  const { directeur, compte, declarer, relier, avecCode } = await decor();
  await declarer();
  const { cookie } = await relier("Anne");
  await compte("/postes/directeur", directeur, { code: "motte-2026" });
  await avecCode("/postes", cookie, "faux");
  assert.equal((await avecCode("/postes", cookie, "motte-2026")).statut, 200);
  const essais = await Promise.all(Array.from({ length: 15 }, () => avecCode("/postes", cookie, "faux")));
  assert.equal(essais.filter((e) => e.statut === 403).length <= 10, true);
  assert.equal((await avecCode("/postes", cookie, "motte-2026")).statut, 429);
  assert.equal((await compte("/postes", directeur)).statut, 200);
});
test("abonnement : 15 jours de délai après le dernier jour payé, puis plus de création ; tout repart une fois payée", async () => {
  const { env, directeur, compte, declarer, relier, requete } = await decor();
  const jour = (n) => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date(Date.now() + n * 86400000));
  assert.equal((await declarer(true, ECOLE, "demain")).statut, 400);
  await declarer(true, ECOLE, jour(0));
  await compte("/postes/nom", directeur, { nom: "École Jules-Verne" });
  const { cookie } = await relier("Anne");
  const essai = async () => { const g = await ouvrirGeneration(requete(cookie), env, "exoeduc"); await g.fin(true); return g.refus; };
  const etat = async () => (await compte("/postes", directeur)).corps.abonnement.etat;
  assert.deepEqual([await essai(), await etat()], ["", ""]);
  await declarer(true, ECOLE, jour(-15));
  assert.deepEqual([await essai(), await etat()], ["", "retard"]);
  await declarer(true, ECOLE, jour(-16));
  assert.match(await essai(), /abonnement/);
  assert.equal(await etat(), "arret");
  const vu = (await compte("", cookie)).corps;
  assert.deepEqual([vu.connecte, vu.poste.arret, vu.credits.reste], [true, true, 28]);
  await declarer(true, ECOLE, jour(30));
  assert.equal(await essai(), "");
  assert.equal((await compte("/postes", directeur)).corps.nom, "École Jules-Verne");
});
test("à zéro crédit, un ordinateur relié est refusé même en mode compter ; le compte lui-même ne l'est pas", async () => {
  const { env, directeur, declarer, relier, requete } = await decor();
  await declarer();
  const { cookie } = await relier("Anne");
  await (await ouvrirGeneration(requete(cookie), env, "exoeduc")).fin(true); // ouvre la ligne du compte
  await env.BUDGET.prepare("UPDATE credits_comptes SET pris_mois = gratuits").run();
  assert.match((await ouvrirGeneration(requete(cookie), env, "exoeduc")).refus, /plus assez de crédits/);
  assert.equal((await ouvrirGeneration(requete(directeur), env, "exoeduc")).refus, "");
});
test("année payée : date, codes permis et crédits compris en une fois ; un double envoi ne compte qu'une fois", async () => {
  const { env, directeur, compte, credits } = await decor();
  const demande = crypto.randomUUID(), envoi = { email: ECOLE, genre: "annee", personnes: 10, demande };
  assert.equal((await credits("/paiement", { ...envoi, genre: "recharge" })).statut, 409);
  assert.equal((await credits("/paiement", { ...envoi, personnes: 11 })).statut, 400);
  assert.equal((await credits("/paiement", envoi, directeur)).statut, 401);
  const r = (await credits("/paiement", envoi)).corps;
  assert.equal(r.etablissement.jusqu, finSuivante({}));
  assert.equal((await credits("/paiement", envoi)).corps.etablissement.jusqu, r.etablissement.jusqu);
  assert.equal((await creditsDuCompte(env, ECOLE)).reste, 430);
  await credits("/paiement", { ...envoi, genre: "recharge", personnes: 30, demande: crypto.randomUUID() });
  const t = (await compte("/postes", directeur)).corps;
  assert.deepEqual([t.credits.reste, t.abonnement.jusqu, t.personnes_max, t.recharges[0]], [1630, r.etablissement.jusqu, 10, { credits: 400, prix: 49 }]);
  const noms = Array.from({ length: 11 }, (_, i) => "Personne " + i);
  const trop = await compte("/postes/ajouter", directeur, { noms });
  assert.deepEqual([trop.statut, /10 codes/.test(trop.corps.message)], [409, true]);
  assert.equal((await compte("/postes/ajouter", directeur, { noms: noms.slice(1) })).statut, 200);
  // Renouvellement avec une formule plus grande : un an de plus, les crédits restants sont gardés.
  const suite = (await credits("/paiement", { ...envoi, personnes: 30, demande: crypto.randomUUID() })).corps.etablissement;
  assert.deepEqual([suite.jusqu, suite.personnes], [finSuivante(r.etablissement), 30]);
  assert.equal((await creditsDuCompte(env, ECOLE)).reste, 2830);
});
test("fin suivante : à la suite d'un abonnement en cours, à partir d'aujourd'hui s'il est arrêté", () => {
  assert.equal(finSuivante({ jusqu: "2099-03-10" }), "2100-03-10");
  assert.equal(finSuivante({ jusqu: "2020-03-10" }, "2027-01-05"), "2028-01-05");
  assert.equal(finSuivante({}, "2027-01-05"), "2028-01-05");
});
test("prix des établissements : modifiables dans l'admin, refusés s'ils sont incomplets", async () => {
  const { credits, declarer, compte, directeur } = await decor();
  const offre = { personnes: 20, prix: 250, credits: 500, recharge: 60 };
  for (const faux of [[], [{ ...offre, prix: 0 }], [{ ...offre, credits: "500" }], [offre, offre]]) assert.equal((await credits("/offres", { offres: faux })).statut, 400);
  assert.equal((await credits("/offres", { offres: [offre] })).statut, 200);
  assert.deepEqual((await credits("")).corps.offres, [offre]);
  assert.equal((await credits("/offres", { offres: [{ ...offre, prix: 249.9 }] })).statut, 200);
  assert.equal((await credits("/offres", { offres: [{ ...offre, prix: 249.999 }] })).statut, 400);
  await declarer();
  assert.deepEqual((await compte("/postes", directeur)).corps.recharges, [{ credits: 500, prix: 60 }]);
});
test("packs des particuliers : modifiables dans l'admin, identifiants fixes, 50 centimes au minimum", async () => {
  const { credits, directeur } = await decor();
  const packs = (await credits("")).corps.packs;
  assert.deepEqual(packs.map((p) => p.centimes), [99, 399, 999, 2499]);
  const nouveaux = packs.map((p, i) => (i ? p : { ...p, credits: 5, centimes: 149 }));
  for (const faux of [packs.slice(1), packs.map((p) => ({ ...p, centimes: 49 })), packs.map((p) => ({ ...p, id: "autre" }))]) assert.equal((await credits("/packs", { packs: faux })).statut, 400);
  assert.equal((await credits("/packs", { packs: nouveaux }, directeur)).statut, 401);
  assert.equal((await credits("/packs", { packs: nouveaux })).statut, 200);
  assert.deepEqual((await credits("")).corps.packs, nouveaux);
});
test("adresse professionnelle : demandée, attachée au code la première fois, jamais gardée en clair ni montrée", async () => {
  const { env, directeur, compte, declarer, ajouter, generer } = await decor();
  await declarer();
  const [{ code }] = await ajouter("Léa");
  const relierAvec = async (adresse, c = code) => (await compte("/activation", "", { code: c, adresse })).statut;
  for (const refusee of ["", "lea", "lea@gmail.com", "lea@orange.fr", "lea@apf.asso.fr", "lea@association-exemple.fr"]) assert.equal(await relierAvec(refusee), 400, refusee);
  assert.equal((await compte("/postes", directeur)).corps.personnes[0].relie, false);
  assert.equal(await relierAvec("Lea.Martin@ac-lyon.fr "), 200);
  assert.equal(await relierAvec("lea.martin@ac-lyon.fr"), 200);
  assert.equal(await relierAvec("paul.durand@ac-lyon.fr"), 409);
  const [paul] = (await ajouter("Paul")).filter((p) => p.nom === "Paul");
  assert.equal(await relierAvec("paul.durand@ac-lyon.fr", paul.code), 200);
  // Ni l'adresse, ni la personne qui dépense n'est écrite quelque part.
  await generer((await compte("/activation", "", { code, adresse: "lea.martin@ac-lyon.fr" })).cookie);
  const cles = (await env.TESTEURS.list({ prefix: "" })).keys;
  const ecrit = (await Promise.all(cles.map(async ({ name }) => name + (await env.TESTEURS.get(name))))).join() + JSON.stringify(env.BUDGET.sql.prepare("SELECT * FROM credits_mouvements").all());
  assert.ok(!/lea\.martin@/i.test(ecrit));
  const id = (await compte("/postes", directeur)).corps.personnes[0].id;
  assert.ok(!JSON.stringify(env.BUDGET.sql.prepare("SELECT * FROM credits_mouvements").all()).includes(id));
});
test("fins d'adresse réglées par établissement : Éducation nationale, APF France handicap ou autre", async () => {
  const { admin, directeur, appel, compte, declarer, ajouter } = await decor();
  const regler = (adresses, cookie = admin) => appel(handleTesteur, "/api/testeur/admin/etablissement/adresses", cookie, { email: ECOLE, adresses });
  assert.equal((await regler(["education"])).statut, 409);
  await declarer(true, ECOLE, "2099-06-30");
  assert.equal((await regler(["education"], directeur)).statut, 401);
  assert.equal((await regler([])).statut, 400);
  for (const faux of ["apf", "a b.fr", "x@apf.asso.fr", "<b>.fr"]) assert.equal((await regler([faux])).statut, 400, faux);
  const essai = async (adresse) => {
    const [{ code }] = (await ajouter(adresse)).filter((p) => p.nom === adresse);
    return compte("/activation", "", { code, adresse });
  };
  assert.deepEqual((await regler(["@APF.asso.fr", ""])).corps.etablissement.adresses, ["apf.asso.fr"]);
  assert.equal((await essai("lea@apf.asso.fr")).statut, 200);
  for (const refusee of ["lea@ac-lyon.fr", "lea@fauxapf.asso.fr", "lea@apf.asso.fr.exemple.com"]) {
    const r = await essai(refusee);
    assert.deepEqual([r.statut, r.corps.message], [400, "Ce code demande votre adresse @apf.asso.fr."]);
  }
  await regler(["education"]);
  for (const bonne of ["a@ac-lyon.fr", "b@ac-nancy-metz.fr", "c@ac-noumea.nc", "d@education.gouv.fr"]) assert.equal((await essai(bonne)).statut, 200, bonne);
  for (const refusee of ["e@apf.asso.fr", "f@ac-lyon.com", "g@faux-ac-lyon.fr", "h@exemple.fr"]) assert.equal((await essai(refusee)).statut, 400, refusee);
  const t = (await compte("/postes", directeur)).corps;
  assert.deepEqual([t.adresse, t.abonnement.jusqu], ["votre adresse de l’Éducation nationale", "2099-06-30"]);
  // Un paiement ou un changement de date garde le réglage.
  assert.deepEqual((await declarer(true, ECOLE, "2099-07-30")).corps.etablissement.adresses, ["education"]);
});
test("application Android NumEduc : reçoit la session de l'enseignant, jamais celle du compte", async () => {
  const { env, directeur, compte, declarer, relier, appel, generer } = await decor();
  await declarer();
  const { cookie } = await relier("Anne"), secret = "s".repeat(43), defi = createHash("sha256").update(secret).digest("base64url");
  const app = (action, corps, c) => appel(handleCompteApplication, "/api/compte/application" + action, c, corps);
  const code = async () => new URL((await app("/autoriser", { defi, application: "numeduc" }, cookie)).corps.adresse).searchParams.get("code");
  const android = (await app("/echanger", { code: await code(), secret })).cookie;
  assert.deepEqual((await compte("", android)).corps.poste, { nom: "Anne", etablissement: "" });
  assert.equal((await compte("/supprimer", android, {})).statut, 401);
  assert.equal((await compte("/postes", android)).statut, 401);
  await generer(android);
  assert.equal((await creditsDuCompte(env, ECOLE)).reste, 29);
  // Code retiré entre l'accord et l'échange, puis pour l'application déjà connectée.
  const tardif = await code();
  await compte("/postes/retirer", directeur, { id: (await compte("/postes", directeur)).corps.personnes[0].id });
  assert.equal((await app("/echanger", { code: tardif, secret })).statut, 400);
  assert.deepEqual((await compte("", android)).corps, { connecte: false });
});
test("application Android Scan Manuscrit : l'enseignant y dépense les crédits de l'établissement, sans voir son adresse", async () => {
  const { env, directeur, compte, declarer, relier, appel } = await decor();
  await declarer();
  await compte("/postes/nom", directeur, { nom: "École Test" });
  const { cookie } = await relier("Anne"), secret = "s".repeat(43), defi = createHash("sha256").update(secret).digest("base64url");
  const { corps: accord } = await appel(handleCompteApplication, "/api/compte/application/autoriser", cookie, { defi });
  const echange = await appel(handleCompteApplication, "/api/compte/application/echanger", "", { code: new URL(accord.adresse).searchParams.get("code"), secret });
  assert.equal(echange.statut, 200);
  assert.equal(echange.cookie || "", "");
  assert.equal(echange.corps.email, "Anne (École Test)");
  assert.ok(!JSON.stringify(echange.corps).includes(ECOLE));
  const scan = async (action, corps) => {
    const url = new URL("https://numeduc.fr/api/compte/application" + action);
    const r = await handleCompteApplication(new Request(url, { method: corps ? "POST" : "GET", headers: { Authorization: "Bearer " + echange.corps.jeton }, body: corps && JSON.stringify(corps) }), env, url);
    return { statut: r.status, corps: await r.json() };
  };
  const avant = (await creditsDuCompte(env, ECOLE)).reste, { prix } = (await scan("")).corps.credits;
  assert.ok(prix > 0);
  assert.equal((await scan("/reserver", { scan: "scan-0001" })).statut, 200);
  assert.equal((await scan("/terminer", { scan: "scan-0001", reussi: true })).statut, 200);
  assert.equal((await scan("/reserver", { scan: "scan-0002" })).statut, 200);
  assert.equal((await scan("/terminer", { scan: "scan-0002", reussi: false })).statut, 200);
  assert.equal((await creditsDuCompte(env, ECOLE)).reste, avant - prix);
  // Abonnement terminé : refusé comme un solde vide, le lien reste. Code retiré : le lien s'arrête.
  const cle = "utilisateur:" + ECOLE, fiche = await env.TESTEURS.get(cle, { type: "json" });
  await env.TESTEURS.put(cle, JSON.stringify({ ...fiche, etablissement: { ...fiche.etablissement, jusqu: "2020-01-01" } }));
  assert.equal((await scan("/reserver", { scan: "scan-0003" })).statut, 409);
  assert.equal((await scan("")).statut, 200);
  await env.TESTEURS.put(cle, JSON.stringify(fiche));
  await compte("/postes/retirer", directeur, { id: (await compte("/postes", directeur)).corps.personnes[0].id });
  assert.equal((await scan("/reserver", { scan: "scan-0004" })).statut, 401);
});
