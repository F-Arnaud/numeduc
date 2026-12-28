// Tests des comptes (src/comptes.js), sans réseau : node --test tools/test-comptes.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { handleCompte } from "../src/comptes.js";
import { makeFormToken } from "../src/contact.js";
import { bonjour, suivreMails } from "../src/testeurs.js";

const T = "a".repeat(48);
function kv(entrees) {
  const m = new Map([["reglage:secret", "test"], ...entrees]);
  return {
    m,
    get: async (c, o) => { const v = m.get(c); return v === undefined ? null : o && o.type === "json" ? JSON.parse(v) : v; },
    put: async (c, v) => void m.set(c, v),
    delete: async (c) => void m.delete(c),
    list: async ({ prefix }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }),
  };
}
const appel = (env, chemin, { cookie = "", corps, methode } = {}) => {
  const url = new URL("https://numeduc.fr" + chemin);
  const init = { method: methode || (corps ? "POST" : "GET"), headers: { Cookie: cookie, Origin: url.origin } };
  if (corps) init.body = new URLSearchParams(corps);
  return handleCompte(new Request(url, init), env, url);
};

test("lien reçu par mail : compte créé, connecté, lien à usage unique, puis suppression", async () => {
  const demande = { email: "camille@example.com", prenom: "Camille", nom: "Exemple", retour: "https://texteduc.numeduc.fr/" };
  const env = { TESTEURS: kv([["verif-compte:" + T, JSON.stringify(demande)]]) };
  const r = await appel(env, "/api/compte/confirmer", { corps: { t: T } });
  assert.match(r.headers.get("Location"), /statut=confirme/);
  const cookie = r.headers.get("Set-Cookie").split(";")[0];
  assert.equal((await (await appel(env, "/api/compte", { cookie })).json()).email, "camille@example.com");
  assert.match((await appel(env, "/api/compte/confirmer", { corps: { t: T } })).headers.get("Location"), /statut=lien/);
  await appel(env, "/api/compte/supprimer", { cookie, methode: "POST" });
  assert.equal(env.TESTEURS.m.has("utilisateur:camille@example.com"), false);
});
test("sans compte : non connecté, et plus d'accès par Google", async () => {
  const env = { TESTEURS: kv([]) };
  assert.deepEqual(await (await appel(env, "/api/compte")).json(), { connecte: false });
  assert.equal((await appel(env, "/api/compte/google")).status, 405);
});
test("mails : prénom repris seulement s'il ressemble à un prénom", () => {
  for (const p of ["Camille", "Jean-Pierre", "Anne Marie", "D’Arcy", "J.-P.", "Éloïse"]) assert.equal(bonjour(p), `Bonjour ${p},`);
  for (const p of ["", undefined, "exemple.com", "https://exemple.com", "Gagnez 500 euros", "a".repeat(31)]) assert.equal(bonjour(p), "Bonjour,");
});
test("mails : 10 par adresse sur 24 heures, alerte unique à l'approche de la limite d'envoi", async () => {
  const envois = [];
  const env = { TESTEURS: kv([["utilisateur:camille@example.com", '{"prenom":"Camille"}']]), CONTACT_TO: "admin@example.com", FORM_SECRET: "test", EMAIL: { send: async (m) => void envois.push(m.to) } };
  for (let i = 0; i < 12; i++) {
    env.TESTEURS.m.delete("envoi-compte:camille@example.com");
    const jeton = await makeFormToken(env, Date.now() - 60000);
    const r = await appel(env, "/api/compte/lien", { corps: { email: "camille@example.com", jeton } });
    assert.match(r.headers.get("Location"), /statut=envoye/);
  }
  assert.equal(envois.length, 10);
  for (let i = 0; i < 205; i++) await suivreMails(env);
  assert.equal(envois.filter((a) => a === "admin@example.com").length, 1);
});
