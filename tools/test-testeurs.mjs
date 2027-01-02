// Tests de l'accès testeur (src/testeurs.js), sans réseau : node --test tools/test-testeurs.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { fabriquerCookie, fabriquerCookieAdmin, participantReconnu, testeurReconnu, verifierAcces } from "../src/acces-testeurs.js";
import { makeFormToken } from "../src/contact.js";
import { handleTesteur } from "../src/testeurs.js";

const PERSO = "camille@example.com", PRO = "camille.exemple@ac-lille.fr";
const APF = { profil: "apf", nom: "Exemple", prenom: "Camille", structure: "SESSAD", ville: "Lille", metier: "Éducatrice", consentement: "oui", developpement: "oui" };
const ENSEIGNANT = { profil: "educ-nat", nom: "Exemple", prenom: "Camille", statut: "enseignant", matieres: "Français", classes: "CP", departement: "59", consentement: "oui", developpement: "oui" };

async function monde(comptes) {
  const m = new Map([["reglage:secret", "test"], ...comptes.map((email) => ["utilisateur:" + email, JSON.stringify({ email, prenom: "Camille", nom: "Exemple" })])]);
  const mails = [];
  const env = {
    BREVO_API_KEY: "test", CONTACT_SECRET: "test",
    TESTEURS: {
      get: async (c, o) => { const v = m.get(c); return v === undefined ? null : o && o.type === "json" ? JSON.parse(v) : v; },
      put: async (c, v) => void m.set(c, v),
      delete: async (c) => void m.delete(c),
      list: async ({ prefix }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }),
    },
  };
  globalThis.fetch = async (_, o) => { mails.push(JSON.parse(o.body)); return new Response("{}"); };
  const cookie = async (email) => (await fabriquerCookie(env.TESTEURS, email)).split(";")[0];
  const appel = (chemin, corps, ck, type) => {
    const url = new URL("https://numeduc.fr" + chemin);
    return handleTesteur(new Request(url, { method: "POST", headers: { Cookie: ck || "", Origin: url.origin, ...(type && { "Content-Type": type }) }, body: type ? JSON.stringify(corps) : new URLSearchParams(corps) }), env, url);
  };
  const statut = (r) => new URL(r.headers.get("Location"), "https://numeduc.fr").searchParams.get("statut");
  // Le formulaire refuse un envoi trop rapide : le jeton est fabriqué une minute plus tôt.
  const vrai = Date.now; Date.now = () => vrai() - 60000; const jeton = await makeFormToken(env); Date.now = vrai;
  return {
    m, mails, env, cookie, statut,
    demander: async (corps, email) => statut(await appel("/api/testeur", { ...corps, jeton }, email && (await cookie(email)))),
    confirmer: (t) => appel("/api/testeur/confirmer", { t }),
    admin: async (chemin, corps) => appel("/api/testeur/admin" + chemin, corps, (await fabriquerCookieAdmin(env.TESTEURS)).split(";")[0], "application/json"),
    fiche: (email) => JSON.parse(m.get("testeur:" + email) || "null"),
    estTesteur: async (email) => !!(await testeurReconnu(new Request("https://numeduc.fr/", { headers: { Cookie: await cookie(email) } }), env.TESTEURS)),
  };
}

test("sans compte connecté : aucune fiche, aucun mail", async () => {
  const w = await monde([]);
  assert.equal(await w.demander({ ...ENSEIGNANT, email: PRO }), "compte");
  assert.equal(await w.demander({ ...ENSEIGNANT, email: PRO }, PRO), "compte"); // cookie d'un compte supprimé
  assert.equal(w.mails.length, 0);
  assert.equal([...w.m.keys()].some((k) => k.startsWith("testeur:")), false);
});
test("compte à l'adresse professionnelle : testeur tout de suite, sans mail", async () => {
  const w = await monde([PRO]);
  assert.equal(await w.demander({ ...ENSEIGNANT, email: PRO }, PRO), "confirme");
  assert.equal(w.mails.length, 0);
  assert.equal(await w.estTesteur(PRO), true);
});
test("compte personnel : l'adresse professionnelle est confirmée par mail, la fiche reste sur le compte", async () => {
  const w = await monde([PERSO]);
  assert.equal(await w.demander({ ...ENSEIGNANT, email: "x@example.com" }, PERSO), "domaine");
  assert.equal(await w.demander({ ...APF, email: "camille@apf.asso.fr" }, PERSO), "envoye");
  assert.equal(w.mails[0].to[0].email, "camille@apf.asso.fr");
  assert.equal(w.mails[0].textContent.includes(PERSO), false);
  assert.equal(await w.estTesteur(PERSO), false);
  const t = /confirmer=([a-f0-9]{48})/.exec(w.mails[0].textContent)[1];
  const r = await w.confirmer(t);
  assert.equal(w.statut(r), "confirme");
  assert.equal(r.headers.get("Set-Cookie"), null); // le clic ne connecte personne au compte
  assert.equal(await w.estTesteur(PERSO), true);
  assert.equal(w.fiche(PERSO).emailPro, "camille@apf.asso.fr");
  assert.equal(w.statut(await w.confirmer(t)), "lien");
  // Déjà testeur, autre adresse professionnelle : rien ne change avant le clic.
  assert.equal(await w.demander({ ...ENSEIGNANT, email: PRO }, PERSO), "envoye");
  assert.equal(w.fiche(PERSO).emailPro, "camille@apf.asso.fr");
});
test("compte supprimé avant le clic : le lien ne crée pas de testeur", async () => {
  const w = await monde([PERSO]);
  await w.demander({ ...ENSEIGNANT, email: PRO }, PERSO);
  w.m.delete("utilisateur:" + PERSO); w.m.delete("testeur:" + PERSO);
  assert.equal(w.statut(await w.confirmer(/confirmer=([a-f0-9]{48})/.exec(w.mails[0].textContent)[1])), "lien");
  assert.equal(w.fiche(PERSO), null);
});
test("admin : accès testeur donné à un inscrit seulement, retiré avec le compte", async () => {
  const w = await monde([PERSO]);
  const refus = await w.admin("/ajouter", { email: "inconnu@example.com" });
  assert.deepEqual([refus.status, (await refus.json()).erreur], [409, "sans_compte"]);
  assert.equal((await (await w.admin("/ajouter", { email: PERSO, envoyer: true })).json()).mail, "ok");
  assert.equal(w.mails[0].to[0].email, PERSO);
  assert.equal(w.fiche(PERSO).nom, "Exemple");
  assert.equal(await w.estTesteur(PERSO), true);
  assert.equal((await w.admin("/ajouter", { email: PERSO })).status, 409);
  const { lien } = await (await w.admin("/lien", { email: PERSO })).json();
  assert.match((await w.confirmer(new URL(lien).searchParams.get("confirmer"))).headers.get("Set-Cookie"), /numeduc_testeur=/);
  await w.admin("/compte/supprimer", { email: PERSO });
  assert.equal(await w.estTesteur(PERSO), false);
  assert.equal(w.fiche(PERSO), null);
});
test("admin : accès formation donné à un inscrit, ouvre les applications réservées, puis retiré", async () => {
  const w = await monde([PERSO]);
  const entree = async () => verifierAcces(new Request("https://exoeduc.numeduc.fr/", { headers: { Accept: "text/html", Cookie: await w.cookie(PERSO) } }), { ...w.env, ACCES: "testeurs" });
  assert.equal((await entree()).status, 302);
  assert.equal((await w.admin("/formation", { email: PRO, actif: true, jusqu: "" })).status, 409);
  for (const jusqu of ["2020-01-01", "demain"]) assert.equal((await w.admin("/formation", { email: PERSO, actif: true, jusqu })).status, 400);
  assert.equal((await w.admin("/formation", { email: PERSO, actif: true, jusqu: "2099-12-31" })).status, 200);
  assert.equal(await entree(), null);
  assert.equal(await w.estTesteur(PERSO), false);
  assert.equal(await participantReconnu(new Request("https://numeduc.fr/fluxeduc-app", { headers: { Cookie: await w.cookie(PERSO) } }), w.env.TESTEURS), true);
  assert.equal((await w.admin("/formation", { email: PERSO, actif: false })).status, 200);
  assert.equal((await entree()).status, 302);
  assert.equal(JSON.parse(w.m.get("utilisateur:" + PERSO)).prenom, "Camille");
});

test("EViC-Adapt et BCN : fermés aux visiteurs et aux simples comptes, ouverts aux testeurs", async () => {
  const { estOutilTesteur, verifierOutil } = await import("../src/outils-testeurs.js");
  for (const c of ["/evic-adapt-app", "/evic-adapt-app/js/a.js", "/bcn-app/"]) assert.equal(estOutilTesteur(c), true);
  for (const c of ["/", "/bcn-application", "/creation-applications"]) assert.equal(estOutilTesteur(c), false);
  const w = await monde([PERSO]);
  const entree = async (cookie) => verifierOutil(new Request("https://numeduc.fr/bcn-app/", { headers: { Accept: "text/html", ...(cookie && { Cookie: cookie }) } }), w.env);
  assert.equal((await entree("")).headers.get("Location"), "https://numeduc.fr/testeur?retour=https%3A%2F%2Fnumeduc.fr%2Fbcn-app%2F");
  const cookie = await w.cookie(PERSO);
  assert.equal((await entree(cookie)).status, 302);
  await w.env.TESTEURS.put("testeur:" + PERSO, JSON.stringify({ email: PERSO, statut: "confirme" }));
  assert.equal(await entree(cookie), null);
});
