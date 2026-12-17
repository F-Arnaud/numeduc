/**
 * Scan Manuscrit (version web) : POST /api/scan.
 *
 * Le moteur de lecture est celui de l'application Android (dépôt F-Arnaud/scan-manuscrit,
 * functions/src/mistral) : OCR Mistral, correction multimodale avec le vocabulaire personnel,
 * seconde lecture en parallèle et mots incertains avec propositions. Seule l'enveloppe change :
 * pas de compte ni de crédits, une limite par jour et par adresse IP à la place.
 *
 * Secret Cloudflare requis : MISTRAL_API_KEY (la même clé que l'application Android).
 * Rien n'est stocké : ni photo, ni texte ; les journaux ne contiennent que des codes et des nombres.
 */
import { failureReason, transcribeImage } from "./mistral/pipeline";
import { lexiconSettings } from "./mistral/lexicon";
import { sanitizeVocabulary } from "./mistral/vocabulary";
import { logInfo, logWarn } from "./util/log";

interface Env {
  MISTRAL_API_KEY?: string;
  SCAN_LEXIQUE?: string;
  SCAN_PAR_JOUR?: string;
  BIBLIO?: KVNamespace;
}

/** Même plafond que l'application Android (JPEG ≤ 5 Mo), en base64 dans du JSON. */
const MAX_BODY = 7 * 1024 * 1024;
const MAX_JPEG = 5 * 1024 * 1024;
const PAR_JOUR_DEFAUT = 30;

function json(status: number, data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
const erreur = (status: number, message: string) => json(status, { error: { message } });

async function empreinte(texte: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte));
  return [...new Uint8Array(h)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Compte les pages lues aujourd'hui pour cette adresse (empreinte seulement, effacée après 2 jours). */
async function quotaDepasse(request: Request, env: Env): Promise<boolean> {
  if (!env.BIBLIO) return false;
  const max = Number(env.SCAN_PAR_JOUR) > 0 ? Number(env.SCAN_PAR_JOUR) : PAR_JOUR_DEFAUT;
  const jour = new Date().toISOString().slice(0, 10);
  const ip = request.headers.get("CF-Connecting-IP") || "inconnue";
  const cle = `scan:${jour}:${await empreinte(jour + ip)}`;
  const n = Number(await env.BIBLIO.get(cle)) || 0;
  if (n >= max) return true;
  await env.BIBLIO.put(cle, String(n + 1), { expirationTtl: 2 * 24 * 3600 });
  return false;
}

export async function handleScan(request: Request, env: Env, url: URL): Promise<Response> {
  if (request.method !== "POST") return erreur(405, "Méthode non autorisée.");
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return erreur(403, "Origine non autorisée.");
  if (!env.MISTRAL_API_KEY) return erreur(503, "Scan Manuscrit n'est pas encore configuré.");
  const brut = await request.arrayBuffer();
  if (brut.byteLength > MAX_BODY) return erreur(413, "Photo trop lourde.");

  let corps: { image?: unknown; mots?: unknown };
  try {
    corps = JSON.parse(new TextDecoder().decode(brut));
  } catch {
    return erreur(400, "Demande illisible.");
  }
  const image = typeof corps.image === "string" ? corps.image : "";
  if (!image || !/^[A-Za-z0-9+/=]+$/.test(image)) return erreur(400, "Photo manquante.");
  const jpeg = Buffer.from(image, "base64");
  if (jpeg.length > MAX_JPEG || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return erreur(400, "La photo doit être une image JPEG de moins de 5 Mo.");

  if (await quotaDepasse(request, env)) {
    return erreur(429, "Limite du jour atteinte pour cette connexion. Réessayez demain.");
  }

  lexiconSettings.enabled = env.SCAN_LEXIQUE === "oui";
  const vocabulary = sanitizeVocabulary(corps.mots);
  const debut = Date.now();
  try {
    const r = await transcribeImage(jpeg, env.MISTRAL_API_KEY, { vocabulary });
    logInfo("scan_ok", { ms: Date.now() - debut, fallback: r.correctionFallback, ...r.stats });
    return json(200, {
      texte: r.text,
      incertains: r.uncertain.map((u) => ({ debut: u.start, fin: u.end, propositions: u.alternatives })),
    });
  } catch (e) {
    const raison = failureReason(e);
    logWarn("scan_echec", { raison, ms: Date.now() - debut });
    if (raison === "ocr_empty") return erreur(422, "Aucune écriture n'a été trouvée sur cette photo.");
    if (raison.endsWith("rate_limited")) return erreur(429, "Service très demandé : réessayez dans une minute.");
    return erreur(502, "La lecture n'a pas abouti.");
  }
}
