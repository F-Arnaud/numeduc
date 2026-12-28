// Qui peut ouvrir FluxEduc en ligne : voir FLUXEDUC_ACCES en tête de index.js.
import { adminConnecte, participantReconnu, posteReconnu, testeurReconnu } from "../acces-testeurs.js";

export async function accesPermis(request, env) {
  if (env.FLUXEDUC_ACCES === "tous") return true;
  const kv = env.TESTEURS;
  if ((await adminConnecte(request, kv)) || (await testeurReconnu(request, kv)) || (await participantReconnu(request, kv))) return true;
  // Compte pro (adresse professionnelle et code) : testeur d'office, sans inscription (Arnaud, 28/12/2026).
  return !!(await posteReconnu(request, kv));
}
