// Relier l'application Android Scan Manuscrit à un compte NumEduc (page /connexion-app/<défi>).
//
//   1. L'application garde un secret au hasard et ouvre /connexion-app/<SHA-256 de ce secret> dans le navigateur.
//   2. La personne, connectée à son compte, clique sur « Relier » : POST /api/compte/application/autoriser.
//      Le site rend un code valable 10 minutes, transmis à l'application par l'adresse scanmanuscrit://connexion.
//   3. Le serveur de l'application échange ce code et le secret : POST /api/compte/application/echanger.
//      Un code intercepté ne sert donc à rien sans le secret, qui n'a jamais quitté l'application et son serveur.
//   4. Il reçoit un jeton qui donne l'adresse et le solde du compte (GET /api/compte/application) et prend un crédit par
//      scan, au prix de Scan Manuscrit : POST …/reserver avant la lecture, puis …/terminer (validé, ou rendu si elle échoue).
//      Sans nouvelles après 30 minutes, le crédit est rendu, comme pour les autres applications (credits.js).
//      Contrairement au site, un solde insuffisant est toujours refusé ici : l'application se sert alors de ses propres scans.
//
// Code et jeton sont chiffrés (AES-GCM, clé tirée de reglage:secret) : rien n'est enregistré ici et l'adresse n'y est pas
// lisible. Ils portent la date d'inscription du compte : un compte supprimé, même recréé, rend l'ancien jeton inutile.
//
// L'application Android NumEduc suit les étapes 1 à 3 avec la page /connexion-app/numeduc/<défi>. Elle garde elle-même son
// secret et reçoit, au lieu du jeton, la session du compte (le cookie du site) : elle se sert ensuite des mêmes adresses que
// le site. Un enseignant connecté avec le code de son établissement y reçoit de même sa session de poste, jamais celle du compte
// de l'établissement ; Scan Manuscrit seul lui est refusé, son jeton ne sachant désigner qu'un compte. Le code porte le nom de l'application qui l'a demandé : celui de Scan Manuscrit ne donne jamais de session.
import { clePoste, compteEnFormation, compteReconnu, fabriquerCookie, fabriquerCookiePoste, posteReconnu } from "./acces-testeurs.js";
import { creditsDuCompte, lireReglagesCredits, moisParis, preparerCredits, rendre, rendreAbandons, reserver } from "./credits.js";
import { cookieLocal, json, memeOrigine, tropDeDemandes } from "./testeurs.js";

const DUREE_CODE_S = 10 * 60;
const DUREE_JETON_S = 365 * 24 * 3600;
const ESSAIS_PAR_HEURE = 60;
const DEFI = /^[A-Za-z0-9_-]{43}$/; // SHA-256 en base64url
const SECRET = /^[A-Za-z0-9_-]{43,128}$/;
const SCAN = /^[A-Za-z0-9_-]{8,128}$/;
const COMPTEUR_CLE = "scanmanuscrit-app";
const RETOUR_APPLICATION = { scanmanuscrit: "scanmanuscrit://connexion", numeduc: "numeduc://connexion" };

export const estPageConnexionApp = (pathname) => /^\/connexion-app\/(?:numeduc\/)?[A-Za-z0-9_-]{43}\/?$/.test(pathname);

const octets = (t) => new TextEncoder().encode(t);
function b64url(tampon) {
  let s = "";
  for (const b of new Uint8Array(tampon)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const depuisB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function cle(kv) {
  const secret = await kv.get("reglage:secret", { cacheTtl: 60 });
  if (!secret) throw new Error("reglage:secret absent");
  return crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", octets("application|" + secret)), "AES-GCM", false, ["encrypt", "decrypt"]);
}
// « genre » (code ou jeton) est vérifié au déchiffrement : l'un ne peut jamais servir à la place de l'autre.
async function sceller(kv, genre, contenu, dureeS) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const clair = octets(JSON.stringify({ ...contenu, exp: Math.floor(Date.now() / 1000) + dureeS }));
  const chiffre = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: octets(genre) }, await cle(kv), clair);
  return b64url(iv) + "." + b64url(chiffre);
}
async function ouvrir(kv, genre, valeur) {
  const m = /^([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{20,2000})$/.exec(String(valeur || ""));
  if (!m) return null;
  const k = await cle(kv);
  try {
    const clair = await crypto.subtle.decrypt({ name: "AES-GCM", iv: depuisB64url(m[1]), additionalData: octets(genre) }, k, depuisB64url(m[2]));
    const contenu = JSON.parse(new TextDecoder().decode(clair));
    return contenu.exp * 1000 > Date.now() ? contenu : null;
  } catch { return null; }
}

/** Fiche du compte : celle du compte, sinon celle du testeur confirmé (même règle que compteReconnu). */
async function dateInscription(kv, email) {
  const fiche = await kv.get("utilisateur:" + email, { type: "json" });
  if (fiche) return fiche.inscrit || "-";
  const testeur = await kv.get("testeur:" + email, { type: "json" });
  return testeur && testeur.statut === "confirme" ? testeur.inscrit || "-" : null;
}

/** Le code n'est rendu à l'application que si le compte, ou le code de l'enseignant, existe toujours. */
const toujoursLa = async (kv, code) =>
  (await dateInscription(kv, code.email)) === code.inscrit && (!code.poste || !!(await kv.get(clePoste(code.email, code.poste), { type: "json" })));

async function compteActuel(env, email) {
  const credits = await creditsDuCompte(env, email);
  return { email, credits: credits && { reste: credits.reste, nom: credits.nom, prix: credits.illimite ? 0 : credits.prix.scan, illimite: !!credits.illimite } };
}

/** Adresse du compte si la requête porte un jeton valable, sinon "". */
async function compteDuJeton(request, kv) {
  const m = /^Bearer (\S+)$/.exec(request.headers.get("Authorization") || "");
  const jeton = m && (await ouvrir(kv, "jeton", m[1]));
  return jeton && (await dateInscription(kv, jeton.email)) === jeton.inscrit ? jeton.email : "";
}

/** Prend le crédit d'un scan, une seule fois par scan : la même demande répétée donne la même réponse. */
async function reserverScan(env, compte, scan) {
  const db = env.BUDGET, id = `app:${compte}:${scan}`;
  await preparerCredits(db);
  await rendreAbandons(db, compte);
  const dejaPris = async () => {
    const l = await db.prepare("SELECT statut FROM credits_mouvements WHERE id = ?").bind(id).first();
    return l && l.statut !== "rendu";
  };
  if (await dejaPris()) return true;
  const reglages = await lireReglagesCredits(db);
  const prix = (await compteEnFormation(env.TESTEURS, compte)) ? 0 : reglages.prix.scan;
  try {
    return await reserver(db, { id, compte, mois: moisParis(), appli: "scan", cle: COMPTEUR_CLE, prix, gratuits: reglages.inscription, bloquer: true, type: "generation" });
  } catch (e) {
    if (await dejaPris()) return true; // deux demandes en même temps pour le même scan
    if (/UNIQUE|constraint/i.test(String(e))) return false; // scan déjà rendu : l'application en ouvre un nouveau
    throw e;
  }
}

async function terminerScan(env, compte, scan, reussi) {
  const db = env.BUDGET, id = `app:${compte}:${scan}`;
  await preparerCredits(db);
  if (reussi) await db.prepare("UPDATE credits_mouvements SET statut = 'fait' WHERE id = ? AND statut = 'reserve'").bind(id).run();
  else await rendre(db, id);
}

export async function handleCompteApplication(request, env, url) {
  const kv = env.TESTEURS;
  if (!kv) return json({ erreur: "base_absente" }, 503);
  const action = url.pathname.slice("/api/compte/application".length);

  if (action === "" && request.method === "GET") {
    const email = await compteDuJeton(request, kv);
    return email ? json(await compteActuel(env, email)) : json({ erreur: "jeton_invalide" }, 401);
  }
  if (request.method !== "POST") return json({ erreur: "methode" }, 405);
  let corps;
  try { corps = await request.json(); } catch { corps = null; }
  if (!corps || typeof corps !== "object") return json({ erreur: "demande" }, 400);

  if (action === "/autoriser") {
    if (!memeOrigine(request)) return json({ erreur: "origine" }, 403);
    if (!DEFI.test(String(corps.defi || ""))) return json({ erreur: "demande" }, 400);
    const application = corps.application === "numeduc" ? "numeduc" : "scanmanuscrit";
    const titulaire = await compteReconnu(request, kv);
    const poste = titulaire ? null : await posteReconnu(request, kv);
    if (poste && application !== "numeduc") return json({ erreur: "code_etablissement", message: "Le code d’un établissement marche avec l’application NumEduc, pas avec Scan Manuscrit seul." }, 403);
    const email = titulaire || (poste ? poste.compte : "");
    const inscrit = email && (await dateInscription(kv, email));
    if (!inscrit) return json({ erreur: "non_connecte" }, 401);
    const code = await sceller(kv, "code", { email, inscrit, defi: corps.defi, application, ...(poste && { poste: poste.id }) }, DUREE_CODE_S);
    return json({ adresse: RETOUR_APPLICATION[application] + "?code=" + code });
  }
  if (action === "/echanger") {
    const code = await ouvrir(kv, "code", corps.code);
    const secret = String(corps.secret || "");
    // Seuls les échecs sont comptés : tous les échanges viennent du même serveur, donc des mêmes adresses IP.
    const valable = code && SECRET.test(secret) && b64url(await crypto.subtle.digest("SHA-256", octets(secret))) === code.defi
      && (await toujoursLa(kv, code));
    if (!valable) return json({ erreur: "code_invalide" }, (await tropDeDemandes(env, request, "application", ESSAIS_PAR_HEURE)) ? 429 : 400);
    if (code.application === "numeduc") {
      const res = json({ ok: true });
      res.headers.append("Set-Cookie", cookieLocal(env, await (code.poste ? fabriquerCookiePoste(kv, code.email, code.poste) : fabriquerCookie(kv, code.email))));
      return res;
    }
    const jeton = await sceller(kv, "jeton", { email: code.email, inscrit: code.inscrit }, DUREE_JETON_S);
    return json({ jeton, ...(await compteActuel(env, code.email)) });
  }
  if (action === "/reserver" || action === "/terminer") {
    const email = await compteDuJeton(request, kv);
    if (!email) return json({ erreur: "jeton_invalide" }, 401);
    if (!SCAN.test(String(corps.scan || ""))) return json({ erreur: "demande" }, 400);
    if (!env.BUDGET) return json({ erreur: "base_absente" }, 503);
    if (action === "/reserver") return (await reserverScan(env, email, corps.scan)) ? json({ ok: true }) : json({ erreur: "solde" }, 409);
    await terminerScan(env, email, corps.scan, corps.reussi === true);
    return json({ ok: true });
  }
  return json({ erreur: "inconnu" }, 404);
}
