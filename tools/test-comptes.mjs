// Tests de « Continuer avec Google » (src/comptes.js), sans réseau : node --test tools/test-comptes.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { handleCompte } from "../src/comptes.js";

function kv() {
  const m = new Map([["reglage:secret", "test"]]);
  return {
    m,
    get: async (c, o) => { const v = m.get(c); return v === undefined ? null : o && o.type === "json" ? JSON.parse(v) : v; },
    put: async (c, v) => void m.set(c, v),
    delete: async (c) => void m.delete(c),
  };
}
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const appel = (env, chemin, cookie = "") => {
  const url = new URL("https://numeduc.fr" + chemin);
  return handleCompte(new Request(url, { headers: { Cookie: cookie } }), env, url);
};

async function connexion(infos = {}, { etat } = {}) {
  const env = { TESTEURS: kv(), GOOGLE_CLIENT_ID: "id-client", GOOGLE_CLIENT_SECRET: "secret", GOOGLE_CONNEXION: "oui" };
  const depart = await appel(env, "/api/compte/google?retour=" + encodeURIComponent("https://texteduc.numeduc.fr/"));
  const cible = new URL(depart.headers.get("Location"));
  assert.equal(cible.searchParams.get("redirect_uri"), "https://numeduc.fr/api/compte/google/retour");
  const jeton = {
    iss: "https://accounts.google.com", aud: "id-client", exp: Date.now() / 1000 + 60, nonce: cible.searchParams.get("nonce"),
    email: "camille@gmail.com", email_verified: true, given_name: "Camille", family_name: "Exemple", ...infos,
  };
  const vraiFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ id_token: `x.${b64(jeton)}.y` });
  try {
    const r = await appel(env, `/api/compte/google/retour?code=c&state=${etat || cible.searchParams.get("state")}`, depart.headers.get("Set-Cookie").split(";")[0]);
    const adresse = new URL(r.headers.get("Location"), "https://numeduc.fr");
    return { statut: adresse.searchParams.get("statut"), retour: adresse.searchParams.get("retour"), connecte: r.headers.get("Set-Cookie").includes("numeduc_testeur=v1."), comptes: [...env.TESTEURS.m.keys()].filter((c) => c.startsWith("utilisateur:")) };
  } finally { globalThis.fetch = vraiFetch; }
}

test("Gmail : compte créé, connecté, retour à l'appli", async () => {
  assert.deepEqual(await connexion(), { statut: "confirme", retour: "https://texteduc.numeduc.fr/", connecte: true, comptes: ["utilisateur:camille@gmail.com"] });
});
test("réponse Google refusée si elle n'est pas pour nous", async () => {
  for (const [infos, options] of [[{ aud: "autre" }], [{ nonce: "autre" }], [{ exp: 1 }], [{ iss: "https://faux.fr" }], [{}, { etat: "autre" }]]) {
    const r = await connexion(infos, options);
    assert.equal(r.statut, "google"); assert.equal(r.connecte, false); assert.equal(r.comptes.length, 0);
  }
});
test("adresse que Google ne garantit pas : passe par le lien envoyé par mail", async () => {
  for (const infos of [{ email: "x@ac-nancy-metz.fr" }, { email_verified: false }]) {
    const r = await connexion(infos);
    assert.equal(r.statut, "google_autre"); assert.equal(r.connecte, false);
  }
  assert.equal((await connexion({ email: "x@ecole.fr", hd: "ecole.fr" })).connecte, true);
});
test("sans clés Google, le bouton est caché et rien ne part", async () => {
  const env = { TESTEURS: kv() };
  assert.equal((await (await appel(env, "/api/compte")).json()).google, false);
  assert.match((await appel(env, "/api/compte/google")).headers.get("Location"), /statut=google/);
});

test("connexion Google coupée : ni bouton, ni départ vers Google, même avec les clés", async () => {
  const env = { TESTEURS: kv(), GOOGLE_CLIENT_ID: "id-client", GOOGLE_CLIENT_SECRET: "secret", GOOGLE_CONNEXION: "non" };
  assert.equal((await (await appel(env, "/api/compte")).json()).google, false);
  assert.match((await appel(env, "/api/compte/google")).headers.get("Location"), /statut=google/);
});
