// Adresses jetables refusées, vraies adresses acceptées : node --test tools/test-adresses-jetables.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { adresseJetable } from "../src/adresses-jetables.js";
import { handleCompte } from "../src/comptes.js";
import { makeFormToken } from "../src/contact.js";

const VRAIES = `gmail.com googlemail.com outlook.com outlook.fr hotmail.com hotmail.fr hotmail.be live.fr live.com live.be msn.com yahoo.fr
  yahoo.com ymail.com orange.fr wanadoo.fr free.fr sfr.fr neuf.fr cegetel.net club-internet.fr laposte.net bbox.fr numericable.fr aliceadsl.fr
  noos.fr nordnet.fr dartybox.com aol.com icloud.com me.com mac.com privaterelay.appleid.com duck.com mozmail.com proton.me protonmail.com pm.me
  gmx.fr gmx.com mail.com zoho.com tutanota.com tuta.com fastmail.com mailo.com net-c.com netcourrier.com ik.me vivaldi.net hey.com posteo.net
  mailbox.org skynet.be telenet.be proximus.be voo.be bluewin.ch videotron.ca sympatico.ca bell.net apf.asso.fr apf-francehandicap.org
  education.gouv.fr reseau-canope.fr cned.fr enseignementcatholique.fr univ-lyon1.fr mlfmonde.org aefe.fr numeduc.fr`.trim().split(/\s+/);
const ACADEMIES = `aix-marseille amiens besancon bordeaux caen clermont corse creteil dijon grenoble guadeloupe guyane lille limoges lyon martinique
  mayotte montpellier nancy-metz nantes nice noumea normandie orleans-tours paris poitiers polynesie reims rennes reunion rouen strasbourg toulouse
  versailles wf spm`.trim().split(/\s+/).map((a) => `ac-${a}.fr`);

test("messageries courantes, académies et associations : jamais refusées", () => {
  assert.deepEqual([...VRAIES, ...ACADEMIES].filter((d) => adresseJetable("camille@" + d)), []);
});
test("services jetables connus, sous-domaines compris : refusés", () => {
  for (const d of ["yopmail.com", "yopmail.fr", "cool.fr.nf", "mailinator.com", "x.mailinator.com", "guerrillamail.com", "10minutemail.com", "temp-mail.org", "jetable.org"]) assert.equal(adresseJetable("a@" + d), true, d);
});
test("inscription : refus avec message, sans mail ; un compte existant se connecte toujours", async () => {
  const essayer = async (chemin, email, existants = []) => {
    const m = new Map(existants.map((e) => ["utilisateur:" + e, JSON.stringify({ email: e, prenom: "Camille" })]));
    let mails = 0;
    const env = {
      EMAIL: { send: async () => void mails++ },
      TESTEURS: { get: async (c, o) => { const v = m.get(c); return v === undefined ? null : o && o.type === "json" ? JSON.parse(v) : v; }, put: async (c, v) => void m.set(c, v), delete: async (c) => void m.delete(c) },
    };
    const jeton = await makeFormToken(env, Date.now() - 60000);
    const url = new URL("https://numeduc.fr/api/compte" + chemin);
    const r = await handleCompte(new Request(url, { method: "POST", headers: { Origin: url.origin }, body: new URLSearchParams({ jeton, email, prenom: "Camille", nom: "Exemple", consentement: "oui" }) }), env, url);
    return [new URL(r.headers.get("Location"), url).searchParams.get("statut"), mails];
  };
  assert.deepEqual(await essayer("", "camille@yopmail.com"), ["jetable", 0]);
  assert.deepEqual(await essayer("", "camille@orange.fr"), ["envoye", 1]);
  assert.deepEqual(await essayer("", "camille@yopmail.com", ["camille@yopmail.com"]), ["envoye", 1]);
  assert.deepEqual(await essayer("/lien", "camille@yopmail.com", ["camille@yopmail.com"]), ["envoye", 1]);
});
