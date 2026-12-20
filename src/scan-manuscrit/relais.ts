/**
 * Scan Manuscrit (version web) : « Prendre une photo » depuis un ordinateur passe par le téléphone.
 *
 *   POST /api/scan/relais          l'ordinateur ouvre un relais et reçoit un code (affiché en QR code)
 *   PUT  /api/scan/relais/{code}   le téléphone envoie sa photo (JPEG)
 *   GET  /api/scan/relais/{code}   l'ordinateur relève la photo : 204 tant qu'elle n'est pas arrivée,
 *                                  200 + JPEG ensuite (la photo est alors effacée), 404 si le relais a expiré
 *
 * Chaque relais est un Durable Object (lecture immédiate, sans délai de propagation comme le KV).
 * La photo n'y reste que le temps d'être relevée ; le relais entier s'efface 30 minutes après
 * la dernière activité. Le code est aléatoire (128 bits) et n'est connu que des deux appareils.
 */

interface Env {
  RELAIS_PHOTO?: DurableObjectNamespace;
}

/** Valeur stockée d'un Durable Object : 2 Mo au plus. Le téléphone réduit la photo avant l'envoi. */
const MAX_PHOTO = 1_900_000;
const DUREE_MS = 30 * 60 * 1000;
const CODE_RE = /^[A-Za-z0-9_-]{22}$/;

const erreur = (status: number, message: string) =>
  new Response(JSON.stringify({ error: { message } }), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

function nouveauCode(): string {
  const o = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function handleRelais(request: Request, env: Env, url: URL): Promise<Response> {
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return erreur(403, "Origine non autorisée.");
  if (!env.RELAIS_PHOTO) return erreur(503, "Le passage par le téléphone n'est pas disponible.");
  const reste = url.pathname.slice("/api/scan/relais".length);
  let code: string;
  if (reste === "" || reste === "/") {
    if (request.method !== "POST") return erreur(405, "Méthode non autorisée.");
    code = nouveauCode();
  } else {
    code = reste.slice(1);
    if (!CODE_RE.test(code)) return erreur(404, "Lien inconnu ou expiré.");
    if (request.method !== "GET" && request.method !== "PUT") return erreur(405, "Méthode non autorisée.");
    if (request.method === "PUT" && Number(request.headers.get("Content-Length")) > MAX_PHOTO) return erreur(413, "Photo trop lourde.");
  }
  const stub = env.RELAIS_PHOTO.get(env.RELAIS_PHOTO.idFromName(code));
  const rep = await stub.fetch(new Request("https://relais/" + request.method, {
    method: request.method === "GET" ? "GET" : "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: request.method === "PUT" ? request.body : request.method === "POST" ? "" : undefined,
  }));
  if (request.method === "POST" && rep.ok) {
    return new Response(JSON.stringify({ code }), {
      status: 201,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }
  return rep;
}

export class RelaisPhoto {
  constructor(private state: DurableObjectState, _env: unknown) {}

  async fetch(request: Request): Promise<Response> {
    const action = new URL(request.url).pathname.slice(1);
    const s = this.state.storage;
    if (action === "POST") {
      await s.put("ouvert", Date.now());
      await s.setAlarm(Date.now() + DUREE_MS);
      return new Response(null, { status: 204 });
    }
    if (!(await s.get("ouvert"))) return erreur(404, "Ce lien a expiré. Affichez un nouveau QR code sur l'ordinateur.");
    await s.setAlarm(Date.now() + DUREE_MS);

    if (action === "PUT") {
      const photo = await request.arrayBuffer();
      const o = new Uint8Array(photo);
      if (photo.byteLength > MAX_PHOTO) return erreur(413, "Photo trop lourde.");
      if (photo.byteLength < 100 || o[0] !== 0xff || o[1] !== 0xd8) return erreur(400, "La photo doit être une image JPEG.");
      await s.put("photo", photo);
      return new Response(null, { status: 204 });
    }
    // GET : relève (et efface) la photo si elle est arrivée.
    const photo = await s.get<ArrayBuffer>("photo");
    if (!photo) return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
    await s.delete("photo");
    return new Response(photo, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store" } });
  }

  async alarm(): Promise<void> {
    await this.state.storage.deleteAll();
  }
}
