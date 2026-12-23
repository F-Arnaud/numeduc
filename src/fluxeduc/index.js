// FluxEduc en ligne (numeduc.fr/fluxeduc-app), en développement : accès, limites et API.
//
//   /fluxeduc-app/…                l'interface (public/fluxeduc-app)
//   POST /api/fluxeduc/generate    prépare une fiche (leçon et exercices)
//   POST /api/fluxeduc/trous       propose des mots-clés (TextEduc)
//   POST /api/fluxeduc/suggestion  propose une notion du programme
//
// moteur.js, empreintes.js et public/fluxeduc-app viennent du dépôt FluxEduc :
//   npm run build:numeduc -- ../numeduc
//
// Protection des crédits Mistral (clé MISTRAL_API_KEY du site, la même qu'ExoEduc et Scan Manuscrit) :
//   - FLUXEDUC_ACCES : "testeurs" (défaut) = testeurs confirmés, et administrateur connecté sur /admin et à son compte,
//     quel que soit l'interrupteur des autres applis ; "tous" = tout le monde ;
//   - FLUXEDUC_PAR_JOUR fiches par jour et par connexion, FLUXEDUC_TOTAL_PAR_JOUR pour tout le site ;
//   - EXERCICES_MAX exercices par fiche. Chaque exercice compte aussi dans EXOEDUC_PAR_JOUR.
import { generateFiche, suggererNotion, outilAdapterTexte } from "./moteur.js";
import { EMPREINTES } from "./empreintes.js";
import { adminConnecte, compteReconnu, testeurReconnu } from "../acces-testeurs.js";
import { compterGeneration, compterMistral } from "../compteur-budget.js";
import { ENTETE_DEJA_COMPTE, laissezPasser, ouvrirGeneration } from "../credits.js";
import { handleExoeduc } from "../exoeduc/index.ts";

const MAX_BODY = 1024 * 1024; // texte des documents seulement : les fichiers sont lus dans le navigateur
const EXERCICES_MAX = 5; // au-delà, une fiche pourrait dépasser le nombre d'appels permis par Cloudflare
const QUESTIONS_MAX = 25; // par fiche, tous exercices confondus
const nbQuestions = (e) => Math.min(15, Math.max(1, Math.round(Number(e.nbQuestions)) || 5));
const PRODUCTIONS = ["lecon", "exercices", "lecon+exercices"];

export const FLUXEDUC_HEADERS = {
  "Cache-Control": "private, no-cache",
  "X-Robots-Tag": "noindex",
  "Content-Security-Policy": `default-src 'self'; script-src 'self' ${EMPREINTES.join(" ")}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests`,
};

function json(status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
const erreur = (status, message) => json(status, { erreur: message });

/**
 * Réponse longue (plusieurs minutes) : le navigateur abandonne après 5 minutes sans rien recevoir.
 * Une espace est donc envoyée toutes les 15 s avant le JSON, qui reste lisible tel quel.
 * Le code 200 part avant la fin : un échec est rendu dans { erreur }.
 */
export function reponseLongue(travail, delai = 15000) {
  const { readable, writable } = new TransformStream();
  const sortie = writable.getWriter();
  const enOctets = new TextEncoder();
  const ecrire = (t) => sortie.write(enOctets.encode(t)).catch(() => {});
  ecrire(" ");
  const battement = setInterval(() => ecrire(" "), delai);
  const fini = travail
    .catch((e) => {
      console.error("fluxeduc", "generate", e && e.message);
      return { erreur: "La demande n'a pas abouti. Réessaie dans un moment." };
    })
    .then(async (data) => {
      clearInterval(battement);
      await ecrire(JSON.stringify(data));
      await sortie.close().catch(() => {});
    });
  return { fini, reponse: new Response(readable, { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } }) };
}

/** Testeur confirmé, ou administrateur connecté à son compte : chaque fiche est ainsi comptée pour quelqu'un. */
async function accesPermis(request, env) {
  if (env.FLUXEDUC_ACCES === "tous") return true;
  if (await testeurReconnu(request, env.TESTEURS)) return true;
  return (await adminConnecte(request, env.TESTEURS)) && !!(await compteReconnu(request, env.TESTEURS));
}

/** Page de l'application : null si l'accès est permis, sinon renvoi vers l'inscription des testeurs. */
export async function verifierPageFluxeduc(request, env, url) {
  if (await accesPermis(request, env)) return null;
  const cible = new URL((await adminConnecte(request, env.TESTEURS)) ? "/inscription" : "/testeur", url.origin);
  cible.searchParams.set("retour", url.origin + "/fluxeduc-app");
  return new Response(null, { status: 302, headers: { Location: cible.toString(), "Cache-Control": "no-store" } });
}

async function empreinte(texte) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte));
  return [...new Uint8Array(h)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const entier = (v, defaut) => (Number(v) > 0 ? Number(v) : defaut);

/** Compte une demande ; renvoie un message si une limite du jour est atteinte. */
async function limiteAtteinte(request, env, genre) {
  if (!env.BIBLIO) return "FluxEduc n'est pas encore configuré.";
  const parJour = entier(env.FLUXEDUC_PAR_JOUR, 10);
  const total = entier(env.FLUXEDUC_TOTAL_PAR_JOUR, 40);
  const jour = new Date().toISOString().slice(0, 10);
  const ip = request.headers.get("CF-Connecting-IP") || "inconnue";
  const cles = [
    [`fluxeduc:${genre}:${jour}:${await empreinte(jour + ip)}`, parJour, "Limite du jour atteinte pour cette connexion. Réessaie demain."],
    [`fluxeduc:${genre}:${jour}:total`, total, "Limite du jour de FluxEduc atteinte. Réessaie demain."],
  ];
  const nombres = await Promise.all(cles.map(([cle]) => env.BIBLIO.get(cle)));
  for (let i = 0; i < cles.length; i++) if ((Number(nombres[i]) || 0) >= cles[i][1]) return cles[i][2];
  await Promise.all(cles.map(([cle], i) => env.BIBLIO.put(cle, String((Number(nombres[i]) || 0) + 1), { expirationTtl: 2 * 24 * 3600 })));
  return "";
}

/** Appels du moteur : ExoEduc directement dans ce Worker, Mistral avec compteur Budget, TextEduc avec l'accès testeur. */
function appelerPour(request, env, url, generation) {
  return async (adresse, options = {}) => {
    const cible = new URL(adresse);
    if (cible.pathname === "/api/exoeduc") {
      const headers = { "Content-Type": "application/json", "CF-Connecting-IP": request.headers.get("CF-Connecting-IP") || "" };
      // Tableau Budget : les exercices d'une fiche comptent pour FluxEduc « via ExoEduc » (jetons), la fiche entière une seule fois.
      const envFiche = { ...env, COMPTEUR_CLE: "fluxeduc-via-exoeduc", COMPTER_GENERATION: "non", GENERATION: generation };
      return handleExoeduc(new Request(url.origin + "/api/exoeduc", { method: "POST", headers, body: options.body }), envFiche, url);
    }
    if (cible.hostname === "api.mistral.ai") {
      const res = await fetch(adresse, options);
      if (res.ok) await compterMistral({ CONSO: env.CONSO, COMPTEUR_CLE: "fluxeduc-web", GENERATION: generation }, JSON.parse(options.body).model, await res.clone().json().catch(() => null));
      return res;
    }
    if (cible.hostname === "texteduc.numeduc.fr") {
      // Seul le cookie testeur est transmis (TextEduc peut être réservé aux testeurs), jamais la session administrateur.
      const testeur = (request.headers.get("Cookie") || "").split(/;\s*/).find((c) => c.startsWith("numeduc_testeur=")) || "";
      // Tableau Budget : TextEduc compte cet appel à la clé de FluxEduc, sans générer de doublon (docadapt).
      return fetch(adresse, { ...options, headers: { ...options.headers, "X-NumEduc-Compteur": "fluxeduc-via-texteduc", [ENTETE_DEJA_COMPTE]: await laissezPasser(env.TESTEURS), ...(testeur ? { Cookie: testeur } : {}) } });
    }
    throw new Error("adresse non prévue");
  };
}

/** Garde seulement ce que l'interface envoie ; renvoie un message si la demande est mal formée. */
export function lireDemande(c) {
  if (!c || typeof c !== "object" || Array.isArray(c)) return "Demande illisible.";
  if (!PRODUCTIONS.includes(c.production)) return "Choisis la leçon, les exercices ou les deux.";
  const texte = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
  const exercices = c.production === "lecon" ? [] : (Array.isArray(c.exercices) ? c.exercices : []).filter((e) => e && typeof e === "object");
  if (c.production !== "lecon" && !exercices.length) return "Ajoute au moins un exercice.";
  if (exercices.length > EXERCICES_MAX) return `${EXERCICES_MAX} exercices au plus par fiche.`;
  if (exercices.reduce((n, e) => n + nbQuestions(e), 0) > QUESTIONS_MAX) return `${QUESTIONS_MAX} questions au plus par fiche.`;
  const d = c.documents && typeof c.documents === "object" ? c.documents : {};
  const o = c.options && typeof c.options === "object" ? c.options : {};
  const notions = (Array.isArray(o.notions) ? o.notions : []).filter((n) => typeof n === "string").slice(0, 3);
  // Notions clés cochées par compétence ; le moteur ne garde que celles du programme.
  const cles = o.notionsCles && typeof o.notionsCles === "object" ? o.notionsCles : {};
  const notionsCles = Object.fromEntries(
    notions.filter((id) => Object.hasOwn(cles, id) && Array.isArray(cles[id])).map((id) => [id, cles[id].filter((m) => typeof m === "string").slice(0, 10).map((m) => m.slice(0, 80))]),
  );
  return {
    documents: {
      titre: texte(d.titre, 150),
      texte: texte(d.texte, 200000),
      mode: d.mode === "mix" ? "mix" : "seul",
      fichiers: (Array.isArray(d.fichiers) ? d.fichiers : []).filter((f) => f && typeof f === "object").slice(0, 20).map((f) => ({
        nom: texte(f.nom, 150) || "Document",
        type: texte(f.type, 100),
        ...(typeof f.texte === "string" ? { texte: f.texte } : { erreur: texte(f.erreur, 200) || "fichier non lu" }),
      })),
    },
    production: c.production,
    source: c.source === "documents" ? "documents" : "eduscol",
    options: { matiere: texte(o.matiere, 40), niveau: texte(o.niveau, 10), notion: notions[0] || "", notions, notionsCles },
    exercices: exercices.map((e) => ({ type: texte(e.type, 30), nbQuestions: nbQuestions(e), notionId: texte(e.notionId, 80) })),
  };
}

/** Le moteur rend une fiche même si tout a échoué : elle ne coûte des crédits que si elle contient la leçon ou un exercice. */
export function ficheUtile(r) {
  return !!r && !r.erreur && (r.blocs || []).some((b) => (b.type === "lecon" && b.contenu) || (b.type === "exercices" && b.resultats.some((x) => x.exercise)));
}

export async function handleFluxeduc(request, env, url) {
  const action = url.pathname.slice("/api/fluxeduc/".length);
  if (!["generate", "trous", "suggestion"].includes(action)) return erreur(404, "Adresse inconnue.");
  if (request.method !== "POST") return erreur(405, "Méthode non autorisée.");
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return erreur(403, "Origine non autorisée.");
  if (!(await accesPermis(request, env))) return erreur(401, "FluxEduc est en développement, réservé aux testeurs NumEduc : recharge la page pour te connecter.");
  if (!env.MISTRAL_API_KEY) return erreur(503, "FluxEduc n'est pas encore configuré.");
  const brut = await request.arrayBuffer();
  if (brut.byteLength > MAX_BODY) return erreur(413, "Documents trop longs : garde environ 30 pages de texte.");
  let corps;
  try {
    corps = JSON.parse(new TextDecoder().decode(brut));
  } catch {
    return erreur(400, "Demande illisible.");
  }

  let demande = corps;
  if (action === "generate") {
    demande = lireDemande(corps);
    if (typeof demande === "string") return erreur(400, demande);
  } else if (!corps || typeof corps !== "object") return erreur(400, "Demande illisible.");
  else if (action === "trous" && (typeof corps.texte !== "string" || !corps.texte.trim())) return erreur(400, "Texte manquant.");

  const limite = await limiteAtteinte(request, env, action === "generate" ? "fiche" : "aide");
  if (limite) return erreur(429, limite);

  // Crédits du compte : une fiche = une génération, quel que soit le nombre d'exercices. Les petites aides sont gratuites.
  const credits = await ouvrirGeneration(request, { ...env, COMPTEUR_CLE: "fluxeduc-web" }, "fluxeduc", { aide: action !== "generate" });
  if (credits.refus) return erreur(429, credits.refus);

  const appeler = appelerPour(request, env, url, credits);
  try {
    if (action === "generate") {
      const fiche = generateFiche(demande, { appeler }).then(async (r) => {
        if (r && !r.erreur) await compterGeneration({ CONSO: env.CONSO, COMPTEUR_CLE: "fluxeduc-web" }, "fluxeduc-generation");
        await credits.fin(ficheUtile(r));
        return r;
      }).catch(async (e) => {
        await credits.fin(false);
        throw e;
      });
      return reponseLongue(fiche).reponse;
    }
    if (action === "trous") {
      const n = Math.round(Number(corps.nbMots));
      const r = await outilAdapterTexte(corps.texte.slice(0, 20000), "trous", n >= 3 && n <= 40 ? { nbMots: n } : undefined, appeler);
      await credits.fin(true);
      return json(200, { mots_cles: Array.isArray(r.mots_cles) ? r.mots_cles : [] });
    }
    const suggestion = await suggererNotion(corps, { appeler }).catch(() => null);
    await credits.fin(true);
    return json(200, { suggestion });
  } catch (e) {
    await credits.fin(false);
    console.error("fluxeduc", action, e && e.message);
    return erreur(502, "La demande n'a pas abouti. Réessaie dans un moment.");
  }
}
