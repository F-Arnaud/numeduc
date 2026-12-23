// Chaque génération faite sur le web est comptée pour quelqu'un (sans réseau, base en mémoire) :
//   node --test tools/test-comptage-applis.mjs
// FluxEduc suit la même règle (accesPermis, src/fluxeduc/index.js), mais ne se charge pas dans Node sans compilation.
import test from "node:test";
import assert from "node:assert/strict";
import { fabriquerCookie, fabriquerCookieAdmin, verifierAcces } from "../src/acces-testeurs.js";
import { verifierScan } from "../src/scan-acces.js";

const kv = (entrees) => {
  const m = new Map(Object.entries({ "reglage:secret": "test", "reglage:acces": "inscrits", ...entrees }));
  return { get: async (c, o) => { const v = m.get(c); return v === undefined ? null : o && o.type === "json" ? JSON.parse(v) : v; } };
};
const TESTEURS = kv({ "utilisateur:a@b.fr": "{}" });
const admin = (await fabriquerCookieAdmin(TESTEURS)).split(";")[0];
const compte = (await fabriquerCookie(TESTEURS, "a@b.fr")).split(";")[0];
const url = new URL("https://numeduc.fr/x");
const req = (Cookie) => new Request(url, { headers: { Accept: "text/html", Cookie } });
const applis = {
  "TextEduc et PictoEduc": (c) => verifierAcces(req(c), { TESTEURS }),
  ExoEduc: (c) => verifierAcces(req(c), { TESTEURS, ACCES: "testeurs" }),
  "Scan Manuscrit": (c) => verifierScan(req(c), { TESTEURS }, url),
};
for (const [nom, entrer] of Object.entries(applis)) {
  test(nom + " : l'administrateur doit aussi être connecté à son compte", async () => {
    assert.match((await entrer(admin)).headers.get("Location"), /^https:\/\/numeduc\.fr\/inscription\?retour=/);
    assert.equal(await entrer(admin + "; " + compte), null);
  });
}
