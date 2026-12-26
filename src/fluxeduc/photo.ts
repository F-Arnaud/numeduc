/**
 * Photos de documents dans FluxEduc : lecture simple (décision d'Arnaud, 26/12/2026).
 *
 * Une seule lecture OCR, sans la correction ni la seconde lecture de Scan Manuscrit : environ
 * 6 fois moins cher, aussi fidèle sur une photo nette, moins sûr sur une écriture difficile ou une photo floue.
 * Mêmes demande et réponses que /api/scan, pour que l'interface de FluxEduc ne change pas.
 * Rien n'est stocké : ni photo, ni texte ; les journaux ne contiennent que des codes et des nombres.
 */
import { MistralError } from "../scan-manuscrit/mistral/client";
import { runOcr } from "../scan-manuscrit/mistral/ocr";
import { plainOcrText } from "../scan-manuscrit/mistral/pipeline";
import { logInfo, logWarn } from "../scan-manuscrit/util/log";

const MAX_BODY = 7 * 1024 * 1024;
const MAX_JPEG = 5 * 1024 * 1024;
/** Sur une page vide, l'OCR peut inventer une liste de numéros (« 1. 2. 3. … ») : ce n'est pas un texte. */
const NUMEROS_SEULS = /^(?:\d+[.)]\s*)+$/;

function json(status: number, data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
const erreur = (status: number, message: string) => json(status, { error: { message } });

export async function lirePhoto(request: Request, env: { MISTRAL_API_KEY?: string }, url: URL): Promise<Response> {
  if (request.method !== "POST") return erreur(405, "Méthode non autorisée.");
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return erreur(403, "Origine non autorisée.");
  if (!env.MISTRAL_API_KEY) return erreur(503, "La lecture des photos n'est pas encore configurée.");
  const brut = await request.arrayBuffer();
  if (brut.byteLength > MAX_BODY) return erreur(413, "Photo trop lourde.");

  let image: unknown;
  try {
    image = JSON.parse(new TextDecoder().decode(brut))?.image;
  } catch {
    return erreur(400, "Demande illisible.");
  }
  if (typeof image !== "string" || !/^[A-Za-z0-9+/=]+$/.test(image)) return erreur(400, "Photo manquante.");
  const jpeg = Buffer.from(image, "base64");
  if (jpeg.length > MAX_JPEG || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return erreur(400, "La photo doit être une image JPEG de moins de 5 Mo.");

  const debut = Date.now();
  try {
    const texte = plainOcrText(await runOcr(jpeg, env.MISTRAL_API_KEY));
    if (!texte || NUMEROS_SEULS.test(texte)) return erreur(422, "Aucun texte n'a été trouvé sur cette photo.");
    logInfo("fluxeduc_photo_ok", { ms: Date.now() - debut });
    return json(200, { texte });
  } catch (e) {
    const raison = e instanceof MistralError ? e.kind : "inconnue";
    logWarn("fluxeduc_photo_echec", { raison, ms: Date.now() - debut });
    if (raison === "rate_limited") return erreur(429, "Service très demandé : réessayez dans une minute.");
    return erreur(502, "La lecture n'a pas abouti.");
  }
}
