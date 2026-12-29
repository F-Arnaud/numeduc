// node --test tools/test-annuaire.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { lireFiche } from "../src/annuaire.js";

const S = "21550545400078";
const etab = (plus) => ({ siret: S, adresse: "ALLEE DU DRAGON 55100 VERDUN", liste_enseignes: ["ECOLE JACQUES PREVERT"], liste_uai: ["0550635S"], liste_finess: null, etat_administratif: "A", statut_diffusion_etablissement: "O", ...plus });
const rep = (e, siege = { siret: "x" }, plus) => ({ results: [{ nom_raison_sociale: "COMMUNE DE VERDUN", statut_diffusion: "O", siege, matching_etablissements: [e], ...plus }] });

test("une école : son enseigne, son adresse, son UAI", () => assert.deepEqual(lireFiche(rep(etab()), S),
  { trouve: true, ferme: false, nom: "ECOLE JACQUES PREVERT", adresse: "ALLEE DU DRAGON", complement: "", cp: "55100", ville: "VERDUN", uai: "0550635S", finess: "" }));
test("le siège : nom officiel, complément séparé", () => {
  const e = etab({ adresse: "BAT B 12 RUE DU 8 MAI 1945 55107 VERDUN CEDEX", liste_enseignes: ["MAIRIE"] });
  const f = lireFiche(rep(e, { ...e, complement_adresse: "BAT B" }), S);
  assert.deepEqual([f.nom, f.complement, f.adresse, f.cp, f.ville], ["COMMUNE DE VERDUN", "BAT B", "12 RUE DU 8 MAI 1945", "55107", "VERDUN CEDEX"]);
});
test("fermé, plusieurs UAI", () => { const f = lireFiche(rep(etab({ etat_administratif: "F", liste_uai: ["a", "b"] })), S); assert.deepEqual([f.ferme, f.uai], [true, ""]); });
test("non diffusé, autre SIRET ou vide : introuvable", () => {
  for (const r of [rep(etab({ statut_diffusion_etablissement: "P" })), rep(etab(), undefined, { statut_diffusion: "P" }), rep(etab({ siret: "1" })), { results: [] }, {}]) assert.deepEqual(lireFiche(r, S), { trouve: false });
});
