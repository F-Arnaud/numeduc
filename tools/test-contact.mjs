// Tests du formulaire de contact (src/contact.js), sans réseau : node --test tools/test-contact.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { handleContact, makeFormToken } from "../src/contact.js";

async function envoyer(champs) {
  const mails = [];
  const env = { CONTACT_TO: "dest@example.com", CONTACT_FROM: "contact@numeduc.fr", EMAIL: { send: async (m) => void mails.push(m) } };
  const jeton = await makeFormToken(env, Date.now() - 10000);
  const body = new URLSearchParams({ jeton, nom: "Camille Exemple", email: "camille@example.com", consentement: "oui", ...champs });
  const r = await handleContact(new Request("https://numeduc.fr/api/contact", { method: "POST", headers: { Origin: "https://numeduc.fr" }, body }), env);
  return { vers: r.headers.get("Location"), mails };
}

test("demande de compte établissement : le mail part et la personne revient sur sa page", async () => {
  const { vers, mails } = await envoyer({ sujet: "etablissement", etablissement: "École des Tilleuls", personnes: "12" });
  assert.equal(vers, "/compte-etablissement?status=success");
  assert.equal(mails.length, 1);
  assert.equal(mails[0].replyTo, "camille@example.com");
  assert.match(mails[0].text, /Établissement : École des Tilleuls\nNombre de personnes : 12/);
});

test("demande incomplète : refusée, sans mail", async () => {
  for (const champs of [{ etablissement: "", personnes: "12" }, { etablissement: "École", personnes: "0" }]) {
    const { vers, mails } = await envoyer({ sujet: "etablissement", ...champs });
    assert.equal(vers, "/compte-etablissement?status=error");
    assert.equal(mails.length, 0);
  }
});

test("page Contact : inchangée, message obligatoire", async () => {
  assert.equal((await envoyer({ sujet: "autre", message: "Bonjour" })).vers, "/contact?status=success");
  assert.equal((await envoyer({ sujet: "autre" })).vers, "/contact?status=error");
});
