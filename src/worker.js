import { handleContact, makeFormToken } from "./contact.js";
import { handleScan } from "./scan-manuscrit/index.ts";
import { handleRelais } from "./scan-manuscrit/relais.ts";

// Durable Object du relais photo ordinateur ↔ téléphone (Scan Manuscrit).
export { RelaisPhoto } from "./scan-manuscrit/relais.ts";
import { handleExoeduc } from "./exoeduc/index.ts";
import { handleTesteur } from "./testeurs.js";
import { handleCompte, phraseCreditsOfferts } from "./comptes.js";
import { handleAnnuaire } from "./annuaire.js";
import { handleOffres } from "./etablissement.js";
import { estPageConnexionApp, handleCompteApplication } from "./compte-application.js";
import { handleAchatsGoogle, retirerAchatsAnnules } from "./achats-google.js";
import { conditionsVisibles, handleAchatsStripe, handleFacturesAdmin, handleWebhookStripe, reprendreRetractations, purgerAchats } from "./achats-stripe.js";
import { completerConditions } from "./conditions.js";
import { handleSignalement } from "./signalement.js";
import { handleExamen } from "./examen.js";
import { handleBibliothequeExo } from "./exoeduc/bibliotheque.ts";
import { handleBudget, synchroniserGoogle } from "./budget.js";
import { handleCreditsAdmin, purgerCredits } from "./credits-admin.js";
import { effacerVieuxDevis, handleDevis } from "./devis.js";
import { handleDevisEtablissement } from "./devis-etablissement.js";
import { purgerEmpreintes } from "./compte-unique.js";
import { ouvrirGeneration } from "./credits.js";
import { lirePhoto } from "./fluxeduc/photo.ts";
import { compterGeneration, compterPhoto } from "./compteur-budget.js";
import { handleGenerations } from "./generations.js";
import { adminConnecte, verifierAcces } from "./acces-testeurs.js";
import { estOutilTesteur, verifierOutil } from "./outils-testeurs.js";
import { creditsInsuffisants, estScan, verifierScan } from "./scan-acces.js";
import { accesPermis, verifierPageFluxeduc } from "./fluxeduc/acces.js";
import { FLUXEDUC_HEADERS, handleFluxeduc } from "./fluxeduc/index.js";

// Photos de FluxEduc lues par Scan Manuscrit, par compte sur 24 heures (une fiche accepte 20 documents).
const PHOTOS_FLUXEDUC_PAR_JOUR = 200;

// En-têtes de sécurité (identiques à public/_headers) : comme le Worker passe en premier
// (run_worker_first), on les ajoute ici aux réponses des fichiers statiques.
const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://cloudflareinsights.com; frame-src 'self' https://texteduc.numeduc.fr https://numadapt.numeduc.fr; frame-ancestors 'none'; form-action 'self'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests",
};

// PictoEduc (/pictoeduc-app/) s'affiche dans la page /pictoeduc du site : on l'autorise à être
// intégré par le site lui-même, et seulement par lui.
const PICTOEDUC_HEADERS = {
  "X-Frame-Options": "SAMEORIGIN",
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-ancestors 'self'; form-action 'self'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests",
};

// Scan Manuscrit (/scan-manuscrit-app/) : photos ouvertes en local (blob:), aucun script externe.
const SCAN_HEADERS = {
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests",
};

function withHeaders(response, pathname) {
  const res = new Response(response.body, response);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    if (!res.headers.has(k)) res.headers.set(k, v);
  }
  if (pathname === "/pictoeduc-app" || pathname.startsWith("/pictoeduc-app/")) {
    for (const [k, v] of Object.entries(PICTOEDUC_HEADERS)) res.headers.set(k, v);
  }
  if (pathname === "/scan-manuscrit-app" || pathname.startsWith("/scan-manuscrit-app/")) {
    for (const [k, v] of Object.entries(SCAN_HEADERS)) res.headers.set(k, v);
  }
  if (estOutilTesteur(pathname)) {
    res.headers.set("X-Robots-Tag", "noindex");
    res.headers.set("Cache-Control", "private, no-cache");
  }
  if (pathname === "/fluxeduc-app" || pathname.startsWith("/fluxeduc-app/")) {
    for (const [k, v] of Object.entries(FLUXEDUC_HEADERS)) res.headers.set(k, v);
  }
  // Lu par les logiciels installés pour trouver leur mise à jour.
  if (pathname === "/logiciel/latest.json") res.headers.set("Cache-Control", "no-store");
  if (pathname.startsWith("/assets/") && response.status === 200) {
    res.headers.set("Cache-Control", "public, max-age=86400");
  }
  return res;
}

// Antibot : glisse un jeton signé et horodaté dans le formulaire de contact (voir contact.js).
async function addFormToken(response, env) {
  const token = await makeFormToken(env);
  const res = new HTMLRewriter()
    .on("form#ne-contact-form, form.ne-testeur-form", {
      element(el) {
        el.prepend(`<input type="hidden" name="jeton" value="${token}">`, { html: true });
      }
    })
    .transform(response);
  const out = new Response(res.body, res);
  out.headers.set("Cache-Control", "no-store");
  out.headers.delete("ETag");
  return out;
}

// Pages d'entrée d'ExoEduc et PictoEduc sur numeduc.fr -> leur nouvelle adresse.
const NOUVELLES_ADRESSES = {};
for (const [chemins, cible] of [
  [["/exoeduc", "/exoeduc/", "/exoeduc-app", "/exoeduc-app/", "/exoeduc-app/index.html"], "https://exoeduc.numeduc.fr/"],
  [["/pictoeduc", "/pictoeduc/", "/pictoeduc-app", "/pictoeduc-app/", "/pictoeduc-app/index.html"], "https://pictoeduc.numeduc.fr/"],
]) for (const c of chemins) NOUVELLES_ADRESSES[c] = cible;

export default {
  // Toutes les heures : lecture de la facture Google Cloud pour le tableau de bord Budget
  // (seulement si le secret GCP_BILLING_SA_JSON est posé sur ce Worker).
  async scheduled(controller, env, ctx) {
    if (env.BUDGET && env.GCP_BILLING_SA_JSON) ctx.waitUntil(synchroniserGoogle(env));
    if (env.BUDGET) ctx.waitUntil(Promise.all([purgerCredits(env.BUDGET), purgerEmpreintes(env.BUDGET)]));
    if (env.BUDGET) ctx.waitUntil(purgerAchats(env.BUDGET).catch((e) => console.error("effacement après 10 ans", String(e))));
    if (env.BUDGET) ctx.waitUntil(effacerVieuxDevis(env.BUDGET).catch((e) => console.error("vieux devis", String(e))));
    if (env.BUDGET && env.GOOGLE_PLAY_SA_JSON) ctx.waitUntil(retirerAchatsAnnules(env).catch((e) => console.error("achats annulés", String(e))));
    if (env.BUDGET && env.STRIPE_SECRET_KEY) ctx.waitUntil(reprendreRetractations(env).catch((e) => console.error("rétractations", String(e))));
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    // Une seule adresse pour le référencement : www.numeduc.fr -> https://numeduc.fr (301).
    if (url.hostname === "www.numeduc.fr") {
      return Response.redirect("https://numeduc.fr" + pathname + url.search, 301);
    }
    // Bascule vers les adresses propres (exoeduc.numeduc.fr, pictoeduc.numeduc.fr), coupée tant que
    // REDIRECTION_APPS ne vaut pas "oui" (à activer seulement quand leurs Workers ont les clés IA).
    // Redirection temporaire (302) des pages d'entrée uniquement : les API et les fichiers restent servis ici.
    if (env.REDIRECTION_APPS === "oui") {
      const cible = NOUVELLES_ADRESSES[pathname];
      if (cible) return Response.redirect(cible + url.search, 302);
    }
    // Page Accompagnement supprimée (20/12/2026) : l'ancienne adresse renvoie vers l'accueil.
    if (["/accompagnement", "/accompagnement/", "/accompagnement.html"].includes(pathname)) {
      return Response.redirect(url.origin + "/", 301);
    }
    // Adresse d'un ancien site, encore demandée par Google (404 dans la Search Console).
    if (pathname === "/index.php") {
      return Response.redirect(url.origin + "/", 301);
    }
    // PictoEduc s'ouvre en plein écran.
    if (pathname === "/pictoeduc" || pathname === "/pictoeduc/") {
      return Response.redirect(url.origin + "/pictoeduc-app" + url.search, 301);
    }
    // TextEduc (anciennement NumAdapt) : l'application s'ouvre directement, en pleine page, sur sa propre adresse.
    if (["/texteduc", "/texteduc/", "/numadapt", "/numadapt/", "/numadapt.html"].includes(pathname)) {
      return Response.redirect("https://texteduc.numeduc.fr/", 301);
    }
    // Scan Manuscrit aussi.
    if (pathname === "/scan-manuscrit" || pathname === "/scan-manuscrit/") {
      return Response.redirect(url.origin + "/scan-manuscrit-app" + url.search, 301);
    }
    // ExoEduc aussi.
    if (pathname === "/exoeduc" || pathname === "/exoeduc/") {
      return Response.redirect(url.origin + "/exoeduc-app/" + url.search, 301);
    }
    // FluxEduc, en développement : accès avec un compte NumEduc (src/fluxeduc/index.js).
    if (pathname === "/fluxeduc" || pathname === "/fluxeduc/") {
      return Response.redirect(url.origin + "/fluxeduc-app" + url.search, 302);
    }
    if (pathname === "/fluxeduc-app" || pathname.startsWith("/fluxeduc-app/")) {
      const refus = await verifierPageFluxeduc(request, env, url);
      if (refus) return refus;
    }
    // EViC-Adapt et BCN : testeurs seulement, fichiers compris.
    if (estOutilTesteur(pathname)) {
      const refus = await verifierOutil(request, env);
      if (refus) return refus;
    }
    if (pathname.startsWith("/api/fluxeduc/")) {
      return handleFluxeduc(request, env, url);
    }
    // Page d'administration : nouvelle adresse /admin (ancienne : /testeur-admin).
    if (pathname === "/testeur-admin" || pathname === "/testeur-admin.html") {
      return Response.redirect(url.origin + "/admin" + url.search, 301);
    }
    // Les crédits sont maintenant dans l'onglet « Utilisateurs ».
    if (pathname === "/admin/credits" || pathname === "/admin/credits.html") {
      return Response.redirect(url.origin + "/admin/utilisateurs", 302);
    }
    // Devis (privé) : page /admin/devis.
    if (pathname === "/api/admin/devis" || pathname.startsWith("/api/admin/devis/")) {
      return handleDevis(request, env, url);
    }
    // Devis fait par le directeur, depuis le compte de son établissement.
    if (pathname === "/api/compte/devis" || pathname.startsWith("/api/compte/devis/")) {
      return handleDevisEtablissement(request, env, url);
    }
    // Tableau de bord Budget (privé) : API de l'interface et point d'entrée de la routine automatique.
    if (pathname === "/api/admin/budget" || pathname.startsWith("/api/admin/budget/")) {
      return handleBudget(request, env, url);
    }
    // Nom et adresse d'un établissement d'après son SIRET.
    if (pathname === "/api/annuaire") return handleAnnuaire(request, env, url);
    // Formules des comptes établissement (public).
    if (pathname === "/api/offres") return handleOffres(request, env);
    // Crédits par compte (privé) : réglages, soldes, ajouts et retraits (page /admin/utilisateurs).
    if (pathname === "/api/admin/credits" || pathname.startsWith("/api/admin/credits/")) {
      return handleCreditsAdmin(request, env, url);
    }
    // Factures des achats par carte (privé), pour la comptabilité.
    if (pathname === "/api/admin/factures" || pathname === "/api/admin/factures/debloquer") {
      if (!(await adminConnecte(request, env.TESTEURS))) return new Response("Forbidden", { status: 403 });
      return handleFacturesAdmin(request, env, url);
    }
    // Espace admin privé (/admin/budget et ses fichiers) : rien n'est servi sans la session
    // administrateur ; sinon retour à la page de connexion /admin.
    if (pathname.startsWith("/admin/") && !(await adminConnecte(request, env.TESTEURS))) {
      const res = Response.redirect(url.origin + "/admin?suite=" + encodeURIComponent(pathname), 302);
      const out = new Response(null, res);
      out.headers.set("Cache-Control", "no-store");
      out.headers.set("X-Robots-Tag", "noindex, nofollow");
      return out;
    }
    // Scan Manuscrit web : compte NumEduc demandé, selon l'interrupteur de /admin (src/scan-acces.js).
    if (estScan(pathname)) {
      const refus = await verifierScan(request, env, url);
      if (refus) return refus;
    }
    if (pathname === "/api/scan/relais" || pathname.startsWith("/api/scan/relais/")) {
      return handleRelais(request, env, url);
    }
    if (pathname === "/api/scan") {
      const pourFluxeduc = /\/fluxeduc-app/.test(request.headers.get("Referer") || "") && (await accesPermis(request, env));
      // Crédits du compte : une page lue = une génération, rendue si la lecture échoue. Une photo de FluxEduc fait partie de
      // sa fiche : gratuite pour qui a accès à FluxEduc, dans la limite de PHOTOS_FLUXEDUC_PAR_JOUR.
      const credits = pourFluxeduc
        ? await ouvrirGeneration(request, { ...env, COMPTEUR_CLE: "fluxeduc-via-scan" }, "fluxeduc", { aide: true, aidesMax: PHOTOS_FLUXEDUC_PAR_JOUR })
        : await ouvrirGeneration(request, { ...env, COMPTEUR_CLE: "scanmanuscrit-web" }, "scan");
      if (credits.refus) return creditsInsuffisants(credits.refus);
      let res;
      try {
        // FluxEduc : lecture simple, moins chère (src/fluxeduc/photo.ts).
        res = pourFluxeduc ? await lirePhoto(request, env, url) : await handleScan(request, env, url);
      } catch (e) {
        await credits.fin(false);
        throw e;
      }
      await credits.fin(res.ok);
      // Tableau Budget : une photo lue pour FluxEduc compte une page d'OCR à sa clé, ce qui est exactement son coût.
      // Toute autre page lue avec succès compte un document Scan Manuscrit pour le compteur de l'accueil (src/generations.js) :
      // jamais les deux, pour ne pas compter deux fois une photo de FluxEduc.
      if (res.ok && pourFluxeduc) {
        await compterPhoto({ CONSO: env.CONSO, COMPTEUR_CLE: "fluxeduc-via-scan" });
      } else if (res.ok) {
        await compterGeneration({ CONSO: env.CONSO, COMPTEUR_CLE: "scanmanuscrit-web" }, "scanmanuscrit-generation");
      }
      return res;
    }
    // L'ancienne API ExoEduc du site suit la même règle que exoeduc.numeduc.fr : un compte NumEduc
    // (ou les testeurs seulement, avec EXOEDUC_ACCES dans wrangler.jsonc). FluxEduc appelle handleExoeduc directement, il n'est pas concerné.
    if (pathname === "/api/exoeduc" || pathname.startsWith("/api/exoeduc/")) {
      const refus = await verifierAcces(request, { TESTEURS: env.TESTEURS, ACCES: env.EXOEDUC_ACCES });
      if (refus) return refus;
    }
    if (pathname.startsWith("/api/exoeduc/bibliotheque/")) {
      return handleBibliothequeExo(request, env, url);
    }
    if (pathname === "/api/exoeduc") {
      return handleExoeduc(request, env, url);
    }
    if (pathname === "/api/testeur" || pathname.startsWith("/api/testeur/")) {
      return handleTesteur(request, env, url);
    }
    // Compteur de générations de la page d'accueil (un seul nombre, public).
    if (pathname === "/api/generations") {
      return handleGenerations(request, env);
    }
    // Lien entre les applications Android (Scan Manuscrit, NumEduc) et un compte (pages /connexion-app/…).
    if (pathname === "/api/compte/application" || pathname.startsWith("/api/compte/application/")) {
      return handleCompteApplication(request, env, url);
    }
    // Application Android NumEduc : crédits achetés avec Google Play, signalement d'un contenu, accès des examinateurs de Google.
    if (pathname === "/api/compte/achats/google") return handleAchatsGoogle(request, env);
    // Crédits achetés par carte sur la page Mon compte (Stripe).
    if (pathname === "/api/compte/achats/carte" || /^\/api\/compte\/achats\/carte\/(retour|facture|retractation)$/.test(pathname)) return handleAchatsStripe(request, env, url);
    if (pathname === "/api/stripe/webhook") return handleWebhookStripe(request, env);
    if (pathname === "/api/compte/signaler") return handleSignalement(request, env);
    if (pathname === "/acces-examen") {
      const res = await handleExamen(request, env);
      if (res) return res;
    }
    // Comptes NumEduc (pages /inscription, /connexion, /connexion-pro et /mon-compte).
    if (pathname === "/api/compte" || pathname.startsWith("/api/compte/")) {
      return handleCompte(request, env, url);
    }
    if (pathname === "/api/contact") {
      return handleContact(request, env);
    }
    // PictoEduc a sa propre adresse, avec son API (dépôt numeduc-pictos).
    if (pathname.startsWith("/api/gemini/") || pathname.startsWith("/api/bibliotheque/")) {
      const message = "PictoEduc a changé d'adresse : https://pictoeduc.numeduc.fr/";
      return new Response(JSON.stringify({ error: { message } }), { status: 410, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
    }
    if (env.ASSETS) {
      // Le défi de l'application est dans l'adresse (il survit ainsi au passage par /inscription) : même page pour tous.
      // Conditions de vente : absentes tant que la vente par carte n'est pas décidée (VENTE_CARTE).
      const conditions = /^\/conditions-de-vente(\.html|\/)?$/.test(pathname);
      if (conditions && !conditionsVisibles(env)) return withHeaders(await env.ASSETS.fetch(new Request(url.origin + "/page-absente", request)), pathname);
      const fichier = estPageConnexionApp(pathname) ? new Request(url.origin + "/connexion-app", request) : request;
      const res = withHeaders(await env.ASSETS.fetch(fichier), pathname);
      if (conditions && res.status === 200) return completerConditions(res, env);
      // Préversion de test (Worker numeduc-preview) : jamais indexée par les moteurs de recherche.
      if (env.APERCU === "oui") res.headers.set("X-Robots-Tag", "noindex, nofollow");
      // Page d'administration des testeurs : jamais indexée.
      if (pathname === "/admin" || pathname.startsWith("/admin/") || pathname === "/admin.html") {
        res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
        if (pathname.startsWith("/admin/")) res.headers.set("Cache-Control", "private, no-store");
      }
      if (["/contact", "/contact.html", "/testeur", "/testeur.html", "/inscription", "/inscription.html", "/connexion", "/connexion.html"].includes(pathname) && res.status === 200) {
        const avecJeton = await addFormToken(res, env);
        if (!pathname.startsWith("/inscription")) return avecJeton;
        const phrase = await phraseCreditsOfferts(env);
        if (!phrase) return avecJeton;
        return new HTMLRewriter().on("#credits-offerts", { element(el) { el.removeAttribute("hidden"); el.setInnerContent(phrase); } }).transform(avecJeton);
      }
      return res;
    }
    return new Response("Not Found", { status: 404 });
  }
};
