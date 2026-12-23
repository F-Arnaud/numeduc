// Scan Manuscrit web : même interrupteur que TextEduc et PictoEduc (page /admin). Sur « Compte obligatoire »,
// la page, la lecture (/api/scan) et l'ouverture d'un relais demandent un compte NumEduc.
// L'application Android n'est pas concernée : elle passe par Firebase, jamais par ce site.
import { verifierAcces } from "./acces-testeurs.js";

const CODE = "[A-Za-z0-9_-]{22}";
const ENVOI_PHOTO = new RegExp(`^/api/scan/relais/${CODE}$`);
const CODE_RELAIS = new RegExp(`^${CODE}$`);

/**
 * Le téléphone qui a scanné le QR code n'est pas forcément connecté : il peut charger la page du relais et y
 * déposer sa photo. La lecture se fait ensuite sur l'ordinateur, qui est connecté.
 */
export function ouvertAuTelephone(request, url) {
  if (ENVOI_PHOTO.test(url.pathname)) return request.method === "PUT";
  if (request.method !== "GET" || url.pathname.startsWith("/api/")) return false;
  if (/^\/scan-manuscrit-app\/?$/.test(url.pathname)) return CODE_RELAIS.test(url.searchParams.get("relais") || "");
  return /\.(js|css|woff2|svg)$/.test(url.pathname);
}

export const estScan = (pathname) => /^\/(scan-manuscrit-app|api\/scan)(\/|$)/.test(pathname);

/** null si l'accès est permis, sinon la réponse à renvoyer. */
export async function verifierScan(request, env, url) {
  if (ouvertAuTelephone(request, url)) return null;
  const refus = await verifierAcces(request, { TESTEURS: env.TESTEURS });
  if (!refus || !url.pathname.startsWith("/api/")) return refus;
  // Scan Manuscrit lit error.message, FluxEduc (photos des documents) lit erreur.
  const { message } = await refus.json();
  return new Response(JSON.stringify({ error: { message }, erreur: message }), { status: refus.status, headers: refus.headers });
}

/** Plus assez de crédits : même forme de message que ci-dessus, affiché tel quel par Scan Manuscrit. */
export function creditsInsuffisants(message) {
  return new Response(JSON.stringify({ error: { message }, erreur: message }), { status: 429, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
