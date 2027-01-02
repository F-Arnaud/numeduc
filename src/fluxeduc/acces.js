// Qui peut ouvrir FluxEduc en ligne : même règle que les autres applications (interrupteur de /admin, compte NumEduc
// demandé quand il est sur « inscrits »). FLUXEDUC_ACCES = "testeurs" la réserve de nouveau aux testeurs.
import { verifierAcces } from "../acces-testeurs.js";

/** null si l'accès est permis, sinon la réponse de refus de verifierAcces. */
export const refusAcces = (request, env) => verifierAcces(request, { TESTEURS: env.TESTEURS, ACCES: env.FLUXEDUC_ACCES });
export const accesPermis = async (request, env) => !(await refusAcces(request, env));

/** Page de l'application : null si l'accès est permis, sinon renvoi vers l'inscription, sur le même site (test.numeduc.fr compris). */
export async function verifierPageFluxeduc(request, env, url) {
  const refus = await refusAcces(request, env);
  if (!refus || refus.status !== 302) return refus;
  const cible = new URL(new URL(refus.headers.get("Location")).pathname, url.origin);
  cible.searchParams.set("retour", url.origin + "/fluxeduc-app");
  return new Response(null, { status: 302, headers: { Location: cible.toString(), "Cache-Control": "no-store" } });
}
