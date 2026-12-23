// Accès à Scan Manuscrit web (src/scan-acces.js), sans réseau : node --test tools/test-scan-acces.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { estScan, verifierScan } from "../src/scan-acces.js";
import { fabriquerCookie } from "../src/acces-testeurs.js";

const CODE = "A".repeat(22);
const kv = (entrees) => {
  const m = new Map(Object.entries({ "reglage:secret": "test", ...entrees }));
  return { get: async (c, o) => { const v = m.get(c); return v === undefined ? null : o && o.type === "json" ? JSON.parse(v) : v; } };
};
const appel = (TESTEURS, method, chemin, cookie = "") => {
  const url = new URL("https://numeduc.fr" + chemin);
  return verifierScan(new Request(url, { method, headers: { Accept: "text/html", Cookie: cookie } }), { TESTEURS }, url);
};
const fermes = [["GET", "/scan-manuscrit-app"], ["GET", "/scan-manuscrit-app/index.html"], ["GET", "/scan-manuscrit-app?relais=court"], ["POST", "/api/scan"], ["POST", "/api/scan/relais"], ["GET", "/api/scan/relais/" + CODE]];

test("sans compte : page renvoyée vers l'inscription, API refusée avec un message lisible", async () => {
  const base = kv({ "reglage:acces": "inscrits" });
  for (const [m, c] of fermes) assert.equal((await appel(base, m, c)).status, c.startsWith("/api/") ? 401 : 302, m + " " + c);
  assert.equal((await appel(base, "GET", "/scan-manuscrit-app")).headers.get("Location"), "https://numeduc.fr/inscription?retour=https%3A%2F%2Fnumeduc.fr%2Fscan-manuscrit-app");
  assert.match((await (await appel(base, "POST", "/api/scan")).json()).error.message, /compte NumEduc/);
});
test("téléphone du QR code : page du relais, ses fichiers et l'envoi de la photo restent ouverts", async () => {
  const base = kv({ "reglage:acces": "inscrits" });
  for (const [m, c] of [["GET", "/scan-manuscrit-app?relais=" + CODE], ["GET", "/scan-manuscrit-app/app.js"], ["PUT", "/api/scan/relais/" + CODE]]) assert.equal(await appel(base, m, c), null, m + " " + c);
});
test("compte NumEduc, testeur (FluxEduc) ou interrupteur « tous » : tout passe", async () => {
  for (const entrees of [{ "reglage:acces": "inscrits", "utilisateur:a@b.fr": "{}" }, { "reglage:acces": "inscrits", "testeur:a@b.fr": '{"statut":"confirme"}' }, {}]) {
    const base = kv(entrees);
    const cookie = entrees["reglage:acces"] ? (await fabriquerCookie(base, "a@b.fr")).split(";")[0] : "";
    for (const [m, c] of fermes) assert.equal(await appel(base, m, c, cookie), null, m + " " + c);
  }
});
test("seul Scan est concerné", () => {
  for (const c of ["/scan-manuscrit-app", "/scan-manuscrit-app/app.js", "/api/scan", "/api/scan/relais"]) assert.equal(estScan(c), true);
  for (const c of ["/", "/api/scanner", "/scan-manuscrit", "/api/exoeduc"]) assert.equal(estScan(c), false);
});
