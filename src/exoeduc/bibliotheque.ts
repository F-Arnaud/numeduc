/**
 * Bibliothèque partagée d'ExoEduc : /api/exoeduc/bibliotheque/…, dans le KV BIBLIO (comme PictoEduc).
 *
 * POST   /fiche        enregistre une fiche créée ; renvoie { id, jeton }. Le jeton permet à son auteur
 *                      de la retirer ; seule son empreinte est gardée.
 * GET    /liste        fiches, les plus récentes d'abord (métadonnées seulement), par pages.
 * GET    /fiche/:id    la fiche complète.
 * PUT    /fiche/:id    remplace la fiche (mêmes droits que DELETE).
 * DELETE /fiche/:id    administrateur (en-tête X-PictoEduc-Admin, même code que PictoEduc : secret
 *                      PICTOEDUC_ADMIN) ou auteur (en-tête X-ExoEduc-Jeton).
 * POST   /admin        vérifie le code administrateur.
 * Rien de personnel n'est stocké : la fiche (exercices, réglages d'affichage), et une empreinte de
 * l'adresse IP pour la limite d'envois du jour, effacée après 2 jours.
 */
// @ts-ignore : module JavaScript du Worker
import { estAdmin } from "../gemini.js";
import { MATIERES, TYPES_EXERCICE, estObjet, estTexte, verifItem, type TypeExercice } from "./format";

interface Env {
  BIBLIO?: KVNamespace;
  PICTOEDUC_ADMIN?: string;
}

type Objet = Record<string, unknown>;
const MAX_FICHE = 300 * 1024;
const PAR_PAGE = 200;
const ENVOIS_PAR_JOUR = 80;

const json = (status: number, data: unknown) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const erreur = (status: number, message: string) => json(status, { erreur: message });

async function sha256(texte: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Vérifie la forme d'une fiche ; renvoie le problème, ou null. */
export function verifierFiche(f: unknown): string | null {
  if (!estObjet(f) || !estTexte(f.titre) || !estTexte(f.niveau)) return "fiche illisible";
  const ex = f.exercices;
  if (!Array.isArray(ex) || ex.length < 1 || ex.length > 5) return "1 à 5 exercices";
  let questions = 0;
  for (const e of ex) {
    if (!estObjet(e) || !TYPES_EXERCICE.includes(e.type as TypeExercice)) return "type d'exercice inconnu";
    if (typeof e.matiere !== "string" || !(e.matiere in MATIERES)) return "matière inconnue";
    if (!estObjet(e.notion) || !estTexte(e.notion.id) || !estTexte(e.notion.libelle)) return "notion manquante";
    if (!estObjet(e.consigne) || !estTexte(e.consigne.texte)) return "consigne manquante";
    if (!Array.isArray(e.items) || e.items.length === 0) return "exercice sans question";
    for (const it of e.items) if (!estObjet(it) || verifItem[e.type as TypeExercice](it)) return "question mal formée";
    questions += e.items.length;
  }
  return questions > 30 ? "30 questions au plus" : null;
}

/** Adaptations qui distinguent la fiche, en clés courtes (lues par ExoEduc, src/resumeFiche.ts). */
function adaptationsAbregees(a: Objet): Objet {
  const r: Objet = {};
  if (typeof a.police === "string") r.p = a.police.slice(0, 20);
  if (typeof a.taillePolice === "number") r.t = a.taillePolice;
  if (typeof a.interligne === "number") r.i = a.interligne;
  if (typeof a.questionsParPage === "number" && a.questionsParPage > 0) r.q = a.questionsParPage;
  for (const [k, cle] of [["r", "reduireEcriture"], ["e", "etiquettes"], ["u", "uneConsigneParPage"], ["l", "alternanceLignes"], ["c", "pictosConsigne"]])
    if (a[cle] === true) r[k] = true;
  return r;
}

/** Métadonnées de la liste (1 Ko au plus dans KV) : de quoi classer, filtrer et chercher sans ouvrir la fiche. */
function resume(f: Objet): Objet {
  const ex = f.exercices as Objet[];
  const court = (t: unknown, n: number) => String(t ?? "").slice(0, n);
  const meta: Objet = {
    t: court(f.titre, 120),
    n: court(f.niveau, 4),
    m: [...new Set(ex.map((e) => e.matiere as string))].join(","),
    q: ex.reduce((s, e) => s + (e.items as unknown[]).length, 0),
    x: f.melange === true ? 1 : 0,
    d: Date.now(),
    c: ex.map((e) => court((e.notion as Objet).id, 60)).join(","),
    l: ex.map((e) => court((e.notion as Objet).libelle, 90)).join(" | "),
    // Résumé affiché dans la Bibliothèque : « notion~type~leçon » par exercice, et les adaptations abrégées.
    e: ex.map((e) => [court((e.notion as Objet).id, 60), court(e.type, 20), court((e.lecon as Objet | undefined)?.titre, 60).replace(/[~|]/g, " ")].join("~")).join("|"),
    a: adaptationsAbregees((ex[0]?.adaptations as Objet) || {}),
  };
  while (JSON.stringify(meta).length > 1000 && String(meta.l).length) meta.l = String(meta.l).slice(0, -20);
  if (JSON.stringify(meta).length > 1000) meta.e = String(meta.e).replace(/~[^~|]*(?=\||$)/g, "~");
  return meta;
}

async function quotaDepasse(request: Request, env: Env): Promise<boolean> {
  const jour = new Date().toISOString().slice(0, 10);
  const cle = `exobiblio:${jour}:${(await sha256(jour + (request.headers.get("CF-Connecting-IP") || "?"))).slice(0, 24)}`;
  const n = Number(await env.BIBLIO!.get(cle)) || 0;
  if (n >= ENVOIS_PAR_JOUR) return true;
  await env.BIBLIO!.put(cle, String(n + 1), { expirationTtl: 2 * 24 * 3600 });
  return false;
}

const ID = /^[0-9]{13}-[0-9a-f]{8}$/;

export async function handleBibliothequeExo(request: Request, env: Env, url: URL): Promise<Response> {
  if (!env.BIBLIO) return erreur(503, "Bibliothèque non disponible.");
  const chemin = url.pathname.replace(/^\/api\/exoeduc\/bibliotheque/, "");
  const origin = request.headers.get("Origin");
  if (request.method !== "GET" && origin && origin !== url.origin) return erreur(403, "Origine non autorisée.");

  if (chemin === "/admin" && request.method === "POST") {
    return (await estAdmin(request, env)) ? json(200, { ok: true }) : erreur(403, "Code incorrect.");
  }

  if (chemin === "/fiche" && request.method === "POST") {
    const brut = await request.arrayBuffer();
    if (brut.byteLength > MAX_FICHE) return erreur(413, "Fiche trop grande.");
    let f: unknown;
    try {
      f = JSON.parse(new TextDecoder().decode(brut));
    } catch {
      return erreur(400, "Fiche illisible.");
    }
    const pb = verifierFiche(f);
    if (pb) return erreur(400, `Fiche refusée : ${pb}.`);
    if (await quotaDepasse(request, env)) return erreur(429, "Limite du jour atteinte pour cette connexion.");
    const id = `${String(1e13 - Date.now()).padStart(13, "0")}-${crypto.randomUUID().slice(0, 8)}`;
    const jeton = crypto.randomUUID();
    const fiche = { ...(f as Objet), id, partageLe: new Date().toISOString() };
    await env.BIBLIO.put(`exofiche:${id}`, JSON.stringify(fiche), { metadata: { j: await sha256(jeton) } });
    await env.BIBLIO.put(`exoliste:${id}`, "", { metadata: resume(fiche) });
    return json(200, { id, jeton });
  }

  if (chemin === "/liste" && request.method === "GET") {
    const r = await env.BIBLIO.list({ prefix: "exoliste:", limit: PAR_PAGE, cursor: url.searchParams.get("curseur") || undefined });
    return json(200, {
      fiches: r.keys.map((k) => ({ id: k.name.slice(9), ...((k.metadata as Objet) || {}) })),
      curseur: r.list_complete ? null : r.cursor,
    });
  }

  const m = chemin.match(/^\/fiche\/([0-9]{13}-[0-9a-f]{8})$/);
  if (m && ID.test(m[1])) {
    if (request.method === "GET") {
      const f = await env.BIBLIO.get(`exofiche:${m[1]}`);
      return f ? new Response(f, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } }) : erreur(404, "Fiche introuvable.");
    }
    if (request.method === "PUT" || request.method === "DELETE") {
      const { value: actuelle, metadata } = await env.BIBLIO.getWithMetadata<{ j?: string }>(`exofiche:${m[1]}`);
      if (actuelle === null) return erreur(404, "Fiche introuvable.");
      let permis = await estAdmin(request, env);
      const jeton = request.headers.get("X-ExoEduc-Jeton");
      if (!permis && jeton) permis = !!metadata?.j && metadata.j === (await sha256(jeton));
      if (!permis) return erreur(403, "Réservé à l'administrateur ou à l'auteur de la fiche.");
      if (request.method === "PUT") {
        const brut = await request.arrayBuffer();
        if (brut.byteLength > MAX_FICHE) return erreur(413, "Fiche trop grande.");
        let f: unknown;
        try {
          f = JSON.parse(new TextDecoder().decode(brut));
        } catch {
          return erreur(400, "Fiche illisible.");
        }
        const pb = verifierFiche(f);
        if (pb) return erreur(400, `Fiche refusée : ${pb}.`);
        const avant = JSON.parse(actuelle) as Objet;
        const fiche = { ...(f as Objet), id: m[1], partageLe: avant.partageLe, modifieLe: new Date().toISOString() };
        const meta = resume(fiche);
        meta.d = Number(new Date(String(avant.partageLe))) || meta.d;
        await env.BIBLIO.put(`exofiche:${m[1]}`, JSON.stringify(fiche), { metadata: metadata ?? {} });
        await env.BIBLIO.put(`exoliste:${m[1]}`, "", { metadata: meta });
        return json(200, { ok: true });
      }
      await env.BIBLIO.delete(`exofiche:${m[1]}`);
      await env.BIBLIO.delete(`exoliste:${m[1]}`);
      return json(200, { ok: true });
    }
  }
  return erreur(404, "Chemin inconnu.");
}
